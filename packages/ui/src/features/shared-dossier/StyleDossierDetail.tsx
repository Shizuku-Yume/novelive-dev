import type { BibleAssetDto, MessageFocusDto } from '@novelive/creator/contract'
import {
	Check,
	MessageSquare,
	Palette,
	Pencil,
	Sparkles,
	X,
} from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Banner, Button, Field, StatusTag, Textarea } from '../../components'
import type { AssetLabelInfo } from '../../format/asset'
import { humanizeError, localizedMessage } from '../../format/errors'
import { scoped } from '../../i18n'
import { DossierAssetSection } from './DossierAssetSection'
import styles from './DossierDetail.module.css'
import {
	type DossierJumpRole,
	type DossierScopeLevel,
	type DossierStyle,
	resolveEntryStatusMeta,
	resolveScopeLabel,
	sanitizeDossierText,
	toAssetImageUrl,
} from './dossier-utils'

const t = scoped('shared-dossier')

export interface StyleDossierDetailProps {
	styleEntry: DossierStyle
	assets?: readonly BibleAssetDto[]
	provenance?: DossierScopeLevel
	assetInfo?: AssetLabelInfo
	compact?: boolean
	onSaveEntry?: (updated: DossierStyle) => Promise<void> | void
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

function resolveStyleSourceLabel(
	source: DossierStyle['source'],
): string | null {
	if (!source) return null
	switch (source.kind) {
		case 'library':
			return t('画风库绑定')
		case 'illustration':
			return t('原作彩图')
		case 'sample':
			return t('画风样张定稿')
		case 'none':
			return t('纯文字基调')
	}
}

export function StyleDossierDetail({
	styleEntry,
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
}: StyleDossierDetailProps) {
	const [editing, setEditing] = useState(false)
	const [saving, setSaving] = useState(false)
	const [saveError, setSaveError] = useState('')
	const [descDraft, setDescDraft] = useState(styleEntry.description)
	const [narrationDraft, setNarrationDraft] = useState(
		styleEntry.narration ?? '',
	)
	const [supplementDraft, setSupplementDraft] = useState(
		styleEntry.supplement ?? '',
	)

	const prevIdRef = useRef(styleEntry.id)
	useEffect(() => {
		if (prevIdRef.current === styleEntry.id) return
		prevIdRef.current = styleEntry.id
		setEditing(false)
		setSaving(false)
		setSaveError('')
		setDescDraft(styleEntry.description)
		setNarrationDraft(styleEntry.narration ?? '')
		setSupplementDraft(styleEntry.supplement ?? '')
	}, [styleEntry])

	const styleAssets = useMemo(
		() => assets.filter((asset) => asset.kind === 'style'),
		[assets],
	)

	const statusMeta = resolveEntryStatusMeta(styleEntry.status)
	const scopeLabel = resolveScopeLabel(provenance)
	const sourceLabel = resolveStyleSourceLabel(styleEntry.source)

	const startEditing = () => {
		setDescDraft(styleEntry.description)
		setNarrationDraft(styleEntry.narration ?? '')
		setSupplementDraft(styleEntry.supplement ?? '')
		setSaveError('')
		setEditing(true)
	}

	const handleSave = async () => {
		if (!onSaveEntry || !descDraft.trim()) return
		setSaving(true)
		setSaveError('')
		try {
			const {
				narration: _narration,
				supplement: _supplement,
				...baseStyle
			} = styleEntry
			await onSaveEntry({
				...baseStyle,
				description: descDraft.trim(),
				...(narrationDraft.trim() ? { narration: narrationDraft.trim() } : {}),
				...(supplementDraft.trim()
					? { supplement: supplementDraft.trim() }
					: {}),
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

	const descText = sanitizeDossierText(styleEntry.description, '')
	const narrationText = sanitizeDossierText(styleEntry.narration, '')
	const supplementText = sanitizeDossierText(styleEntry.supplement, '')

	return (
		<article
			className={[styles.card, compact && styles.cardCompact]
				.filter(Boolean)
				.join(' ')}
			data-testid="shared-dossier-style"
		>
			<header className={styles.header}>
				<div className={styles.headerLeft}>
					<div
						className={[styles.avatar, compact && styles.avatarCompact]
							.filter(Boolean)
							.join(' ')}
					>
						<Palette size={17} strokeWidth={1.8} aria-hidden="true" />
					</div>
					<div className={styles.titleGroup}>
						<div className={styles.titleRow}>
							<h3
								className={[styles.title, compact && styles.titleCompact]
									.filter(Boolean)
									.join(' ')}
							>
								{t('画风与视觉基准')}
							</h3>
							<StatusTag size="sm" tone={statusMeta.tone}>
								{statusMeta.label}
							</StatusTag>
							{sourceLabel && (
								<StatusTag size="sm" tone="neutral">
									{sourceLabel}
								</StatusTag>
							)}
							{scopeLabel && (
								<StatusTag size="sm" tone="neutral">
									{scopeLabel}
								</StatusTag>
							)}
						</div>
					</div>
				</div>

				<div className={styles.headerActions}>
					{onJumpToArchivist && (
						<Button
							size="sm"
							variant="ghost"
							icon={MessageSquare}
							data-testid={`bible-jump-archivist-${styleEntry.id}`}
							onClick={() =>
								onJumpToArchivist(styleEntry.id, t('画风与视觉基准'))
							}
						>
							{t('找资料员')}
						</Button>
					)}
					{onJumpToProducer && (
						<Button
							size="sm"
							variant="ghost"
							icon={Sparkles}
							data-testid={`bible-jump-producer-${styleEntry.id}`}
							onClick={() =>
								onJumpToProducer({
									kind: 'style',
									id: styleEntry.id,
									label: t('画风与视觉基准'),
									...(styleAssets[0]
										? { assetId: styleAssets[0].assetId }
										: {}),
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
							{t('编辑画风')}
						</Button>
					)}
				</div>
			</header>

			{conflictSlot}

			{styleEntry.noReferenceImage && (
				<Banner kind="warning">
					{t(
						'当前暂无参考图，生成效果会偏向模型默认风格；选中下方样张或上传参考图即可锁定画风。',
					)}
				</Banner>
			)}

			{editing ? (
				<div className={styles.editForm}>
					<Field label={t('核心画风描述')}>
						<Textarea value={descDraft} onChange={setDescDraft} rows={4} />
					</Field>
					<Field label={t('本作补充要求（可选）')}>
						<Textarea
							value={supplementDraft}
							onChange={setSupplementDraft}
							rows={2}
						/>
					</Field>
					<Field label={t('旁白与叙事基调（可选）')}>
						<Textarea
							value={narrationDraft}
							onChange={setNarrationDraft}
							rows={2}
						/>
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
							disabled={!descDraft.trim()}
							onClick={() => void handleSave()}
						>
							{t('保存修改')}
						</Button>
					</div>
				</div>
			) : (
				<>
					{descText && (
						<div className={styles.section}>
							<span className={styles.sectionTitle}>{t('画风描述与锚点')}</span>
							<div className={styles.proseBox}>{descText}</div>
						</div>
					)}
					{supplementText && (
						<div className={styles.section}>
							<span className={styles.sectionTitle}>{t('本作视觉补充')}</span>
							<div className={styles.proseBox}>{supplementText}</div>
						</div>
					)}
					{narrationText && (
						<div className={styles.section}>
							<span className={styles.sectionTitle}>{t('叙事与镜头基调')}</span>
							<div className={styles.proseBox}>{narrationText}</div>
						</div>
					)}
				</>
			)}

			{styleEntry.references && styleEntry.references.length > 0 && (
				<div className={styles.section}>
					<span className={styles.sectionTitle}>{t('画风参考图')}</span>
					<div className={styles.refGrid}>
						{styleEntry.references.map((ref) => {
							const url = toAssetImageUrl(ref.path)
							const desc = sanitizeDossierText(ref.description, t('参考图'))
							return (
								<div key={ref.path} className={styles.refCard}>
									{url && (
										<button
											type="button"
											className={styles.refThumbBtn}
											onClick={() => onPreviewImage?.(url, desc)}
										>
											<img src={url} alt={desc} className={styles.refImg} />
										</button>
									)}
									<span className={styles.refDesc}>{desc}</span>
								</div>
							)
						})}
					</div>
				</div>
			)}

			<div className={styles.section}>
				<span className={styles.sectionTitle}>{t('主视觉与样张候选')}</span>
				<DossierAssetSection
					assets={styleAssets}
					assetInfo={assetInfo}
					compact={compact}
					emptyText={t(
						'暂未生成画风样张，可点击「找画师修改」试画或上传本地参考图。',
					)}
					onAdoptCandidate={onAdoptCandidate}
					onRestoreVersion={onRestoreVersion}
					onReplaceUpload={onReplaceUpload}
					onPreviewImage={onPreviewImage}
					onJumpToRole={onJumpToRole}
					onJumpToProducer={onJumpToProducer}
				/>
			</div>
		</article>
	)
}
