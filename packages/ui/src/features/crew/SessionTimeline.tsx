import type {
	BibleAssetDto,
	BibleAssetsListOutput,
	CanvasKindDto,
	CrewProposalDto,
	CrewRoleDto,
	SessionEntryDto,
	SessionSummaryDto,
	UiCardActionDto,
	UiCardDto,
} from '@novelive/creator/contract'
import {
	BookOpen,
	Check,
	ChevronRight,
	Images,
	Maximize2,
	Palette,
	Sparkles,
	Table,
	TriangleAlert,
	Undo2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Streamdown } from 'streamdown'
import {
	Banner,
	Button,
	CrewCard,
	EmptyState,
	FocusChip,
	Modal,
	RoleBadge,
	ScrollArea,
	Skeleton,
	Spinner,
	StatusTag,
} from '../../components'
import {
	type AssetLabelInfo,
	assetLabelInfoFromBible,
	formatAssetLabel,
} from '../../format/asset'
import { scoped } from '../../i18n'
import {
	formatEntryTimestamp,
	getCanvasCardMeta,
	getFocusCategoryLabel,
	getRoleLabel,
	inferCanvasKind,
	isCanvasKind,
	mapUiCardKind,
	mapUiCardStatus,
	resolveRuntimeErrorCopy,
	sanitizeCrewText,
	sanitizeStreamText,
	toAssetResourceUrl,
	toAttachmentUrl,
} from './crew-helpers'
import styles from './SessionTimeline.module.css'

const t = scoped('crew')

export interface StreamState {
	text: string
	thinking: string
	cards: UiCardDto[]
}

export interface SessionTimelineProps {
	workId: string
	role: CrewRoleDto
	session: SessionSummaryDto | null
	entries: readonly SessionEntryDto[]
	proposals: readonly CrewProposalDto[]
	bibleAssets: BibleAssetsListOutput | null
	streamState: StreamState
	loading?: boolean
	onResolveProposal: (
		proposalId: string,
		decision: 'approve' | 'reject',
	) => Promise<void>
	onUndoProposal: (proposalId: string) => Promise<void>
	onRetrySession: () => Promise<void>
	onOpenMemberDrawer: () => void
	onOpenSettings: () => void
	onNavigateSession: (payload?: Record<string, string>) => void
	onDesensitizeConfirm: (payload?: Record<string, string>) => Promise<void>
	onOpenCanvas?: (kind: CanvasKindDto) => void
	onAdoptCandidate?: (
		assetId: string,
		versionId: string,
	) => Promise<void> | void
	onQuickReply?: (text: string) => Promise<void> | void
}

function getCanvasIcon(kind: CanvasKindDto) {
	switch (kind) {
		case 'outline':
			return Table
		case 'illustrations':
			return Images
		case 'bible':
			return BookOpen
		case 'visual_finalize':
			return Palette
	}
}

function findLinkedProposal(
	card: UiCardDto,
	entryId: string | undefined,
	proposals: readonly CrewProposalDto[],
): CrewProposalDto | undefined {
	const actionProposalId = card.actions
		?.map((a) => a.payload?.proposalId)
		.find(Boolean)
	if (actionProposalId) {
		return proposals.find((p) => p.proposalId === actionProposalId)
	}
	if (entryId) {
		const byEntry = proposals.find((p) => p.entryId === entryId)
		if (byEntry) return byEntry
	}
	if (card.cardId) {
		return proposals.find((p) => p.proposalId === card.cardId)
	}
	return undefined
}

function ThinkingAccordion({
	text,
	defaultOpen = false,
}: {
	text: string
	defaultOpen?: boolean
}) {
	const [open, setOpen] = useState(defaultOpen)
	const safeText = sanitizeStreamText(text)
	if (!safeText.trim()) return null
	return (
		<div className={styles.thinkingBox}>
			<button
				type="button"
				className={styles.thinkingToggle}
				aria-expanded={open}
				onClick={() => setOpen((v) => !v)}
			>
				<ChevronRight
					size={13}
					strokeWidth={1.8}
					className={styles.thinkingChevron}
					data-open={open ? 'true' : 'false'}
					aria-hidden="true"
				/>
				<span>{t('思考过程')}</span>
			</button>
			{open && <div className={styles.thinkingBody}>{safeText}</div>}
		</div>
	)
}

function synthesizeErrorActions(card: UiCardDto): readonly UiCardActionDto[] {
	if (card.actions && card.actions.length > 0) return card.actions
	if (!card.error?.actions?.length) return []
	const hasDesensitize = card.error.actions.includes('desensitize_confirm')
	const synthesized: UiCardActionDto[] = []
	for (const actionType of card.error.actions) {
		if (actionType === 'retry') {
			synthesized.push({
				id: 'retry',
				label: t('重试'),
				kind: hasDesensitize ? 'secondary' : 'primary',
				actionType: 'retry',
			})
			synthesized.push({
				id: 'switch_model',
				label: t('更换模型'),
				kind: 'secondary',
				actionType: 'switch_model',
			})
		} else if (actionType === 'open_settings') {
			synthesized.push({
				id: 'open_settings',
				label: t('前往模型设置'),
				kind: 'secondary',
				actionType: 'open_settings',
			})
		} else if (actionType === 'desensitize_confirm') {
			synthesized.push({
				id: 'desensitize_confirm',
				label: t('确认降敏并重试'),
				kind: 'primary',
				actionType: 'desensitize_confirm',
			})
		}
	}
	return synthesized
}

