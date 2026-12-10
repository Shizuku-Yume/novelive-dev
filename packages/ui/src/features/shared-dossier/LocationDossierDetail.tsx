import type { BibleAssetDto } from '@novelive/creator/contract'
import { Check, MapPin, MessageSquare, Pencil, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, Field, StatusTag, Textarea, TextInput } from '../../components'
import type { AssetLabelInfo } from '../../format/asset'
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
}: LocationDossierDetailProps) {
	const [editing, setEditing] = useState(false)
	const [saving, setSaving] = useState(false)
	const [saveError, setSaveError] = useState('')
	const [nameDraft, setNameDraft] = useState(location.name)
	const [descDraft, setDescDraft] = useState(location.description)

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
			setSaveError(
				cause instanceof Error
					? sanitizeDossierText(cause.message, t('保存失败，请重试。'))
					: t('保存失败，请重试。'),
			)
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
							onClick={() => onJumpToArchivist(location.id, location.name)}
						>
							{t('找资料员')}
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
											{sanitizeDossierText(variant.description, variant.id)}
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
								{location.changes.map((chg) => (
									<div
										key={`${chg.chapterId}:${chg.field}:${chg.value}`}
										className={styles.listRow}
									>
										<span>{sanitizeDossierText(chg.value, '')}</span>
									</div>
								))}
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
					/>
				</div>
			)}
		</article>
	)
}
