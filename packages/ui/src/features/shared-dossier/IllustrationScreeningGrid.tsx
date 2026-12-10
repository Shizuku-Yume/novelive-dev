import type { BibleAssetDto, CanvasItemDto } from '@novelive/creator/contract'
import { Check, Crop, Maximize2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
	Button,
	Checkbox,
	Field,
	Modal,
	StatusTag,
	Textarea,
	TextInput,
} from '../../components'
import { scoped } from '../../i18n'
import { sanitizeDossierText, toAssetImageUrl } from './dossier-utils'
import styles from './IllustrationScreeningGrid.module.css'

const t = scoped('shared-dossier')

export interface IllustrationScreeningGridProps {
	items: readonly CanvasItemDto[]
	assets?: readonly BibleAssetDto[]
	confirmed?: boolean
	busy?: boolean
	confirmLabel?: string
	onSelectionChange?: (selectedIds: string[], note: string) => void
	onConfirm?: (selectedIds: string[], note: string) => Promise<void> | void
}

export function IllustrationScreeningGrid({
	items,
	assets = [],
	confirmed = false,
	busy = false,
	confirmLabel,
	onSelectionChange,
	onConfirm,
}: IllustrationScreeningGridProps) {
	const [selectedIds, setSelectedIds] = useState<string[]>(() =>
		items.filter((item) => item.selected !== false).map((item) => item.itemId),
	)
	const [note, setNote] = useState('')
	const [cropNotes, setCropNotes] = useState<Record<string, string>>({})
	const [inspectItem, setInspectItem] = useState<CanvasItemDto | null>(null)
	const [inspectNoteDraft, setInspectNoteDraft] = useState('')

	useEffect(() => {
		const initial = items
			.filter((item) => item.selected !== false)
			.map((item) => item.itemId)
		setSelectedIds(initial)
	}, [items])

	const assetsById = useMemo(() => {
		const map = new Map<string, BibleAssetDto>()
		for (const asset of assets) {
			map.set(asset.assetId, asset)
		}
		return map
	}, [assets])

	const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

	const buildCombinedNote = (
		baseNote: string,
		perItemNotes: Record<string, string>,
	): string => {
		const parts: string[] = []
		if (baseNote.trim()) parts.push(baseNote.trim())
		for (const item of items) {
			const focusText = perItemNotes[item.itemId]?.trim()
			if (focusText) {
				const title = sanitizeDossierText(item.title, item.itemId)
				parts.push(
					t('{{title}}（裁切焦点：{{focus}}）', {
						title,
						focus: focusText,
					}),
				)
			}
		}
		return parts.join('\n')
	}

	const emitChange = (
		nextIds: string[],
		nextNote: string,
		nextCropNotes: Record<string, string>,
	) => {
		onSelectionChange?.(nextIds, buildCombinedNote(nextNote, nextCropNotes))
	}

	const toggleItem = (itemId: string, checked: boolean) => {
		const next = checked
			? Array.from(new Set([...selectedIds, itemId]))
			: selectedIds.filter((id) => id !== itemId)
		setSelectedIds(next)
		emitChange(next, note, cropNotes)
	}

	const handleSelectAll = () => {
		const next = items.map((item) => item.itemId)
		setSelectedIds(next)
		emitChange(next, note, cropNotes)
	}

	const handleClearAll = () => {
		setSelectedIds([])
		emitChange([], note, cropNotes)
	}

	const openInspect = (item: CanvasItemDto) => {
		setInspectItem(item)
		setInspectNoteDraft(cropNotes[item.itemId] ?? '')
	}

	const saveInspectNote = () => {
		if (!inspectItem) return
		const nextCropNotes = {
			...cropNotes,
			[inspectItem.itemId]: inspectNoteDraft.trim(),
		}
		setCropNotes(nextCropNotes)
		emitChange(selectedIds, note, nextCropNotes)
		setInspectItem(null)
	}

	const inspectUrl = inspectItem
		? toAssetImageUrl(
				inspectItem.cachePath ??
					assetsById.get(inspectItem.assetId ?? inspectItem.itemId)?.cachePath,
				inspectItem.revision,
			)
		: undefined

	return (
		<div className={styles.root} data-testid="shared-dossier-illustrations">
			<div className={styles.toolbar}>
				<div className={styles.stats}>
					<span className="tabular-nums">
						{t('已选 {{selected}} / {{total}} 张用于改编参考', {
							selected: selectedIds.length,
							total: items.length,
						})}
					</span>
					<StatusTag size="sm" tone={confirmed ? 'success' : 'warning'}>
						{confirmed ? t('已确认') : t('待筛选')}
					</StatusTag>
				</div>

				{items.length > 0 && (
					<div className={styles.toolbarActions}>
						<Button
							size="sm"
							variant="ghost"
							disabled={busy}
							onClick={handleSelectAll}
						>
							{t('全选')}
						</Button>
						<Button
							size="sm"
							variant="ghost"
							disabled={busy}
							onClick={handleClearAll}
						>
							{t('清空')}
						</Button>
					</div>
				)}
			</div>

			{items.length === 0 ? (
				<div className={styles.emptyBox}>
					{t('当前原作未导入需要筛选的插图。')}
				</div>
			) : (
				<div className={styles.grid}>
					{items.map((item) => {
						const asset = assetsById.get(item.assetId ?? item.itemId)
						const imgUrl = toAssetImageUrl(
							item.cachePath ?? asset?.cachePath,
							item.revision ?? asset?.revision,
						)
						const isSelected = selectedSet.has(item.itemId)
						const title = sanitizeDossierText(item.title, t('原作插图'))
						const hints: string[] = []
						if (item.subtitle) {
							const cleanSub = sanitizeDossierText(item.subtitle, '')
							if (cleanSub) hints.push(cleanSub)
						}
						for (const f of item.meta ?? []) {
							const cleanVal = sanitizeDossierText(f.value, '')
							if (cleanVal) hints.push(`${f.label}: ${cleanVal}`)
						}
						if (asset?.depicts?.characters?.length) {
							hints.push(
								t('人物 {{count}}', {
									count: asset.depicts.characters.length,
								}),
							)
						}
						const cropFocus = cropNotes[item.itemId]

						return (
							<div
								key={item.itemId}
								data-testid={`illustration-card-${item.itemId}`}
								className={[styles.card, isSelected && styles.cardSelected]
									.filter(Boolean)
									.join(' ')}
							>
								<div className={styles.thumbWrap}>
									<button
										type="button"
										className={styles.thumbBtn}
										aria-label={t('预览 {{title}}', { title })}
										onClick={() => openInspect(item)}
									>
										{imgUrl ? (
											<img
												src={imgUrl}
												alt={title}
												className={styles.thumbImg}
											/>
										) : (
											<div className={styles.thumbPlaceholder}>
												{t('暂无预览')}
											</div>
										)}
									</button>
									<button
										type="button"
										className={styles.cropBtn}
										onClick={() => openInspect(item)}
									>
										{imgUrl ? (
											<Crop size={11} strokeWidth={1.8} />
										) : (
											<Maximize2 size={11} strokeWidth={1.8} />
										)}
										<span>{t('查看与裁切焦点')}</span>
									</button>
								</div>

								<div className={styles.cardHead}>
									<Checkbox
										checked={isSelected}
										disabled={busy}
										label={<span className={styles.cardTitle}>{title}</span>}
										onChange={(checked) => toggleItem(item.itemId, checked)}
									/>
								</div>

								{hints.length > 0 && (
									<div className={styles.badgesRow}>
										{hints.slice(0, 3).map((hint) => (
											<StatusTag key={hint} size="sm" tone="neutral">
												{hint}
											</StatusTag>
										))}
									</div>
								)}

								{cropFocus && (
									<span className={styles.cropHint}>
										{t('焦点：{{text}}', { text: cropFocus })}
									</span>
								)}
							</div>
						)
					})}
				</div>
			)}

			{(onConfirm || onSelectionChange) && items.length > 0 && (
				<div className={styles.noteSection}>
					<Field label={t('插图使用说明（可选）')}>
						<Textarea
							value={note}
							onChange={(val) => {
								setNote(val)
								emitChange(selectedIds, val, cropNotes)
							}}
							rows={2}
							maxRows={4}
							disabled={busy}
							placeholder={t(
								'例如：保留主角正面人设彩图作为参考，跳过章节装饰花边。',
							)}
						/>
					</Field>
				</div>
			)}

			{onConfirm && (
				<div className={styles.confirmRow}>
					<Button
						variant="primary"
						size="sm"
						icon={Check}
						loading={busy}
						disabled={busy}
						onClick={() =>
							void onConfirm(selectedIds, buildCombinedNote(note, cropNotes))
						}
					>
						{confirmLabel ?? t('确认插图筛选')}
					</Button>
				</div>
			)}

			<Modal
				open={inspectItem !== null}
				title={
					inspectItem
						? sanitizeDossierText(inspectItem.title, t('插图详情'))
						: t('插图详情')
				}
				onClose={() => setInspectItem(null)}
				width={640}
				footer={
					<>
						<Button
							size="sm"
							variant="ghost"
							onClick={() => setInspectItem(null)}
						>
							{t('关闭')}
						</Button>
						<Button size="sm" variant="primary" onClick={saveInspectNote}>
							{t('保存裁切焦点备注')}
						</Button>
					</>
				}
			>
				{inspectItem && (
					<div className={styles.modalBody}>
						{inspectUrl && (
							<img
								src={inspectUrl}
								alt={sanitizeDossierText(inspectItem.title, t('插图预览'))}
								className={styles.modalImg}
							/>
						)}
						<Field label={t('裁切区域与参考焦点备注')}>
							<TextInput
								value={inspectNoteDraft}
								onChange={setInspectNoteDraft}
								placeholder={t('例如：取左侧黑发少女的服装与发色作为参考')}
							/>
						</Field>
					</div>
				)}
			</Modal>
		</div>
	)
}