function localizeActionLabel(action: UiCardActionDto): string {
	const cleaned = sanitizeCrewText(action.label, '')
	if (cleaned) return cleaned
	switch (action.actionType) {
		case 'approve_proposal':
			return t('确认执行')
		case 'reject_proposal':
			return t('暂不执行')
		case 'undo_proposal':
			return t('撤销')
		case 'retry':
			return t('重试')
		case 'switch_model':
			return t('更换模型')
		case 'open_settings':
			return t('前往设置')
		case 'navigate_session':
			return t('查看对应会话')
		case 'desensitize_confirm':
			return t('确认降敏并重试')
	}
}

function UndoableProposalRow({
	proposal,
	onUndoProposal,
}: {
	proposal: CrewProposalDto
	onUndoProposal: SessionTimelineProps['onUndoProposal']
}) {
	const [busy, setBusy] = useState(false)
	const isUndone = proposal.status === 'undone'
	const canUndo =
		proposal.status === 'executed' || proposal.status === 'approved'
	const summaryText = sanitizeCrewText(
		proposal.title || proposal.summary,
		t('已执行可撤销改动'),
	)

	return (
		<div
			data-testid={`crew-undo-row-${proposal.proposalId}`}
			className={[styles.didRow, isUndone && styles.didUndone]
				.filter(Boolean)
				.join(' ')}
		>
			{isUndone ? (
				<Undo2 size={14} strokeWidth={1.8} className={styles.didIcon} />
			) : (
				<Check size={14} strokeWidth={1.8} className={styles.didIcon} />
			)}
			<span className={styles.didText}>{summaryText}</span>
			{isUndone && (
				<StatusTag size="sm" tone="neutral">
					{t('已撤销')}
				</StatusTag>
			)}
			{canUndo && (
				<button
					type="button"
					disabled={busy}
					data-testid={`crew-undo-btn-${proposal.proposalId}`}
					className={styles.didUndoBtn}
					onClick={() => {
						setBusy(true)
						void onUndoProposal(proposal.proposalId).finally(() =>
							setBusy(false),
						)
					}}
				>
					<Undo2 size={12} strokeWidth={1.8} aria-hidden="true" />
					<span>{busy ? t('撤销中…') : t('撤销')}</span>
				</button>
			)}
		</div>
	)
}

function AssetThumbsSection({
	assetIds,
	assetsMap,
	assetInfo,
	onPreviewImage,
	onNavigateSession,
	onAdoptCandidate,
}: {
	assetIds: readonly string[]
	assetsMap: ReadonlyMap<string, BibleAssetDto>
	assetInfo?: AssetLabelInfo
	onPreviewImage: (src: string, title: string) => void
	onNavigateSession: SessionTimelineProps['onNavigateSession']
	onAdoptCandidate?: SessionTimelineProps['onAdoptCandidate']
}) {
	const [adoptingKey, setAdoptingKey] = useState<string | null>(null)

	const versionAssets = assetIds
		.map((id) => ({ id, asset: assetsMap.get(id) }))
		.filter((item) => item.asset && item.asset.versions.length > 0)
	const plainAssetIds = assetIds.filter((id) => {
		const a = assetsMap.get(id)
		return !a || a.versions.length === 0
	})

	return (
		<>
			{versionAssets.length > 0 && (
				<div className={styles.thumbsGrid}>
					{versionAssets.flatMap(({ id, asset }) => {
						if (!asset) return []
						const label = formatAssetLabel(id, assetInfo)
						const isWide =
							asset.kind === 'location' ||
							asset.kind === 'variant' ||
							asset.kind === 'cg'
						const fallbackUrl = toAssetResourceUrl(
							asset.cachePath,
							asset.revision,
						)
						return asset.versions.map((ver, index) => {
							const isAdopted =
								ver.status === 'adopted' ||
								asset.activeVersionId === ver.versionId
							const isCandidate = !isAdopted && ver.status === 'candidate'
							const thumbUrl =
								toAssetResourceUrl(ver.cachePath, asset.revision) ??
								(isAdopted ? fallbackUrl : undefined)
							const shortBadge =
								asset.versions.length > 1
									? `${label} · ${String.fromCharCode(65 + index)}`
									: label
							const key = `${asset.assetId}:${ver.versionId}`

							const handleClick = () => {
								if (isCandidate && onAdoptCandidate) {
									setAdoptingKey(key)
									void Promise.resolve(
										onAdoptCandidate(asset.assetId, ver.versionId),
									).finally(() => setAdoptingKey(null))
									return
								}
								if (thumbUrl) {
									onPreviewImage(thumbUrl, shortBadge)
								} else {
									onNavigateSession({
										role: 'painter',
										anchorId: asset.assetId,
										title: label,
									})
								}
							}

							return (
								<div key={key} className={styles.thumbWrap}>
									<button
										type="button"
										disabled={adoptingKey !== null}
										data-testid={`crew-candidate-thumb-${asset.assetId}-${ver.versionId}`}
										aria-pressed={isAdopted}
										title={
											isCandidate && onAdoptCandidate
												? t('点击定稿采用 {{name}}', { name: shortBadge })
												: shortBadge
										}
										className={[
											styles.thumbBtn,
											isWide && styles.thumbBtnWide,
											isAdopted && styles.thumbBtnPicked,
										]
											.filter(Boolean)
											.join(' ')}
										onClick={handleClick}
									>
										{thumbUrl && (
											<img
												src={thumbUrl}
												alt={shortBadge}
												className={styles.thumbBtnImg}
											/>
										)}
										{isAdopted && (
											<span className={styles.thumbPickedBadge}>
												{t('已选')}
											</span>
										)}
										<span className={styles.thumbLab}>{shortBadge}</span>
									</button>
									{thumbUrl && (
										<button
											type="button"
											className={styles.thumbZoomBtn}
											aria-label={t('查看大图')}
											onClick={() => onPreviewImage(thumbUrl, shortBadge)}
										>
											<Maximize2 size={10} strokeWidth={1.8} />
										</button>
									)}
								</div>
							)
						})
					})}
				</div>
			)}

			{plainAssetIds.length > 0 && (
				<div className={styles.assetGrid}>
					{plainAssetIds.map((assetId) => {
						const asset = assetsMap.get(assetId)
						const label = formatAssetLabel(assetId, assetInfo)
						const thumbUrl = toAssetResourceUrl(
							asset?.cachePath,
							asset?.revision,
						)
						return (
							<button
								key={assetId}
								type="button"
								className={styles.assetPreviewBtn}
								onClick={() => {
									if (thumbUrl) {
										onPreviewImage(thumbUrl, label)
									} else {
										onNavigateSession({
											role: 'painter',
											anchorId: assetId,
											title: label,
										})
									}
								}}
							>
								{thumbUrl && (
									<img
										src={thumbUrl}
										alt={label}
										className={styles.assetThumb}
									/>
								)}
								<span>{label}</span>
							</button>
						)
					})}
				</div>
			)}
		</>
	)
}

