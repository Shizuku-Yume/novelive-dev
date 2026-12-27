import type {
	DirectionGroup,
	DirectionOp,
	DirectionProposal,
} from '@novelive/creator/contract'
import type { StageSnapshot } from '@novelive/format/playback'
import { MessageCircle, Play } from 'lucide-react'
import { type RefObject, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { humanizeError } from '../../format/errors'
import {
	Button,
	Checkbox,
	Collapse,
	ErrorNotice,
	Pane,
	SectionLabel,
	SegmentedTabs,
	Select,
	Textarea,
} from '../../kit'
import { stageCaptureRect } from '../playback'
import s from './Direction.module.css'
import { useDirectionLabels } from './DirectionLabels'
import {
	type Editor,
	encode,
	type Line,
	plain,
	readScene,
	type Scene,
} from './document'
import type { Replay } from './Preview'
import { Screening } from './Screening'
import { StageEdit } from './StageEdit'

export type DirectionSelection = {
	sceneId: string
	fromLineId: string
	toLineId: string
	instruction?: string
	target?: string
}
type Props = {
	editor: Editor
	workId: string
	scenes: Scene[]
	scene: Scene
	lineId?: string
	selection?: DirectionSelection
	chapterScope: boolean
	onProposing: (proposing: boolean) => void
	stageHost: RefObject<HTMLDivElement | null>
	snapshot?: StageSnapshot
	replay?: Replay
	onPlay: (request?: Replay) => void
	onSelect: (
		sceneId: string,
		fromLineId: string,
		toLineId?: string,
		instruction?: string,
	) => void
	baseRevision: number
	stale: boolean
	busy: boolean
	update: (next: Scene[]) => void
	discuss: (
		scene: Scene,
		lines: Line[],
		context: string,
		frame?: string,
	) => void
}
type Review = {
	proposal: DirectionProposal
	selected: DirectionGroup[]
	scene: Scene
	lines: Line[]
	changed: Scene[]
	instruction?: string
}

// 停顿可以移走或移除，文字不会。两版都从原位置之后的同一句起播，
// 由播放器带上该版本紧邻的停顿。场尾没有下一句时，从上一句起播。
function playbackAnchor(scene: Scene, first: Line) {
	if (first.kind !== 'wait') return first
	const start = scene.lines.indexOf(first)
	return (
		scene.lines.find((line, i) => i > start && line.kind !== 'wait') ??
		scene.lines.findLast((line) => line.kind !== 'wait')
	)
}

function adoptedRange(review: Review, after: Scene) {
	const { scene, lines } = review
	const first = lines[0]
	// 不再用已移动的停顿界定选段，否则会漏掉原来紧随它的台词。
	const samePlace = (line: Line) => {
		if (line.kind !== 'wait') return true
		const moved = after.lines.find((item) => item.id === line.id)
		return (
			moved &&
			playbackAnchor(after, moved)?.id === playbackAnchor(scene, line)?.id
		)
	}
	const from = lines.find(samePlace) ?? playbackAnchor(scene, first)
	const through = lines.findLast(samePlace) ?? from
	return { from: from?.id, through: through?.id }
}

export function Direction({
	editor,
	workId,
	scenes,
	scene,
	lineId,
	selection,
	chapterScope,
	onProposing,
	stageHost,
	snapshot,
	replay,
	onPlay,
	onSelect,
	baseRevision,
	stale,
	busy,
	update,
	discuss,
}: Props) {
	const { t } = useTranslation('script')
	const labels = useDirectionLabels(workId, editor)
	const [tab, setTab] = useState(chapterScope ? 'check' : 'edit')
	const [instruction, setInstruction] = useState('')
	const [review, setReview] = useState<Review>()
	const [reason, explain] = useState(false)
	const [error, report] = useState<string>()
	const [working, wait] = useState(false)
	const cancel = useRef<() => void>(undefined)
	const previous = useRef(scenes)
	const panel = useRef<HTMLDivElement>(null)
	const chapterId = editor.chapter.chapterId
	const range = selection?.sceneId === scene.sceneId ? selection : undefined
	const start = Math.max(
		0,
		scene.lines.findIndex((l) => l.id === (range?.fromLineId ?? lineId)),
	)
	const stop = Math.max(
		start,
		scene.lines.findIndex((l) => l.id === range?.toLineId),
	)
	const lines = scene.lines.slice(start, stop + 1)
	const first = lines[0]
	const end = lines.at(-1)
	const active = review?.scene ?? scene
	const part = review?.lines ?? lines
	const lineName = (line: Line) =>
		t('第 {{n}} 行', { n: active.lines.indexOf(line) + 1 })
	const span = part.length
		? [lineName(part[0]), part.length > 1 && lineName(part[part.length - 1])]
				.filter(Boolean)
				.join(' – ')
		: ''
	const changedDraft = t('要求、选段或草稿已变化，请重新预览。')
	const previousScope = useRef({
		sceneId: scene.sceneId,
		first: first?.id,
		end: end?.id,
		instruction,
	})
	const changedChapter = t('正式稿已变化，请重新打开本章再调整演出。')
	const proposing = !!review || working
	useLayoutEffect(() => {
		onProposing(proposing)
	}, [onProposing, proposing])
	useLayoutEffect(
		() => () => {
			cancel.current?.()
			cancel.current = undefined
			onProposing(false)
		},
		[onProposing],
	)
	useLayoutEffect(() => {
		const prior = previousScope.current
		const changed =
			prior.sceneId !== scene.sceneId ||
			prior.first !== first?.id ||
			prior.end !== end?.id ||
			prior.instruction !== instruction
		if (!stale && !changed && previous.current === scenes) return
		previousScope.current = {
			sceneId: scene.sceneId,
			first: first?.id,
			end: end?.id,
			instruction,
		}
		previous.current = scenes
		if (review || cancel.current) {
			cancel.current?.()
			cancel.current = undefined
			wait(false)
			setReview(undefined)
			report(stale ? changedChapter : changedDraft)
			onPlay()
		}
	}, [
		scenes,
		scene.sceneId,
		first?.id,
		end?.id,
		instruction,
		stale,
		review,
		changedChapter,
		changedDraft,
		onPlay,
	])
	useLayoutEffect(() => {
		if (!selection) return
		if (selection.instruction !== undefined)
			setInstruction(selection.instruction)
		if (
			selection.target !== undefined ||
			selection.instruction !== undefined ||
			selection.fromLineId !== selection.toLineId
		)
			setTab('edit')
	}, [selection])
	useLayoutEffect(() => {
		if (error || review || working)
			panel.current?.scrollIntoView({ block: 'start' })
	}, [error, review, working])
	function clear() {
		cancel.current?.()
		cancel.current = undefined
		wait(false)
		setReview(undefined)
		report(undefined)
		onPlay()
		explain(false)
	}
	function request(scene: Scene, lines: Line[]) {
		return {
			workId,
			chapterId,
			baseRevision,
			scenes: scenes.map(encode),
			sceneId: scene.sceneId,
			fromLineId: lines[0].id,
			toLineId: lines[lines.length - 1].id,
		}
	}
	function run<T>(
		job: { promise: Promise<T>; cancel: () => void },
		done: (value: T) => void,
	) {
		const abort = () => job.cancel()
		cancel.current = abort
		wait(true)
		report(undefined)
		onPlay()
		function finish() {
			if (cancel.current !== abort) return false
			cancel.current = undefined
			wait(false)
			return true
		}
		void job.promise.then(
			(value) => {
				if (finish()) done(value)
			},
			(cause) => {
				if (finish()) report(humanizeError(cause).message)
			},
		)
	}
	function play(source: Scene[], section: Scene, segment: Line[]) {
		const anchor = playbackAnchor(section, segment[0])
		if (!anchor) return
		const after = section.lines
			.slice(section.lines.indexOf(segment[segment.length - 1]) + 1)
			.find((l) => l.kind !== 'wait')
		const following = after ? section : scenes[scenes.indexOf(section) + 1]
		const through =
			after ??
			following?.lines.find((l) => l.kind !== 'wait') ??
			segment.findLast((l) => l.kind !== 'wait')
		onPlay({
			scenes: source,
			sceneId: section.sceneId,
			lineId: anchor.id,
			through: through
				? { sceneId: following?.sceneId ?? section.sceneId, lineId: through.id }
				: undefined,
		})
	}
	function propose(manual?: DirectionOp) {
		const text = manual ? undefined : instruction.trim()
		const job = window.novelive.call('direction.propose', {
			...request(scene, lines),
			...(manual ? { manual: [manual] } : { instruction: text }),
		})
		run(job, (proposal) => {
			const changed = proposal.scenes.map(readScene)
			setReview({
				proposal,
				selected: proposal.groups,
				scene,
				lines,
				changed,
				instruction: text,
			})
			explain(false)
			if (proposal.groups.length) play(changed, scene, lines)
		})
	}
	function recalculate(
		review: Review,
		groups: DirectionGroup[],
		adopt = false,
	) {
		if (!groups.length) {
			onPlay()
			setReview({ ...review, selected: groups, changed: scenes })
			report(undefined)
			return
		}
		const job = window.novelive.call('direction.preview', {
			...request(review.scene, review.lines),
			basis: review.proposal.basis,
			groups,
		})
		run(job, (result) => {
			const changed = result.scenes.map(readScene)
			if (adopt) {
				setReview(undefined)
				update(changed)
				const after = changed[scenes.indexOf(review.scene)]
				const { from, through } = adoptedRange(review, after)
				if (from) onSelect(after.sceneId, from, through)
				return
			}
			setReview({ ...review, selected: groups, changed })
			play(changed, review.scene, review.lines)
		})
	}
	function difference(group: DirectionGroup) {
		return group.changes.map(({ lineId, before, after }) => {
			const index = active.lines.findIndex((line) => line.id === lineId)
			const name = index < 0 ? t('衔接') : t('第 {{n}} 行', { n: index + 1 })
			// 一句上可以同时有布景、登场和表情。只展示这一组实际替换的部分。
			let left = 0,
				right = 0
			const common = Math.min(before.length, after.length)
			while (left < common && before[left] === after[left]) left++
			while (
				left + right < common &&
				before.at(-1 - right) === after.at(-1 - right)
			)
				right++
			const cues = (lines: string[]) =>
				lines
					.slice(left, lines.length - right)
					.map(labels.cue)
					.join(' · ')
			const previous = cues(before)
			const next = cues(after)
			return `${name} · ${previous ? previous + ' → ' : '+ '}${next || t('移除')}`
		})
	}
	async function handoff() {
		const before = active.lines[active.lines.indexOf(part[0]) - 1]
		const after = active.lines[active.lines.indexOf(part[part.length - 1]) + 1]
		const context = [
			span,
			before && t('前一句：{{text}}', { text: plain(before.body) }),
			after && t('后一句：{{text}}', { text: plain(after.body) }),
			review?.instruction ?? instruction,
			review?.proposal.reason,
			...(review?.selected.flatMap((g) => [g.reason, ...difference(g)]) ?? []),
			...(review?.proposal.needArt ?? []),
		]
			.filter(Boolean)
			.join(' · ')
		const surface = stageHost.current
		let frame: string | undefined
		if (surface?.checkVisibility() && surface.querySelector('canvas')) {
			const rect = stageCaptureRect(surface.getBoundingClientRect(), {
				width: window.innerWidth,
				height: window.innerHeight,
			})
			if (rect.width && rect.height && window.novelive.host.captureStage) {
				surface.dataset.capturing = 'true'
				try {
					await new Promise(requestAnimationFrame)
					if (surface.isConnected)
						frame = await window.novelive.host.captureStage(rect)
				} catch (cause) {
					report(humanizeError(cause).message)
				} finally {
					delete surface.dataset.capturing
				}
			}
		}
		if (surface?.isConnected) discuss(active, part, context, frame)
	}
	const playAction = (source: Scene[], label: string) => (
		<Button
			size="sm"
			icon={Play}
			aria-pressed={replay?.scenes === source}
			variant={replay?.scenes === source ? 'secondary' : 'ghost'}
			disabled={working}
			onClick={() => play(source, active, part)}
		>
			{label}
		</Button>
	)
	const changed = review && review.selected.length > 0
	const stage =
		snapshot?.position.sceneId === scene.sceneId &&
		(snapshot.position.sentenceId === first?.id || first?.kind === 'wait')
			? snapshot.stage
			: undefined
	return (
		<Pane width={300} padding="compact" testId="direction-inspector">
			<div ref={panel} className={s.stack}>
				<SegmentedTabs
					fullWidth
					ariaLabel={t('演出')}
					items={[
						{ value: 'edit', label: t('本句') },
						{ value: 'check', label: t('检查'), disabled: !!review || working },
					]}
					value={tab}
					onChange={(value) => {
						onPlay()
						setTab(value)
					}}
				/>
				{tab === 'check' ? (
					<Screening
						editor={editor}
						scenes={scenes}
						sceneId={scene.sceneId}
						lineId={lineId}
						stageHost={stageHost}
						chapterScope={chapterScope}
						assetName={labels.asset}
						replay={replay}
						busy={busy}
						stale={stale}
						update={update}
						onStop={() => onPlay()}
						onSelect={onSelect}
						onPlay={(sceneId, lineId, through, source = scenes) => {
							onSelect(sceneId, lineId)
							onPlay({ sceneId, lineId, scenes: source, through })
						}}
						onEdit={(sceneId, from, through, instruction) => {
							onSelect(sceneId, from, through, instruction)
							setTab('edit')
						}}
					/>
				) : (
					<>
						{(stale || error) && (
							<ErrorNotice
								error={{ message: stale ? changedChapter : (error ?? '') }}
							/>
						)}
						{working && (
							<div className={s.cueActions}>
								<span className="ink-shimmer">{t('正在准备演出')}</span>
								<Button size="sm" onClick={clear}>
									{t('取消')}
								</Button>
							</div>
						)}
						{review ? (
							<div
								className={s.stack}
								data-testid="direction-review"
								inert={working || busy}
							>
								<SectionLabel>
									{active.title} · {span}
								</SectionLabel>
								{review.proposal.groups.length > 0 ? (
									<div className={s.cueActions}>
										{playAction(scenes, t('原版'))}
										{changed && playAction(review.changed, t('建议版'))}
									</div>
								) : (
									<span>{t('保留原演出')}</span>
								)}
								{review.proposal.groups.map((group, index) => {
									const impact =
										group.influence &&
										scenes.find((s) => s.sceneId === group.influence?.sceneId)
									const affected =
										impact?.lines.findIndex(
											(line) => line.id === group.influence?.lineId,
										) ?? -1
									return (
										<div key={JSON.stringify(group.ops)} className={s.group}>
											<Checkbox
												label={t('改动 {{n}}', { n: index + 1 })}
												checked={review.selected.includes(group)}
												onChange={(checked) =>
													recalculate(
														review,
														review.proposal.groups.filter((item) =>
															item === group
																? checked
																: review.selected.includes(item),
														),
													)
												}
											/>
											{difference(group).map((text) => (
												<span key={text}>{text}</span>
											))}
											{impact && affected >= 0 && (
												<Button
													size="sm"
													variant="ghost"
													onClick={() =>
														onPlay({
															sceneId: impact.sceneId,
															lineId: impact.lines[affected].id,
															scenes: review.changed,
														})
													}
												>
													{t('影响至 {{scene}} 第 {{n}} 行', {
														scene: impact.title,
														n: affected + 1,
													})}
												</Button>
											)}
										</div>
									)
								})}
								{review.proposal.needArt.length > 0 && (
									<div className={s.group}>
										<SectionLabel>{t('需要补图')}</SectionLabel>
										{review.proposal.needArt.join(' · ')}
									</div>
								)}
								<div className={s.cueActions}>
									<Button
										size="sm"
										variant="ghost"
										aria-expanded={reason}
										onClick={() => explain(!reason)}
									>
										{t('查看理由')}
									</Button>
									<Button
										size="sm"
										variant="ghost"
										icon={MessageCircle}
										onClick={handoff}
									>
										{t('和制片讨论')}
									</Button>
								</div>
								<Collapse open={reason}>
									<div className={s.group}>
										{review.proposal.reason}
										{review.proposal.groups.map((g, i) => (
											<span key={JSON.stringify(g.ops)}>
												{t('改动 {{n}}', { n: i + 1 })} · {g.reason}
											</span>
										))}
									</div>
								</Collapse>
								<div className={s.cueActions}>
									<Button size="sm" onClick={clear}>
										{t('取消')}
									</Button>
									<Button
										size="sm"
										disabled={!changed || stale}
										onClick={() => recalculate(review, review.selected, true)}
									>
										{t('采用到草稿')}
									</Button>
								</div>
							</div>
						) : first && end ? (
							<div className={s.stack} inert={busy || stale}>
								<div className={s.cueActions}>
									<SectionLabel>{span}</SectionLabel>
									{playAction(scenes, t('重播选段'))}
								</div>
								<div className={s.range}>
									{[true, false].map((from) => {
										const label = from ? t('起始行') : t('结束行')
										return (
											<label
												key={label}
												htmlFor={from ? 'direction-from' : 'direction-through'}
											>
												{label}
												<Select
													id={from ? 'direction-from' : 'direction-through'}
													aria-label={label}
													value={from ? first.id : end.id}
													options={scene.lines.map((line, index) => ({
														value: line.id,
														label:
															t('第 {{n}} 行', { n: index + 1 }) +
															' · ' +
															(line.kind === 'wait'
																? t('停顿')
																: plain(line.body).slice(0, 16)),
														disabled: !from && index < start,
													}))}
													onChange={(id) =>
														onSelect(
															scene.sceneId,
															from ? id : first.id,
															from
																? scene.lines.findIndex((l) => l.id === id) >
																	stop
																	? id
																	: end.id
																: id,
														)
													}
												/>
											</label>
										)
									})}
								</div>
								<div className={s.group}>
									<Textarea
										aria-label={t('给导演的要求')}
										placeholder={t('给导演的要求')}
										value={instruction}
										onChange={setInstruction}
										rows={2}
									/>
									<div className={s.cueActions}>
										<Button
											size="sm"
											disabled={working || !instruction.trim()}
											onClick={() => propose()}
										>
											{t('请导演提案')}
										</Button>
										<Button size="sm" variant="ghost" onClick={handoff}>
											{t('和制片讨论')}
										</Button>
									</div>
								</div>
								<div className={s.stack} inert={working}>
									<StageEdit
										key={[
											scene.sceneId,
											first.id,
											end.id,
											range?.target ?? '-',
										].join(':')}
										editor={editor}
										lines={scene.lines}
										selected={lines}
										stage={stage}
										initialTarget={range?.target}
										labels={labels}
										onPreview={propose}
									/>
								</div>
							</div>
						) : (
							<span>{t('请先补全空白台词，或删除空行。')}</span>
						)}
					</>
				)}
			</div>
		</Pane>
	)
}
