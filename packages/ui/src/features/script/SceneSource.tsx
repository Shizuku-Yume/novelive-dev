import {
	BookOpen,
	ChevronDown,
	MessageSquareQuote,
	Sparkles,
	X,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
	Button,
	IconButton,
	Pane,
	SortableDragHandle,
	SortableList,
	TextInput,
} from '../../kit'
import { SourceLink } from '../source'
import {
	assetUrl,
	cut,
	type Editor,
	inserted,
	joinLines,
	type Scene,
	withSource,
} from './document'
import s from './Script.module.css'

type Props = {
	compact?: boolean
	editor: Editor
	scenes: Scene[]
	scene: Scene
	split: boolean
	toggle: () => void
	update: (next: Scene[]) => void
	rewrite: (scene: Scene) => void
	quote: (id: string) => void
}
export function SceneSource({
	compact,
	editor,
	scenes,
	scene,
	split,
	toggle,
	update,
	rewrite,
	quote,
}: Props) {
	const { t } = useTranslation('script')
	const [name, setName] = useState('')
	const [first, setFirst] = useState('')
	const { chapter, registry, speakerNames } = editor
	const { paragraphs, workId } = chapter
	const index = scenes.indexOf(scene)
	const ids = paragraphs.map((row) => row.id)
	const start = ids.indexOf(scene.sourceIds[0])
	const end = ids.indexOf(scene.sourceIds.at(-1) ?? '')
	const sources = paragraphs.slice(start, end + 1)
	const firstRef = sources[0]?.citation,
		lastRef = sources.at(-1)?.citation
	const ref =
		firstRef && lastRef
			? {
					anchors: sources.flatMap((row) => row.citation?.anchors ?? []),
					startOffset: firstRef.startOffset,
					endOffset: lastRef.endOffset,
				}
			: undefined
	const actors = [...new Set(scene.lines.map((l) => l.speaker).filter(Boolean))]
	const cues = scene.lines.flatMap((l) => l.actions)
	const background = cues.find((c) => c.startsWith('@bg '))?.split(' ')[1]
	const image = registry.entries.find(
		(a) => a.id === background && a.status === 'drawn',
	)
	const sourceLink = ref ? (
		<SourceLink
			label={t('改编自第 {{from}} 至 {{to}} 段', {
				from: start + 1,
				to: end + 1,
			})}
			workId={workId}
			citation={ref}
		/>
	) : null
	const details = (
		<>
			<h3>{t('本场画面')}</h3>
			{image ? (
				<img
					className={s.picture}
					src={assetUrl(image.path)}
					alt={scene.title}
				/>
			) : (
				<p className={s.muted}>{t('本场尚未指定背景。')}</p>
			)}
			<h3>{t('出场角色')}</h3>
			{actors.length ? (
				actors.map((actor) => {
					const portrait = registry.entries.find(
						(a) => a.id.startsWith(actor + '/') && a.status === 'drawn',
					)
					return (
						<div key={actor} className={s.tools}>
							{portrait && (
								<img
									className={s.portrait}
									src={assetUrl(portrait.path)}
									alt=""
								/>
							)}
							{speakerNames[actor]}
						</div>
					)
				})
			) : (
				<p className={s.muted}>{t('本场暂无角色台词。')}</p>
			)}
		</>
	)
	if (compact)
		return (
			<div className={s.compact}>
				<details>
					<summary>
						<ChevronDown className={s.chevron} size={14} />
						{t('本场画面与角色')}
					</summary>
					{details}
				</details>
				{sourceLink}
				<Button size="sm" variant="ghost" icon={BookOpen} onClick={toggle}>
					{t('查看原文')}
				</Button>
			</div>
		)
	if (!split)
		return (
			<Pane width={300} collapseBelow={1600} testId="scene-aside">
				<div className={s.stack}>
					{details}
					<Button size="sm" icon={BookOpen} onClick={toggle}>
						{t('查看原文')}
					</Button>
					{sourceLink}
				</div>
			</Pane>
		)
	const from =
		index === 0 ? start : start - scenes[index - 1].sourceIds.length + 1
	const through =
		index === scenes.length - 1
			? end
			: end + scenes[index + 1].sourceIds.length - 1
	const bounds = ids
		.slice(from, through + 1)
		.flatMap((id, i) => [
			...(index > 0 && from + i === start ? ['start'] : []),
			id,
			...(index < scenes.length - 1 && from + i === end ? ['end'] : []),
		])
	function adjust(next: string[]) {
		const before = next.indexOf('start'),
			after = next.indexOf('end')
		if (before !== -1 && after !== -1 && before > after) return
		const head = before === -1 ? start : from + before
		const tail = after === -1 ? end : from + after - (before === -1 ? 1 : 2)
		if (head > tail) return
		update(
			scenes.map((item, i) => {
				if (i === index) return withSource(item, ids.slice(head, tail + 1))
				if (i === index - 1) return withSource(item, ids.slice(from - 1, head))
				if (i === index + 1)
					return withSource(item, ids.slice(tail + 1, through + 2))
				return item
			}),
		)
	}
	function splitScene() {
		const at = scene.sourceIds.indexOf(first)
		if (at <= 0) return
		const pos = Math.max(
			1,
			Math.round((scene.lines.length * at) / scene.sourceIds.length),
		)
		const [left, right] = cut(scene, pos, name.trim())
		if (!right.lines.length)
			right.lines = [inserted([], scene.lines.at(-1)?.speaker ?? '')]
		update(
			scenes.flatMap((item) =>
				item === scene
					? [
							withSource(left, scene.sourceIds.slice(0, at)),
							withSource(right, scene.sourceIds.slice(at)),
						]
					: [item],
			),
		)
		setFirst('')
		setName('')
	}
	function merge() {
		const next = scenes[index + 1]
		const combined = withSource(
			{
				...scene,
				lines: joinLines(scene.lines, next.lines),
				suffix: next.suffix,
			},
			[...scene.sourceIds, ...next.sourceIds],
		)
		update(
			scenes.flatMap((item) =>
				item === next ? [] : [item === scene ? combined : item],
			),
		)
	}
	return (
		<Pane width={320} testId="source-split">
			<div className={s.stack}>
				<div className={s.tools}>
					<h3>{t('原文对照')}</h3>
					<IconButton icon={X} label={t('关闭对照')} onClick={toggle} />
				</div>
				{sourceLink}
				<Button size="sm" icon={Sparkles} onClick={() => rewrite(scene)}>
					{t('按原文改写')}
				</Button>
				<SortableList
					items={bounds}
					getId={(item) => item}
					onReorder={adjust}
					renderItem={(id, { handleProps }) => {
						const i = ids.indexOf(id)
						return i === -1 ? (
							<div className={s.boundary}>
								<SortableDragHandle
									{...handleProps}
									label={id === 'start' ? t('拖动起点') : t('拖动终点')}
								/>
								{id === 'start' ? t('本场开始') : t('本场结束')}
							</div>
						) : (
							<div
								className={s.paragraph}
								data-current={scene.sourceIds.includes(id)}
							>
								<span>{i + 1}</span>
								{paragraphs[i].text}
								{scene.sourceIds.includes(id) && (
									<div className={s.tools}>
										<Button
											size="sm"
											variant="ghost"
											icon={MessageSquareQuote}
											onClick={() => quote(id)}
										>
											{t('引用')}
										</Button>
										{i > start && (
											<Button
												size="sm"
												variant={first === id ? 'secondary' : 'ghost'}
												onClick={() => setFirst(id)}
											>
												{t('从这里分场')}
											</Button>
										)}
									</div>
								)}
							</div>
						)
					}}
				/>
				{scene.sourceIds.includes(first) && (
					<>
						<TextInput
							value={name}
							onChange={setName}
							aria-label={t('新场名称')}
							placeholder={t('新场名称')}
						/>
						<Button
							variant="primary"
							disabled={!name.trim()}
							onClick={splitScene}
						>
							{t('新增场次')}
						</Button>
					</>
				)}
				{index < scenes.length - 1 && (
					<Button size="sm" onClick={merge}>
						{t('合并下一场')}
					</Button>
				)}
			</div>
		</Pane>
	)
}