function CrewUiCard({
	card,
	entryId,
	proposals,
	assetsMap,
	assetInfo,
	onPreviewImage,
	onResolveProposal,
	onUndoProposal,
	onRetrySession,
	onOpenMemberDrawer,
	onOpenSettings,
	onNavigateSession,
	onDesensitizeConfirm,
	onOpenCanvas,
	onAdoptCandidate,
	onQuickReply,
}: {
	card: UiCardDto
	entryId?: string
	proposals: readonly CrewProposalDto[]
	assetsMap: ReadonlyMap<string, BibleAssetDto>
	assetInfo?: AssetLabelInfo
	onPreviewImage: (src: string, title: string) => void
	onResolveProposal: SessionTimelineProps['onResolveProposal']
	onUndoProposal: SessionTimelineProps['onUndoProposal']
	onRetrySession: SessionTimelineProps['onRetrySession']
	onOpenMemberDrawer: SessionTimelineProps['onOpenMemberDrawer']
	onOpenSettings: SessionTimelineProps['onOpenSettings']
	onNavigateSession: SessionTimelineProps['onNavigateSession']
	onDesensitizeConfirm: SessionTimelineProps['onDesensitizeConfirm']
	onOpenCanvas?: SessionTimelineProps['onOpenCanvas']
	onAdoptCandidate?: SessionTimelineProps['onAdoptCandidate']
	onQuickReply?: SessionTimelineProps['onQuickReply']
}) {
	const [busyActionId, setBusyActionId] = useState<string | null>(null)
	const [selectedReply, setSelectedReply] = useState<string | null>(null)

	const linkedProposal = useMemo(
		() => findLinkedProposal(card, entryId, proposals),
		[card, entryId, proposals],
	)

	const effectiveStatus: UiCardDto['status'] = linkedProposal
		? linkedProposal.status === 'pending'
			? 'pending_confirm'
			: linkedProposal.status === 'approved' ||
					linkedProposal.status === 'executed'
				? 'approved'
				: linkedProposal.status === 'rejected'
					? 'rejected'
					: linkedProposal.status === 'undone'
						? 'undone'
						: 'warning'
		: card.status

	const statusMeta = mapUiCardStatus(effectiveStatus)
	const resolvedError = card.error
		? resolveRuntimeErrorCopy(card.error)
		: undefined

	const title = resolvedError
		? resolvedError.title
		: sanitizeCrewText(card.title, t('任务状态'))

	const summary = resolvedError
		? resolvedError.message
		: sanitizeCrewText(card.summary, '')

	const rawActions = synthesizeErrorActions(card)
	const visibleActions = rawActions.filter((action) => {
		if (!linkedProposal) return true
		if (
			action.actionType === 'approve_proposal' ||
			action.actionType === 'reject_proposal'
		) {
			return linkedProposal.status === 'pending'
		}
		if (action.actionType === 'undo_proposal') {
			return (
				linkedProposal.tier === 'undoable' &&
				(linkedProposal.status === 'executed' ||
					linkedProposal.status === 'approved')
			)
		}
		return true
	})

	const quickChoiceActions = visibleActions.filter(
		(a) =>
			a.actionType === 'navigate_session' &&
			Boolean(a.payload?.replyText ?? a.payload?.quickReply),
	)
	const standardActions = visibleActions.filter(
		(a) => !quickChoiceActions.includes(a),
	)

	const showFallbackUndo =
		linkedProposal &&
		linkedProposal.tier === 'undoable' &&
		(linkedProposal.status === 'executed' ||
			linkedProposal.status === 'approved') &&
		!visibleActions.some((a) => a.actionType === 'undo_proposal')

	const handleAction = async (action: UiCardActionDto) => {
		const replyText = action.payload?.replyText ?? action.payload?.quickReply
		if (replyText && onQuickReply) {
			setSelectedReply(replyText)
			setBusyActionId(action.id)
			try {
				await onQuickReply(replyText)
			} finally {
				setBusyActionId(null)
			}
			return
		}

		const explicitCanvas = action.payload?.canvasKind ?? action.payload?.canvas
		if (isCanvasKind(explicitCanvas) && onOpenCanvas) {
			onOpenCanvas(explicitCanvas)
			return
		}

		const proposalId =
			action.payload?.proposalId ?? linkedProposal?.proposalId ?? card.cardId
		setBusyActionId(action.id)
		try {
			switch (action.actionType) {
				case 'approve_proposal':
					if (proposalId) await onResolveProposal(proposalId, 'approve')
					break
				case 'reject_proposal':
					if (proposalId) await onResolveProposal(proposalId, 'reject')
					break
				case 'undo_proposal':
					if (proposalId) await onUndoProposal(proposalId)
					break
				case 'retry':
					await onRetrySession()
					break
				case 'switch_model':
					onOpenMemberDrawer()
					break
				case 'open_settings':
					onOpenSettings()
					break
				case 'navigate_session':
					onNavigateSession(action.payload)
					break
				case 'desensitize_confirm': {
					const explicitProposalId =
						action.payload?.proposalId ?? linkedProposal?.proposalId
					if (explicitProposalId) {
						await onResolveProposal(explicitProposalId, 'approve')
					} else {
						await onDesensitizeConfirm(action.payload)
					}
					break
				}
			}
		} finally {
			setBusyActionId(null)
		}
	}

	const fields = (card.fields ?? [])
		.map((f) => ({
			label: sanitizeCrewText(f.label, ''),
			value: sanitizeCrewText(f.value, ''),
		}))
		.filter((f) => f.label && f.value)

	const badges = (card.badges ?? [])
		.map((b) => sanitizeCrewText(b, ''))
		.filter(Boolean)

	const assetIds = card.assetIds ?? []
	const canvasKind = inferCanvasKind(card)

	// Compact undoable strip for executed/undone undoable proposals without extra visual weight
	if (
		linkedProposal?.tier === 'undoable' &&
		!canvasKind &&
		assetIds.length === 0 &&
		quickChoiceActions.length === 0
	) {
		return (
			<UndoableProposalRow
				proposal={linkedProposal}
				onUndoProposal={onUndoProposal}
			/>
		)
	}

	// Clickable canvas entry card (prototype v3 .card.clickable)
	if (canvasKind && onOpenCanvas) {
		const canvasMeta = getCanvasCardMeta(canvasKind)
		const CanvasIcon = getCanvasIcon(canvasKind)
		return (
			<div className={styles.cardWrap}>
				<button
					type="button"
					data-testid={`crew-canvas-card-${canvasKind}`}
					className={styles.canvasCard}
					onClick={() => onOpenCanvas(canvasKind)}
				>
					<span className={styles.canvasIconBadge}>
						<CanvasIcon size={16} strokeWidth={1.8} aria-hidden="true" />
					</span>
					<span className={styles.canvasInfo}>
						<span className={styles.canvasTitle}>
							{title || canvasMeta.title}
						</span>
						<span className={styles.canvasMeta}>
							{summary || canvasMeta.subtitle}
						</span>
					</span>
					<span className={styles.canvasOpenHint}>
						<span>{t('打开画布')}</span>
						<ChevronRight size={14} strokeWidth={1.8} aria-hidden="true" />
					</span>
				</button>
			</div>
		)
	}

	// Distinct warm-warning decision card for pending high-cost confirmations (prototype v3 .decision)
	const isPendingDecision =
		(linkedProposal?.tier === 'confirm' &&
			linkedProposal.status === 'pending') ||
		(card.kind === 'proposal' && effectiveStatus === 'pending_confirm')

	if (isPendingDecision) {
		const decisionId = linkedProposal?.proposalId ?? card.cardId ?? 'pending'
		return (
			<div className={styles.cardWrap}>
				<div
					className={styles.decisionCard}
					data-testid={`crew-decision-card-${decisionId}`}
				>
					<span className={styles.decisionTag}>
						<TriangleAlert size={14} strokeWidth={1.8} aria-hidden="true" />
						<span>{t('会改动已完成成果或产生高花费，需要你确认')}</span>
					</span>
					<p className={styles.decisionTitle}>{title}</p>
					{summary && <p className={styles.cardSummary}>{summary}</p>}
					{fields.length > 0 && (
						<div className={styles.fieldsGrid}>
							{fields.map((field) => (
								<div
									key={`${field.label}:${field.value}`}
									className={styles.fieldItem}
								>
									<span className={styles.fieldLabel}>{field.label}</span>
									<span className={styles.fieldValue}>{field.value}</span>
								</div>
							))}
						</div>
					)}
					{assetIds.length > 0 && (
						<AssetThumbsSection
							assetIds={assetIds}
							assetsMap={assetsMap}
							assetInfo={assetInfo}
							onPreviewImage={onPreviewImage}
							onNavigateSession={onNavigateSession}
							onAdoptCandidate={onAdoptCandidate}
						/>
					)}
					{standardActions.length > 0 && (
						<div className={styles.decisionActions}>
							{standardActions.map((action) => (
								<Button
									key={action.id}
									size="sm"
									variant={
										action.kind === 'primary'
											? 'primary'
											: action.kind === 'danger'
												? 'danger'
												: 'secondary'
									}
									loading={busyActionId === action.id}
									disabled={busyActionId !== null}
									onClick={() => void handleAction(action)}
								>
									{localizeActionLabel(action)}
								</Button>
							))}
						</div>
					)}
				</div>
			</div>
		)
	}

	const actionsNode =
		standardActions.length > 0 || showFallbackUndo ? (
			<>
				{standardActions.map((action) => (
					<Button
						key={action.id}
						size="sm"
						variant={
							action.kind === 'primary'
								? 'primary'
								: action.kind === 'danger'
									? 'danger'
									: 'secondary'
						}
						loading={busyActionId === action.id}
						disabled={busyActionId !== null}
						onClick={() => void handleAction(action)}
					>
						{localizeActionLabel(action)}
					</Button>
				))}
				{showFallbackUndo && linkedProposal && (
					<Button
						size="sm"
						variant="ghost"
						loading={busyActionId === 'fallback-undo'}
						disabled={busyActionId !== null}
						onClick={() =>
							void handleAction({
								id: 'fallback-undo',
								label: t('撤销'),
								kind: 'secondary',
								actionType: 'undo_proposal',
								payload: { proposalId: linkedProposal.proposalId },
							})
						}
					>
						{t('撤销')}
					</Button>
				)}
			</>
		) : undefined

	const hasBodyContent =
		Boolean(summary) ||
		Boolean(resolvedError?.suggestion) ||
		fields.length > 0 ||
		badges.length > 0 ||
		assetIds.length > 0 ||
		quickChoiceActions.length > 0

	return (
		<div className={styles.cardWrap}>
			{linkedProposal?.tier === 'undoable' && (
				<UndoableProposalRow
					proposal={linkedProposal}
					onUndoProposal={onUndoProposal}
				/>
			)}
			<CrewCard
				kind={mapUiCardKind(card.kind)}
				title={title}
				badge={
					<StatusTag size="sm" tone={statusMeta.tone} busy={statusMeta.busy}>
						{statusMeta.label}
					</StatusTag>
				}
				actions={actionsNode}
				testId={card.cardId ? `crew-card-${card.cardId}` : undefined}
			>
				{hasBodyContent && (
					<>
						{summary && <p className={styles.cardSummary}>{summary}</p>}
						{resolvedError?.suggestion && (
							<div className={styles.errorDetail}>
								<span className={styles.errorSuggestion}>
									{resolvedError.suggestion}
								</span>
							</div>
						)}
						{fields.length > 0 && (
							<div className={styles.fieldsGrid}>
								{fields.map((field) => (
									<div
										key={`${field.label}:${field.value}`}
										className={styles.fieldItem}
									>
										<span className={styles.fieldLabel}>{field.label}</span>
										<span className={styles.fieldValue}>{field.value}</span>
									</div>
								))}
							</div>
						)}
						{badges.length > 0 && (
							<div className={styles.badgesRow}>
								{badges.map((badge) => (
									<StatusTag key={badge} size="sm" tone="neutral">
										{badge}
									</StatusTag>
								))}
							</div>
						)}
						{quickChoiceActions.length > 0 && (
							<div className={styles.asksBox}>
								<div className={styles.asksOpts}>
									{quickChoiceActions.map((action) => {
										const replyText =
											action.payload?.replyText ??
											action.payload?.quickReply ??
											''
										const pressed = selectedReply === replyText
										return (
											<button
												key={action.id}
												type="button"
												aria-pressed={pressed}
												disabled={busyActionId !== null}
												className={styles.optBtn}
												onClick={() => void handleAction(action)}
											>
												{localizeActionLabel(action)}
											</button>
										)
									})}
								</div>
							</div>
						)}
						{assetIds.length > 0 && (
							<AssetThumbsSection
								assetIds={assetIds}
								assetsMap={assetsMap}
								assetInfo={assetInfo}
								onPreviewImage={onPreviewImage}
								onNavigateSession={onNavigateSession}
								onAdoptCandidate={onAdoptCandidate}
							/>
						)}
					</>
				)}
			</CrewCard>
		</div>
	)
}

