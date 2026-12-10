import type { BibleAssetDto } from '@novelive/creator/contract'
import {
	Check,
	Eye,
	Maximize2,
	Paintbrush,
	RotateCcw,
	Upload,
} from 'lucide-react'
import { type ChangeEvent, useRef, useState } from 'react'
import { Button, StatusTag } from '../../components'
import { type AssetLabelInfo, formatAssetLabel } from '../../format/asset'
import { scoped } from '../../i18n'
import styles from './DossierAssetSection.module.css'
import {
	type DossierJumpRole,
	resolveAssetStatusMeta,
	resolveVersionOriginLabel,
	resolveVersionStatusLabel,
	sanitizeDossierText,
	toAssetImageUrl,
} from './dossier-utils'

const t = scoped('shared-dossier')

export interface DossierAssetSectionProps {
	assets: readonly BibleAssetDto[]
	assetInfo?: AssetLabelInfo
	wide?: boolean
	compact?: boolean
	emptyText?: string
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
}

function AssetBlock({
	asset,
	assetInfo,
	wide,
	compact,
	onAdoptCandidate,
	onRestoreVersion,
	onReplaceUpload,
	onPreviewImage,
	onJumpToRole,
}: {
	asset: BibleAssetDto
	assetInfo?: AssetLabelInfo
	wide?: boolean
	compact?: boolean
	onAdoptCandidate?: DossierAssetSectionProps['onAdoptCandidate']
	onRestoreVersion?: DossierAssetSectionProps['onRestoreVersion']
	onReplaceUpload?: DossierAssetSectionProps['onReplaceUpload']
	onPreviewImage?: DossierAssetSectionProps['onPreviewImage']
	onJumpToRole?: DossierAssetSectionProps['onJumpToRole']
}) {
	const fileInputRef = useRef<HTMLInputElement | null>(null)
	const [busyKey, setBusyKey] = useState<string | null>(null)

	const label = formatAssetLabel(asset.assetId, assetInfo)
	const statusMeta = resolveAssetStatusMeta(asset.status)
	const versions = asset.versions ?? []

	const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0]
		event.target.value = ''
		if (!file || !onReplaceUpload) return
		setBusyKey('upload')
		try {
			await onReplaceUpload(asset.assetId, file)
		} finally {
			setBusyKey(null)
		}
	}

	const fallbackUrl = toAssetImageUrl(asset.cachePath, asset.revision)

	return (
		<div
			className={styles.assetBlock}
			data-testid={`dossier-asset-${asset.assetId}`}
		>
			<div className={styles.assetHeader}>
				<div className={styles.assetTitleRow}>
					<span className={styles.assetTitle}>{label}</span>
					<StatusTag size="sm" tone={statusMeta.tone}>
						{statusMeta.label}
					</StatusTag>
					{asset.revision > 0 && (
						<span className={`tabular-nums ${styles.revBadge}`}>
							v{asset.revision}
						</span>
					)}
				</div>

				<div className={styles.assetActions}>
					{onReplaceUpload && (
						<>
							<input
								ref={fileInputRef}
								type="file"
								accept="image/*"
								className={styles.hiddenFileInput}
								onChange={(event) => void handleFileChange(event)}
							/>
							<Button
								size="sm"
								variant="secondary"
								icon={Upload}
								loading={busyKey === 'upload'}
								disabled={busyKey !== null}
								onClick={() => fileInputRef.current?.click()}
							>
								{t('上传替换')}
							</Button>
						</>
					)}
					{onJumpToRole && (
						<>
							<Button
								size="sm"
								variant="ghost"
								icon={Paintbrush}
								onClick={() => onJumpToRole('painter', asset.assetId, label)}
							>
								{t('找画师修改')}
							</Button>
							<Button
								size="sm"
								variant="ghost"
								icon={Eye}
								onClick={() =>
									onJumpToRole('art_supervisor', asset.assetId, label)
								}
							>
								{t('找美术监修')}
							</Button>
						</>
					)}
				</div>
			</div>

			{versions.length > 0 ? (
				<div
					className={[styles.versionGrid, compact && styles.versionGridCompact]
						.filter(Boolean)
						.join(' ')}
				>
					{versions.map((ver, index) => {
						const isAdopted =
							ver.status === 'adopted' ||
							asset.activeVersionId === ver.versionId
						const isCandidate = !isAdopted && ver.status === 'candidate'
						const imgUrl =
							toAssetImageUrl(ver.cachePath, asset.revision) ??
							(isAdopted ? fallbackUrl : undefined)
						const versionLabel = t('版本 {{index}}', { index: index + 1 })
						const note = sanitizeDossierText(
							ver.inspectionSummary ?? ver.promptSummary,
							'',
						)

						const handleThumbClick = async () => {
							if (isCandidate && onAdoptCandidate) {
								setBusyKey(`adopt:${ver.versionId}`)
								try {
									await onAdoptCandidate(asset.assetId, ver.versionId)
								} finally {
									setBusyKey(null)
								}
								return
							}
							if (imgUrl && onPreviewImage) {
								onPreviewImage(imgUrl, `${label} · ${versionLabel}`)
							}
						}

						return (
							<div key={ver.versionId} className={styles.versionCard}>
								<div style={{ position: 'relative' }}>
									<button
										type="button"
										disabled={busyKey !== null}
										data-testid={`crew-candidate-thumb-${asset.assetId}-${ver.versionId}`}
										aria-pressed={isAdopted}
										title={
											isCandidate && onAdoptCandidate
												? t('点击定稿采用此版本')
												: versionLabel
										}
										className={[
											styles.thumbButton,
											wide && styles.thumbButtonWide,
											isAdopted && styles.thumbAdopted,
										]
											.filter(Boolean)
											.join(' ')}
										onClick={() => void handleThumbClick()}
									>
										{imgUrl ? (
											<img
												src={imgUrl}
												alt={`${label} ${versionLabel}`}
												className={styles.thumbImg}
											/>
										) : (
											<div className={styles.thumbEmpty}>{t('暂无预览')}</div>
										)}
										{isAdopted ? (
											<span className={styles.thumbTopBadge}>{t('已选')}</span>
										) : (
											<span className={styles.thumbTopMuted}>
												{resolveVersionStatusLabel(ver.status)}
											</span>
										)}
										<span className={styles.thumbBottomLab}>
											{resolveVersionOriginLabel(ver.origin)}
										</span>
									</button>
									{imgUrl && onPreviewImage && (
										<button
											type="button"
											className={styles.zoomBtn}
											aria-label={t('查看大图')}
											onClick={() =>
												onPreviewImage(imgUrl, `${label} · ${versionLabel}`)
											}
										>
											<Maximize2 size={11} strokeWidth={1.8} />
										</button>
									)}
								</div>

								<div className={styles.versionActions}>
									{isAdopted && (
										<span className={styles.versionStatusLabel}>
											{t('已定稿')}
										</span>
									)}
									{isCandidate && onAdoptCandidate && (
										<Button
											size="sm"
											variant="secondary"
											icon={Check}
											loading={busyKey === `adopt:${ver.versionId}`}
											disabled={busyKey !== null}
											onClick={() => {
												setBusyKey(`adopt:${ver.versionId}`)
												void Promise.resolve(
													onAdoptCandidate(asset.assetId, ver.versionId),
												).finally(() => setBusyKey(null))
											}}
										>
											{t('设为定稿')}
										</Button>
									)}
									{!isAdopted && !isCandidate && onRestoreVersion && (
										<Button
											size="sm"
											variant="ghost"
											icon={RotateCcw}
											loading={busyKey === `restore:${ver.versionId}`}
											disabled={busyKey !== null}
											onClick={() => {
												setBusyKey(`restore:${ver.versionId}`)
												void Promise.resolve(
													onRestoreVersion(asset.assetId, ver.versionId),
												).finally(() => setBusyKey(null))
											}}
										>
											{t('恢复此版')}
										</Button>
									)}
								</div>
								{note && (
									<span className={styles.versionNote} title={note}>
										{note}
									</span>
								)}
							</div>
						)
					})}
				</div>
			) : fallbackUrl ? (
				<div
					className={[styles.versionGrid, compact && styles.versionGridCompact]
						.filter(Boolean)
						.join(' ')}
				>
					<div className={styles.versionCard}>
						<button
							type="button"
							className={[
								styles.thumbButton,
								wide && styles.thumbButtonWide,
								asset.status === 'drawn' && styles.thumbAdopted,
							]
								.filter(Boolean)
								.join(' ')}
							onClick={() => onPreviewImage?.(fallbackUrl, label)}
						>
							<img src={fallbackUrl} alt={label} className={styles.thumbImg} />
							{asset.status === 'drawn' && (
								<span className={styles.thumbTopBadge}>{t('已选')}</span>
							)}
						</button>
					</div>
				</div>
			) : (
				<div className={styles.emptyAssetHint}>
					{t('暂未生成候选图，可直接上传本地图片或联系画师绘制。')}
				</div>
			)}
		</div>
	)
}

export function DossierAssetSection({
	assets,
	assetInfo,
	wide,
	compact,
	emptyText,
	onAdoptCandidate,
	onRestoreVersion,
	onReplaceUpload,
	onPreviewImage,
	onJumpToRole,
}: DossierAssetSectionProps) {
	if (assets.length === 0) {
		return emptyText ? (
			<div className={styles.emptyAssetHint}>{emptyText}</div>
		) : null
	}

	return (
		<div className={styles.assetList}>
			{assets.map((asset) => (
				<AssetBlock
					key={asset.assetId}
					asset={asset}
					assetInfo={assetInfo}
					wide={wide}
					compact={compact}
					onAdoptCandidate={onAdoptCandidate}
					onRestoreVersion={onRestoreVersion}
					onReplaceUpload={onReplaceUpload}
					onPreviewImage={onPreviewImage}
					onJumpToRole={onJumpToRole}
				/>
			))}
		</div>
	)
}
