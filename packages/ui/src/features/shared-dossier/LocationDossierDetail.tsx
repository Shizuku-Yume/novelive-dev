import type { BibleAssetDto, MessageFocusDto } from '@novelive/creator/contract'
import { Check, MapPin, MessageSquare, Pencil, Sparkles, X } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Button, Field, StatusTag, Textarea, TextInput } from '../../components'
import type { AssetLabelInfo } from '../../format/asset'
import { humanizeError, localizedMessage } from '../../format/errors'
import { scoped } from '../../i18n'
import { DossierAssetSection } from './DossierAssetSection'
import styles from './DossierDetail.module.css'
import {
	assetMatchesEntity,
	type DossierJumpRole,
	type DossierLocation,
	type DossierScopeLevel,
	resolveEntryStatusMeta,
	resolveScopeLabel,
	sanitizeDossierText,
	toAssetImageUrl,
} from './dossier-utils'

const t = scoped('shared-dossier')

export interface LocationDossierDetailProps {
	location: DossierLocation
	assets?: readonly BibleAssetDto[]
	provenance?: DossierScopeLevel
	assetInfo?: AssetLabelInfo
	compact?: boolean
	onSaveEntry?: (updated: DossierLocation) => Promise<void> | void
	onAdoptCandidate?: (
		assetId: string,
		versionId: string,
	) => Promise<void> | void
	onRestoreVersion?: (
		assetId: string,
		versionId: string,
	) => Promise<void> | void
	onReplaceUpload?: (assetId: string, file: File) => Promise<void> | void
	onPreviewImage?: (src: string, title: string) => void
	onJumpToRole?: (role: DossierJumpRole, assetId: string, label: string) => void
	onJumpToArchivist?: (entryId: string, label: string) => void
	onJumpToProducer?: (focus: MessageFocusDto) => void
	conflictSlot?: ReactNode
	formatChapterLabel?: (chapterId: string) => string
}

