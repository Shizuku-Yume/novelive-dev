import { commandError, type MessageFocusDto } from '@novelive/creator/contract'
import { BookOpen, MessageSquare, Search, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
	Button,
	CompactSelect,
	EmptyState,
	ErrorNotice,
	Spinner,
} from '../../components'
import { formatChapterLabel, formatParagraphLabel } from '../../format/chapter'
import type { HumanizedError } from '../../format/errors'
import { scoped } from '../../i18n'
import styles from './BiblePage.module.css'
import { bibleError } from './bible-error'

const t = scoped('bible')

export interface SourceChapterSummary {
	chapterId: string
	title: string
	seq: number
}

export interface SourceParagraphItem {
	chapterId: string
	chapterTitle: string
	paragraphId: string
	text: string
	snippet: string
}

export interface SourceReferencesViewProps {
	workId: string | undefined
	onJumpToArchivist: (
		chapterId: string,
		paragraphId: string,
		label: string,
	) => void
	onJumpToProducer?: (focus: MessageFocusDto) => void
	onChaptersLoaded?: (count: number) => void
}

export function SourceReferencesView({
	workId,
	onJumpToArchivist,
	onJumpToProducer,
	onChaptersLoaded,
}: SourceReferencesViewProps) {
	const [chapterId, setChapterId] = useState('')
	const [searchInput, setSearchInput] = useState('')
	const [debouncedQuery, setDebouncedQuery] = useState('')
	const [chapters, setChapters] = useState<SourceChapterSummary[]>([])
	const [items, setItems] = useState<SourceParagraphItem[]>([])
	const [nextCursor, setNextCursor] = useState<string | null>(null)
	const [loading, setLoading] = useState(false)
	const [loadingMore, setLoadingMore] = useState(false)
	const [error, setError] = useState<HumanizedError>()
	const reqIdRef = useRef(0)
	const loadMoreReqRef = useRef<{ cancel: () => void } | null>(null)

	useEffect(() => {
		const timer = setTimeout(() => {
			setDebouncedQuery(searchInput.trim())
		}, 200)
		return () => clearTimeout(timer)
	}, [searchInput])

	useEffect(() => {
		if (!workId) return
		const reqId = ++reqIdRef.current
		loadMoreReqRef.current?.cancel()
		loadMoreReqRef.current = null
		setLoadingMore(false)
		let active = true
		setLoading(true)
		setError(undefined)
		const request = window.novelive.call('bibleAssets.sourcePage', {
			workId,
			...(chapterId ? { chapterId } : {}),
			...(debouncedQuery ? { query: debouncedQuery } : {}),
			limit: 40,
		})
		void request.promise.then(
			(res) => {
				if (!active || reqId !== reqIdRef.current) return
				setChapters(res.chapters)
				setItems(res.items)
				setNextCursor(res.nextCursor)
				setLoading(false)
				onChaptersLoaded?.(res.chapters.length)
			},
			(failure: unknown) => {
				if (!active || reqId !== reqIdRef.current) return
				if (commandError.check(failure) && failure.code === 'cancelled') return
				setError(bibleError(failure))
				setLoading(false)
			},
		)
		return () => {
			active = false
			reqIdRef.current++
			request.cancel()
			loadMoreReqRef.current?.cancel()
			loadMoreReqRef.current = null
		}
	}, [workId, chapterId, debouncedQuery, onChaptersLoaded])

	const loadMore = useCallback(async () => {
		if (!workId || !nextCursor || loadingMore) return
		const reqId = reqIdRef.current
		setLoadingMore(true)
		setError(undefined)
		const request = window.novelive.call('bibleAssets.sourcePage', {
			workId,
			...(chapterId ? { chapterId } : {}),
			...(debouncedQuery ? { query: debouncedQuery } : {}),
			cursor: nextCursor,
			limit: 40,
		})
		loadMoreReqRef.current = request
		try {
			const res = await request.promise
			if (reqId !== reqIdRef.current) return
			setChapters(res.chapters)
			setItems((previous) => [...previous, ...res.items])
			setNextCursor(res.nextCursor)
		} catch (failure: unknown) {
			if (reqId !== reqIdRef.current) return
			if (!commandError.check(failure) || failure.code !== 'cancelled') {
				setError(bibleError(failure))
			}
		} finally {
			if (loadMoreReqRef.current === request) {
				loadMoreReqRef.current = null
			}
			if (reqId === reqIdRef.current) {
				setLoadingMore(false)
			}
		}
	}, [workId, nextCursor, loadingMore, chapterId, debouncedQuery])

	const chapterSeqMap = useMemo(() => {
		const map = new Map<string, number>()
		for (const chapter of chapters) {
			map.set(chapter.chapterId, chapter.seq)
		}
		return map
	}, [chapters])

	const chapterOptions = useMemo(
		() => [
			{ value: '', label: t('全部章节') },
			...chapters.map((chapter) => ({
				value: chapter.chapterId,
				label: formatChapterLabel({
					index: chapter.seq,
					title: chapter.title,
				}),
			})),
		],
		[chapters],
	)

	const formatSourceLabel = (item: SourceParagraphItem) => {
		const seq = chapterSeqMap.get(item.chapterId)
		const chapterLabel = formatChapterLabel({
			index: seq,
			title: item.chapterTitle,
		})
		const paraLabel = formatParagraphLabel(item.paragraphId)
		return paraLabel ? `${chapterLabel} · ${paraLabel}` : chapterLabel
	}

	return (
		<div className={styles.sourcesWrap} data-testid="bible-sources-view">
			<div className={styles.sourcesToolbar}>
				<div className={styles.sourcesSearchBox}>
					<Search
						aria-hidden="true"
						size={14}
						strokeWidth={1.8}
						className={styles.indexSearchIcon}
					/>
					<input
						type="search"
						className="nl-input"
						data-testid="bible-sources-search"
						value={searchInput}
						placeholder={t('搜索原文段落…')}
						aria-label={t('搜索原文段落')}
						onChange={(event) => setSearchInput(event.target.value)}
					/>
				</div>
				<CompactSelect
					aria-label={t('按章节筛选')}
					data-testid="bible-sources-chapter"
					value={chapterId}
					onChange={setChapterId}
					options={chapterOptions}
				/>
			</div>

			{error && <ErrorNotice error={error} />}

			{loading && items.length === 0 ? (
				<div className={styles.sourcesLoading}>
					<Spinner size={16} />
					<span className={styles.muted}>{t('正在读取原文段落…')}</span>
				</div>
			) : items.length === 0 ? (
				<EmptyState
					icon={BookOpen}
					title={t('暂无原文参考')}
					text={
						debouncedQuery || chapterId
							? t('没有匹配的原文段落。')
							: t('导入原作或撰写正文后，原文段落会列在这里。')
					}
				/>
			) : (
				<div className={styles.sourcesList} data-testid="bible-sources-list">
					{items.map((item) => {
						const label = formatSourceLabel(item)
						const bodyText = item.text || item.snippet
						return (
							<article
								key={`${item.chapterId}:${item.paragraphId}`}
								className={styles.sourceRow}
								data-testid="bible-source-item"
							>
								<div className={styles.sourceContent}>
									<div className={styles.sourceMeta}>{label}</div>
									<p className={`prose ${styles.sourceText}`}>{bodyText}</p>
								</div>
								<div className={styles.sourceActions}>
									<Button
										size="sm"
										variant="ghost"
										icon={Sparkles}
										data-testid={`bible-jump-archivist-${item.chapterId}:${item.paragraphId}`}
										onClick={() =>
											onJumpToArchivist(item.chapterId, item.paragraphId, label)
										}
									>
										{t('找资料员改')}
									</Button>
									{onJumpToProducer && (
										<Button
											size="sm"
											variant="ghost"
											icon={MessageSquare}
											onClick={() =>
												onJumpToProducer({
													kind: 'paragraph',
													id: `${item.chapterId}:${item.paragraphId}`,
													label,
													chapterId: item.chapterId,
												})
											}
										>
											{t('问制片')}
										</Button>
									)}
								</div>
							</article>
						)
					})}

					{nextCursor && (
						<div className={styles.loadMoreRow}>
							<Button
								size="sm"
								variant="secondary"
								loading={loadingMore}
								disabled={loadingMore}
								data-testid="bible-sources-load-more"
								onClick={() => void loadMore()}
							>
								{t('加载更多')}
							</Button>
						</div>
					)}
				</div>
			)}
		</div>
	)
}
