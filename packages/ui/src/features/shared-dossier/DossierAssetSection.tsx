import type { BibleAssetDto, MessageFocusDto } from '@novelive/creator/contract'
import {
	Check,
	Ellipsis,
	Eye,
	Maximize2,
	MessageSquare,
	Paintbrush,
	RotateCcw,
	Upload,
} from 'lucide-react'
import { type ChangeEvent, useRef, useState } from 'react'
import {
	Card,
	Dropdown,
	type DropdownItem,
	IconButton,
	StatusTag,
} from '../../components'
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
	onJumpToProducer?: (focus: MessageFocusDto) => void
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
	onJumpToProducer,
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
	onJumpToProducer?: DossierAssetSectionProps['onJumpToProducer']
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

	const runBusy = (key: string, action: () => Promise<void> | void) => {
		setBusyKey(key)
		void Promise.resolve(action()).finally(() => setBusyKey(null))
	}

	const assetMenuItems: DropdownItem[] = []
	if (onReplaceUpload) {
		assetMenuItems.push({
			label: t('上传替换'),
			icon: Upload,
			disabled: busyKey !== null,
			testId: `dossier-upload-btn-${asset.assetId}`,
			onSelect: () => fileInputRef.current?.click(),
		})
	}
	if (onJumpToRole) {
		assetMenuItems.push(
			{
				label: t('找画师修改'),
				icon: Paintbrush,
				disabled: busyKey !== null,
				testId: `dossier-jump-painter-${asset.assetId}`,
				onSelect: () => onJumpToRole('painter', asset.assetId, label),
			},
			{
				label: t('找美术监修'),
				icon: Eye,
				disabled: busyKey !== null,
				testId: `dossier-jump-supervisor-${asset.assetId}`,
				onSelect: () => onJumpToRole('art_supervisor', asset.assetId, label),
			},
		)
	}
	if (onJumpToProducer) {
		assetMenuItems.push({
			label: t('找制片统筹'),
			icon: MessageSquare,
			disabled: busyKey !== null,
			testId: `dossier-jump-producer-${asset.assetId}`,
			onSelect: () =>
				onJumpToProducer({
					kind: asset.kind === 'cg' ? 'cg' : 'asset',
					id: asset.assetId,
					label,
					assetId: asset.assetId,
				}),
		})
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
				{onReplaceUpload && (
					<input
						ref={fileInputRef}
						type="file"
						accept="image/*"
						aria-label={t('上传替换 {{label}}', { label })}
						data-testid={`dossier-upload-input-${asset.assetId}`}
						hidden
						onChange={(event) => void handleFileChange(event)}
					/>
				)}
				{assetMenuItems.length > 0 && (
					<Dropdown
						className={styles.assetMenuBtn}
						label={t('素材操作')}
						trigger={
							<Ellipsis size={15} strokeWidth={1.8} aria-hidden="true" />
						}
						triggerTestId={`dossier-asset-menu-${asset.assetId}`}
						items={assetMenuItems}
					/>
				)}
			</div>

			{versions.length > 0 ? (
				<div
					className={[styles.versionGrid, compact && styles.versionGridCompact]
						.filter(Boolean)
						.join(' ')}
				>
					{(() => {
						const activeIndex = versions.findIndex(
							(v) =>
								v.status === 'adopted' || asset.activeVersionId === v.versionId,
						)
						const restoreHandler = onRestoreVersion ?? onAdoptCandidate
						return versions.map((ver, index) => {
							const isAdopted =
								ver.status === 'adopted' ||
								asset.activeVersionId === ver.versionId
							const isHistorical =
								!isAdopted &&
								(ver.status === 'rejected' ||
									ver.origin === 'user' ||
									(activeIndex !== -1 && index < activeIndex))
							const isCandidate = !isAdopted && !isHistorical
							const imgUrl =
								toAssetImageUrl(ver.cachePath, asset.revision) ??
								(isAdopted ? fallbackUrl : undefined)
							const versionLabel = t('版本 {{index}}', { index: index + 1 })
							const note = sanitizeDossierText(
								ver.inspectionSummary ?? ver.promptSummary,
								'',
							)

							const versionActions: DropdownItem[] = []
							if (isCandidate && onAdoptCandidate) {
								versionActions.push({
									label: t('设为定稿'),
									icon: Check,
									disabled: busyKey !== null,
									testId: `dossier-adopt-version-${asset.assetId}-${ver.versionId}`,
									onSelect: () =>
										runBusy(`adopt:${ver.versionId}`, () =>
											onAdoptCandidate(asset.assetId, ver.versionId),
										),
								})
							}
							if (isHistorical && restoreHandler) {
								versionActions.push({
									label: t('恢复此版'),
									icon: RotateCcw,
									disabled: busyKey !== null,
									testId: `dossier-restore-version-${asset.assetId}-${ver.versionId}`,
									onSelect: () =>
										runBusy(`restore:${ver.versionId}`, () =>
											restoreHandler(asset.assetId, ver.versionId),
										),
								})
							}
							const statusText = isAdopted
								? t('已定稿')
								: isHistorical
									? ver.status === 'rejected'
										? t('已弃用')
										: t('历史版本')
									: resolveVersionStatusLabel(ver.status)

							const handleThumbClick = async () => {
								if (busyKey !== null) return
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
									<div className={styles.thumbWrap}>
										<Card
											className={[styles.thumb, wide && styles.thumbWide]
												.filter(Boolean)
												.join(' ')}
											data-testid={`crew-candidate-thumb-${asset.assetId}-${ver.versionId}`}
											aria-pressed={isAdopted}
											aria-disabled={busyKey !== null || undefined}
											title={
												isCandidate && onAdoptCandidate
													? t('点击定稿采用此版本')
													: versionLabel
											}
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
										</Card>
										{isAdopted ? (
											<span className="nl-check-badge" aria-hidden="true">
												<Check size={12} strokeWidth={2.4} />
											</span>
										) : (
											versionActions.length > 0 && (
												<Dropdown
													className={`nl-zoom-btn ${styles.versionMenuBtn}`}
													label={t('版本操作')}
													trigger={
														<Ellipsis
															size={13}
															strokeWidth={1.8}
															aria-hidden="true"
														/>
													}
													triggerTestId={`dossier-version-menu-${asset.assetId}-${ver.versionId}`}
													items={versionActions}
												/>
											)
										)}
										{imgUrl && onPreviewImage && (
											<IconButton
												icon={Maximize2}
												label={t('查看大图')}
												size={26}
												iconSize={13}
												className={`nl-zoom-btn ${styles.zoomBtn}`}
												onClick={() =>
													onPreviewImage(imgUrl, `${label} · ${versionLabel}`)
												}
											/>
										)}
										<span className={`nl-tag-quiet ${styles.thumbOrigin}`}>
											{resolveVersionOriginLabel(ver.origin)}
										</span>
									</div>
									{!isAdopted && (
										<span className={styles.versionMeta}>{statusText}</span>
									)}
									{note && (
										<span className={styles.versionNote} title={note}>
											{note}
										</span>
									)}
								</div>
							)
						})
					})()}
				</div>
			) : fallbackUrl ? (
				<div
					className={[styles.versionGrid, compact && styles.versionGridCompact]
						.filter(Boolean)
						.join(' ')}
				>
					<div className={styles.versionCard}>
						<div className={styles.thumbWrap}>
							<Card
								className={[styles.thumb, wide && styles.thumbWide]
									.filter(Boolean)
									.join(' ')}
								aria-pressed={asset.status === 'drawn' ? true : undefined}
								title={label}
								onClick={() => onPreviewImage?.(fallbackUrl, label)}
							>
								<img
									src={fallbackUrl}
									alt={label}
									className={styles.thumbImg}
								/>
							</Card>
							{asset.status === 'drawn' && (
								<span className="nl-check-badge" aria-hidden="true">
									<Check size={12} strokeWidth={2.4} />
								</span>
							)}
						</div>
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
	onJumpToProducer,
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
					onJumpToProducer={onJumpToProducer}
				/>
			))}
		</div>
	)
}
