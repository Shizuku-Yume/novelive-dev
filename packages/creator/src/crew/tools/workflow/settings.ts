import {
	projectFiles,
	type Work,
	type WorkSettings,
} from '@novelive/format/model'
import {
	defineCrewTool,
	recordUndoableProposal,
	sanitizeCardText,
} from '../../../agent-runtime'
import {
	ACCENT_HEX_RE,
	ADAPTATION_LABELS,
	DENSITY_LABELS,
	workflowError,
} from './helpers'
import { type UpdateWorkSettingsArgs, updateWorkSettingsSchema } from './params'
import type {
	UpdateWorkSettingsDetails,
	WorkflowToolDeps,
	WorkflowToolsContext,
} from './types'

export function createWorkflowUpdateWorkSettingsTool(
	ctx: WorkflowToolsContext,
	deps: WorkflowToolDeps,
) {
	return defineCrewTool<
		typeof updateWorkSettingsSchema,
		UpdateWorkSettingsDetails
	>({
		name: 'workflow_update_work_settings',
		label: '更新作品设置',
		description:
			'更新作品级配置（改编尺度、调度密度、目标语言、输出分辨率、主色调与自定义标注样式）。',
		parameters: updateWorkSettingsSchema,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, params: UpdateWorkSettingsArgs, signal) {
			const blocked = deps.producerGuard<UpdateWorkSettingsDetails>({
				settings: null,
				changedFields: [],
				proposalId: '',
			})
			if (blocked) {
				return blocked
			}

			if (
				params.accentColor !== undefined &&
				!ACCENT_HEX_RE.test(params.accentColor)
			) {
				return workflowError<UpdateWorkSettingsDetails>(
					'主题主色格式无效，请提供 #RGB、#RRGGBB 或 #RRGGBBAA 格式的十六进制颜色值。',
					{ settings: null, changedFields: [], proposalId: '' },
				)
			}

			const workFile = projectFiles.work(ctx.volumeId, ctx.workId)
			const previousDoc = await ctx.project.readOptional(workFile)
			if (!previousDoc) {
				return workflowError<UpdateWorkSettingsDetails>(
					'未找到当前作品配置文件，无法更新作品设置。',
					{ settings: null, changedFields: [], proposalId: '' },
				)
			}

			const changedFields: string[] = []
			const nextSettings: WorkSettings = { ...previousDoc.settings }
			let nextLanguage = previousDoc.language

			if (params.adaptation !== undefined) {
				nextSettings.adaptation = params.adaptation
				changedFields.push('改编尺度')
			}
			if (params.density !== undefined) {
				nextSettings.stagingDensity = params.density
				changedFields.push('调度密度')
			}
			if (params.targetLanguage !== undefined) {
				nextLanguage = params.targetLanguage.trim()
				changedFields.push('目标语言')
			}
			if (params.resolution !== undefined) {
				nextSettings.outputResolution = params.resolution
				changedFields.push('输出分辨率')
			}
			if (params.accentColor !== undefined) {
				nextSettings.accent = params.accentColor
				nextSettings.accentSource = 'manual'
				changedFields.push('主色调')
			}
			if (params.customMarks !== undefined) {
				nextSettings.customMarks = params.customMarks
				changedFields.push('自定义标注样式')
			}

			const nextDoc: Work = {
				...previousDoc,
				language: nextLanguage,
				settings: nextSettings,
			}
			signal?.throwIfAborted()
			await ctx.project.write(workFile, nextDoc, signal)

			signal?.throwIfAborted()
			const targetRevision = ctx.project.store.getWork(ctx.workId)
				? ctx.project.store.bumpWorkRevision(ctx.workId)
				: 1

			const summary =
				changedFields.length > 0
					? `已更新作品设置：${changedFields.join('、')}。`
					: '已保存作品设置。'
			const { proposal } = recordUndoableProposal(ctx.project, {
				workId: ctx.workId,
				sessionId: ctx.sessionId,
				actionKind: 'workflow.update_work_settings',
				targetKind: 'work',
				targetId: ctx.workId,
				targetRevision,
				title: '更新作品设置',
				summary,
				undoSnapshot: {
					volumeId: ctx.volumeId,
					workId: ctx.workId,
					previousDoc,
				},
			})

			return {
				content: [{ type: 'text', text: summary }],
				details: {
					settings: {
						adaptation: nextDoc.settings.adaptation,
						density: nextDoc.settings.stagingDensity,
						targetLanguage: nextDoc.language,
						resolution: nextDoc.settings.outputResolution,
						...(nextDoc.settings.accent
							? { accentColor: nextDoc.settings.accent }
							: {}),
						customMarks: nextDoc.settings.customMarks,
					},
					changedFields,
					proposalId: proposal.proposalId,
				},
			}
		},
		present(_args, result, context) {
			if (context.status === 'error' || result?.isError) {
				return {
					kind: 'tool_result',
					status: 'error',
					title: '作品设置更新失败',
					summary: deps.cardEcho(
						result?.content[0]?.type === 'text'
							? result.content[0].text
							: undefined,
						'写入作品配置时发生异常。',
					),
				}
			}
			if (!result?.details?.settings) {
				return {
					kind: 'tool_result',
					status: 'running',
					title: '正在更新作品设置',
					summary: '正在校验参数并保存作品配置…',
				}
			}
			const { settings, changedFields, proposalId } = result.details
			return {
				kind: 'tool_result',
				status: 'success',
				title: '作品设置已更新',
				summary:
					changedFields.length > 0
						? `已更新以下作品配置：${changedFields.join('、')}。`
						: '作品配置已保存。',
				fields: [
					{
						label: '变更项目',
						value:
							changedFields.length > 0 ? changedFields.join('、') : '无变更',
					},
					{
						label: '改编与密度',
						value: `${ADAPTATION_LABELS[settings.adaptation]} / ${DENSITY_LABELS[settings.density]}`,
					},
					{
						label: '语言与画质',
						value: `${sanitizeCardText(settings.targetLanguage)} · ${settings.resolution}`,
					},
				],
				actions: proposalId
					? [
							{
								id: 'undo',
								label: '撤销',
								kind: 'secondary',
								actionType: 'undo_proposal',
								payload: { proposalId },
							},
						]
					: undefined,
			}
		},
	})
}
