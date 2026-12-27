import type {
	CommandInput,
	CommandOutput,
	ScreeningFinding,
} from '@novelive/creator/contract'
import { Play } from 'lucide-react'
import {
	type RefObject,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { humanizeError } from '../../format/errors'
import {
	Button,
	Checkbox,
	Details,
	SectionLabel,
	SegmentedTabs,
	StageSurface,
	Tile,
} from '../../kit'
import { call } from '../source'
import { type Editor, encode, type Scene } from './document'
import type { Replay } from './Preview'
import s from './Screening.module.css'
import { type Frame, screeningFrames } from './screening-frames'
import { swapEntrance } from './screening-gaze'

type Props = {
	editor: Editor
	scenes: Scene[]
	sceneId: string
	lineId: string | undefined
	stageHost: RefObject<HTMLDivElement | null>
	chapterScope?: boolean
	assetName: (id: string) => string
	replay?: Replay
	busy: boolean
	stale: boolean
	update: (next: Scene[]) => void
	onStop: () => void
	onSelect: (sceneId: string, lineId: string) => void
	onPlay: (
		sceneId: string,
		lineId: string,
		through: { sceneId: string; lineId: string },
		source?: Scene[],
	) => void
	onEdit: (
		sceneId: string,
		fromLineId: string,
		throughLineId: string,
		instruction: string,
	) => void
}
type Result = CommandOutput<'screening.check'>
type Span = NonNullable<CommandInput<'screening.check'>['range']>

export function Screening(props: Props) {
	const { editor, scenes, sceneId, lineId, chapterScope } = props
	const { t } = useTranslation('script')
	const { workId, chapterId } = editor.chapter
	const storage = `novelive.screening.${workId}.${chapterId}`
	const [scope, setScope] = useState<'chapter' | 'scene'>(
		chapterScope ? 'chapter' : 'scene',
	)
	const [focus, setFocus] = useState(sceneId)
	const resumeKey = `${storage}.edit`
	const [range, setRange] = useState<Span | undefined>(() => {
		const saved = sessionStorage.getItem(resumeKey)
		if (!saved) return
		const span: Span = JSON.parse(saved)
		const lines = scenes.find((scene) => scene.sceneId === span.sceneId)?.lines
		return lines?.some((l) => l.id === span.from) &&
			lines.some((l) => l.id === span.through)
			? span
			: undefined
	})
	const [chosen, choose] = useState<string>()
	const [ignored, ignore] = useState<string[]>(() =>
		JSON.parse(localStorage.getItem(storage) ?? '[]'),
	)
	const [report, setReport] = useState<{
		editor: Editor
		scenes: Scene[]
		value?: Result
		error?: string
	}>()
	const current =
		report?.editor === editor && report.scenes === scenes ? report : undefined
	const refresh = () => {
		props.onStop()
		setReport(undefined)
		setRange(undefined)
		setFocus(sceneId)
		choose(undefined)
	}
	const [run, rerun] = useState(0)
	useEffect(() => {
		sessionStorage.removeItem(resumeKey)
	}, [resumeKey])
	const request = useCallback(
		() => ({
			workId,
			chapterId,
			sceneId: scope === 'chapter' || range ? undefined : focus,
			range,
			scenes: scenes.map((scene) => ({
				sceneId: scene.sceneId,
				nvs: encode(scene).nvs,
			})),
			registry: editor.registry,
			paragraphIds: editor.chapter.paragraphs.map((p) => p.id),
			speakerNames: editor.speakerNames,
			customMarks: Object.keys(editor.settings.customMarks),
		}),
		[editor, scenes, scope, focus, range, workId, chapterId],
	)
	useEffect(() => {
		let live = true
		const timer = setTimeout(
			() => {
				void call('screening.check', request()).then(
					(value) => {
						if (live) setReport({ editor, scenes, value })
					},
					(cause) => {
						if (live)
							setReport({ editor, scenes, error: humanizeError(cause).message })
					},
				)
			},
			run ? 0 : 150,
		)
		return () => {
			live = false
			clearTimeout(timer)
		}
	}, [editor, scenes, request, run])
	const held = useMemo(() => new Set(ignored), [ignored])
	const visible = current?.value?.findings.filter((f) => !held.has(f.key)) ?? []
	const active = visible.find((f) => f.key === chosen)
	const labels = {
		away: t('说话人不在场，可能是画外音'),
		gaze: t('两人交谈时背对彼此'),
		flat: t('多句沿用常态表情'),
		idle: t('上场人物仍在场'),
		mute: t('人物在场但没有台词'),
		reverted: t('开场换回了旧造型'),
		costume: t('换表情时也换了衣服'),
		covered: t('插图可能遮住了新画面'),
		placeholder: t('需要核对的代用图'),
		dark: t('黑场，可能是有意留白'),
		transition: t('淡入淡出的黑场衔接'),
		expression: t('表情可能还没显示就已切换'),
		lingering: t('核对退场时机'),
		reaction: t('表情在下一句才切换'),
		continuity: t('对照切换前后的持物、衣着与神情'),
		pause: t('停顿，可能是有意留白'),
		replay: t('这段台词或旁白可能重复了'),
		sample: t('抽看台词与情绪衔接'),
	}
	function recheck(span: Span) {
		props.onStop()
		setReport(undefined)
		choose(undefined)
		setRange(span)
	}
	const positions = useMemo(
		() =>
			new Map(
				scenes.map((scene, index) => [
					scene.sceneId,
					{
						number: index + 1,
						title: scene.title,
						lines: new Map(scene.lines.map((line, i) => [line.id, i + 1])),
					},
				]),
			),
		[scenes],
	)
	const location = (span: Span, numbered = false) => {
		const scene = positions.get(span.sceneId)
		if (!scene) return ''
		const start = scene.lines.get(span.from)
		const end = scene.lines.get(span.through)
		return [
			numbered && t('第 {{n}} 场', { n: scene.number }),
			scene.title,
			t('第 {{n}} 行', { n: start === end ? start : `${start}–${end}` }),
		]
			.filter(Boolean)
			.join(' · ')
	}
	const locations = (f: ScreeningFinding) =>
		f.earlier ? (
			<>
				<span className={s.note}>
					{t('前一处：{{location}}', { location: location(f.earlier, true) })}
				</span>
				<span className={s.note}>
					{t('后一处：{{location}}', { location: location(f, true) })}
				</span>
			</>
		) : (
			<span className={s.note}>{location(f, scope === 'chapter')}</span>
		)
	const subject = (f: ScreeningFinding) =>
		f.subject
			? (editor.speakerNames[f.subject] ?? props.assetName(f.subject))
			: ''
	const describe = (f: ScreeningFinding) => {
		if (f.kind === 'state')
			return t('需要处理 · 画面未变：{{change}}', { change: f.subject })
		if (f.kind === 'unfocused')
			return t('不易辨认{{name}}的声音来自哪里', { name: f.subject })
		if (f.kind === 'misattributed') {
			if (f.narration === 'early')
				return t('需要处理 · 旁白介绍的人物提前入画了')
			if (f.narration === 'other')
				return t('需要处理 · 旁白在介绍人物，镜头却对着另一个人')
			const names = f.visibleNames?.join(t('、'))
			return f.entrant
				? t('需要处理 · {{name}}登场，画面中却是{{names}}', {
						name: f.subject,
						names,
					})
				: t('需要处理 · {{name}}在说话，画面中却是{{names}}', {
						name: f.subject,
						names,
					})
		}
		const label =
			f.probe === 'setting'
				? t('抽看地点与时段')
				: f.probe === 'action'
					? t('抽看动作与道具')
					: labels[f.kind]
		if (f.comparison)
			return [
				label,
				...f.comparison.actors.map((id) => editor.speakerNames[id]),
			]
				.filter(Boolean)
				.join(' · ')
		if (f.gaze)
			return [
				label,
				editor.speakerNames[f.gaze.left],
				editor.speakerNames[f.gaze.right],
			].join(' · ')
		return [label, subject(f)].filter(Boolean).join(' · ')
	}
	function play(f: ScreeningFinding) {
		if (f.gaze)
			return props.onPlay(f.sceneId, f.from, {
				sceneId: f.sceneId,
				lineId: f.through,
			})
		const first = f.context[0]
		const { sceneId, lineId } = f.context[f.context.length - 1]
		props.onPlay(first.sceneId, first.lineId, { sceneId, lineId })
	}
	function keep(f: ScreeningFinding) {
		props.onStop()
		const next = [...ignored, f.key]
		localStorage.setItem(storage, JSON.stringify(next))
		ignore(next)
		choose(undefined)
	}
	return (
		<section data-testid="screening" className={s.stack}>
			<SegmentedTabs
				ariaLabel={t('检查范围')}
				size="sm"
				fullWidth
				value={scope}
				items={[
					{ label: t('本场'), value: 'scene' },
					{ label: t('本章'), value: 'chapter' },
				]}
				onChange={(value) => {
					refresh()
					setScope(value)
					rerun((n) => n + 1)
				}}
			/>
			<div className={s.reviewActions}>
				<SectionLabel>
					{range
						? t('选段及前后衔接')
						: scope === 'chapter'
							? editor.chapter.title
							: scenes.find((a) => a.sceneId === focus)?.title}
				</SectionLabel>
				<Button
					size="sm"
					variant="ghost"
					onClick={() => {
						refresh()
						rerun((n) => n + 1)
					}}
				>
					{t('重新检查')}
				</Button>
				{lineId &&
					scenes
						.find((a) => a.sceneId === sceneId)
						?.lines.some((l) => l.kind !== 'wait' && l.id === lineId) && (
						<Button
							size="sm"
							variant="ghost"
							onClick={() =>
								recheck({ sceneId, from: lineId, through: lineId })
							}
						>
							{t('复查本句')}
						</Button>
					)}
			</div>
			{!current ? (
				<p role="status">{t('正在检查舞台状态与重复段落')}</p>
			) : current.error ? (
				<p role="alert">
					{t('未检查')} · {current.error}
				</p>
			) : (
				current.value && (
					<>
						<p className={s.note}>
							{current.value.checked
								? t('已核对舞台状态与重复段落 · {{n}} 句', {
										n: current.value.checked,
									})
								: t('未检查')}
						</p>
						{!current.value.model && (
							<p className={s.note}>{t('没有可用的视觉模型，画面未检查。')}</p>
						)}
						{active ? (
							<>
								<div className={s.reviewActions}>
									<Button
										size="sm"
										variant="ghost"
										onClick={() => {
											props.onStop()
											choose(undefined)
										}}
									>
										{t('全部线索')}
									</Button>
									{!active.gaze?.swap && (
										<Button size="sm" onClick={() => play(active)}>
											{active.gaze ? t('原版') : t('从前一句播放')}
										</Button>
									)}
								</div>
								<strong>{describe(active)}</strong>
								{locations(active)}
								{active.gaze?.swap && (
									<GazeCompare
										{...props}
										key={`compare-${active.key}`}
										finding={active}
										request={request}
										onKeep={() => keep(active)}
									/>
								)}
								<Evidence
									{...props}
									scenes={
										active.gaze?.swap && props.replay
											? props.replay.scenes
											: scenes
									}
									key={
										active.gaze?.swap &&
										props.replay &&
										props.replay.scenes !== scenes
											? `swap-${active.key}`
											: active.key
									}
									finding={active}
									model={current.value.model}
									instruction={describe(active)}
									onKeep={() => keep(active)}
									onCheck={() =>
										recheck({
											sceneId: active.sceneId,
											from: active.from,
											through: active.through,
										})
									}
									onEdit={(id, from, through, request) => {
										sessionStorage.setItem(
											resumeKey,
											JSON.stringify({ sceneId: id, from, through }),
										)
										props.onEdit(id, from, through, request)
									}}
								/>
							</>
						) : (
							<>
								{!visible.some((f) => f.kind !== 'sample') &&
									current.value.checked > 0 && <p>{t('没有待核对的线索')}</p>}
								{visible.map((f) => (
									<Button
										variant="unstyled"
										data-testid={`screening-${f.kind}`}
										key={f.key}
										className={s.finding}
										onClick={() => {
											choose(f.key)
											if (f.kind === 'state' || f.kind === 'misattributed')
												props.onSelect(f.sceneId, f.from)
											else play(f)
										}}
									>
										<span>{describe(f)}</span>
										{locations(f)}
									</Button>
								))}
								{visible.length < current.value.findings.length && (
									<Button
										size="sm"
										variant="ghost"
										onClick={() => {
											const keys = new Set(
												current.value?.findings.map((f) => f.key),
											)
											const next = ignored.filter((key) => !keys.has(key))
											localStorage.setItem(storage, JSON.stringify(next))
											ignore(next)
										}}
									>
										{t('恢复已保留的线索')}
									</Button>
								)}
							</>
						)}
					</>
				)
			)}
		</section>
	)
}

function GazeCompare({
	scenes,
	finding,
	request,
	onPlay,
	onKeep,
	update,
	replay,
	stale,
	busy,
}: Props & {
	finding: ScreeningFinding
	request: () => CommandInput<'screening.check'>
	onKeep: () => void
}) {
	const { t } = useTranslation('script')
	const changed = useMemo(
		() => swapEntrance(scenes, finding),
		[scenes, finding],
	)
	const [checking, setChecking] = useState(false)
	const [error, setError] = useState<string>()
	const pending = useRef<AbortController | undefined>(undefined)
	useLayoutEffect(() => {
		if (stale || busy || !changed || replay?.scenes !== changed) return
		return () => pending.current?.abort()
	}, [changed, stale, busy, replay])
	const outdated = t('要求、选段或草稿已变化，请重新预览。')
	async function adopt(next: Scene[]) {
		const controller = new AbortController()
		pending.current = controller
		setError(undefined)
		setChecking(true)
		try {
			const result = await call('screening.check', request())
			if (controller.signal.aborted) return
			if (
				result.findings.some(
					(item) => item.key === finding.key && item.gaze?.swap,
				)
			)
				update(next)
			else setError(t('立绘或朝向已变化，请重新检查。'))
		} catch (cause) {
			if (!controller.signal.aborted) setError(humanizeError(cause).message)
		} finally {
			setChecking(false)
		}
	}
	const { sceneId, from, through } = finding
	const version = (source: Scene[], label: string) => (
		<Button
			size="sm"
			icon={Play}
			variant={replay?.scenes === source ? 'secondary' : 'ghost'}
			aria-pressed={replay?.scenes === source}
			disabled={checking || busy}
			onClick={() =>
				onPlay(sceneId, from, { sceneId, lineId: through }, source)
			}
		>
			{label}
		</Button>
	)
	return (
		<>
			<div className={s.reviewActions}>
				{version(scenes, t('原版'))}
				{changed && version(changed, t('互换站位'))}
			</div>
			<div className={s.reviewActions}>
				<Button size="sm" onClick={onKeep}>
					{t('保留原演出')}
				</Button>
				{changed && (
					<Button
						size="sm"
						loading={checking}
						disabled={stale || busy || replay?.scenes !== changed}
						onClick={() => adopt(changed)}
					>
						{t('采用到草稿')}
					</Button>
				)}
			</div>
			{(stale || !changed || error) && (
				<p role="alert">
					{stale
						? t('正式稿已变化，请重新打开本章再调整演出。')
						: (error ?? outdated)}
				</p>
			)}
		</>
	)
}

function Evidence({
	editor,
	scenes,
	assetName,
	stageHost,
	finding,
	model,
	onKeep,
	onEdit,
	onCheck,
	instruction,
}: Props & {
	finding: ScreeningFinding
	model: Result['model']
	onKeep: () => void
	onCheck: () => void
	instruction: string
}) {
	const { t, i18n } = useTranslation('script')
	const host = useRef<HTMLDivElement>(null)
	const [busy, setBusy] = useState<'capture' | 'review'>()
	const [frames, setFrames] = useState<Frame[]>([])
	const [selected, select] = useState<Frame[]>([])
	const [result, setResult] = useState<CommandOutput<'screening.review'>>()
	const [error, setError] = useState<string>()
	const outcome = useRef<HTMLDivElement>(null)
	useEffect(() => {
		if (result || error) outcome.current?.scrollIntoView({ block: 'nearest' })
	}, [result, error])
	const { sceneId, from, through } = finding
	const { tail, probe } = finding
	const alternatives =
		probe === 'setting'
			? editor.registry.entries
					.filter(
						(entry) =>
							(entry.type === 'location' || entry.type === 'variant') &&
							entry.status === 'drawn' &&
							!entry.path.startsWith('editor/unavailable/') &&
							entry.id !== finding.subject &&
							entry.id.split('/')[0] === finding.subject.split('/')[0],
					)
					.map((entry) => assetName(entry.id))
			: []
	const advice = tail
		? t(
				'此后仍在{{slot}}停留 {{n}} 句。若已离场，在下一句前撤下此人；若仍在听，保留原演出。',
				{
					slot: { left: t('左侧'), center: t('中央'), right: t('右侧') }[
						tail.slot
					],
					n: tail.beats,
				},
			)
		: finding.comparison
			? finding.comparison.source === 'cg'
				? t(
						'对照插图与相邻画面。若同一人的衣着、持物或神情无故改变，让后一张接续前一张；有意变化可保留。',
					)
				: t('对照换姿势前后的手边和嘴边。若没有放下物件，换用保留物件的姿势。')
			: finding.kind === 'reaction'
				? t('若旁白中已经有这个表情，把下一句的表情提前到本句，不换造型。')
				: probe === 'setting'
					? t(
							'对照本句的地点和时段。若光线不符，优先换用同一地点已有的合适背景。',
						)
					: probe === 'action'
						? t(
								'先调整站位或撤下挡住动作的人物。若现有画面无法表现关键动作和道具，只为本句申请剧情插图。',
							)
						: undefined
	const scene = scenes.find((a) => a.sceneId === sceneId)
	const source = editor.chapter.paragraphs.filter(
		(p) => scene?.sourceIds.includes(p.id) && p.text,
	)
	const changes: Record<string, string> = {
		bg: t('换景'),
		show: t('登场'),
		hide: t('退场'),
		face: t('表情'),
		costume: t('换装'),
		cg: t('插图'),
		fg: t('前景'),
		move: t('移动'),
		shake: t('震动'),
		zoom: t('缩放'),
		camera: t('运镜'),
		particle: t('粒子'),
		filter: t('滤镜'),
		mask: t('遮罩'),
	}
	const phase = {
		before: t('切换前'),
		during: t('切换中'),
		after: t('本句完成'),
		next: t('后一句'),
	}
	const label = (frame: Frame) =>
		frame.phase === 'wait'
			? t('停顿 {{n}}', { n: frame.ordinal })
			: phase[frame.phase]
	const tooMany = selected.length > 6
	const compareToFirst = finding.comparison
		? selected.findIndex((frame) => frame.phase === 'after') + 1
		: undefined
	const missingPair =
		compareToFirst !== undefined &&
		(!compareToFirst || selected[0]?.phase !== 'before')
	const portal = stageHost.current?.parentElement
	useEffect(() => {
		if (busy !== 'capture' || !host.current) return
		const controller = new AbortController()
		void screeningFrames(
			host.current,
			editor,
			scenes,
			finding,
			controller.signal,
		).then(
			(value) => {
				if (controller.signal.aborted) return
				setFrames(value)
				select(value)
				setBusy(undefined)
			},
			() => {
				if (!controller.signal.aborted) {
					setError(t('取帧失败，画面未检查。'))
					setBusy(undefined)
				}
			},
		)
		return () => controller.abort()
	}, [busy, editor, scenes, finding, t])
	async function review() {
		if (!model) return
		setError(undefined)
		setBusy('review')
		setResult(undefined)
		try {
			const { workId, chapterId } = editor.chapter
			setResult(
				await call('screening.review', {
					workId,
					chapterId,
					binding: model.binding,
					compareToFirst,
					language: i18n.language,
					frames: selected.map((frame) => ({
						png: frame.png,
						dialogue: frame.dialogue,
						phase: label(frame),
					})),
				}),
			)
		} catch (cause) {
			setError(`${t('画面未检查')} · ${humanizeError(cause).message}`)
		} finally {
			setBusy(undefined)
		}
	}
	return (
		<>
			{finding.context.map((e) => (
				<div
					className={s.line}
					data-current={e.lineId === from && e.sceneId === sceneId}
					key={e.sceneId + e.lineId}
				>
					<div className={s.note}>
						{[
							t('第 {{n}} 行', { n: e.number }),
							...new Set(e.changes.map((name) => changes[name])),
						].join(' · ')}
					</div>
					{e.speaker && <strong>{e.speaker} </strong>}
					{e.text}
				</div>
			))}
			{finding.gaze && !finding.gaze.swap && (
				<p className={s.note}>
					{t(
						'这段涉及其他调度，请逐句核对站位和退场。若是刻意背对，可保留原演出。',
					)}
				</p>
			)}
			{advice && <p className={s.note}>{advice}</p>}
			{alternatives.length > 0 && (
				<p className={s.note}>{[t('背景'), ...alternatives].join(' · ')}</p>
			)}
			{source.length > 0 && (
				<Details summary={t('本场原文')} size="compact">
					{source.map((p) => (
						<p key={p.id}>{p.text}</p>
					))}
				</Details>
			)}
			{!finding.gaze?.swap && (
				<div className={s.reviewActions}>
					<Button size="sm" onClick={onKeep}>
						{t('保留原演出')}
					</Button>
					<Button size="sm" onClick={() => onEdit(sceneId, from, through, '')}>
						{t('亲自改')}
					</Button>
					<Button
						size="sm"
						onClick={() =>
							onEdit(
								sceneId,
								from,
								through,
								result?.issues
									.map((issue) => {
										const frame = selected[issue.frame - 1]
										return [label(frame), frame.dialogue, issue.suggestion]
											.filter(Boolean)
											.join(' · ')
									})
									.join('\n') ||
									[instruction, advice].filter(Boolean).join('\n'),
							)
						}
					>
						{t('请导演改这段')}
					</Button>
					<Button size="sm" variant="ghost" onClick={onCheck}>
						{t('复查这段')}
					</Button>
				</div>
			)}
			{busy === 'capture' &&
				portal &&
				createPortal(
					<div
						className={s.captureLayer}
						onClickCapture={(event) => {
							if (event.isTrusted) event.stopPropagation()
						}}
					>
						<StageSurface
							ref={host}
							data-contained=""
							data-testid="screening-stage"
						/>
					</div>,
					portal,
				)}
			{window.novelive.host.captureStage && portal ? (
				<Button
					size="sm"
					loading={busy === 'capture'}
					disabled={!!busy}
					onClick={() => {
						setError(undefined)
						setFrames([])
						select([])
						setResult(undefined)
						setBusy('capture')
					}}
				>
					{t('在舞台取帧')}
				</Button>
			) : (
				<p className={s.note}>{t('无法取帧，画面未检查。')}</p>
			)}
			{busy === 'capture' && (
				<Button variant="ghost" size="sm" onClick={() => setBusy(undefined)}>
					{t('取消取帧')}
				</Button>
			)}
			{error && (
				<div ref={outcome} className={s.outcome} role="alert">
					{error}
				</div>
			)}
			{frames.length > 0 && (
				<>
					<div className={s.frames}>
						{frames.map((frame) => (
							<div
								key={frame.ordinal}
								className={s.frameChoice}
								data-testid={`frame-${frame.phase}`}
							>
								<Tile
									variant="strip"
									stripAspect="scene"
									fit="contain"
									src={frame.png}
									alt={label(frame)}
									selected={selected.includes(frame)}
								/>
								{model ? (
									<Checkbox
										checked={selected.includes(frame)}
										disabled={!!busy}
										label={label(frame)}
										onChange={(checked) => {
											setResult(undefined)
											select(
												frames.filter((f) =>
													f === frame ? checked : selected.includes(f),
												),
											)
										}}
									/>
								) : (
									<span>{label(frame)}</span>
								)}
							</div>
						))}
					</div>
					{model && (
						<>
							<p className={s.note}>
								{t(
									'仅向 {{model}} 发送勾选的 {{n}} 张画面及对应台词，会使用模型额度。',
									{ model: model.name, n: selected.length },
								)}
							</p>
							{missingPair && (
								<p role="alert">
									{t('请同时勾选「切换前」和「本句完成」以便对照。')}
								</p>
							)}
							{tooMany && (
								<p role="alert">{t('最多选择 6 张画面，请取消部分勾选。')}</p>
							)}
							<Button
								size="sm"
								disabled={!!busy || !selected.length || tooMany || missingPair}
								loading={busy === 'review'}
								onClick={review}
							>
								{t('发送给美术监修')}
							</Button>
						</>
					)}
					{result && (
						<div
							ref={outcome}
							className={s.outcome}
							data-testid="screening-opinion"
							role="status"
						>
							{result.issues.length ? (
								result.issues.map((issue) => (
									<div key={issue.frame + issue.seen} className={s.line}>
										<strong>{label(selected[issue.frame - 1])}</strong>
										<p>{issue.seen}</p>
										<p>{issue.reason}</p>
										<p>{issue.suggestion}</p>
									</div>
								))
							) : (
								<p>{t('所选画面看过未发现问题')}</p>
							)}
						</div>
					)}
				</>
			)}
		</>
	)
}
