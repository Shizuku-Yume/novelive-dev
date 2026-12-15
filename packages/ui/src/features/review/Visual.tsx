import type {
	DraftContent,
	GatePart,
	StyleDto,
	WorkStyleReference,
} from '@novelive/creator/contract'
import { Check, MessageCircle, Pencil, X, ZoomIn } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import {
	Button,
	IconButton,
	Pane,
	ReadingColumn,
	Textarea,
	TextInput,
	Tile,
	TileActions,
	TileGrid,
	useToast,
	WorkbenchPage,
	ZoomImage,
} from '../../kit'
import { useSessions } from '../sessions'
import { call, thumbnail } from '../studio'
import { type ReviewProps, resolve, useJob, useReviewDraft } from './api'
import { useCandidates } from './candidates'
import { Impact } from './Impact'
import { References } from './References'
import s from './Review.module.css'

type VisualProps = ReviewProps & { style: boolean }

async function samples(style: StyleDto) {
	return Promise.all(
		style.references
			.filter((r) => r.sampleStatus === 'confirmed')
			.slice(0, 4)
			.map(async (row) => {
				const src = await call('styleLibrary.readFile', {
					styleId: style.id,
					file: row.file,
				})
				return {
					id: row.id,
					url: 'data:' + src.mimeType + ';base64,' + src.bytesBase64,
				}
			}),
	)
}