export function SessionTimeline({
	workId,
	role,
	session,
	entries,
	proposals,
	bibleAssets,
	streamState,
	loading = false,
	onResolveProposal,
	onUndoProposal,
	onRetrySession,
	onOpenMemberDrawer,
	onOpenSettings,
	onNavigateSession,
	onDesensitizeConfirm,
	onOpenCanvas,
	onAdoptCandidate,
	onQuickReply,
}: SessionTimelineProps) {
	const viewportRef = useRef<HTMLDivElement | null>(null)
	const [preview, setPreview] = useState<{ src: string; title: string } | null>(
		null,
	)
	const [retrying, setRetrying] = useState(false)
	const [busyStandaloneId, setBusyStandaloneId] = useState<string | null>(null)

	const sortedEntries = useMemo(
		() => [...entries].sort((a, b) => a.seq - b.seq),
		[entries],
	)

	const standaloneProposals = useMemo(() => {
		const covered = new Set<string>()
		for (const entry of sortedEntries) {
			if (!entry.card) continue
			const linked = findLinkedProposal(entry.card, entry.entryId, proposals)
			if (linked) covered.add(linked.proposalId)
		}
		return proposals.filter((p) => !covered.has(p.proposalId))
	}, [sortedEntries, proposals])

	const assetsMap = useMemo(() => {
		const map = new Map<string, BibleAssetDto>()
		for (const asset of bibleAssets?.assets ?? []) {
			map.set(asset.assetId, asset)
		}
		return map
	}, [bibleAssets])

	const assetInfo = useMemo(() => {
		if (!bibleAssets) return undefined
		return assetLabelInfoFromBible({
			characters: bibleAssets.bible.character,
			locations: bibleAssets.bible.location,
		})
	}, [bibleAssets])

	const isStreaming =
		session?.status === 'running' ||
		streamState.text.length > 0 ||
		streamState.thinking.length > 0 ||
		streamState.cards.length > 0

	const lastSeq = sortedEntries.at(-1)?.seq ?? 0
	const streamLen = streamState.text.length + streamState.cards.length

	useEffect(() => {
		const el = viewportRef.current
		if (!el) return
		const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 180
		if (nearBottom || lastSeq > 0 || streamLen > 0) {
			el.scrollTop = el.scrollHeight
		}
	}, [lastSeq, streamLen])

	const roleLabel = getRoleLabel(role)
	const safeStreamText = sanitizeStreamText(streamState.text)

	return (
		<>
			<ScrollArea className={styles.scroll} viewportRef={viewportRef}>
				<div className={styles.inner}>
					<div className={styles.column} data-testid="crew-timeline">
						{session?.status === 'interrupted' && (
							<div className={styles.interruptedBanner}>
								<Banner
									kind="warning"
									action={
										<Button
											size="sm"
											variant="primary"
											loading={retrying}
											onClick={() => {
												setRetrying(true)
												void onRetrySession().finally(() => setRetrying(false))
											}}
										>
											{t('恢复会话')}
										</Button>
									}
								>
									{t('会话在运行中意外中断，已保留已完成记录与上下文。')}
								</Banner>
							</div>
						)}

						{loading && sortedEntries.length === 0 ? (
							<div className={styles.skeletonCol}>
								<Skeleton height={64} delay={150} />
								<Skeleton height={110} delay={150} />
								<Skeleton height={80} delay={150} />
							</div>
						) : sortedEntries.length === 0 &&
							standaloneProposals.length === 0 &&
							!isStreaming ? (
							<EmptyState
								icon={Sparkles}
								title={t('{{role}}已就绪', { role: roleLabel })}
								text={t(
									'可以直接交代任务或修改意见，也可以用 @ 定位具体章节、角色或素材。',
								)}
							/>
						) : (
							sortedEntries.map((entry) => {
								if (entry.kind === 'compaction') {
									const summary = sanitizeCrewText(
										entry.compactionSummary,
										t('以上内容已整理压缩'),
									)
									return (
										<div key={entry.entryId} className={styles.divider}>
											<span>{summary}</span>
										</div>
									)
								}

								if (entry.kind === 'sync') {
									const syncTitle = sanitizeCrewText(
										entry.syncTitle,
										t('跨角色状态同步'),
									)
									const syncSummary = sanitizeCrewText(entry.syncSummary, '')
									return (
										<div key={entry.entryId} className={styles.syncRow}>
											<span className={styles.syncTitle}>{syncTitle}</span>
											{syncSummary && <span>· {syncSummary}</span>}
										</div>
									)
								}

								if (entry.kind === 'message' && entry.messageRole === 'user') {
									const focusLabel = entry.focus
										? entry.focus.label ||
											getFocusCategoryLabel(entry.focus.kind)
										: null
									const safeUserText = entry.text
										? sanitizeCrewText(entry.text, entry.text)
										: ''
									return (
										<div key={entry.entryId} className={styles.userRow}>
											<div className={styles.userBubble}>
												{entry.focus && focusLabel && (
													<div>
														<FocusChip
															label={focusLabel}
															category={getFocusCategoryLabel(entry.focus.kind)}
														/>
													</div>
												)}
												{entry.attachments && entry.attachments.length > 0 && (
													<div className={styles.attachmentsRow}>
														{entry.attachments.map((att) => {
															const url = toAttachmentUrl(
																workId,
																att.relativePath,
																att.url,
															)
															const alt = att.name || t('附件图片')
															return (
																<span
																	key={att.relativePath}
																	className="nl-img-thumb"
																>
																	<button
																		type="button"
																		className={`nl-img-thumb-btn ${styles.attachThumbBtn}`}
																		onClick={() =>
																			setPreview({ src: url, title: alt })
																		}
																		aria-label={alt}
																	>
																		<img src={url} alt={alt} />
																	</button>
																</span>
															)
														})}
													</div>
												)}
												{safeUserText && (
													<div className={styles.userText}>{safeUserText}</div>
												)}
											</div>
										</div>
									)
								}

								if (entry.kind === 'card' || entry.kind === 'tool') {
									if (entry.card) {
										return (
											<div key={entry.entryId} className={styles.assistantRow}>
												<RoleBadge role={role} size="md" active />
												<div className={styles.assistantBody}>
													<CrewUiCard
														card={entry.card}
														entryId={entry.entryId}
														proposals={proposals}
														assetsMap={assetsMap}
														assetInfo={assetInfo}
														onPreviewImage={(src, title) =>
															setPreview({ src, title })
														}
														onResolveProposal={onResolveProposal}
														onUndoProposal={onUndoProposal}
														onRetrySession={onRetrySession}
														onOpenMemberDrawer={onOpenMemberDrawer}
														onOpenSettings={onOpenSettings}
														onNavigateSession={onNavigateSession}
														onDesensitizeConfirm={onDesensitizeConfirm}
														onOpenCanvas={onOpenCanvas}
														onAdoptCandidate={onAdoptCandidate}
														onQuickReply={onQuickReply}
													/>
												</div>
											</div>
										)
									}

									if (entry.kind === 'tool' && !entry.isError) {
										return null
									}

									const fallbackText = sanitizeCrewText(
										entry.text,
										entry.isError
											? t('该步骤未能顺利完成。')
											: t('已执行该项任务。'),
									)
									return (
										<div key={entry.entryId} className={styles.assistantRow}>
											<RoleBadge role={role} size="md" active />
											<div className={styles.assistantBody}>
												<CrewCard
													kind={entry.isError ? 'error' : 'info'}
													title={entry.isError ? t('执行提醒') : t('任务记录')}
													badge={
														<StatusTag
															size="sm"
															tone={entry.isError ? 'error' : 'success'}
														>
															{entry.isError ? t('异常') : t('已完成')}
														</StatusTag>
													}
												>
													<p className={styles.cardSummary}>{fallbackText}</p>
												</CrewCard>
											</div>
										</div>
									)
								}

								// Assistant / system message
								const safeText = entry.text
									? sanitizeCrewText(entry.text, '')
									: ''
								const timeLabel = formatEntryTimestamp(entry.createdAt)
								return (
									<div key={entry.entryId} className={styles.assistantRow}>
										<RoleBadge role={role} size="md" active />
										<div className={styles.assistantBody}>
											<div className={styles.senderLine}>
												<span className={styles.senderName}>{roleLabel}</span>
												{timeLabel && (
													<span className="tabular-nums">{timeLabel}</span>
												)}
												{entry.focus && (
													<FocusChip
														label={
															entry.focus.label ||
															getFocusCategoryLabel(entry.focus.kind)
														}
														category={getFocusCategoryLabel(entry.focus.kind)}
													/>
												)}
											</div>
											{entry.thinking && (
												<ThinkingAccordion text={entry.thinking} />
											)}
											{safeText && (
												<div className={`prose ${styles.proseText}`}>
													<Streamdown codeBlockMaxHeight={0}>
														{safeText}
													</Streamdown>
												</div>
											)}
											{entry.card && (
												<CrewUiCard
													card={entry.card}
													entryId={entry.entryId}
													proposals={proposals}
													assetsMap={assetsMap}
													assetInfo={assetInfo}
													onPreviewImage={(src, title) =>
														setPreview({ src, title })
													}
													onResolveProposal={onResolveProposal}
													onUndoProposal={onUndoProposal}
													onRetrySession={onRetrySession}
													onOpenMemberDrawer={onOpenMemberDrawer}
													onOpenSettings={onOpenSettings}
													onNavigateSession={onNavigateSession}
													onDesensitizeConfirm={onDesensitizeConfirm}
													onOpenCanvas={onOpenCanvas}
													onAdoptCandidate={onAdoptCandidate}
													onQuickReply={onQuickReply}
												/>
											)}
										</div>
									</div>
								)
							})
						)}

						{standaloneProposals.map((proposal) => {
							if (proposal.tier === 'undoable') {
								return (
									<div
										key={proposal.proposalId}
										className={styles.assistantRow}
									>
										<RoleBadge role={role} size="md" active />
										<div className={styles.assistantBody}>
											<UndoableProposalRow
												proposal={proposal}
												onUndoProposal={onUndoProposal}
											/>
										</div>
									</div>
								)
							}
							if (
								proposal.tier === 'confirm' &&
								proposal.status === 'pending'
							) {
								const cleanFields = (proposal.fields ?? [])
									.map((f) => ({
										label: sanitizeCrewText(f.label, ''),
										value: sanitizeCrewText(f.value, ''),
									}))
									.filter((f) => f.label && f.value)
								return (
									<div
										key={proposal.proposalId}
										className={styles.assistantRow}
									>
										<RoleBadge role={role} size="md" active />
										<div className={styles.assistantBody}>
											<div
												className={styles.decisionCard}
												data-testid={`crew-decision-card-${proposal.proposalId}`}
											>
												<span className={styles.decisionTag}>
													<TriangleAlert
														size={14}
														strokeWidth={1.8}
														aria-hidden="true"
													/>
													<span>
														{t('会改动已完成成果或产生高花费，需要你确认')}
													</span>
												</span>
												<p className={styles.decisionTitle}>
													{sanitizeCrewText(proposal.title, t('待确认操作'))}
												</p>
												{proposal.summary && (
													<p className={styles.cardSummary}>
														{sanitizeCrewText(proposal.summary, '')}
													</p>
												)}
												{cleanFields.length > 0 && (
													<div className={styles.fieldsGrid}>
														{cleanFields.map((field) => (
															<div
																key={`${field.label}:${field.value}`}
																className={styles.fieldItem}
															>
																<span className={styles.fieldLabel}>
																	{field.label}
																</span>
																<span className={styles.fieldValue}>
																	{field.value}
																</span>
															</div>
														))}
													</div>
												)}
												<div className={styles.decisionActions}>
													<Button
														size="sm"
														variant="primary"
														loading={
															busyStandaloneId ===
															`${proposal.proposalId}:approve`
														}
														disabled={busyStandaloneId !== null}
														onClick={() => {
															setBusyStandaloneId(
																`${proposal.proposalId}:approve`,
															)
															void onResolveProposal(
																proposal.proposalId,
																'approve',
															).finally(() => setBusyStandaloneId(null))
														}}
													>
														{t('确认执行')}
													</Button>
													<Button
														size="sm"
														variant="secondary"
														loading={
															busyStandaloneId ===
															`${proposal.proposalId}:reject`
														}
														disabled={busyStandaloneId !== null}
														onClick={() => {
															setBusyStandaloneId(
																`${proposal.proposalId}:reject`,
															)
															void onResolveProposal(
																proposal.proposalId,
																'reject',
															).finally(() => setBusyStandaloneId(null))
														}}
													>
														{t('暂不执行')}
													</Button>
												</div>
											</div>
										</div>
									</div>
								)
							}
							return null
						})}

						{isStreaming && (
							<div className={styles.assistantRow}>
								<RoleBadge role={role} size="md" active />
								<div className={styles.assistantBody}>
									<div className={styles.senderLine}>
										<span className={styles.senderName}>{roleLabel}</span>
									</div>
									{streamState.thinking && (
										<ThinkingAccordion
											text={streamState.thinking}
											defaultOpen
										/>
									)}
									{safeStreamText && (
										<div className={`prose ${styles.proseText}`}>
											<Streamdown
												codeBlockMaxHeight={0}
												parseIncompleteMarkdown
											>
												{safeStreamText}
											</Streamdown>
											<span className="typing-caret" aria-hidden="true" />
										</div>
									)}
									{streamState.cards.map((card, index) => (
										<CrewUiCard
											key={card.cardId ?? `stream-card-${index}`}
											card={card}
											proposals={proposals}
											assetsMap={assetsMap}
											assetInfo={assetInfo}
											onPreviewImage={(src, title) =>
												setPreview({ src, title })
											}
											onResolveProposal={onResolveProposal}
											onUndoProposal={onUndoProposal}
											onRetrySession={onRetrySession}
											onOpenMemberDrawer={onOpenMemberDrawer}
											onOpenSettings={onOpenSettings}
											onNavigateSession={onNavigateSession}
											onDesensitizeConfirm={onDesensitizeConfirm}
											onOpenCanvas={onOpenCanvas}
											onAdoptCandidate={onAdoptCandidate}
											onQuickReply={onQuickReply}
										/>
									))}
									<div className={styles.workingBar}>
										<Spinner size={13} />
										<span>{t('正在处理中…')}</span>
									</div>
								</div>
							</div>
						)}
					</div>
				</div>
			</ScrollArea>

			<Modal
				open={preview !== null}
				title={preview?.title ?? t('图片预览')}
				onClose={() => setPreview(null)}
				width={720}
			>
				{preview && (
					<img
						src={preview.src}
						alt={preview.title}
						className={styles.previewImage}
					/>
				)}
			</Modal>
		</>
	)
}