export function LocationDossierDetail({
	location,
	assets = [],
	provenance,
	assetInfo,
	compact = false,
	onSaveEntry,
	onAdoptCandidate,
	onRestoreVersion,
	onReplaceUpload,
	onPreviewImage,
	onJumpToRole,
	onJumpToArchivist,
	onJumpToProducer,
	conflictSlot,
	formatChapterLabel,
}: LocationDossierDetailProps) {
	const [editing, setEditing] = useState(false)
	const [saving, setSaving] = useState(false)
	const [saveError, setSaveError] = useState('')
	const [nameDraft, setNameDraft] = useState(location.name)
	const [descDraft, setDescDraft] = useState(location.description)

	const prevIdRef = useRef(location.id)
	useEffect(() => {
		if (prevIdRef.current === location.id) return
		prevIdRef.current = location.id
		setEditing(false)
		setSaving(false)
		setSaveError('')
		setNameDraft(location.name)
		setDescDraft(location.description)
	}, [location])

	const relatedAssets = useMemo(
		() =>
			assets.filter((asset) =>
				assetMatchesEntity(asset, location.id, ['location', 'variant']),
			),
		[assets, location.id],
	)

	const baseAssets = useMemo(
		() => relatedAssets.filter((a) => a.kind === 'location'),
		[relatedAssets],
	)
	const variantAssets = useMemo(
		() => relatedAssets.filter((a) => a.kind === 'variant'),
		[relatedAssets],
	)

	const coverUrl = useMemo(() => {
		const primary = baseAssets[0] ?? relatedAssets[0]
		return toAssetImageUrl(primary?.cachePath, primary?.revision)
	}, [baseAssets, relatedAssets])

	const statusMeta = resolveEntryStatusMeta(location.status)
	const scopeLabel = resolveScopeLabel(provenance)

	const startEditing = () => {
		setNameDraft(location.name)
		setDescDraft(location.description)
		setSaveError('')
		setEditing(true)
	}

	const handleSave = async () => {
		if (!onSaveEntry || !nameDraft.trim()) return
		setSaving(true)
		setSaveError('')
		try {
			await onSaveEntry({
				...location,
				name: nameDraft.trim(),
				description: descDraft.trim(),
			})
			setEditing(false)
		} catch (cause) {
			const localized = localizedMessage(cause)
			const resolved = localized ?? humanizeError(cause).message
			setSaveError(sanitizeDossierText(resolved, t('保存失败，请重试。')))
		} finally {
			setSaving(false)
		}
	}

	const descText = sanitizeDossierText(location.description, '')

	return (
		<article
			className={[styles.card, compact && styles.cardCompact]
				.filter(Boolean)
				.join(' ')}
			data-testid="shared-dossier-location"
		>
			<header className={styles.header}>
				<div className={styles.headerLeft}>
					<div
						className={[styles.avatar, compact && styles.avatarCompact]
							.filter(Boolean)
							.join(' ')}
					>
						{coverUrl ? (
							<img
								src={coverUrl}
								alt={location.name}
								className={styles.avatarImg}
							/>
						) : (
							<MapPin size={16} strokeWidth={1.8} aria-hidden="true" />
						)}
					</div>
					<div className={styles.titleGroup}>
						<div className={styles.titleRow}>
							<h3
								className={[styles.title, compact && styles.titleCompact]
									.filter(Boolean)
									.join(' ')}
							>
								{location.name}
							</h3>
							<StatusTag size="sm" tone={statusMeta.tone}>
								{statusMeta.label}
							</StatusTag>
							{scopeLabel && (
								<StatusTag size="sm" tone="neutral">
									{scopeLabel}
								</StatusTag>
							)}
						</div>
						{location.originalName &&
							location.originalName !== location.name && (
								<div className={styles.subtitle}>
									{t('原文名：{{name}}', { name: location.originalName })}
								</div>
							)}
					</div>
				</div>

				<div className={styles.headerActions}>
					{onJumpToArchivist && (
						<Button
							size="sm"
							variant="ghost"
							icon={MessageSquare}
							data-testid={`bible-jump-archivist-${location.id}`}
							onClick={() => onJumpToArchivist(location.id, location.name)}
						>
							{t('找资料员')}
						</Button>
					)}
					{onJumpToProducer && (
						<Button
							size="sm"
							variant="ghost"
							icon={Sparkles}
							data-testid={`bible-jump-producer-${location.id}`}
							onClick={() =>
								onJumpToProducer({
									kind: 'location',
									id: location.id,
									label: location.name,
									...(baseAssets[0] ? { assetId: baseAssets[0].assetId } : {}),
								})
							}
						>
							{t('找制片统筹')}
						</Button>
					)}
					{onSaveEntry && !editing && (
						<Button
							size="sm"
							variant="secondary"
							icon={Pencil}
							onClick={startEditing}
						>
							{t('编辑地点')}
						</Button>
					)}
				</div>
			</header>

			{conflictSlot}

			{editing ? (
				<div className={styles.editForm}>
					<Field label={t('地点名称')}>
						<TextInput value={nameDraft} onChange={setNameDraft} />
					</Field>
					<Field label={t('环境、氛围与关键特征')}>
						<Textarea value={descDraft} onChange={setDescDraft} rows={4} />
					</Field>
					{saveError && <span className={styles.errorNote}>{saveError}</span>}
					<div className={styles.editActions}>
						<Button
							size="sm"
							variant="ghost"
							icon={X}
							disabled={saving}
							onClick={() => setEditing(false)}
						>
							{t('取消')}
						</Button>
						<Button
							size="sm"
							variant="primary"
							icon={Check}
							loading={saving}
							disabled={!nameDraft.trim()}
							onClick={() => void handleSave()}
						>
							{t('保存修改')}
						</Button>
					</div>
				</div>
			) : (
				<>
					{descText && <div className={styles.proseBox}>{descText}</div>}

					{location.variants && location.variants.length > 0 && (
						<div className={styles.section}>
							<span className={styles.sectionTitle}>{t('时段与天气变体')}</span>
							<div className={styles.listBlock}>
								{location.variants.map((variant) => (
									<div key={variant.id} className={styles.listRow}>
										<span>
											{sanitizeDossierText(variant.description, t('场景变体'))}
										</span>
									</div>
								))}
							</div>
						</div>
					)}

					{location.changes && location.changes.length > 0 && (
						<div className={styles.section}>
							<span className={styles.sectionTitle}>{t('场景变化')}</span>
							<div className={styles.listBlock}>
								{location.changes.map((chg) => {
									const chapterLabel =
										chg.chapterId && formatChapterLabel
											? sanitizeDossierText(
													formatChapterLabel(chg.chapterId),
													'',
												)
											: ''
									return (
										<div
											key={`${chg.chapterId}:${chg.field}:${chg.value}`}
											className={styles.listRow}
										>
											<span>{sanitizeDossierText(chg.value, '')}</span>
											{chapterLabel && (
												<span className={styles.listRowMeta}>
													{chapterLabel}
												</span>
											)}
										</div>
									)
								})}
							</div>
						</div>
					)}
				</>
			)}

			{(baseAssets.length > 0 || !compact) && (
				<div className={styles.section}>
					<span className={styles.sectionTitle}>
						{t('基准背景图与候选版本')}
					</span>
					<DossierAssetSection
						assets={baseAssets}
						assetInfo={assetInfo}
						wide
						compact={compact}
						emptyText={t('暂未生成该地点背景图。')}
						onAdoptCandidate={onAdoptCandidate}
						onRestoreVersion={onRestoreVersion}
						onReplaceUpload={onReplaceUpload}
						onPreviewImage={onPreviewImage}
						onJumpToRole={onJumpToRole}
						onJumpToProducer={onJumpToProducer}
					/>
				</div>
			)}

			{variantAssets.length > 0 && (
				<div className={styles.section}>
					<span className={styles.sectionTitle}>{t('昼夜与天气变体图')}</span>
					<DossierAssetSection
						assets={variantAssets}
						assetInfo={assetInfo}
						wide
						compact={compact}
						onAdoptCandidate={onAdoptCandidate}
						onRestoreVersion={onRestoreVersion}
						onReplaceUpload={onReplaceUpload}
						onPreviewImage={onPreviewImage}
						onJumpToRole={onJumpToRole}
						onJumpToProducer={onJumpToProducer}
					/>
				</div>
			)}
		</article>
	)
}
