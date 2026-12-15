import type { DraftContent } from '@novelive/creator/contract'
import {
	Check,
	Columns2,
	ListChecks,
	MessageCircle,
	PlayCircle,
	Plus,
	Sparkles,
	Undo2,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { humanizeError } from '../../format/errors'
import {
	Button,
	ChapterNav,
	Checkbox,
	Dialog,
	ErrorNotice,
	IconButton,
	Pane,
	ReadingColumn,
	Skeleton,
	SortableDragHandle,
	SortableList,
	StatusWord,
	TextInput,
	useToast,
	WorkbenchPage,
} from '../../kit'
import type { LibrarySelection } from '../library'
import { useSessions } from '../sessions'
import {
	call,
	chapterKey,
	directory,
	type Position,
	resolved,
	type Series,
} from '../source'
import { Apply, type Decision, type Review } from './Apply'
import {
	applied,
	clear,
	type Document,
	different,
	enqueue,
	keyFor,
	prepare,
	read,
	write,
} from './Drafts'
import {
	compile,
	content,
	joinLines,
	type Line,
	type Pending,
	pending,
	plain,
	type Scene,
	type SceneGroup,
	sceneCandidates,
	withSource,
} from './document'
import { PendingImages } from './PendingImages'
import { Preview } from './Preview'
import { Rewrite } from './Rewrite'
import { Rows } from './Rows'
import { SceneSource } from './SceneSource'
import s from './Script.module.css'

export function Script({
	selectedWork,
	back,
}: {
	selectedWork?: LibrarySelection
	back: () => void
}) {
	const go = useNavigate()
	const fromPlayer = useLocation().state?.fromPlayer
	if (!selectedWork || selectedWork.imported) return <Navigate to="/" replace />
	return (
		<Book
			key={selectedWork.workId}
			workId={selectedWork.workId}
			back={fromPlayer ? () => go(-1) : back}
		/>
	)
}
function Book({ workId, back }: { workId: string; back: () => void }) {
	const { t } = useTranslation('script')
	const target = useLocation().state?.position?.chapterId
	const [series, setSeries] = useState<Series>()
	const [at, choose] = useState<Position>()
	const [error, setError] = useState<string>()
	useEffect(() => {
		let live = true
		call('crew.series', { workId }).then(
			(book) => {
				if (!live) return
				setSeries(book)
				const chapters =
					book.volumes.flatMap((v) => v.works).find((w) => w.workId === workId)
						?.chapters ?? []
				const first =
					chapters.find((c) => c.chapterId === target) ??
					chapters.find((c) => c.published) ??
					chapters[0]
				if (first) choose({ workId, chapterId: first.chapterId })
			},
			(reason) => {
				if (live) setError(humanizeError(reason).message)
			},
		)
		return () => {
			live = false
		}
	}, [workId, target])
	return series && at ? (
		<Chapter
			key={chapterKey(at)}
			at={at}
			choose={choose}
			series={series}
			back={back}
		/>
	) : (
		<WorkbenchPage title={t('剧本')} onBack={back}>
			<Pane>
				{error ? (
					<ErrorNotice error={{ message: error }} />
				) : series ? (
					<p>{t('还没有章节，请先整理目录。')}</p>
				) : (
					<Skeleton />
				)}
			</Pane>
		</WorkbenchPage>
	)
}
type Place = {
	at: Position
	choose: (next: Position) => void
	series: Series
	back: () => void
}
function Chapter(props: Place) {
	const { t } = useTranslation('script')
	const { at, series, back, choose } = props
	const [doc, setDoc] = useState<Document>()
	const [version, refresh] = useState(0)
	const [error, setError] = useState<string>()
	const toast = useToast()
	const reload = () => {
		setError(undefined)
		setDoc(undefined)
		refresh((n) => n + 1)
	}
	useEffect(() => {
		let live = true
		let editorId: string | undefined
		const close = (id: string) =>
			void call('editor.close', { ...at, editorId: id }).catch((reason) =>
				toast(humanizeError(reason).message),
			)
		const timer = setTimeout(
			() => {
				void read(at).then(
					(result) => {
						editorId = result.editor.editorId
						if (live) setDoc(result)
						else close(editorId)
					},
					(reason) => {
						if (live) setError(humanizeError(reason).message)
					},
				)
			},
			version ? 1 : 0,
		)
		return () => {
			clearTimeout(timer)
			live = false
			if (editorId) close(editorId)
		}
	}, [at, toast, version])
	if (doc) return <Page {...props} doc={doc} reload={reload} />
	return (
		<WorkbenchPage title={t('剧本')} onBack={back}>
			<Nav series={series} at={at} choose={choose} />
			<Pane>
				{error ? (
					<div className={s.stack}>
						<ErrorNotice error={{ message: error }} />
						<div className={s.tools}>
							<Button onClick={reload}>{t('重试')}</Button>
							<Button onClick={back}>{t('返回制作台')}</Button>
						</div>
					</div>
				) : (
					<Skeleton />
				)}
			</Pane>
		</WorkbenchPage>
	)
}
function Nav({
	at,
	choose,
	series,
	scenes,
	active,
	jump,
	reorder,
	add,
}: {
	at: Position
	choose: Place['choose']
	series: Series
	scenes?: Scene[]
	active?: Scene
	jump?: (s: Scene) => void
	reorder?: (scenes: Scene[]) => void
	add?: () => void
}) {
	const { t } = useTranslation('script')
	const volumes = directory(series).map((v) => ({
		...v,
		chapters: v.chapters.map((ch) => ({
			...ch,
			status: ch.published ? t('已发布') : t('待制作'),
			statusTone: ch.published ? ('success' as const) : ('neutral' as const),
		})),
	}))
	return (
		<Pane width={280} padding="compact" scroll={false}>
			<ChapterNav
				volumes={volumes}
				activeChapterId={chapterKey(at)}
				onSelectChapter={(id) => {
					const c = volumes
						.flatMap((v) => v.chapters)
						.find((ch) => ch.chapterId === id)
					if (c && id !== chapterKey(at))
						choose({ workId: c.workId, chapterId: c.original })
				}}
				renderDetail={() =>
					scenes && (
						<div className={s.nav}>
							<SortableList
								items={scenes}
								getId={(item) => item.sceneId}
								onReorder={(next) => reorder?.(next)}
								renderItem={(scene, { index, handleProps }) => (
									<div className={s.tools} data-current={scene === active}>
										<SortableDragHandle
											{...handleProps}
											label={t('拖动场次')}
										/>
										<Button
											size="sm"
											variant="ghost"
											className={s.navScene}
											onClick={() => jump?.(scene)}
										>
											{t('第 {{n}} 场', { n: index + 1 })} · {scene.title}
										</Button>
									</div>
								)}
							/>
							{active && (
								<Button size="sm" icon={Plus} variant="ghost" onClick={add}>
									{t('新增场次')}
								</Button>
							)}
						</div>
					)
				}
			/>
		</Pane>
	)
}
type Conflict = { revision: number; current: Scene[] }
function Page({
	at,
	choose,
	series,
	back,
	doc,
	reload,
}: Place & { doc: Document; reload: () => void }) {
	const { t } = useTranslation('script')
	const { editor, key, initial, base } = doc
	const { workId, chapterId } = at
	const { open, active: session } = useSessions()
	const toast = useToast()
	const [scenes, setScenes] = useState(initial)
	const [stack, setStack] = useState<Scene[][]>([])
	const [error, setError] = useState<string>()
	const [state, status] = useState<'saving' | 'saved' | 'failed'>('saved')
	const target = useLocation().state?.position
	const arrival = target?.chapterId === chapterId ? target : undefined
	const [sceneId, current] = useState<string>(
		arrival?.sceneId ?? initial[0]?.sceneId,
	)
	const [lineId, focus] = useState<string | undefined>(arrival?.sentenceId)
	const [busy, wait] = useState(false)
	const [split, toggle] = useState(false)
	const [preview, play] = useState(false)
	const [review, showReview] = useState<Review>()
	const [conflict, compare] = useState<Conflict>()
	const [rewrite, showRewrite] = useState<Scene>()
	const [initialPick, setInitialPick] = useState<string>()
	const [items, setItems] = useState<Pending[]>([])
	const [list, showList] = useState(false)
	const [groups, setGroups] = useState<SceneGroup[]>([])
	const [markName, setMarkName] = useState('')
	const [markCss, setMarkCss] = useState('')
	const [markPerChar, setMarkPerChar] = useState(false)
	const ticket = useRef(0)
	const refs = useRef(new Map<string, HTMLElement>())
	useEffect(() => {
		if (arrival?.sceneId)
			refs.current.get(arrival.sceneId)?.scrollIntoView({ block: 'start' })
	}, [arrival?.sceneId])
	const active = scenes.find((scene) => scene.sceneId === sceneId) ?? scenes[0]
	const dirty = different(content(base, scenes))
	const fail = useCallback(
		(cause: unknown) => setError(humanizeError(cause).message),
		[],
	)
	useEffect(() => {
		let live = true
		void pending(at).then((rows) => {
			if (live) setItems(rows)
		}, fail)
		return () => {
			live = false
		}
	}, [at, fail])
	function save(next: Scene[]) {
		setScenes(next)
		setError(undefined)
		status('saving')
		const n = ++ticket.current
		enqueue(
			at,
			async () => {
				await write(at, key, base, content(base, next))
				if (n === ticket.current) status('saved')
			},
			(reason) => {
				if (n === ticket.current) {
					status('failed')
					fail(reason)
					toast(humanizeError(reason).message)
				}
			},
		)
	}
	function update(next: Scene[]) {
		setStack((old) => [...old, scenes])
		save(next)
	}
	function undo() {
		const prev = stack.at(-1)
		if (prev) {
			setStack(stack.slice(0, -1))
			save(prev)
		}
	}
	useEffect(() => {
		function keydown(event: KeyboardEvent) {
			if (
				session ||
				refs.current.get(active?.sceneId)?.closest('[hidden]') ||
				document.querySelector('[aria-modal="true"]')
			)
				return
			if (event.key === 'Escape' && (preview || review || split)) {
				event.preventDefault()
				if (review) showReview(undefined)
				else if (preview) play(false)
				else toggle(false)
			}
			if (
				!busy &&
				!review &&
				!preview &&
				(event.ctrlKey || event.metaKey) &&
				event.key.toLowerCase() === 'z'
			) {
				event.preventDefault()
				undo()
			}
		}
		window.addEventListener('keydown', keydown, true)
		return () => window.removeEventListener('keydown', keydown, true)
	})
	function run(task: () => Promise<void>) {
		if (busy) return
		wait(true)
		setError(undefined)
		void task()
			.catch(fail)
			.finally(() => wait(false))
	}
	function jump(scene: Scene) {
		current(scene.sceneId)
		focus(undefined)
		refs.current.get(scene.sceneId)?.scrollIntoView({ block: 'start' })
	}
	function discuss(
		scene: Scene,
		quotes?: DraftContent['citations'],
		ask = false,
	) {
		open({
			workId,
			role: ask ? 'producer' : 'writer',
			anchorKind: ask ? 'work' : 'chapter',
			anchorId: ask ? workId : chapterId,
			page: { workId, view: 'script', chapterId },
			focus: {
				kind: 'scene',
				id: scene.sceneId,
				sceneId: scene.sceneId,
				chapterId,
				label: scene.title,
			},
			citations: quotes,
		})
	}
	async function quote(id: string) {
		const citation = editor.chapter.paragraphs.find(
			(p) => p.id === id,
		)?.citation
		if (!citation) {
			setError(t('原文定位不可用，请重新打开本章。'))
			return
		}
		const result = await resolved(workId, citation)
		discuss(active, [
			{
				label: result.label,
				excerpt: result.highlights.map((h) => h.excerpt).join('\n'),
				citation,
			},
		])
	}
	function ask(
		scene: Scene,
		lines: Line[],
		quote: boolean,
		range?: { from: number; to: number },
	) {
		discuss(
			scene,
			lines.flatMap((line) => {
				const startOffset = range?.from ?? 0,
					endOffset = range?.to ?? line.body.length
				const excerpt = plain(line.body.slice(startOffset, endOffset))
				return excerpt
					? [
							{
								label: scene.title,
								excerpt,
								startOffset,
								endOffset,
								target: {
									kind: 'sentence',
									chapterId,
									sceneId: scene.sceneId,
									id: line.id,
									revision: key.baseRevision,
								},
							},
						]
					: []
			}),
			!quote,
		)
	}
	async function check() {
		const invalid = scenes.find(
			(scene) =>
				!scene.lines.length ||
				scene.lines.some((l) => l.kind !== 'wait' && !l.body.trim()),
		)
		if (invalid) {
			jump(invalid)
			setError(t('请先补全空白台词，或删除空行。'))
			return
		}
		try {
			compile(editor, scenes)
		} catch (reason) {
			setError(
				t('剧本无法编译，请核对原段、文字标记和演出。') +
					' ' +
					humanizeError(reason).message,
			)
			return
		}
		const result = await prepare(at, doc, scenes)
		if (result.conflict) compare(result.conflict)
		else if (result.review) showReview(result.review)
		else toast(t('没有差异，不会派发任务。'))
	}
	async function confirm(choice?: Decision) {
		if (!review) return
		const receipt = await call('editor.applyDraft', {
			workId,
			draftId: review.draftId,
			impactRef: review.impact.impactRef,
			choice,
		})
		if (!receipt.writes.length) {
			setError(t('没有差异，不会派发任务。'))
			return
		}
		applied(at)
		const publication = (
			await call('production.playerStatus', { workId })
		).chapters.find((c) => c.chapterId === chapterId)?.publication
		toast(
			publication?.chapterRevision === receipt.writes[0].revision &&
				publication?.playable
				? t('修改已应用，播放器已更新。')
				: t('修改已应用，等待可玩内容就绪。'),
		)
		reload()
	}
	async function adopt(pick: NonNullable<DraftContent['rewrite']>) {
		const { draft } = await call('crew.draft.put', {
			...key,
			partId: pick.itemId,
			content: { rewrite: pick },
		})
		const impact = await call('editor.previewImpact', {
			workId,
			draftId: draft.draftId,
		})
		showRewrite(undefined)
		showReview({ impact, draftId: draft.draftId })
	}
	function start(scene: Scene, pendingId?: string) {
		setInitialPick(pendingId)
		if (dirty) {
			setError(t('请先应用当前修改，再按正式稿改写。'))
			return
		}
		current(scene.sceneId)
		showList(false)
		showRewrite(scene)
	}
	const aside = {
		editor,
		scenes,
		scene: active,
		split,
		toggle: () => toggle(!split),
		update,
		rewrite: start,
		quote: (id: string) => run(() => quote(id)),
	}
	if (review)
		return (
			<Apply
				editor={editor}
				scenes={scenes}
				review={review}
				applying={busy}
				error={error}
				confirm={(choice) => run(() => confirm(choice))}
				back={() => {
					showReview(undefined)
					setError(undefined)
				}}
			/>
		)
	return (
		<WorkbenchPage
			title={t('剧本')}
			context={editor.chapter.title}
			onBack={back}
			testId="script"
			actions={
				<div className={s.actions}>
					<Button
						size="sm"
						variant="ghost"
						icon={PlayCircle}
						disabled={!active || preview}
						onClick={() => play(true)}
					>
						{t('预览')}
					</Button>
					<Button
						size="sm"
						variant={split ? 'secondary' : 'ghost'}
						icon={Columns2}
						disabled={!active}
						onClick={() => toggle(!split)}
					>
						{t('原文对照')}
					</Button>
					<Button
						size="sm"
						variant="ghost"
						icon={ListChecks}
						onClick={() =>
							run(async () => {
								setItems(await pending(at))
								setGroups(await sceneCandidates(at))
								showList(true)
							})
						}
					>
						{t('待选结果')}
						{items.length + editor.chapter.markSuggestions.length
							? ` · ${items.length + editor.chapter.markSuggestions.length}`
							: ''}
					</Button>
					<StatusWord tone={state === 'failed' ? 'danger' : 'neutral'}>
						{state === 'failed'
							? t('暂存失败')
							: state === 'saving'
								? t('暂存中')
								: t('已暂存')}
					</StatusWord>
					<IconButton
						icon={Undo2}
						size="sm"
						disabled={!stack.length || busy || preview}
						label={t('撤销')}
						onClick={undo}
					/>
					<Button
						size="sm"
						icon={Check}
						variant="primary"
						disabled={!dirty || preview || state === 'saving'}
						loading={busy}
						onClick={() => run(check)}
					>
						{t('应用修改')}
					</Button>
				</div>
			}
		>
			<Nav
				at={at}
				choose={choose}
				series={series}
				active={active}
				scenes={scenes}
				jump={jump}
				reorder={(next) =>
					update(
						next.map((item, index) =>
							withSource(item, scenes[index].sourceIds),
						),
					)
				}
				add={() => {
					toggle(true)
					if (active.sourceIds.length < 2)
						setError(t('本场只有一段，请先调整相邻场次的分界。'))
				}}
			/>
			<Pane
				viewportTestId="script-viewport"
				collapsedAside={!split && active && <SceneSource {...aside} compact />}
			>
				<ReadingColumn width={820}>
					{error && <ErrorNotice error={{ message: error }} />}
					{!active && (
						<div className={s.stack}>
							<p>{t('本章还没有剧本。请先在制作台完成编剧。')}</p>
							<Button onClick={back}>{t('返回制作台')}</Button>
						</div>
					)}
					<div inert={busy}>
						{scenes.map((scene, index) => (
							<section
								key={scene.sceneId}
								className={s.block}
								ref={(el) => {
									if (el) refs.current.set(scene.sceneId, el)
									else refs.current.delete(scene.sceneId)
								}}
								data-testid="scene"
							>
								<div className={s.tools}>
									<h2 className={s.title}>
										{t('第 {{n}} 场', { n: index + 1 })} · {scene.title}
									</h2>
									<Button
										size="sm"
										icon={Sparkles}
										variant="ghost"
										onClick={() => start(scene)}
									>
										{t('改写本场')}
									</Button>
									<Button
										size="sm"
										icon={MessageCircle}
										variant="ghost"
										onClick={() => discuss(scene)}
									>
										{t('讨论这一场')}
									</Button>
								</div>
								{preview && active === scene ? (
									<Preview
										editor={editor}
										scenes={scenes}
										scene={scene}
										lineId={lineId}
										stop={() => play(false)}
									/>
								) : (
									<Rows
										editor={editor}
										scene={scene}
										scenes={scenes}
										focus={(line) => {
											current(scene.sceneId)
											focus(line?.id)
										}}
										change={(lines) => {
											current(scene.sceneId)
											update(
												scenes.map((item) =>
													item === scene ? { ...item, lines } : item,
												),
											)
										}}
										moveTo={(picked, target) =>
											update(
												scenes.map((item) =>
													item === scene
														? {
																...item,
																lines: item.lines.filter(
																	(l) => !picked.includes(l),
																),
															}
														: item === target
															? {
																	...item,
																	lines: joinLines(item.lines, picked),
																}
															: item,
												),
											)
										}
										talk={(rows, quote, range) =>
											ask(scene, rows, quote, range)
										}
									/>
								)}
							</section>
						))}
					</div>
				</ReadingColumn>
			</Pane>
			{active && <SceneSource {...aside} />}
			{rewrite && (
				<Rewrite
					editor={editor}
					scene={rewrite}
					initialPick={initialPick}
					items={items}
					replace={setItems}
					close={() => showRewrite(undefined)}
					adopt={adopt}
				/>
			)}
			<Dialog
				open={list}
				title={t('待选结果')}
				onClose={() => showList(false)}
				size={
					groups.length || items.some((item) => item.kind === 'candidates')
						? 'wide'
						: 'input'
				}
			>
				<div className={s.stack}>
					{error && <ErrorNotice error={{ message: error }} />}
					{!groups.length &&
						!items.length &&
						!editor.chapter.markSuggestions.length && (
							<p>{t('暂无待选结果。从场次标题旁开始改写。')}</p>
						)}
					{groups.map((group) => (
						<PendingImages
							item={group}
							label={[
								scenes.find((s) => s.sceneId === group.sceneId)?.title,
								editor.speakerNames[group.assetId.split('/')[0]] ?? t('背景'),
							]
								.filter(Boolean)
								.join(' · ')}
							key={group.groupId + group.assetId}
							workId={workId}
							done={() => {
								showList(false)
								reload()
							}}
						/>
					))}
					{items.map((item) =>
						item.kind === 'candidates' ? (
							<PendingImages
								item={item}
								label={
									editor.speakerNames[item.assetId.split('/')[0]] ?? t('背景')
								}
								workId={workId}
								key={item.pendingId}
								done={() => {
									showList(false)
									reload()
								}}
							/>
						) : (
							<Button
								key={item.pendingId}
								onClick={() => {
									const scene = scenes.find((s) => s.sceneId === item.sceneId)
									if (scene) start(scene, item.pendingId)
								}}
							>
								{item.instruction}
							</Button>
						),
					)}
					{editor.chapter.markSuggestions.map((mark) => (
						<div
							key={mark.id}
							className={s.tools}
							data-testid="mark-suggestion"
						>
							<strong>
								{t('标记提案')} · {mark.name}
							</strong>
							<span className={s.muted}>
								{mark.perChar ? t('逐字生效') : t('整段生效')}
							</span>
							{(['accept', 'reject'] as const).map((decision) => (
								<Button
									key={decision}
									disabled={busy}
									onClick={() => {
										run(async () => {
											await call('editor.resolveMark', {
												...at,
												editorId: editor.editorId,
												expectedRevision: editor.chapter.revision,
												suggestionId: mark.id,
												decision,
											})
											showList(false)
											reload()
										})
									}}
								>
									{decision === 'accept' ? t('采用') : t('拒绝')}
								</Button>
							))}
						</div>
					))}
					<div className={s.stack} data-testid="propose-mark">
						<h3>{t('新建标记提案')}</h3>
						<div className={s.tools}>
							<TextInput
								className={s.detailField}
								value={markName}
								onChange={setMarkName}
								aria-label={t('标记名')}
								placeholder={t('标记名')}
							/>
							<TextInput
								className={s.detailField}
								value={markCss}
								onChange={setMarkCss}
								aria-label={t('标记样式')}
								placeholder={t('标记样式')}
							/>
							<Checkbox
								checked={markPerChar}
								onChange={setMarkPerChar}
								label={t('逐字生效')}
							/>
							<Button
								size="sm"
								disabled={
									busy ||
									!/^[a-z][a-z0-9_-]*$/.test(markName.trim()) ||
									!markCss.trim()
								}
								onClick={() =>
									run(async () => {
										await call('editor.proposeMarks', {
											...at,
											marks: [
												{
													name: markName.trim(),
													css: markCss.trim(),
													perChar: markPerChar,
												},
											],
										})
										setMarkName('')
										setMarkCss('')
										setMarkPerChar(false)
										showList(false)
										reload()
									})
								}
							>
								{t('提交标记提案')}
							</Button>
						</div>
					</div>
				</div>
			</Dialog>
			<Dialog
				open={!!conflict}
				title={t('正式稿已变化')}
				onClose={() => compare(undefined)}
				size="wide"
			>
				{conflict && (
					<div className={s.stack}>
						{[
							[t('本次基准'), base],
							[t('现稿'), conflict.current],
							[t('草稿'), scenes],
						].map(([label, rows]) => (
							<div className={s.block} key={String(label)}>
								<h3>{String(label)}</h3>
								{(rows as Scene[]).map((row) => (
									<p key={row.sceneId}>
										{row.title} ·{' '}
										{row.lines.map((l) => plain(l.body)).join(' ')}
									</p>
								))}
							</div>
						))}
						<div className={s.tools}>
							<Button
								onClick={() =>
									run(async () => {
										await clear(at, key)
										reload()
									})
								}
							>
								{t('改用现稿')}
							</Button>
							<Button
								variant="primary"
								onClick={() =>
									run(async () => {
										const target = keyFor(at, conflict.revision)
										await write(
											at,
											target,
											conflict.current,
											content(conflict.current, scenes),
										)
										if (target.baseRevision !== key.baseRevision)
											await call('crew.draft.discard', key)
										reload()
									})
								}
							>
								{t('以现稿为基准保留草稿')}
							</Button>
						</div>
					</div>
				)}
			</Dialog>
		</WorkbenchPage>
	)
}
