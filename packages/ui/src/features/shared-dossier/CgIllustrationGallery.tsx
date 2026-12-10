import type {
	BibleAssetDto,
	CanvasItemDto,
	MessageFocusDto,
} from '@novelive/creator/contract'
import { Image as ImageIcon, Images } from 'lucide-react'
import { EmptyState, StatusTag } from '../../components'
import type { AssetLabelInfo } from '../../format/asset'
import { scoped } from '../../i18n'
import styles from './CgIllustrationGallery.module.css'
import { DossierAssetSection } from './DossierAssetSection'
import type { DossierJumpRole } from './dossier-utils'
import { IllustrationScreeningGrid } from './IllustrationScreeningGrid'

const t = scoped('shared-dossier')

export interface CgIllustrationGalleryProps {
	cgAssets: readonly BibleAssetDto[]
	illustrationAssets: readonly BibleAssetDto[]
	illustrationCanvasItems?: readonly CanvasItemDto[]
	illustrationConfirmed?: boolean
	assetInfo?: AssetLabelInfo
	busy?: boolean
	onConfirmIllustrations?: (
		selectedIds: string[],
		note: string,
	) => Promise<void> | void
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

export function CgIllustrationGallery({
	cgAssets,
	illustrationAssets,
	illustrationCanvasItems,
	illustrationConfirmed = false,
	assetInfo,
	busy = false,
	onConfirmIllustrations,
	onAdoptCandidate,
	onRestoreVersion,
	onReplaceUpload,
	onPreviewImage,
	onJumpToRole,
	onJumpToProducer,
}: CgIllustrationGalleryProps) {
	const hasCanvasItems =
		Boolean(illustrationCanvasItems) &&
		(illustrationCanvasItems?.length ?? 0) > 0
	const hasIllustrations = illustrationAssets.length > 0 || hasCanvasItems

	return (
		<div className={styles.gallery} data-testid="shared-dossier-cg-gallery">
			<section
				className={styles.section}
				data-testid="shared-dossier-cg-section"
			>
				<header className={styles.sectionHeader}>
					<div className={styles.sectionTitleGroup}>
						<h3 className={styles.sectionTitle}>{t('剧情 CG')}</h3>
						<span className={`tabular-nums ${styles.sectionCount}`}>
							{cgAssets.length}
						</span>
					</div>
				</header>
				{cgAssets.length === 0 ? (
					<EmptyState
						icon={ImageIcon}
						title={t('暂无剧情 CG')}
						text={t('分镜生成或上传剧情过场 CG 后将显示在这里。')}
					/>
				) : (
					<DossierAssetSection
						assets={cgAssets}
						assetInfo={assetInfo}
						wide
						onAdoptCandidate={onAdoptCandidate}
						onRestoreVersion={onRestoreVersion}
						onReplaceUpload={onReplaceUpload}
						onPreviewImage={onPreviewImage}
						onJumpToRole={onJumpToRole}
						onJumpToProducer={onJumpToProducer}
					/>
				)}
			</section>

			<section
				className={styles.section}
				data-testid="shared-dossier-illustration-section"
			>
				<header className={styles.sectionHeader}>
					<div className={styles.sectionTitleGroup}>
						<h3 className={styles.sectionTitle}>{t('原书插图')}</h3>
						<span className={`tabular-nums ${styles.sectionCount}`}>
							{illustrationAssets.length ||
								illustrationCanvasItems?.length ||
								0}
						</span>
						{hasCanvasItems && (
							<StatusTag
								size="sm"
								tone={illustrationConfirmed ? 'success' : 'warning'}
							>
								{illustrationConfirmed ? t('已确认') : t('待筛选')}
							</StatusTag>
						)}
					</div>
				</header>
				{!hasIllustrations ? (
					<EmptyState
						icon={Images}
						title={t('暂无原书插图')}
						text={t('当前原作未导入原书插图，可直接参考文字设定进行制作。')}
					/>
				) : (
					<>
						{illustrationAssets.length > 0 && (
							<DossierAssetSection
								assets={illustrationAssets}
								assetInfo={assetInfo}
								wide
								onAdoptCandidate={onAdoptCandidate}
								onRestoreVersion={onRestoreVersion}
								onReplaceUpload={onReplaceUpload}
								onPreviewImage={onPreviewImage}
								onJumpToRole={onJumpToRole}
								onJumpToProducer={onJumpToProducer}
							/>
						)}
						{illustrationCanvasItems && illustrationCanvasItems.length > 0 && (
							<IllustrationScreeningGrid
								items={illustrationCanvasItems}
								assets={illustrationAssets}
								confirmed={illustrationConfirmed}
								busy={busy}
								onConfirm={onConfirmIllustrations}
							/>
						)}
					</>
				)}
			</section>
		</div>
	)
}
