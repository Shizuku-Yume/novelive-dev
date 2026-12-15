import { ChevronDown, ChevronUp, FolderOpen, Play, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import {
	Button,
	Card,
	Checkbox,
	type CrewRoleId,
	useToast,
	WorkCover,
} from '../../kit'
import {
	type Book,
	details,
	type Entry,
	openChapter,
	reveal,
	selection,
	shareBook,
} from './books'
import s from './Library.module.css'

function Status({ book, entry }: { book: Book; entry?: Entry }) {
	const { t } = useTranslation('library')
	const [role, setRole] = useState<CrewRoleId>()
	const [stopped, setStopped] = useState('')
	const [issue, fail] = useState(false)
	useEffect(() => {
		let active = true
		setStopped('')
		setRole(undefined)
		fail(false)
		if (!entry || 'version' in book) return
		const workId = book.workId
		const refresh = async () => {
			if (entry.state === 'running') {
				const view = await window.novelive.call('crew.overview', { workId })
					.promise
				if (active)
					setRole(view.roles.find((r) => r.status === 'running')?.role)
			} else if (entry.state === 'paused') {
				const ref = entry.resumeRefs.find((r) => r.chapterId)
				if (!ref) return
				const data = await window.novelive.call('production.playerStatus', {
					workId,
				}).promise
				if (active)
					setStopped(
						data.chapters.find((c) => c.chapterId === ref.chapterId)?.title ??
							'',
					)
			}
		}
		void refresh().catch(() => {
			if (active) fail(true)
		})
		return () => {
			active = false
		}
	}, [book, entry])
	if ('version' in book) return <span>v{book.version}</span>
	if (issue) return <span>{t('无法读取制作进度')}</span>
	const action = {
		producer: t('正在安排制作'),
		archivist: t('正在整理设定'),
		writer: t('正在改编剧本'),
		reviewer: t('正在审稿'),
		director: t('正在编排场景'),
		painter: t('正在绘制素材'),
		art_supervisor: t('正在检查画面'),
	}
	const states = {
		queued: t('排队中'),
		running: role ? action[role] : t('正在执行制作任务'),
		paused: stopped ? t('停止于 {{title}}', { title: stopped }) : t('已停止'),
		waiting_confirm: t('待确认'),
		needs_attention: t('待确认'),
		done: t('已停止'),
	}
	return (
		<span>
			{entry
				? states[entry.state]
				: book.reviewPending
					? t('等待核对原文')
					: t('已停止')}
		</span>
	)
}

export function BookCard({
	book,
	entry,
	open,
	selected,
	multi,
	checked,
	select,
	toggle,
	manage,
}: {
	book: Book
	entry?: Entry
	open: boolean
	selected: boolean
	multi: boolean
	checked: boolean
	select: () => void
	toggle: () => void
	manage: (trash: boolean) => void
}) {
	const { t } = useTranslation('library')
	const toast = useToast()
	const navigate = useNavigate()
	const [data, set] = useState<Awaited<ReturnType<typeof details>>>()
	const [error, fail] = useState('')
	const [directory, show] = useState('')

	const work = selection(book)
	useEffect(() => {
		if (!open) return
		let active = true
		set(undefined)
		fail('')
		void details(book).then(
			(value) => {
				if (active) set(value)
			},
			() => {
				if (active) fail(t('无法读取目录与阅读进度'))
			},
		)
		return () => {
			active = false
		}
	}, [book, open, t])
	const play = async (chapterId?: string) => {
		try {
			if (!chapterId) {
				const chapters = data ?? (await details(book))
				chapterId = chapters.last?.playable
					? chapters.last.chapterId
					: chapters.chapters.find((c) => c.playable)?.chapterId
			}
			if (!chapterId) throw new Error('Missing playable chapter')
			await openChapter(book, chapterId)
			select()
			// 只传播放身份与指定章；脚本和存档不写进浏览器历史。
			navigate('?', {
				state: {
					player: {
						workId: book.workId,
						version: 'version' in book ? book.version : undefined,
						chapterId,
					},
				},
			})
		} catch {
			toast(t('无法打开这一章，请检查发布状态'))
		}
	}
	const share = async () => {
		if ('version' in book) return
		try {
			if (await shareBook(book)) toast(t('已导出作品包'))
		} catch {
			toast(t('导出失败，请检查工程与目标位置'))
		}
	}
	return (
		<Card
			padding="compact"
			className={s.book}
			data-open={open || undefined}
			data-testid="library-book"
		>
			<div className={s.summary}>
				<Button
					variant="unstyled"
					aria-label={work.title}
					aria-pressed={multi ? checked : selected}
					onClick={select}
					className={s.title}
				>
					<div className={s.art}>
						<WorkCover
							seed={work.title}
							title={work.title}
							coverUrl={work.coverUrl}
							compact
						/>
					</div>
					<div className={s.fill}>
						<div className={s.lineup}>
							<span>{work.volumeTitle}</span>
							<Status book={book} entry={entry} />
						</div>
						<strong>{work.title}</strong>
						<p>
							{t('已发布 {{count}} / {{total}} 章', {
								count: book.published,
								total: book.chapters,
							})}
						</p>
					</div>
				</Button>
				<div className={s.bookActions}>
					{multi ? (
						<Checkbox label={t('选择')} checked={checked} onChange={select} />
					) : (
						<Button
							variant="ghost"
							size="sm"
							icon={open ? ChevronUp : ChevronDown}
							aria-expanded={open}
							onClick={toggle}
						>
							{t('简介与目录')}
						</Button>
					)}
					{!multi &&
						('version' in book ? book.playableCount : book.published) > 0 && (
							<Button
								variant="ghost"
								size="sm"
								icon={Play}
								onClick={() => play()}
							>
								{t('继续游玩')}
							</Button>
						)}
				</div>
			</div>
			{open && (
				<div className={s.details}>
					{error && (
						<div role="alert">
							{error}
							<Button
								onClick={async () => {
									try {
										set(await details(book))
										fail('')
									} catch {
										fail(t('无法读取目录与阅读进度'))
									}
								}}
							>
								{t('重试')}
							</Button>
						</div>
					)}
					{data && (
						<>
							<p>{data.excerpt || t('暂无简介')}</p>
							<div className={s.lineup}>
								<span>
									{data.last
										? t('最近阅读 · {{title}}', { title: data.last.title })
										: t('尚未阅读')}
								</span>
								<span>
									{t('已读 {{count}} / {{total}} 章', {
										count: data.read,
										total: data.chapters.length,
									})}
								</span>
							</div>
						</>
					)}
					<div className={s.tools}>
						{!('version' in book) && book.project && (
							<>
								<Button icon={Share2} size="sm" onClick={share}>
									{t('导出与分享')}
								</Button>
								<Button
									icon={FolderOpen}
									size="sm"
									onClick={async () => {
										try {
											show((await reveal(book.project?.directory ?? '')) ?? '')
										} catch {
											toast(t('无法打开文件夹'))
										}
									}}
								>
									{t('在文件夹中显示')}
								</Button>
								<Button size="sm" variant="ghost" onClick={() => manage(true)}>
									{t('移入回收站')}
								</Button>
							</>
						)}
						<Button size="sm" variant="ghost" onClick={() => manage(false)}>
							{'version' in book ? t('卸载') : t('移除工程')}
						</Button>
					</div>
					{directory && <p>{directory}</p>}
					{data?.chapters.map((ch) => (
						<div className={s.lineup} key={ch.chapterId}>
							<span>{ch.title}</span>
							{ch.playable ? (
								<Button
									variant="ghost"
									size="sm"
									icon={Play}
									onClick={() => play(ch.chapterId)}
								>
									{t('游玩')}
								</Button>
							) : (
								<span>{t('未发布')}</span>
							)}
						</div>
					))}
				</div>
			)}
		</Card>
	)
}
