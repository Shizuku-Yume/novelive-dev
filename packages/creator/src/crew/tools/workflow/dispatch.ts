import { randomUUID } from 'node:crypto'
import {
	defineCrewTool,
	persistUiCard,
	sanitizeCardText,
	type UiCard,
	type UiCardField,
} from '../../../agent-runtime'
import { proposalTargetDisplayLabel } from '../../../domain/assets'
import type { ProposalTargetKind } from '../../../domain/project'
import { freezeLegacy, planDispatch } from '../../../domain/rework'
import { DISPATCH_ACTION_LABELS } from './helpers'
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
			description: '把重写、重排、重画、重整设定这类大活交给成员在后台做。',
			parameters: workflowDispatchSchema,
			executionMode: 'sequential',
			replay: 'never',
			async execute(_toolCallId, args: WorkflowDispatchArgs, signal) {
				// 重画一个角色时范围是全书，除非点名了某一章。
				const whole =
					args.targetKind === 'work' ||
					(args.actionKind === 'repaint' &&
						args.characterId !== undefined &&
						!ctx.project.store.getChapter(ctx.workId, args.targetId))
				const params = whole
					? { ...args, targetKind: 'work' as const, targetId: ctx.workId }
					: args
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

				const reason = params.reason?.trim()
				if (!reason || sanitizeCardText(reason) !== reason)
					throw new Error('请填写创作者可读的任务概要。')
				if (
					params.actionKind === 'redo_chapter' ||
					params.actionKind === 'restage_chapter' ||
					params.actionKind === 'resynthesize_volume' ||
					params.actionKind === 'repaint'
				) {
					const actionLabel = DISPATCH_ACTION_LABELS[params.actionKind]
					const targetKind: ProposalTargetKind =
						params.targetKind ??
						(params.actionKind === 'redo_chapter' ||
						params.actionKind === 'restage_chapter' ||
						params.actionKind === 'repaint'
							? 'chapter'
							: params.actionKind === 'resynthesize_volume'
								? 'work'
								: 'asset')
					const characterIds = params.characterId
						? [params.characterId]
						: undefined
					const plan = planDispatch(ctx.project, {
						workId: ctx.workId,
						actionKind: params.actionKind,
						targetKind,
						targetId: params.targetId,
						reason,
						payload: { characterIds, missingOnly: params.missingOnly },
					})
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
					const summary = deps.resolveDisplayText(reason)
					const fields: UiCardField[] = [
						{
							label: '作用范围',
							value: sanitizeCardText(targetLabel),
						},
					]
					if (params.actionKind === 'redo_chapter')
						fields.push({
							label: '同意之后',
							value:
								'编剧重写，接着审稿、排演出、配图，做好后自动替换。在那之前旧版照常可玩。',
						})
					if (params.actionKind === 'restage_chapter')
						fields.push({
							label: '同意之后',
							value:
								'台词不动。导演重排背景、站位和表情，画师补画新素材，做好后自动替换。在那之前旧版照常可玩。',
						})
					if (plan?.repaintIds)
						fields.push({
							label: '同意之后',
							value: `剧本和演出不动。画师重画 ${plan.repaintIds.length} 张图，验收后自动换上。在那之前旧版照常可玩。`,
						})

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
						status: 'pending',
						targetKind,
						targetId: params.targetId,
						targetRevision,
						summary: {
							title,
							summary,
							fields,
							payload: {
								sourceSessionId: ctx.sessionId,
								actionKind: params.actionKind,
								targetKind,
								targetId: params.targetId,
								...(params.scopeLabel ? { scopeLabel: params.scopeLabel } : {}),
								...(characterIds ? { characterIds } : {}),
								...(params.missingOnly ? { missingOnly: true } : {}),
							},
						},
					})
					freezeLegacy(ctx.project, proposal)
					if (params.asked && ctx.controlHooks?.onAnswer) {
						const receipt = await ctx.controlHooks.onAnswer(ctx.workId, {
							proposalId,
							action: 'approve',
							asked: true,
						})
						return {
							content: [
								{
									type: 'text',
									text: `${actionLabel}已确认，${receipt.summary}。`,
								},
							],
							details: {
								mode: receipt.status,
								actionKind: params.actionKind,
								targetId: params.targetId,
								proposalId: proposal.proposalId,
								title: `${actionLabel}：${receipt.summary}`,
								summary,
								fields,
							},
						}
					}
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

				throw new Error('不支持此工作流调度操作。')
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
							'调度操作未能完成。',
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
					status:
						details.mode === 'executed'
							? 'success'
							: details.mode === 'unknown'
								? 'warning'
								: 'approved',
					title: sanitizeCardText(details.title),
					summary: sanitizeCardText(details.summary),
					fields: details.fields.map((field) => ({
						label: field.label,
						value: sanitizeCardText(field.value),
					})),
				}
			},
		},
	)
}