export function Visual(props: VisualProps) {
	const { style, data, workId } = props
	const { t } = useTranslation('review')
	const { fail } = useJob()
	const [reference, setRef] = useState<WorkStyleReference>()
	const [source, setSource] = useState<string>()
	const [selected, select] = useState<string>()
	const [cards, show] = useState<{ id: string; url: string }[]>([])
	const parts =
		data.canvas.requiredParts?.filter(
			(p) => p.kind === (style ? 'style' : 'outfit'),
		) ?? []
	const looks = parts.map((p) => p.target.id)
	if (!style)
		for (const a of data.book.assets)
			if (
				a.kind === 'character' &&
				!a.baseAssetId &&
				!looks.includes(a.assetId)
			)
				looks.push(a.assetId)
	const assetId = style
		? (looks[0] ??
			data.book.assets.find((a) => a.kind === 'style')?.assetId ??
			'main_visual')
		: (selected ??
			parts.find((p) => p.status === 'ready')?.target.id ??
			looks[0])
	const part = parts.find((p) => p.target.id === assetId)
	const asset = data.book.assets.find((a) => a.assetId === assetId)
	const library = data.library?.styles.filter((x) => x.status === 'ready') ?? []
	const active = library.find((x) => x.id === (source ?? reference?.styleId))
	useEffect(() => {
		if (!style) return
		let live = true
		void call('styleLibrary.workReference', { workId }).then(
			(r) => {
				if (live) setRef(r)
			},
			(error) => {
				if (error?.code !== 'not_found') fail(error)
			},
		)
		return () => {
			live = false
		}
	}, [style, workId, fail])
	useEffect(() => {
		let live = true
		show([])
		if (active)
			void samples(active).then((rows) => {
				if (live) show(rows)
			}, fail)
		return () => {
			live = false
		}
	}, [active, fail])
	function look(id: string) {
		const gate = parts.find((p) => p.target.id === id)
		const owner = data.book.bible.character.find(
			(x) => x.id === (gate?.characterId ?? id.split('/')[0]),
		)
		const outfit = owner?.costumes?.find(
			(x) => x.id === (gate?.outfitId ?? id.split('/')[1]),
		)
		return {
			owner,
			outfit,
			label: [owner?.name ?? t('角色立绘'), outfit?.description]
				.filter(Boolean)
				.join(' · '),
		}
	}
	const aside = (
		<Pane width={style ? 280 : 240} padding="compact">
			<div className={s.stack}>
				<h3>{style ? t('画风来源') : t('主要角色')}</h3>
				{style ? (
					<>
						<Button
							variant="unstyled"
							className={s.choose}
							aria-pressed={!active}
							onClick={() => setSource('')}
						>
							{t('自由创作')}
						</Button>
						<h3>{t('画风库')}</h3>
						{!library.length && (
							<span className={s.note}>
								{t('自由创作定稿后，可在回看时存入画风库。')}
							</span>
						)}
						{library.map((x) => (
							<Button
								variant="unstyled"
								className={s.choose}
								key={x.id}
								aria-pressed={x === active}
								onClick={() => setSource(x.id)}
							>
								{x.name}
							</Button>
						))}
					</>
				) : (
					<>
						{looks.map((id) => {
							const image =
								data.book.assets.find((a) => a.assetId === id)?.cachePath ??
								parts.find((p) => p.target.id === id)?.candidates[0]?.cachePath
							return (
								<Button
									variant="unstyled"
									key={id}
									className={s.choose}
									aria-pressed={id === assetId}
									onClick={() => select(id)}
								>
									<Tile variant="avatar" src={image && thumbnail(image)} />
									{look(id).label}
								</Button>
							)
						})}
						{assetId && (
							<References
								key={assetId}
								workId={workId}
								assetId={assetId}
								revision={asset?.revision}
							/>
						)}
					</>
				)}
			</div>
		</Pane>
	)
	return (
		<VisualPart
			key={[assetId, part?.proposalId, asset?.revision, active?.id].join(':')}
			{...props}
			part={part}
			aside={aside}
			assetId={assetId}
			active={active}
			cards={cards}
			look={assetId ? look(assetId) : undefined}
		/>
	)
}
function VisualPart({
	data,
	workId,
	back,
	title,
	style,
	part,
	aside,
	assetId,
	active,
	cards,
	look,
	refresh,
}: VisualProps & {
	part?: GatePart
	aside: React.ReactNode
	assetId: string
	active?: StyleDto
	cards: { id: string; url: string }[]
	look?: {
		owner?: ReviewProps['data']['book']['bible']['character'][number]
		outfit?: { description?: string }
		label: string
	}
}) {
	const { t } = useTranslation('review')
	const { open } = useSessions()
	const navigate = useNavigate()
	const toast = useToast()
	const { book, revisit } = data
	const asset = book.assets.find((a) => a.assetId === assetId)
	const ref =
		!revisit && part?.status === 'ready' ? part.decisionRef : undefined
	const revision = asset?.revision ?? 0
	const candidates = useCandidates(
		workId,
		revisit && asset ? assetId : undefined,
		undefined,
		revision,
	)
	const draft = useReviewDraft(
		{
			workId,
			kind: 'review',
			ownerId: assetId ?? 'characters',
			baseRevision: revision,
			partId: part?.partId,
		},
		{},
	)
	const visualDraft = draft.content?.visual
	const extra = visualDraft?.extra ?? ''
	const patchVisual = (patch: Partial<NonNullable<DraftContent['visual']>>) =>
		draft.change((prev) => ({
			visual: {
				...prev.visual,
				assetId,
				...patch,
			},
		}))
	const write = (nextExtra: string) => patchVisual({ extra: nextExtra })
	const changeTags = (nextTags: string[]) => patchVisual({ tags: nextTags })
	const [editing, setEditing] = useState(false)
	const [zoom, setZoom] = useState<{ url: string; text: string }>()
	const [tag, setTag] = useState('')
	const label = style
		? (active?.name ?? t('自由创作'))
		: (look?.label ?? t('主要角色'))
	const options = (revisit ? candidates : (part?.candidates ?? [])).filter(
		(x) => x.cachePath,
	)
	const current = asset?.cachePath
	const values = active
		? cards
		: [
				...options.map((c) => ({
					id: c.candidateId,
					url: thumbnail(c.cachePath ?? ''),
				})),
				...(current ? [{ id: '', url: thumbnail(current) }] : []),
			]
	const candidate =
		draft.content?.visual?.candidateId ??
		(!revisit && options.length ? options[0].candidateId : undefined)
	const description =
		visualDraft?.notes ??
		(style
			? active?.userDescription ||
				active?.generatedDescription ||
				book.bible.style[0]?.description ||
				''
			: (look?.outfit?.description ?? ''))
	const tags =
		visualDraft?.tags ??
		active?.negativePrompts ??
		(style ? book.bible.style[0]?.negativePrompts : undefined) ??
		[]
	const ready = !!draft.content && !draft.busy
	const heading = style
		? revisit
			? t('回看画风')
			: t('画风审阅')
		: revisit
			? t('回看主要角色')
			: t('主要角色审阅')
	const focus = {
		kind: style ? ('style' as const) : ('asset' as const),
		id: assetId,
		assetId,
		label,
		objectRevision: revision,
	}
	const discuss = () =>
		open({
			workId,
			role: 'painter',
			anchorKind: style ? 'style' : 'character',
			anchorId: style ? workId : look?.owner?.id,
			focus,
			decisionRef: ref,
		})
	function accept() {
		if (!ref) return
		void draft.run(async () => {
			await draft.flush()
			await resolve(
				ref,
				candidate
					? { assetId, candidateId: candidate, styleRef: part?.styleRef }
					: undefined,
			)
			if (
				style ||
				data.canvas.requiredParts?.every(
					(p) => p.status !== 'ready' || p === part,
				)
			)
				back()
			else refresh()
		})
	}
	function feedback() {
		void draft.run(async () => {
			const reason = [
				description,
				...tags.map((tag) => t('避免：{{tag}}', { tag })),
				extra,
			]
				.filter(Boolean)
				.join('\n')
			await draft.flush()
			if (ref?.allowedActions.includes('return')) {
				await resolve(ref, undefined, 'return', reason)
				back()
			} else
				navigate('/redraw', {
					state: { assetId, candidateId: candidate, reason },
				})
		})
	}
	function store() {
		const styleRef = asset?.currentContent
		if (!styleRef) return
		void draft.run(async () => {
			await call('styleLibrary.createFromWork', {
				workId,
				styleRef,
				name: title,
			})
			toast(t('已存入画风库'))
			refresh()
		})
	}
	return (
		<WorkbenchPage
			testId="visual"
			title={heading}
			context={title}
			onBack={back}
			backLabel={t('返回制作台')}
			actions={
				assetId && (
					<div className={s.actions}>
						{draft.draftId && (
							<Button
								variant="ghost"
								size="sm"
								onClick={() => void draft.run(draft.clear)}
							>
								{t('放弃修改')}
							</Button>
						)}
						<Button
							size="sm"
							icon={MessageCircle}
							variant="ghost"
							onClick={discuss}
						>
							{t('跟画师说')}
						</Button>
						{active ? (
							<Button
								size="sm"
								variant="primary"
								disabled={!ready}
								onClick={() =>
									void draft.run(async () => {
										await call('styleLibrary.selectForWork', {
											workId,
											styleId: active.id,
										})
										toast(t('已设为制作参考'))
									})
								}
							>
								{t('使用此参考')}
							</Button>
						) : revisit ? (
							<>
								{style && asset?.currentContent && (
									<Button size="sm" onClick={store}>
										{t('存入画风库')}
									</Button>
								)}
								<Button
									size="sm"
									variant="primary"
									disabled={!ready || (!candidate && !draft.draftId)}
									onClick={draft.inspect}
								>
									{t('查看影响')}
								</Button>
							</>
						) : (
							<Button
								size="sm"
								variant="primary"
								icon={Check}
								disabled={!ready || !ref || part?.status !== 'ready'}
								onClick={accept}
							>
								{style ? t('确认画风') : t('采用造型')}
							</Button>
						)}
					</div>
				)
			}
		>
			{aside}
			<Pane>
				<ReadingColumn width={880} className={style ? s.stack : s.paper}>
					{!assetId ? (
						<span>{t('等待造型交付')}</span>
					) : (
						<>
							<div className={s.head}>
								<h2>{style ? title : label}</h2>
								<span className={s.mark}>
									{active
										? t('参考：画风库 · {{name}}', { name: active.name })
										: style
											? t('自由创作')
											: part?.status === 'accepted' || revisit
												? t('已采用')
												: t('待确认')}
								</span>
							</div>
							{!style && (
								<>
									<span>{look?.owner?.identity}</span>
									<span>{look?.owner?.appearance?.description}</span>
									<h3>{t('造型候选')}</h3>
								</>
							)}
							<TileGrid
								cell={style ? 'scene' : 'look'}
								className={style ? s.samples : undefined}
							>
								{(style ? values.slice(0, 4) : values).map(({ id, url }, i) => {
									const text = id ? t('候选 {{n}}', { n: i + 1 }) : t('当前图')
									return (
										<Tile
											key={id}
											variant={style ? 'scene' : 'look'}
											src={url}
											alt={text}
											caption={text}
											actions={
												<TileActions>
													<IconButton
														icon={ZoomIn}
														size="sm"
														variant="secondary"
														label={t('查看大图')}
														onClick={() => setZoom({ url, text })}
													/>
												</TileActions>
											}
											selected={!active && id === candidate}
											onClick={
												!active && id && ready
													? () => patchVisual({ candidateId: id })
													: undefined
											}
										/>
									)
								})}
							</TileGrid>
							{zoom && (
								<div className={s.stack}>
									<div className={s.head}>
										<strong>{zoom.text}</strong>
										<IconButton
											label={t('收起')}
											icon={X}
											onClick={() => setZoom(undefined)}
										/>
									</div>
									<ZoomImage zoomable src={zoom.url} alt={zoom.text} />
								</div>
							)}
							{draft.impact && (
								<Impact
									draft={draft}
									scope={draft.impact}
									data={data}
									done={back}
								/>
							)}
							<div
								className={style ? [s.section, s.notes].join(' ') : s.section}
							>
								<div className={s.head}>
									<h3>{style ? t('画风描述') : t('造型说明')}</h3>
									<IconButton
										label={editing ? t('完成') : t('编辑描述')}
										icon={editing ? Check : Pencil}
										onClick={() => setEditing(!editing)}
										disabled={!ready}
									/>
								</div>
								{editing ? (
									<Textarea
										value={description}
										disabled={!ready}
										aria-label={t('描述')}
										onChange={(notes) => patchVisual({ notes })}
									/>
								) : (
									<Button
										variant="unstyled"
										className={s.description}
										onClick={() => setEditing(true)}
										disabled={!ready}
									>
										{description || t('添加画面描述')}
									</Button>
								)}
								{style && (
									<>
										<h3>{t('不要的写法')}</h3>
										<div className={s.lineup}>
											{tags.map((x) => (
												<Button
													variant="ghost"
													size="sm"
													key={x}
													onClick={() =>
														changeTags(tags.filter((token) => token !== x))
													}
												>
													{x} ×
												</Button>
											))}
										</div>
										<div className={s.lineup}>
											<div className={s.flex}>
												<TextInput
													value={tag}
													onChange={setTag}
													aria-label={t('排除词')}
													placeholder={t('排除词')}
												/>
											</div>
											<Button
												size="sm"
												disabled={!tag.trim() || tags.includes(tag.trim())}
												onClick={() => {
													changeTags([...tags, tag.trim()])
													setTag('')
												}}
											>
												{t('添加')}
											</Button>
										</div>
									</>
								)}
								{!style && (
									<span className={s.muted}>
										{t('美术监修')} ·{' '}
										{part?.inspection === 'passed'
											? t('已通过')
											: part?.inspection === 'failed'
												? t('未通过')
												: part?.inspection === 'skipped'
													? t('已跳过')
													: t('待确认')}
									</span>
								)}
								<div className={s.lineup}>
									<div className={s.flex}>
										<TextInput
											aria-label={t('修改意见')}
											placeholder={t('修改意见')}
											value={extra}
											onChange={write}
										/>
									</div>
									<Button
										size="sm"
										disabled={!ready || (!description.trim() && !extra.trim())}
										onClick={feedback}
									>
										{t('带意见重出候选')}
									</Button>
								</div>
							</div>
						</>
					)}
				</ReadingColumn>
			</Pane>
		</WorkbenchPage>
	)
}
