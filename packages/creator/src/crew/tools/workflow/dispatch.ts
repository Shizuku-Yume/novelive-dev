import { randomUUID } from 'node:crypto'
import { projectFiles, type Work } from '@novelive/format/model'
import {
	defineCrewTool,
	persistUiCard,
	recordUndoableProposal,
	sanitizeCardText,
	sanitizeUserFacingError,
	type UiCard,
	type UiCardField,
	undoRecordedProposal,
} from '../../../agent-runtime'
import { proposalTargetDisplayLabel } from '../../../domain/assets'
import type {
	ProposalTargetKind,
	RoleRuleRecord,
	UndoProposalResult,
	WorkflowScopeKind,
	WorkflowStep,
	WorkStatus,
} from '../../../domain/project'
import { saveSceneScript } from '../../../domain/script'
import {
	DISPATCH_ACTION_LABELS,
	isSupportedWorkflowUndoProposal,
	translateUndoError,
	workflowError,
} from './helpers'
import { type WorkflowDispatchArgs, workflowDispatchSchema } from './params'
import type {
	WorkflowDispatchDetails,
	WorkflowToolDeps,
	WorkflowToolsContext,
} from './types'

export function createWorkflowDispatchTool(
	ctx: WorkflowToolsContext,
	deps: WorkflowToolDeps,
) {
	return defineCrewTool<typeof workflowDispatchSchema, WorkflowDispatchDetails>(
		{
			name: 'workflow_dispatch',
			label: '工作流任务调度',
			description:
				'调度重做章节、重整卷资料、批量重绘（生成持久化确认提案等待创作者批准），或直接执行封版收尾与撤销已执行提案。',
			parameters: workflowDispatchSchema,
			executionMode: 'sequential',
			replay: 'never',
			async execute(_toolCallId, params: WorkflowDispatchArgs, signal) {
				const blocked = deps.producerGuard<WorkflowDispatchDetails>({
					mode: 'executed',
					actionKind: params.actionKind,
					targetId: params.targetId,
					proposalId: '',
					title: '',
					summary: '',
					fields: [],
				})
				if (blocked) {
					return blocked
				}

				if (
					params.actionKind === 'redo_chapter' ||
					params.actionKind === 'resynthesize_volume' ||
					params.actionKind === 'batch_redraw'
				) {
					const actionLabel = DISPATCH_ACTION_LABELS[params.actionKind]
					const targetKind: ProposalTargetKind =
						params.targetKind ??
						(params.actionKind === 'redo_chapter'
							? 'chapter'
							: params.actionKind === 'resynthesize_volume'
								? 'work'
								: 'asset')
					const targetRevision =
						ctx.project.store.getTargetRevision(
							ctx.workId,
							targetKind,
							params.targetId,
						) ?? 1
					const title = `确认${actionLabel}`
					const targetLabel =
						params.scopeLabel !== undefined &&
						params.scopeLabel.trim().length > 0
							? deps.resolveDisplayText(sanitizeCardText(params.scopeLabel))
							: proposalTargetDisplayLabel(
									ctx.project,
									ctx.workId,
									targetKind,
									params.targetId,
								)
					const summary = params.reason
						? deps.resolveDisplayText(sanitizeCardText(params.reason))
						: `即将对${targetLabel}执行${actionLabel}，可能覆盖既有产出，请创作者确认后继续。`
					const fields: UiCardField[] = [
						{ label: '调度动作', value: actionLabel },
						{
							label: '作用范围',
							value: sanitizeCardText(targetLabel),
						},
					]
					if (params.affectedCount !== undefined) {
						fields.push({
							label: '预计影响数量',
							value: `${params.affectedCount} 项`,
						})
					}

					const proposalId = randomUUID()
					const card: UiCard = {
						cardId: proposalId,
						kind: 'proposal',
						status: 'pending_confirm',
						title: sanitizeCardText(title),
						summary: sanitizeCardText(summary),
						fields: fields.map((field) => ({
							label: field.label,
							value: sanitizeCardText(field.value),
						})),
						actions: [
							{
								id: 'approve',
								label: '确认执行',
								kind: 'primary',
								actionType: 'approve_proposal',
								payload: { proposalId },
							},
							{
								id: 'reject',
								label: '拒绝',
								kind: 'secondary',
								actionType: 'reject_proposal',
								payload: { proposalId },
							},
						],
					}
					signal?.throwIfAborted()
					const cardEntry = persistUiCard(ctx.project, ctx.sessionId, card, {
						actor: 'assistant',
					})
					const proposal = ctx.project.store.createProposal({
						proposalId,
						workId: ctx.workId,
						sessionId: ctx.sessionId,
						entryId: cardEntry.entryId,
						actionKind: params.actionKind,
						tier: 'confirm',
						status: 'pending',
						targetKind,
						targetId: params.targetId,
						targetRevision,
						summary: {
							title,
							summary,
							fields,
							payload: {
								actionKind: params.actionKind,
								targetKind,
								targetId: params.targetId,
								...(params.scopeLabel ? { scopeLabel: params.scopeLabel } : {}),
								...(params.affectedCount !== undefined
									? { affectedCount: params.affectedCount }
									: {}),
							},
						},
					})
					ctx.project.store.updateSessionStatus(
						ctx.sessionId,
						'waiting_confirm',
					)

					return {
						content: [
							{
								type: 'text',
								text: `已提交确认卡「${title}」（提案 ${proposal.proposalId}），等待创作者确认后再执行。`,
							},
						],
						details: {
							mode: 'confirm_proposal',
							actionKind: params.actionKind,
							targetId: params.targetId,
							proposalId: proposal.proposalId,
							title,
							summary,
							fields,
						},
						terminate: true,
					}
				}

				if (params.actionKind === 'finalize_canvas') {
					const work = ctx.project.store.getWork(ctx.workId)
					const previousStatus = work?.status ?? 'running'
					signal?.throwIfAborted()
					await ctx.controlHooks?.onFinalizeCanvas?.(
						ctx.workId,
						params.targetId,
					)
					signal?.throwIfAborted()
					const revision = work
						? ctx.project.store.bumpWorkRevision(ctx.workId)
						: 1
					if (work) {
						signal?.throwIfAborted()
						ctx.project.store.updateWorkStatus(ctx.workId, 'done')
					}
					const title = '画布封版收尾'
					const finalizeLabel =
						params.scopeLabel !== undefined &&
						params.scopeLabel.trim().length > 0
							? deps.resolveDisplayText(sanitizeCardText(params.scopeLabel))
							: proposalTargetDisplayLabel(
									ctx.project,
									ctx.workId,
									'work',
									params.targetId,
								)
					const summary = `已完成${finalizeLabel}的封版收尾。`
					const fields: UiCardField[] = [
						{
							label: '封版范围',
							value: sanitizeCardText(finalizeLabel),
						},
					]
					signal?.throwIfAborted()
					const { proposal } = recordUndoableProposal(ctx.project, {
						workId: ctx.workId,
						sessionId: ctx.sessionId,
						actionKind: 'workflow.finalize_canvas',
						targetKind: 'work',
						targetId: ctx.workId,
						targetRevision: revision,
						title,
						summary,
						undoSnapshot: { previousStatus },
					})
					return {
						content: [{ type: 'text', text: summary }],
						details: {
							mode: 'executed',
							actionKind: 'finalize_canvas',
							targetId: params.targetId,
							proposalId: proposal.proposalId,
							title,
							summary,
							fields,
						},
					}
				}

				const targetProposal = ctx.project.store.getProposal(params.targetId)
				if (!targetProposal) {
					const msg = translateUndoError('not_found')
					return workflowError<WorkflowDispatchDetails>(msg, {
						mode: 'undone',
						actionKind: 'undo_proposal',
						targetId: params.targetId,
						proposalId: params.targetId,
						title: '撤销提案失败',
						summary: msg,
						fields: [],
					})
				}
				if (targetProposal.tier !== 'undoable') {
					const msg = translateUndoError('not_undoable')
					return workflowError<WorkflowDispatchDetails>(msg, {
						mode: 'undone',
						actionKind: 'undo_proposal',
						targetId: params.targetId,
						proposalId: params.targetId,
						title: '撤销提案失败',
						summary: msg,
						fields: [],
					})
				}
				const undoHook = ctx.controlHooks?.onUndoProposal
				if (
					!isSupportedWorkflowUndoProposal(targetProposal, Boolean(undoHook))
				) {
					const msg =
						'当前提案类型或快照不支持通过工作流调度直接撤销，请使用对应模块的回滚入口或手动处理。'
					return workflowError<WorkflowDispatchDetails>(msg, {
						mode: 'undone',
						actionKind: 'undo_proposal',
						targetId: params.targetId,
						proposalId: params.targetId,
						title: '撤销提案失败',
						summary: msg,
						fields: [],
					})
				}

				let rollbackResult: UndoProposalResult<string>
				try {
					rollbackResult = await undoRecordedProposal(
						ctx.project,
						params.targetId,
						{
							signal,
							getCurrentRevision: (proposal) => {
								if (
									proposal.targetKind === 'workflow' ||
									proposal.targetKind === 'rule'
								) {
									return proposal.targetRevision
								}
								if (proposal.targetKind === 'bible') {
									return ctx.project.store.getTargetRevision(
										proposal.workId,
										'work',
										proposal.workId,
									)
								}
								return ctx.project.store.getTargetRevision(
									proposal.workId,
									proposal.targetKind,
									proposal.targetId,
								)
							},
							applyRollback: async (snapshot, proposal) => {
								signal?.throwIfAborted()
								if (
									typeof snapshot !== 'object' ||
									snapshot === null ||
									Array.isArray(snapshot)
								) {
									throw new Error('撤销快照缺失或无效，无法自动恢复。')
								}
								if (undoHook) {
									return await undoHook(proposal, snapshot, signal)
								}
								if (
									proposal.actionKind === 'workflow.update_plan' &&
									'scopeKind' in snapshot &&
									'scopeId' in snapshot &&
									'previousSteps' in snapshot
								) {
									const data = snapshot as {
										scopeKind: WorkflowScopeKind
										scopeId: string
										previousSteps: WorkflowStep[] | null
									}
									if (data.previousSteps) {
										signal?.throwIfAborted()
										ctx.project.store.upsertWorkflowPlan({
											workId: proposal.workId,
											scopeKind: data.scopeKind,
											scopeId: data.scopeId,
											steps: data.previousSteps,
											updatedBy: ctx.role,
										})
										return '已恢复修改前的工作流计划。'
									}
									signal?.throwIfAborted()
									ctx.project.store.deleteWorkflowPlan(
										proposal.workId,
										data.scopeKind,
										data.scopeId,
									)
									return '已删除新建的工作流计划并恢复初始状态。'
								}
								if (
									proposal.actionKind === 'workflow.update_work_settings' &&
									'previousDoc' in snapshot
								) {
									const data = snapshot as {
										volumeId: string
										workId: string
										previousDoc: Work
									}
									signal?.throwIfAborted()
									await ctx.project.write(
										projectFiles.work(data.volumeId, data.workId),
										data.previousDoc,
										signal,
									)
									ctx.project.store.bumpWorkRevision(data.workId)
									return '已恢复修改前的作品设置。'
								}
								if (
									proposal.actionKind === 'workflow.finalize_canvas' &&
									'previousStatus' in snapshot
								) {
									const data = snapshot as { previousStatus: WorkStatus }
									signal?.throwIfAborted()
									ctx.project.store.updateWorkStatus(
										proposal.workId,
										data.previousStatus,
									)
									return '已恢复封版前的作品状态。'
								}
								if (proposal.actionKind === 'rules.write' && 'op' in snapshot) {
									if (
										snapshot.op === 'add' &&
										'createdRuleId' in snapshot &&
										typeof snapshot.createdRuleId === 'string'
									) {
										signal?.throwIfAborted()
										ctx.project.store.deleteRoleRule(snapshot.createdRuleId)
										return '已删除新增的角色规则。'
									}
									if (
										snapshot.op === 'toggle' &&
										'ruleId' in snapshot &&
										typeof snapshot.ruleId === 'string' &&
										'previousEnabled' in snapshot &&
										typeof snapshot.previousEnabled === 'boolean'
									) {
										signal?.throwIfAborted()
										ctx.project.store.toggleRoleRule(
											snapshot.ruleId,
											snapshot.previousEnabled,
										)
										return '已恢复切换前的角色规则启停状态。'
									}
									if (
										(snapshot.op === 'update' || snapshot.op === 'remove') &&
										'previous' in snapshot &&
										typeof snapshot.previous === 'object' &&
										snapshot.previous !== null
									) {
										signal?.throwIfAborted()
										const prev = snapshot.previous as RoleRuleRecord
										if (snapshot.op === 'update') {
											ctx.project.store.deleteRoleRule(prev.ruleId)
										}
										ctx.project.store.addRoleRule({
											ruleId: prev.ruleId,
											workId: prev.workId,
											role: prev.role,
											scopeChapterId: prev.scopeChapterId ?? undefined,
											text: prev.text,
											enabled: prev.enabled,
											sourceSessionId: prev.sourceSessionId ?? undefined,
											now: prev.createdAt,
										})
										return snapshot.op === 'update'
											? '已恢复更新前的角色规则内容。'
											: '已恢复被删除的角色规则。'
									}
								}
								if (
									proposal.actionKind.startsWith('edit_scene:') &&
									'chapterId' in snapshot &&
									typeof snapshot.chapterId === 'string' &&
									'volumeId' in snapshot &&
									typeof snapshot.volumeId === 'string' &&
									'sceneId' in snapshot &&
									typeof snapshot.sceneId === 'string' &&
									'previousSource' in snapshot &&
									typeof snapshot.previousSource === 'string'
								) {
									const workDoc = await ctx.project.readOptional(
										projectFiles.work(snapshot.volumeId, proposal.workId),
									)
									signal?.throwIfAborted()
									const customMarks = workDoc?.settings.customMarks
										? Object.keys(workDoc.settings.customMarks)
										: undefined
									signal?.throwIfAborted()
									await saveSceneScript(ctx.project, {
										ref: {
											workId: proposal.workId,
											volumeId: snapshot.volumeId,
											chapterId: snapshot.chapterId,
										},
										sceneId: snapshot.sceneId,
										source: snapshot.previousSource,
										actor: ctx.role,
										customMarks,
										signal,
									})
									return '已恢复修改前的剧本场景内容。'
								}
								throw new Error('该提案类型不支持自动撤销，请手动处理。')
							},
						},
					)
				} catch (error) {
					signal?.throwIfAborted()
					const msg = deps.resolveDisplayText(
						sanitizeUserFacingError(error, '撤销提案时发生冲突或状态已变更。'),
					)
					return workflowError<WorkflowDispatchDetails>(msg, {
						mode: 'undone',
						actionKind: 'undo_proposal',
						targetId: params.targetId,
						proposalId: params.targetId,
						title: '撤销提案失败',
						summary: msg,
						fields: [],
					})
				}

				if (!rollbackResult.ok) {
					return workflowError<WorkflowDispatchDetails>(
						translateUndoError(rollbackResult.reason),
						{
							mode: 'undone',
							actionKind: 'undo_proposal',
							targetId: params.targetId,
							proposalId: params.targetId,
							title: '撤销提案失败',
							summary: translateUndoError(rollbackResult.reason),
							fields: [],
						},
					)
				}

				const rawUndoneTitle = targetProposal.summary.title
				const undoneTitle =
					typeof rawUndoneTitle === 'string' && rawUndoneTitle.trim().length > 0
						? deps.resolveDisplayText(sanitizeCardText(rawUndoneTitle))
						: undefined
				const undoResultText = deps.resolveDisplayText(
					sanitizeCardText(rollbackResult.result),
				)
				const undoneSummary = undoneTitle
					? `已撤销提案「${undoneTitle}」：${undoResultText}`
					: `已撤销该提案：${undoResultText}`
				return {
					content: [{ type: 'text', text: undoneSummary }],
					details: {
						mode: 'undone',
						actionKind: 'undo_proposal',
						targetId: params.targetId,
						proposalId: rollbackResult.proposal.proposalId,
						title: '已撤销提案',
						summary: undoneSummary,
						fields: [
							{
								label: '撤销对象',
								value: sanitizeCardText(undoneTitle ?? '该提案'),
							},
							{
								label: '恢复结果',
								value: undoResultText,
							},
						],
					},
				}
			},
			present(_args, result, context) {
				if (context.status === 'error' || result?.isError) {
					return {
						kind: 'proposal',
						status: 'error',
						title: '工作流调度失败',
						summary: deps.cardEcho(
							result?.content[0]?.type === 'text'
								? result.content[0].text
								: undefined,
							'调度或撤销操作未能完成。',
						),
					}
				}
				if (!result?.details) {
					return {
						kind: 'proposal',
						status: 'running',
						title: '正在处理工作流调度',
						summary: '正在校验目标状态并生成调度结果…',
					}
				}
				const { details } = result
				if (details.mode === 'confirm_proposal') {
					return {
						cardId: details.proposalId,
						kind: 'proposal',
						status: 'pending_confirm',
						title: sanitizeCardText(details.title),
						summary: sanitizeCardText(details.summary),
						fields: details.fields.map((field) => ({
							label: field.label,
							value: sanitizeCardText(field.value),
						})),
						actions: [
							{
								id: 'approve',
								label: '确认执行',
								kind: 'primary',
								actionType: 'approve_proposal',
								payload: { proposalId: details.proposalId },
							},
							{
								id: 'reject',
								label: '拒绝',
								kind: 'secondary',
								actionType: 'reject_proposal',
								payload: { proposalId: details.proposalId },
							},
						],
					}
				}

				return {
					cardId: details.proposalId,
					kind: 'proposal',
					status: details.mode === 'undone' ? 'undone' : 'success',
					title: sanitizeCardText(details.title),
					summary: sanitizeCardText(details.summary),
					fields: details.fields.map((field) => ({
						label: field.label,
						value: sanitizeCardText(field.value),
					})),
					...(details.mode === 'executed'
						? {
								actions: [
									{
										id: 'undo',
										label: '撤销',
										kind: 'secondary',
										actionType: 'undo_proposal',
										payload: { proposalId: details.proposalId },
									},
								],
							}
						: {}),
				}
			},
		},
	)
}
