import {
	persistUiCard,
	sanitizeCardText,
	type UiCard,
} from '../../agent-runtime'
import { gateDisplayLabel } from '../../crew'
import {
	actionKindDisplayLabel,
	assetCardLabel,
	chapterDisplayLabel,
	type DomainProject,
	DomainProjectError,
	detectActiveDownstream,
	type ProposalRecord,
} from '../../domain'
import {
	collectChapterRelatedAssetIds,
	isPlainRecord,
	toProposalDto,
} from './dto'
import { undoProposalAction } from './proposals-undo'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'

export async function executeProposalAction(
	ctx: CrewHandlerContext,
	project: DomainProject,
	proposal: ProposalRecord,
): Promise<string> {
	const scheduler = ctx.ensureScheduler(proposal.workId, project)
	if (proposal.actionKind === 'redo_chapter') {
		const chapter = project.store.getChapter(proposal.workId, proposal.targetId)
		if (!chapter) {
			throw new DomainProjectError(
				'not_found',
				'找不到待重做的章节。',
				proposal.targetId,
			)
		}
		project.store.updateChapterStatus(
			proposal.workId,
			chapter.chapterId,
			'pending',
			{ published: false, bumpRevision: true },
		)
		scheduler.enqueueWork(proposal.workId, { autoStart: true })
		return `已重置章节「${chapter.title}」状态并重新加入制作队列。`
	}
	if (proposal.actionKind === 'resynthesize_volume') {
		project.store.bumpWorkRevision(proposal.workId)
		scheduler.enqueueWork(proposal.workId, { autoStart: true })
		return '已重新触发卷级设定整理与制作队列调度。'
	}
	if (proposal.actionKind === 'batch_redraw') {
		const asset = project.store.getAsset(proposal.workId, proposal.targetId)
		if (asset) {
			project.store.updateAssetStatus(proposal.workId, asset.assetId, 'stale', {
				bumpRevision: true,
			})
		}
		scheduler.enqueueWork(proposal.workId, { autoStart: true })
		return `已将「${assetCardLabel(proposal.targetId)}」标记待重绘并入队调度。`
	}
	if (proposal.actionKind === 'art.desensitize') {
		const asset = project.store.getAsset(proposal.workId, proposal.targetId)
		const payload = isPlainRecord(proposal.summary.payload)
			? proposal.summary.payload
			: undefined
		const proposedVisual =
			typeof payload?.proposedVisual === 'string' &&
			payload.proposedVisual.trim().length > 0
				? payload.proposedVisual.trim()
				: undefined
		const desensitizedReason =
			typeof payload?.reason === 'string' && payload.reason.trim().length > 0
				? payload.reason.trim()
				: typeof proposal.summary.summary === 'string' &&
						proposal.summary.summary.trim().length > 0
					? proposal.summary.summary.trim()
					: undefined
		if (asset) {
			project.store.upsertAsset({
				workId: proposal.workId,
				assetId: asset.assetId,
				kind: asset.kind,
				scopeLevel: asset.scopeLevel,
				scopeId: asset.scopeId,
				baseAssetId: asset.baseAssetId ?? undefined,
				filePath: asset.filePath,
				status: 'pending',
				activeVersionId: asset.activeVersionId ?? undefined,
				revision: asset.revision + 1,
				depicts: asset.depicts ?? undefined,
				metadata: {
					...asset.metadata,
					...(proposedVisual
						? {
								description: proposedVisual,
								promptSummary: proposedVisual,
								desensitizedGuidance: proposedVisual,
							}
						: {}),
					...(desensitizedReason ? { desensitizedReason } : {}),
					desensitizedAt: Date.now(),
				},
			})
		}
		const work = project.store.getWork(proposal.workId)
		const isManuallyStopped =
			ctx.manuallyStoppedWorks.has(proposal.workId) || work?.status === 'paused'
		if (!isManuallyStopped) {
			scheduler.enqueueWork(proposal.workId, {
				title: work?.title,
				autoStart: true,
			})
		}
		return `已确认降敏调整方案，资产「${assetCardLabel(proposal.targetId)}」已重置待重绘${isManuallyStopped ? '（当前作品已手动停止，恢复后将按新方案重绘）' : '并已重新加入制作队列'}。`
	}
	if (proposal.actionKind === 'workflow.gate_approve') {
		const payload = isPlainRecord(proposal.summary.payload)
			? proposal.summary.payload
			: undefined
		const gateKey =
			typeof proposal.summary.gateKey === 'string' &&
			proposal.summary.gateKey.length > 0
				? proposal.summary.gateKey
				: typeof payload?.gateKey === 'string' && payload.gateKey.length > 0
					? payload.gateKey
					: proposal.targetId
		const stepLabel =
			typeof proposal.summary.stepLabel === 'string' &&
			proposal.summary.stepLabel.length > 0
				? proposal.summary.stepLabel
				: typeof payload?.stepLabel === 'string' && payload.stepLabel.length > 0
					? payload.stepLabel
					: gateDisplayLabel(gateKey)
		scheduler.approveGate(proposal.workId, gateKey)
		const work = project.store.getWork(proposal.workId)
		scheduler.enqueueWork(proposal.workId, {
			title: work?.title,
			autoStart: !ctx.manuallyStoppedWorks.has(proposal.workId),
		})
		return `已确认「${stepLabel}」，制作流程继续推进。`
	}
	if (proposal.actionKind === 'downstream_chapter_rework') {
		const runtime = ctx.getRoleRuntime(proposal.workId, project)
		const payload = isPlainRecord(proposal.summary.payload)
			? proposal.summary.payload
			: undefined
		const targetIds = new Set<string>()
		if (Array.isArray(payload?.activeSessionIds)) {
			for (const sid of payload.activeSessionIds) {
				if (typeof sid === 'string' && sid.length > 0) {
					targetIds.add(sid)
				}
			}
		}
		const relatedAssetIds = collectChapterRelatedAssetIds(
			project,
			proposal.workId,
			proposal.targetId,
		)
		const currentConflict = detectActiveDownstream(
			project,
			proposal.workId,
			proposal.targetId,
			{ relatedAssetIds },
		)
		for (const active of currentConflict.activeSessions) {
			targetIds.add(active.sessionId)
		}
		let abortedCount = 0
		for (const sessionId of targetIds) {
			const controller = ctx.activeSessionTurns.get(sessionId)
			controller?.abort()
			const aborted = runtime.abort(sessionId)
			const currentSession = project.store.getSession(sessionId)
			if (!aborted && currentSession?.status === 'running') {
				project.store.updateSessionStatus(sessionId, 'interrupted')
				abortedCount += 1
			} else if (aborted || controller) {
				abortedCount += 1
			}
		}
		const chapter = project.store.getChapter(proposal.workId, proposal.targetId)
		let nextRevision = proposal.targetRevision
		if (chapter) {
			const updated = project.store.updateChapterStatus(
				proposal.workId,
				chapter.chapterId,
				'pending',
				{ published: false, bumpRevision: true },
			)
			nextRevision = updated.revision
		}
		scheduler.enqueueWork(proposal.workId, {
			autoStart: Boolean(ctx.deps.resolveModel),
		})
		runtime.publishWorkRoleSummary(proposal.workId)
		const chapterLabel = chapterDisplayLabel(
			project,
			proposal.workId,
			proposal.targetId,
		)
		return `已中止旧版下游任务（${abortedCount} 个会话），并按第 ${nextRevision} 版将${chapterLabel}重新加入制作队列。`
	}
	// Downstream proposal or generic confirm proposal: enqueue work if needed
	if (proposal.targetKind === 'chapter') {
		project.store.updateChapterStatus(
			proposal.workId,
			proposal.targetId,
			'pending',
			{ bumpRevision: true },
		)
	}
	return `已确认执行「${actionKindDisplayLabel(proposal.actionKind)}」。`
}

