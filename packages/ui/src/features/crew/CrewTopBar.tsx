import type { CrewRoleDto, WorkStatusDto } from '@novelive/creator/contract'
import {
	ArrowLeft,
	PanelLeft,
	Play,
	Settings2,
	SlidersHorizontal,
	Square,
} from 'lucide-react'
import { scoped } from '../../i18n'
import { Button, ProgressMeter, RoleBadge, StatusTag } from '../../kit'
import styles from './CrewTopBar.module.css'
import { getRoleLabel, getWorkStatusMeta } from './crew-helpers'

const t = scoped('crew')

export interface CrewTopBarProps {
	role: CrewRoleDto
	sessionTitle: string
	railOpen: boolean
	onToggleRail: () => void
	pendingConfirmCount: number
	activeRunningCount: number
	totalSessionsCount: number
	onBackToProducer: () => void
	workStatus: WorkStatusDto
	publishedChapters: number
	totalChapters: number
	activeSessionsCount: number
	memberDrawerOpen: boolean
	onToggleMemberDrawer: () => void
	onOpenWorkSettings: () => void
	onStartWork: () => void
	onStopWork: () => void
	onResumeWork: () => void
	controlBusy?: boolean
}

export function CrewTopBar({
	role,
	sessionTitle,
	railOpen,
	onToggleRail,
	pendingConfirmCount,
	activeRunningCount,
	totalSessionsCount,
	onBackToProducer,
	workStatus,
	publishedChapters,
	totalChapters,
	activeSessionsCount,
	memberDrawerOpen,
	onToggleMemberDrawer,
	onOpenWorkSettings,
	onStartWork,
	onStopWork,
	onResumeWork,
	controlBusy = false,
}: CrewTopBarProps) {
	const railBadgeTone =
		pendingConfirmCount > 0
			? 'warning'
			: activeRunningCount > 0
				? 'active'
				: 'neutral'
	const railBadgeCount =
		pendingConfirmCount > 0
			? pendingConfirmCount
			: activeRunningCount > 0
				? activeRunningCount
				: totalSessionsCount

	const workMeta = getWorkStatusMeta(workStatus)
	const progressRatio =
		totalChapters > 0
			? Math.max(0, Math.min(1, publishedChapters / totalChapters))
			: 0

	const isRunningOrQueued = workStatus === 'running' || workStatus === 'queued'
	const isNeverStarted =
		workStatus === 'idle' &&
		publishedChapters === 0 &&
		activeSessionsCount === 0

	const handleControlClick = () => {
		if (isRunningOrQueued) {
			onStopWork()
		} else if (isNeverStarted) {
			onStartWork()
		} else {
			onResumeWork()
		}
	}

	const controlLabel = isRunningOrQueued
		? t('停止')
		: isNeverStarted
			? t('开始制作')
			: t('继续制作')

	return (
		<header className={styles.bar} data-testid="crew-top-bar">
			<div className={styles.left}>
				<button
					type="button"
					className={styles.railToggle}
					aria-expanded={railOpen}
					onClick={onToggleRail}
					data-testid="crew-rail-toggle"
				>
					<PanelLeft size={15} strokeWidth={1.8} aria-hidden="true" />
					<span>{t('会话')}</span>
					<StatusTag size="sm" tone={railBadgeTone}>
						<span className="tabular-nums">{railBadgeCount}</span>
					</StatusTag>
				</button>

				{role !== 'producer' && (
					<button
						type="button"
						className={styles.crumb}
						onClick={onBackToProducer}
						data-testid="crew-back-producer"
					>
						<ArrowLeft size={13} strokeWidth={1.8} aria-hidden="true" />
						<span>{t('回到制片')}</span>
					</button>
				)}

				<div className={styles.who}>
					<RoleBadge role={role} size="sm" active />
					<span className={styles.roleName}>{getRoleLabel(role)}</span>
					{sessionTitle && (
						<span className={styles.sessionTitle} title={sessionTitle}>
							{sessionTitle}
						</span>
					)}
				</div>
			</div>

			<div className={styles.right}>
				<div className={styles.workProgress} data-testid="crew-work-progress">
					<StatusTag
						size="sm"
						tone={workMeta.tone}
						busy={workStatus === 'running'}
					>
						{workMeta.label}
					</StatusTag>
					<div className={styles.progressTrack}>
						<ProgressMeter
							value={progressRatio}
							size="sm"
							active={workStatus === 'running'}
							ariaLabel={t('作品制作进度')}
						/>
					</div>
					<span className={`tabular-nums ${styles.chapterCount}`}>
						{t('已发布 {{published}} / {{total}} 章', {
							published: publishedChapters,
							total: totalChapters,
						})}
					</span>
				</div>

				<Button
					variant="secondary"
					size="sm"
					icon={SlidersHorizontal}
					aria-pressed={memberDrawerOpen}
					onClick={onToggleMemberDrawer}
					data-testid="crew-member-drawer-btn"
				>
					{t('规则与模型')}
				</Button>

				<Button
					variant="secondary"
					size="sm"
					icon={Settings2}
					onClick={onOpenWorkSettings}
					data-testid="crew-work-settings-btn"
				>
					{t('作品设置与导出')}
				</Button>

				<Button
					variant={isRunningOrQueued ? 'secondary' : 'primary'}
					size="sm"
					icon={isRunningOrQueued ? Square : Play}
					loading={controlBusy}
					disabled={controlBusy}
					onClick={handleControlClick}
					data-testid="crew-stop-resume-btn"
				>
					{controlLabel}
				</Button>
			</div>
		</header>
	)
}
