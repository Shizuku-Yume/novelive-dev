import type {
	BibleAssetsListOutput,
	CrewRoleDto,
	SessionSummaryDto,
} from '@novelive/creator/contract'
import { MessageSquare, Plus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import {
	Button,
	Chip,
	Collapse,
	EmptyState,
	IconButton,
	RoleBadge,
	ScrollArea,
	SessionListItem,
	Skeleton,
	SlidingIndicator,
	TextInput,
} from '../../components'
import { scoped } from '../../i18n'
import {
	type CrewChapterSummary,
	formatAnchorLabel,
	formatSessionSubtitle,
	getRoleLabel,
	getSessionStatusMeta,
	groupSessionsByRole,
	TOPIC_SCOPE_OPTIONS,
} from './crew-helpers'
import styles from './SessionRail.module.css'

const t = scoped('crew')

export interface SessionRailProps {
	open: boolean
	role: CrewRoleDto
	sessions: readonly SessionSummaryDto[]
	activeSessionId: string | null
	chapters?: readonly CrewChapterSummary[]
	bibleAssets?: BibleAssetsListOutput | null
	volumeLabel?: string
	loading?: boolean
	onSelectSession: (sessionId: string) => void
	onCreateTopic: (
		scopeTag: string,
		scopeLabel: string,
		title: string,
	) => Promise<void>
	onClose: () => void
}

export function SessionRail({
	open,
	role,
	sessions,
	activeSessionId,
	chapters,
	bibleAssets,
	volumeLabel,
	loading = false,
	onSelectSession,
	onCreateTopic,
	onClose,
}: SessionRailProps) {
	const [topicFormOpen, setTopicFormOpen] = useState(false)
	const [selectedScopeId, setSelectedScopeId] = useState(
		TOPIC_SCOPE_OPTIONS[0].id,
	)
	const listRef = useRef<HTMLDivElement | null>(null)

	const [topicTitle, setTopicTitle] = useState('')
	const [creating, setCreating] = useState(false)

	if (!open) return null

	const groups = groupSessionsByRole(role, sessions)
	const selectedScope =
		TOPIC_SCOPE_OPTIONS.find((item) => item.id === selectedScopeId) ??
		TOPIC_SCOPE_OPTIONS[0]

	const handleSubmitTopic = async (event: React.FormEvent) => {
		event.preventDefault()
		const trimmed = topicTitle.trim()
		if (!trimmed || creating) return
		setCreating(true)
		try {
			await onCreateTopic(selectedScope.id, t(selectedScope.label), trimmed)
			setTopicFormOpen(false)
		} finally {
			setCreating(false)
		}
	}

	return (
		<aside
			className={styles.rail}
			aria-label={t('会话列表')}
			data-testid="crew-session-rail"
		>
			<div className={styles.header}>
				<RoleBadge role={role} size="sm" active />
				<span className={styles.headerTitle}>
					{t('{{role}}会话', { role: getRoleLabel(role) })}
				</span>
				<IconButton
					icon={X}
					label={t('收起会话列表')}
					size={28}
					onClick={onClose}
				/>
			</div>

			<div className={styles.topAction}>
				<Button
					variant="secondary"
					size="sm"
					icon={Plus}
					className={styles.newTopicBtn}
					aria-expanded={topicFormOpen}
					onClick={() => setTopicFormOpen((prev) => !prev)}
					data-testid="crew-new-topic-btn"
				>
					{t('发起专项讨论')}
				</Button>

				<Collapse open={topicFormOpen}>
					<form
						className={styles.topicForm}
						onSubmit={(event) => void handleSubmitTopic(event)}
						data-testid="crew-topic-form"
					>
						<div className={`label-caps label-caps-zh ${styles.topicLabel}`}>
							{t('选择讨论范围')}
						</div>
						<fieldset className={styles.scopeList} aria-label={t('讨论范围')}>
							{TOPIC_SCOPE_OPTIONS.map((option) => (
								<Chip
									key={option.id}
									active={selectedScopeId === option.id}
									onClick={() => setSelectedScopeId(option.id)}
									aria-pressed={selectedScopeId === option.id}
								>
									{t(option.label)}
								</Chip>
							))}
						</fieldset>
						<TextInput
							value={topicTitle}
							onChange={setTopicTitle}
							placeholder={t('输入讨论主题，如：统一角色称呼')}
							aria-label={t('讨论主题')}
						/>
						<div className={styles.topicActions}>
							<Button
								variant="ghost"
								size="sm"
								onClick={() => setTopicFormOpen(false)}
							>
								{t('取消')}
							</Button>
							<Button
								type="submit"
								variant="primary"
								size="sm"
								loading={creating}
								disabled={creating || !topicTitle.trim()}
							>
								{t('发起讨论')}
							</Button>
						</div>
					</form>
				</Collapse>
			</div>

			<ScrollArea className={styles.listScroll}>
				<div className={styles.listInner} ref={listRef}>
					{/* axis 必须 both：.listInner 有水平 padding，只滑 y 会让卡片 x 固定在 0、与条目错位 8px */}
					<SlidingIndicator
						containerRef={listRef}
						axis="both"
						className={styles.activeCard}
					/>
					{loading && sessions.length === 0 ? (
						<div className={styles.skeletonList}>
							<Skeleton height={58} delay={150} />
							<Skeleton height={58} delay={150} />
							<Skeleton height={58} delay={150} />
						</div>
					) : groups.length === 0 ? (
						<EmptyState
							icon={MessageSquare}
							title={t('暂无会话')}
							text={t('发送第一条消息，或点击上方发起专项讨论。')}
						/>
					) : (
						groups.map((group) => (
							<div key={group.key}>
								<div className={styles.groupHeader}>
									<span className="label-caps label-caps-zh">
										{group.label}
									</span>
									<span className="label-caps tabular-nums">
										{group.sessions.length}
									</span>
								</div>
								{group.sessions.map((session) => {
									const statusMeta = getSessionStatusMeta(session.status)
									const displayTitle = formatAnchorLabel(
										session,
										chapters,
										bibleAssets,
									)
									const isRunning = session.status === 'running'
									return (
										<SessionListItem
											key={session.sessionId}
											testId={`crew-session-item-${session.sessionId}`}
											title={displayTitle}
											statusLabel={statusMeta.label}
											statusTone={statusMeta.tone}
											tone={statusMeta.itemTone}
											currentAction={session.lastTextPreview || undefined}
											subtitle={formatSessionSubtitle(session, volumeLabel)}
											progressHeight={2}
											progressActive={isRunning}
											active={session.sessionId === activeSessionId}
											onClick={() => onSelectSession(session.sessionId)}
										/>
									)
								})}
							</div>
						))
					)}
				</div>
			</ScrollArea>
		</aside>
	)
}
