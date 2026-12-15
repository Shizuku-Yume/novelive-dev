import type { IllustratedSource } from '@novelive/creator/contract'
import { Check, Pencil } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
	Button,
	Card,
	IconButton,
	Pane,
	RoleAvatar,
	TextInput,
	Tile,
	TileActions,
	TileGrid,
	WorkbenchPage,
} from '../../kit'
import { display } from '../sessions'
import { call, thumbnail } from '../studio'
import {
	type ReviewData,
	type ReviewProps,
	resolve,
	useJob,
	useReviewDraft,
} from './api'
import { Impact, type ImpactChoice } from './Impact'
import { ProposalLink } from './ProposalLink'
import { References } from './References'
import s from './Review.module.css'

type Choice = Pick<
	IllustratedSource,
	'keep' | 'illustrationId' | 'category' | 'note'
>
export function IllustrationGrid({
	data,
	workId,
	choices,
	change,
	edit,
}: {
	data: ReviewData
	workId: string
	choices?: Choice[]
	change?: (choice: Choice) => void
	edit?: (choice: Choice) => void
}) {
	const { t } = useTranslation('review')
	const [sources, set] = useState(new Map<string, string>())
	const [orientations, setOrientations] = useState(
		new Map<string, 'portrait' | 'landscape'>(),
	)
	const { fail } = useJob()
	useEffect(() => {
		let live = true
		const measure = (url: string) => {
			const { promise, resolve } = Promise.withResolvers<
				'portrait' | 'landscape'
			>()
			const img = new Image()
			img.onload = () =>
				resolve(img.naturalHeight > img.naturalWidth ? 'portrait' : 'landscape')
			img.onerror = () => resolve('landscape')
			img.src = url
			return promise
		}
		const source = async () => {
			const paths = new Map<string, string>()
			const rows = data.canvas.illustrations ?? []
			const ids = new Set(rows.map((x) => x.illustrationId))
			let cursor: string | undefined
			while (ids.size && live) {
				const page = await call('bibleAssets.sourcePage', {
					workId,
					cursor,
					limit: 50,
				})
				for (const p of page.items)
					for (const img of p.images)
						if (img.cachePath) {
							paths.set(img.contentRef.contentId, img.cachePath)
							ids.delete(img.contentRef.contentId)
						}
				if (!page.nextCursor) break
				cursor = page.nextCursor
			}
			const measured = new Map<string, 'portrait' | 'landscape'>()
			await Promise.all(
				rows.map(async (row) => {
					const path =
						paths.get(row.illustrationId) ??
						data.canvas.items.find((x) => x.assetId === row.illustrationId)
							?.cachePath
					if (!path) return
					measured.set(row.illustrationId, await measure(thumbnail(path)))
				}),
			)
			if (live) {
				set(paths)
				setOrientations(measured)
			}
		}
		void source().catch(fail)
		return () => {
			live = false
		}
	}, [workId, data, fail])
	const entries = (data.canvas.illustrations ?? []).map((row, i) => ({
		row,
		index: i,
		portrait: orientations.get(row.illustrationId) === 'portrait',
	}))
	const landscapeEntries = entries.filter((e) => !e.portrait)
	const portraitEntries = entries.filter((e) => e.portrait)
	const renderEntry = ({ row, index, portrait }: (typeof entries)[number]) => {
		const choice =
			choices?.find((c) => c.illustrationId === row.illustrationId) ?? row
		const path =
			sources.get(row.illustrationId) ??
			data.canvas.items.find((x) => x.assetId === row.illustrationId)?.cachePath
		const chapter = data.shape.chapters.find(
			(c) => c.chapterId === row.chapterId,
		)
		const label = t('插图 {{n}}', { n: index + 1 })
		return (
			<div key={row.illustrationId} className={s.list}>
				<Tile
					variant={portrait ? 'portrait' : 'scene'}
					testId="source-image"
					src={path && thumbnail(path)}
					alt={label}
					ariaLabel={label}
					selected={choices && choice.keep}
					actions={
						edit ? (
							<TileActions>
								<IconButton
									icon={Pencil}
									size="sm"
									variant="secondary"
									label={t('分类与说明')}
									onClick={() => edit(choice)}
								/>
							</TileActions>
						) : undefined
					}
					onClick={
						change ? () => change({ ...choice, keep: !choice.keep }) : undefined
					}
					caption={
						<strong>
							{display(choice.note, label)} ·{' '}
							{choice.keep ? t('保留') : t('排除')}
						</strong>
					}
				/>
				<span className={s.muted}>
					{display(choice.category, t('未分类'))} · {chapter?.title}
					{row.sceneIds.length > 0 &&
						t(' · 使用 {{count}} 场', { count: row.sceneIds.length })}
				</span>
			</div>
		)
	}
	return (
		<div className={s.stack}>
			{landscapeEntries.length > 0 && (
				<TileGrid cell="scene" gap="lg">
					{landscapeEntries.map(renderEntry)}
				</TileGrid>
			)}
			{portraitEntries.length > 0 && (
				<TileGrid cell="portrait" gap="lg">
					{portraitEntries.map(renderEntry)}
				</TileGrid>
			)}
		</div>
	)
}
export function Illustrations({ data, workId, title, back }: ReviewProps) {
	const { t } = useTranslation('review')
	const { canvas, item, revisit } = data
	const rows = canvas.illustrations ?? []
	const ref = item?.decisionRef
	const [editing, edit] = useState<string>()
	const [impactChoice, setImpactChoice] = useState<ImpactChoice>('finish_old')
	const draft = useReviewDraft(
		{
			workId,
			kind: 'review',
			ownerId: 'illustrations',
			baseRevision: ref?.resultRevision ?? canvas.planRevision ?? 1,
			partId: item?.partId,
		},
		{},
	)
	const choices = rows.map((x) => {
		const saved = draft.content?.illustrations?.find(
			(c) => c.illustrationId === x.illustrationId,
		)
		return {
			illustrationId: x.illustrationId,
			keep: saved?.selected ?? x.keep,
			category: saved?.category ?? x.category,
			note: saved?.note ?? x.note,
		}
	})
	const selected = choices.filter((x) => x.keep).length
	const current = choices.find((c) => c.illustrationId === editing)
	function update(list: Choice[]) {
		draft.change({
			illustrations: list.map(({ illustrationId, keep, category, note }) => ({
				illustrationId,
				selected: keep,
				category,
				note,
			})),
		})
	}
	const change = (choice: Choice) =>
		update(
			choices.map((c) =>
				c.illustrationId === choice.illustrationId ? choice : c,
			),
		)
	function confirm() {
		if (!ref) return
		void draft.run(async () => {
			await draft.flush()
			await resolve(ref, {
				illustrations: choices.map((c) => ({
					...c,
					use: c.keep ? t('制作参考') : t('不采用'),
				})),
			})
			back()
		})
	}
	return (
		<WorkbenchPage
			title={revisit ? t('回看插图') : t('筛选插图')}
			context={title}
			onBack={back}
			backLabel={t('返回制作台')}
			testId="illustrations"
			actions={
				<div className={s.lineup}>
					<ProposalLink decision={ref} item={data.item} draft={draft} />
					{draft.draftId && (
						<Button
							size="sm"
							variant="ghost"
							onClick={() => void draft.run(draft.clear)}
						>
							{t('放弃修改')}
						</Button>
					)}
					{rows.length > 0 &&
						(revisit && draft.impact ? (
							<Button
								size="sm"
								variant="primary"
								icon={Check}
								disabled={draft.busy || !draft.impact.diff.length}
								onClick={() =>
									void draft.run(async () => {
										await draft.submit(
											false,
											draft.impact?.affectedTasks.length
												? impactChoice
												: undefined,
										)
										back()
									})
								}
							>
								{t('应用修改')}
							</Button>
						) : (
							<Button
								size="sm"
								variant="primary"
								icon={Check}
								disabled={
									draft.busy ||
									!draft.content ||
									(revisit ? !draft.draftId : !ref)
								}
								onClick={revisit ? draft.inspect : confirm}
							>
								{revisit ? t('查看影响') : t('确认取舍')}
							</Button>
						))}
				</div>
			}
		>
			<Pane>
				<div className={s.paper}>
					<div className={s.head}>
						<div className={s.lineup}>
							<RoleAvatar role={'archivist' as const} size="md" />
							<strong>{t('原书插图')}</strong>
						</div>
						<div className={s.lineup}>
							<span className={s.muted}>
								{t('保留 {{count}} 张，排除 {{rest}} 张', {
									count: selected,
									rest: rows.length - selected,
								})}
							</span>
							{rows.length > 0 && (
								<Button
									size="sm"
									variant="ghost"
									disabled={!draft.content}
									onClick={() =>
										update(
											choices.map((c) => ({
												...c,
												keep: selected !== rows.length,
											})),
										)
									}
								>
									{selected === rows.length ? t('取消全选') : t('全选')}
								</Button>
							)}
							<References
								workId={workId}
								assetId="main_visual"
								revision={
									data.book.assets.find((a) => a.kind === 'style')?.revision
								}
							/>
						</div>
					</div>
					{draft.impact && (
						<Impact
							data={data}
							scope={draft.impact}
							draft={draft}
							done={back}
							inlineActions={false}
							choice={impactChoice}
							onChoiceChange={setImpactChoice}
						/>
					)}
					{current && (
						<Card padding="compact">
							<div className={s.lineup}>
								<TextInput
									value={current.category}
									aria-label={t('分类')}
									placeholder={t('分类')}
									onChange={(category) => change({ ...current, category })}
								/>
								<TextInput
									value={current.note}
									aria-label={t('说明')}
									placeholder={t('说明')}
									onChange={(note) => change({ ...current, note })}
								/>
								<Button size="sm" onClick={() => edit(undefined)}>
									{t('完成')}
								</Button>
							</div>
						</Card>
					)}
					<div className={s.section}>
						<IllustrationGrid
							data={data}
							workId={workId}
							choices={choices}
							change={draft.content ? change : undefined}
							edit={!revisit ? (c) => edit(c.illustrationId) : undefined}
						/>
					</div>
				</div>
			</Pane>
		</WorkbenchPage>
	)
}