export type CrewProposalApprovalRequest =
	| {
			readonly kind: 'proposal'
			readonly project: DomainProject
			readonly workId: string
			readonly proposalId: string
	  }
	| {
			readonly kind: 'canvas_gate'
			readonly project: DomainProject
			readonly workId: string
			readonly gateKey: string
	  }

/**
 * Single unified approval entry point shared by both `session.proposal.resolve`
 * (decision === 'approve') and `canvas.confirm`.
 */
export async function approveCrewProposal(
	ctx: CrewHandlerContext,
	request: Extract<CrewProposalApprovalRequest, { kind: 'proposal' }>,
): Promise<ProposalRecord>
export async function approveCrewProposal(
	ctx: CrewHandlerContext,
	request: Extract<CrewProposalApprovalRequest, { kind: 'canvas_gate' }>,
): Promise<null>
export async function approveCrewProposal(
	ctx: CrewHandlerContext,
	request: CrewProposalApprovalRequest,
): Promise<ProposalRecord | null> {
	if (request.kind === 'proposal') {
		const { project, workId, proposalId } = request
		const runtime = ctx.getRoleRuntime(workId, project)
		const res = await runtime.approveProposal(proposalId, {
			execute: (proposal) => executeProposalAction(ctx, project, proposal),
			formatResultSummary: (summary) => summary,
		})
		if (!res.ok) {
			throw new DomainProjectError(
				res.reason === 'not_found' ? 'not_found' : 'conflict',
				res.reason === 'not_found'
					? '找不到提案'
					: '该提案已被处理，无法重复批准。',
				proposalId,
			)
		}
		runtime.publishWorkRoleSummary(workId)
		if (ctx.subscribedSessions.has(res.proposal.sessionId)) {
			ctx.streamBus.publishSessionDelta({
				sessionId: res.proposal.sessionId,
				workId,
				role:
					project.store.getSession(res.proposal.sessionId)?.role ?? 'producer',
				done: true,
				updatedAt: Date.now(),
			})
			ctx.streamBus.flushNow()
		}
		return res.proposal
	}

	const { project, workId, gateKey } = request
	const scheduler = ctx.ensureScheduler(workId, project)
	scheduler.approveGate(workId, gateKey)
	const pendingGateProposals = project.store
		.listProposals(workId, { status: 'pending' })
		.filter(
			(proposal) =>
				proposal.actionKind === 'workflow.gate_approve' &&
				(proposal.targetId === gateKey ||
					(isPlainRecord(proposal.summary.payload) &&
						proposal.summary.payload.gateKey === gateKey)),
		)
	for (const pending of pendingGateProposals) {
		const claimed = project.store.claimPendingProposal(pending.proposalId)
		if (!claimed.claimed) continue
		const title =
			typeof claimed.proposal.summary.title === 'string' &&
			claimed.proposal.summary.title.length > 0
				? claimed.proposal.summary.title
				: `已确认：${gateDisplayLabel(gateKey)}`
		const approvedCard: UiCard = {
			cardId: claimed.proposal.proposalId,
			kind: 'proposal',
			status: 'approved',
			title: sanitizeCardText(title),
			summary: sanitizeCardText(
				`已在画布确认「${gateDisplayLabel(gateKey)}」，继续后续制作。`,
			),
		}
		persistUiCard(project, claimed.proposal.sessionId, approvedCard, {
			actor: 'user',
		})
	}
	if (pendingGateProposals.length > 0) {
		const affectedSessions = new Set(
			pendingGateProposals.map((proposal) => proposal.sessionId),
		)
		for (const sessionId of affectedSessions) {
			const remaining = project.store.listProposals(workId, {
				sessionId,
				status: 'pending',
			})
			if (remaining.length === 0) {
				const sess = project.store.getSession(sessionId)
				if (sess?.status === 'waiting_confirm') {
					project.store.updateSessionStatus(sessionId, 'idle')
				}
			}
		}
		ctx.getRoleRuntime(workId, project).publishWorkRoleSummary(workId)
	}
	return null
}

