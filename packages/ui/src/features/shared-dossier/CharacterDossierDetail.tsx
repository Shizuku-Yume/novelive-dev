import type { BibleAssetDto, MessageFocusDto } from '@novelive/creator/contract'
import { Check, MessageSquare, Pencil, Sparkles, X } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Button, Field, StatusTag, Textarea, TextInput } from '../../components'
import type { AssetLabelInfo } from '../../format/asset'
import { humanizeError, localizedMessage } from '../../format/errors'
import { scoped } from '../../i18n'
import { DossierAssetSection } from './DossierAssetSection'
import styles from './DossierDetail.module.css'
import {
	assetMatchesEntity,
	type DossierCharacter,
	type DossierJumpRole,
	type DossierScopeLevel,
	resolveEntryStatusMeta,
	resolveScopeLabel,
	sanitizeDossierText,
	toAssetImageUrl,
} from './dossier-utils'

const t = scoped('shared-dossier')

export interface CharacterDossierDetailProps {
	character: DossierCharacter
	assets?: readonly BibleAssetDto[]
	provenance?: DossierScopeLevel
	assetInfo?: AssetLabelInfo
	compact?: boolean
	onSaveEntry?: (updated: DossierCharacter) => Promise<void> | void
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

export function CharacterDossierDetail({
	character,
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
}: CharacterDossierDetailProps) {
	const [editing, setEditing] = useState(false)
	const [saving, setSaving] = useState(false)
	const [saveError, setSaveError] = useState('')

	const [nameDraft, setNameDraft] = useState(character.name)
	const [aliasesDraft, setAliasesDraft] = useState(
		character.aliases.join(t('、')),
	)
	const [identityDraft, setIdentityDraft] = useState(character.identity ?? '')
	const [personalityDraft, setPersonalityDraft] = useState(
		character.personality ?? '',
	)
	const [speechDraft, setSpeechDraft] = useState(character.speech ?? '')
	const [appearanceDraft, setAppearanceDraft] = useState(
		character.appearance?.description ?? '',
	)
	const [anchorsDraft, setAnchorsDraft] = useState(
		(character.appearance?.anchorFeatures ?? []).join(t('、')),
	)
	const [hairDraft, setHairDraft] = useState(
		character.appearance?.keyColors?.hair ?? '',
	)
	const [eyesDraft, setEyesDraft] = useState(
		character.appearance?.keyColors?.eyes ?? '',
	)
	const [clothingDraft, setClothingDraft] = useState(
		character.appearance?.keyColors?.clothing ?? '',
	)

	const prevIdRef = useRef(character.id)
	useEffect(() => {
		if (prevIdRef.current === character.id) return
		prevIdRef.current = character.id
		setEditing(false)
		setSaving(false)
		setSaveError('')
		setNameDraft(character.name)
		setAliasesDraft(character.aliases.join(t('、')))
		setIdentityDraft(character.identity ?? '')
		setPersonalityDraft(character.personality ?? '')
		setSpeechDraft(character.speech ?? '')
		setAppearanceDraft(character.appearance?.description ?? '')
		setAnchorsDraft((character.appearance?.anchorFeatures ?? []).join(t('、')))
		setHairDraft(character.appearance?.keyColors?.hair ?? '')
		setEyesDraft(character.appearance?.keyColors?.eyes ?? '')
		setClothingDraft(character.appearance?.keyColors?.clothing ?? '')
	}, [character])

	const relatedAssets = useMemo(
		() =>
			assets.filter((asset) =>
				assetMatchesEntity(asset, character.id, [
					'character',
					'expression',
					'variant',
				]),
			),
		[assets, character.id],
	)

	const baseAssets = useMemo(
		() => relatedAssets.filter((a) => a.kind === 'character'),
		[relatedAssets],
	)
	const expressionAssets = useMemo(
		() =>
			relatedAssets.filter(
				(a) => a.kind === 'expression' || a.kind === 'variant',
			),
		[relatedAssets],
	)

	const portraitUrl = useMemo(() => {
		const primary = baseAssets[0] ?? relatedAssets[0]
		return toAssetImageUrl(primary?.cachePath, primary?.revision)
	}, [baseAssets, relatedAssets])

	const statusMeta = resolveEntryStatusMeta(character.status)
	const scopeLabel = resolveScopeLabel(provenance)
	const initial = (character.name.trim().charAt(0) || t('角')).toUpperCase()

	const startEditing = () => {
		setNameDraft(character.name)
		setAliasesDraft(character.aliases.join(t('、')))
		setIdentityDraft(character.identity ?? '')
		setPersonalityDraft(character.personality ?? '')
		setSpeechDraft(character.speech ?? '')
		setAppearanceDraft(character.appearance?.description ?? '')
		setAnchorsDraft((character.appearance?.anchorFeatures ?? []).join(t('、')))
		setHairDraft(character.appearance?.keyColors?.hair ?? '')
		setEyesDraft(character.appearance?.keyColors?.eyes ?? '')
		setClothingDraft(character.appearance?.keyColors?.clothing ?? '')
		setSaveError('')
		setEditing(true)
	}

	const handleSave = async () => {
		if (!onSaveEntry || !nameDraft.trim()) return
		const nextAnchors = anchorsDraft
			.split(/[、,，]/)
			.map((s) => s.trim())
			.filter(Boolean)
		if (nextAnchors.length === 1) {
			setSaveError(t('视觉锚点请填写 2 至 3 项，或留空。'))
			return
		}
		setSaving(true)
		setSaveError('')
		try {
			const nextAliases = aliasesDraft
				.split(/[、,，]/)
				.map((s) => s.trim())
				.filter(Boolean)
			const hasColors = Boolean(
				hairDraft.trim() || eyesDraft.trim() || clothingDraft.trim(),
			)
			const {
				identity: _identity,
				personality: _personality,
				speech: _speech,
				appearance: prevAppearance,
				...baseCharacter
			} = character
			const {
				description: _desc,
				anchorFeatures: _anchors,
				keyColors: _colors,
				...baseAppearance
			} = prevAppearance ?? {}
			const hasRemainingAppearance = Object.keys(baseAppearance).length > 0
			const nextAppearance =
				appearanceDraft.trim() ||
				nextAnchors.length > 0 ||
				hasColors ||
				hasRemainingAppearance
					? {
							...baseAppearance,
							description: appearanceDraft.trim(),
							...(nextAnchors.length > 0
								? { anchorFeatures: nextAnchors.slice(0, 3) }
								: {}),
							...(hasColors
								? {
										keyColors: {
											hair: hairDraft.trim(),
											eyes: eyesDraft.trim(),
											clothing: clothingDraft.trim(),
										},
									}
								: {}),
						}
					: undefined

			const updated: DossierCharacter = {
				...baseCharacter,
				name: nameDraft.trim(),
				aliases: nextAliases,
				...(identityDraft.trim() ? { identity: identityDraft.trim() } : {}),
				...(personalityDraft.trim()
					? { personality: personalityDraft.trim() }
					: {}),
				...(speechDraft.trim() ? { speech: speechDraft.trim() } : {}),
				...(nextAppearance ? { appearance: nextAppearance } : {}),
			}
			await onSaveEntry(updated)
			setEditing(false)
		} catch (cause) {
			const localized = localizedMessage(cause)
			const resolved = localized ?? humanizeError(cause).message
			setSaveError(sanitizeDossierText(resolved, t('保存失败，请重试。')))
		} finally {
			setSaving(false)
		}
	}

	const identityText = sanitizeDossierText(character.identity, '')
	const personalityText = sanitizeDossierText(character.personality, '')
	const speechText = sanitizeDossierText(character.speech, '')
	const appearanceText = sanitizeDossierText(
		character.appearance?.description,
		'',
	)
	const anchorFeatures = (character.appearance?.anchorFeatures ?? [])
		.map((f) => sanitizeDossierText(f, ''))
		.filter(Boolean)

	return (
		<article
			className={[styles.card, compact && styles.cardCompact]
				.filter(Boolean)
				.join(' ')}
			data-testid="shared-dossier-character"
		>
			<header className={styles.header}>
				<div className={styles.headerLeft}>
					<div
						className={[styles.avatar, compact && styles.avatarCompact]
							.filter(Boolean)
							.join(' ')}
					>
						{portraitUrl ? (
							<img
								src={portraitUrl}
								alt={character.name}
								className={styles.avatarImg}
							/>
						) : (
							<span>{initial}</span>
						)}
					</div>
					<div className={styles.titleGroup}>
						<div className={styles.titleRow}>
							<h3
								className={[styles.title, compact && styles.titleCompact]
									.filter(Boolean)
									.join(' ')}
							>
								{character.name}
							</h3>
							<StatusTag size="sm" tone={statusMeta.tone}>
								{statusMeta.label}
							</StatusTag>
							{character.major !== undefined && (
								<StatusTag
									size="sm"
									tone={character.major ? 'active' : 'neutral'}
								>
									{character.major ? t('主要角色') : t('次要角色')}
								</StatusTag>
							)}
							{scopeLabel && (
								<StatusTag size="sm" tone="neutral">
									{scopeLabel}
								</StatusTag>
							)}
						</div>
						<div className={styles.subtitle}>
							{[
								character.originalName &&
								character.originalName !== character.name
									? t('原文名：{{name}}', { name: character.originalName })
									: null,
								character.aliases.length > 0
									? t('别称：{{list}}', {
											list: character.aliases.join(t('、')),
										})
									: null,
								identityText || null,
							]
								.filter(Boolean)
								.join(' · ')}
						</div>
					</div>
				</div>

				<div className={styles.headerActions}>
					{onJumpToArchivist && (
						<Button
							size="sm"
							variant="ghost"
							icon={MessageSquare}
							data-testid={`bible-jump-archivist-${character.id}`}
							onClick={() => onJumpToArchivist(character.id, character.name)}
						>
							{t('找资料员')}
						</Button>
					)}
					{onJumpToProducer && (
						<Button
							size="sm"
							variant="ghost"
							icon={Sparkles}
							data-testid={`bible-jump-producer-${character.id}`}
							onClick={() =>
								onJumpToProducer({
									kind: 'character',
									id: character.id,
									label: character.name,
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
							{t('编辑档案')}
						</Button>
					)}
				</div>
			</header>

			{conflictSlot}

			{editing ? (
				<div className={styles.editForm}>
					<div className={styles.kvGrid}>
						<Field label={t('角色名')}>
							<TextInput value={nameDraft} onChange={setNameDraft} />
						</Field>
						<Field label={t('别称（顿号分隔）')}>
							<TextInput value={aliasesDraft} onChange={setAliasesDraft} />
						</Field>
						<Field label={t('身份定位')}>
							<TextInput value={identityDraft} onChange={setIdentityDraft} />
						</Field>
					</div>
					<Field label={t('性格特征')}>
						<Textarea
							value={personalityDraft}
							onChange={setPersonalityDraft}
							rows={2}
						/>
					</Field>
					<Field label={t('说话风格')}>
						<Textarea value={speechDraft} onChange={setSpeechDraft} rows={2} />
					</Field>
					<Field label={t('外形描述')}>
						<Textarea
							value={appearanceDraft}
							onChange={setAppearanceDraft}
							rows={3}
						/>
					</Field>
					<Field label={t('视觉锚点（2-3 项，顿号分隔）')}>
						<TextInput value={anchorsDraft} onChange={setAnchorsDraft} />
					</Field>
					<div className={styles.kvGrid}>
						<Field label={t('发色')}>
							<TextInput value={hairDraft} onChange={setHairDraft} />
						</Field>
						<Field label={t('瞳色')}>
							<TextInput value={eyesDraft} onChange={setEyesDraft} />
						</Field>
						<Field label={t('服装主色')}>
							<TextInput value={clothingDraft} onChange={setClothingDraft} />
						</Field>
					</div>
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
					{(personalityText || speechText) && (
						<div className={styles.kvGrid}>
							{personalityText && (
								<div className={styles.kvItem}>
									<span className={styles.kvLabel}>{t('性格特征')}</span>
									<span className={styles.kvValue}>{personalityText}</span>
								</div>
							)}
							{speechText && (
								<div className={styles.kvItem}>
									<span className={styles.kvLabel}>{t('说话风格')}</span>
									<span className={styles.kvValue}>{speechText}</span>
								</div>
							)}
						</div>
					)}

					{(appearanceText ||
						anchorFeatures.length > 0 ||
						character.appearance?.keyColors) && (
						<div className={styles.section}>
							<span className={styles.sectionTitle}>{t('外形与视觉锚点')}</span>
							{appearanceText && (
								<div className={styles.proseBox}>{appearanceText}</div>
							)}
							{anchorFeatures.length > 0 && (
								<div className={styles.chipsRow}>
									{anchorFeatures.map((feat) => (
										<span key={feat} className={styles.tagItem}>
											{feat}
										</span>
									))}
								</div>
							)}
							{character.appearance?.keyColors && (
								<div className={styles.kvGrid}>
									{character.appearance.keyColors.hair && (
										<div className={styles.kvItem}>
											<span className={styles.kvLabel}>{t('发色')}</span>
											<span className={styles.kvValue}>
												{sanitizeDossierText(
													character.appearance.keyColors.hair,
													'',
												)}
											</span>
										</div>
									)}
									{character.appearance.keyColors.eyes && (
										<div className={styles.kvItem}>
											<span className={styles.kvLabel}>{t('瞳色')}</span>
											<span className={styles.kvValue}>
												{sanitizeDossierText(
													character.appearance.keyColors.eyes,
													'',
												)}
											</span>
										</div>
									)}
									{character.appearance.keyColors.clothing && (
										<div className={styles.kvItem}>
											<span className={styles.kvLabel}>{t('服装')}</span>
											<span className={styles.kvValue}>
												{sanitizeDossierText(
													character.appearance.keyColors.clothing,
													'',
												)}
											</span>
										</div>
									)}
								</div>
							)}
						</div>
					)}

					{(() => {
						const visualRefs = (
							character.appearance as
								| {
										visualRefs?: Array<{
											path?: string
											description?: string
											label?: string
										}>
								  }
								| undefined
						)?.visualRefs
						const refs =
							visualRefs && visualRefs.length > 0
								? visualRefs
								: character.references
						if (!refs || refs.length === 0) return null
						return (
							<div className={styles.section}>
								<span className={styles.sectionTitle}>{t('视觉参考')}</span>
								<div className={styles.refGrid}>
									{refs.map((ref, idx) => {
										const url = ref.path ? toAssetImageUrl(ref.path) : undefined
										const desc = sanitizeDossierText(
											'label' in ref && ref.label ? ref.label : ref.description,
											t('参考图'),
										)
										return (
											<div
												key={ref.path ?? `${desc}-${idx}`}
												className={styles.refCard}
											>
												{url && (
													<button
														type="button"
														className={styles.refThumbBtn}
														onClick={() => onPreviewImage?.(url, desc)}
													>
														<img
															src={url}
															alt={desc}
															className={styles.refImg}
														/>
													</button>
												)}
												<span className={styles.refDesc}>{desc}</span>
											</div>
										)
									})}
								</div>
							</div>
						)
					})()}

					{character.costumes && character.costumes.length > 0 && (
						<div className={styles.section}>
							<span className={styles.sectionTitle}>{t('造型记录')}</span>
							<div className={styles.listBlock}>
								{character.costumes.map((costume) => {
									const chapterLabel =
										costume.fromChapter && formatChapterLabel
											? sanitizeDossierText(
													formatChapterLabel(costume.fromChapter),
													'',
												)
											: ''
									return (
										<div key={costume.id} className={styles.listRow}>
											<span>
												{sanitizeDossierText(
													costume.description,
													t('造型设定'),
												)}
											</span>
											{chapterLabel && (
												<span className={styles.listRowMeta}>
													{t('自 {{chapter}} 起', { chapter: chapterLabel })}
												</span>
											)}
										</div>
									)
								})}
							</div>
						</div>
					)}

					{character.voice?.samples && character.voice.samples.length > 0 && (
						<div className={styles.section}>
							<span className={styles.sectionTitle}>{t('语录与履历')}</span>
							<div className={styles.listBlock}>
								{character.voice.samples.map((sample) => (
									<div key={sample.paragraphId} className={styles.listRow}>
										<span>
											{t('「{{quote}}」', {
												quote: sanitizeDossierText(sample.quote, ''),
											})}
										</span>
									</div>
								))}
							</div>
						</div>
					)}

					{character.changes && character.changes.length > 0 && (
						<div className={styles.section}>
							<span className={styles.sectionTitle}>{t('人物变化')}</span>
							<div className={styles.listBlock}>
								{character.changes.map((chg) => {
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
						{t('基准造型立绘与候选版本')}
					</span>
					<DossierAssetSection
						assets={baseAssets}
						assetInfo={assetInfo}
						compact={compact}
						emptyText={t('暂未登记角色立绘资产。')}
						onAdoptCandidate={onAdoptCandidate}
						onRestoreVersion={onRestoreVersion}
						onReplaceUpload={onReplaceUpload}
						onPreviewImage={onPreviewImage}
						onJumpToRole={onJumpToRole}
						onJumpToProducer={onJumpToProducer}
					/>
				</div>
			)}

			{expressionAssets.length > 0 && (
				<div className={styles.section}>
					<span className={styles.sectionTitle}>{t('表情与形态差分')}</span>
					<DossierAssetSection
						assets={expressionAssets}
						assetInfo={assetInfo}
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