export const proposalsHandlerModule: CapabilityHandlerModule<CrewHandlerContext> =
	{
		capability: 'proposals',
		register(registry, ctx) {
			registry.register('session.proposal.resolve', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const runtime = ctx.getRoleRuntime(input.workId, project)
					const target = project.store.getProposal(input.proposalId)
					if (!target || target.workId !== input.workId) {
						throw new DomainProjectError(
							'not_found',
							'找不到提案',
							input.proposalId,
						)
					}
					if (input.decision === 'approve') {
						const approved = await approveCrewProposal(ctx, {
							kind: 'proposal',
							project,
							workId: input.workId,
							proposalId: input.proposalId,
						})
						return { proposal: toProposalDto(project, approved) }
					}
					const rejectReason =
						input.reason ??
						(target.actionKind === 'downstream_chapter_rework'
							? '先让当前批次跑完，暂不中止运行中的下游任务。'
							: undefined)
					const res = runtime.rejectProposal(input.proposalId, rejectReason)
					if (!res.ok) {
						throw new DomainProjectError(
							res.reason === 'not_found' ? 'not_found' : 'conflict',
							res.reason === 'not_found'
								? '找不到提案'
								: '该提案已被处理，无法重复拒绝。',
							input.proposalId,
						)
					}
					runtime.publishWorkRoleSummary(input.workId)
					if (ctx.subscribedSessions.has(res.proposal.sessionId)) {
						ctx.streamBus.publishSessionDelta({
							sessionId: res.proposal.sessionId,
							workId: input.workId,
							role:
								project.store.getSession(res.proposal.sessionId)?.role ??
								'producer',
							done: true,
							updatedAt: Date.now(),
						})
						ctx.streamBus.flushNow()
					}
					return { proposal: toProposalDto(project, res.proposal) }
				}),
			)

			registry.register('session.proposal.undo', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const runtime = ctx.getRoleRuntime(input.workId, project)
					const target = project.store.getProposal(input.proposalId)
					if (!target || target.workId !== input.workId) {
						throw new DomainProjectError(
							'not_found',
							'找不到提案',
							input.proposalId,
						)
					}
					const res = await runtime.undoProposal(input.proposalId, {
						getCurrentRevision: (proposal) => {
							if (
								proposal.targetKind === 'workflow' ||
								proposal.targetKind === 'rule'
							) {
								return proposal.targetRevision
							}
							if (proposal.targetKind === 'bible') {
								return project.store.getTargetRevision(
									proposal.workId,
									'work',
									proposal.workId,
								)
							}
							return project.store.getTargetRevision(
								proposal.workId,
								proposal.targetKind,
								proposal.targetId,
							)
						},
						applyRollback: (snapshot, proposal) =>
							undoProposalAction(ctx, project, proposal, snapshot),
					})
					if (!res.ok) {
						const msg =
							res.reason === 'revision_conflict'
								? '目标内容之后已有新修改，无法直接撤销，请手动调整。'
								: res.reason === 'not_undoable'
									? '该提案属于不可直接撤销类型。'
									: res.reason === 'missing_snapshot'
										? '该提案缺少撤销快照，无法回滚。'
										: res.reason === 'target_not_found'
											? '找不到提案对应的目标记录，无法撤销。'
											: '当前提案状态不支持撤销。'
						throw new DomainProjectError(
							res.reason === 'not_found' ? 'not_found' : 'conflict',
							msg,
							input.proposalId,
						)
					}
					return {
						proposal: toProposalDto(project, res.proposal),
						summary: res.result,
					}
				}),
			)
		},
	}
