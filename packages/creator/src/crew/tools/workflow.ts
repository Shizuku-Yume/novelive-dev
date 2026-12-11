import { randomUUID } from 'node:crypto'
import {
	arr,
	bool,
	int,
	map,
	obj,
	oneOf,
	opt,
	type Static,
	str,
} from '@earendil-works/pi-schema'
import {
	projectFiles,
	type Work,
	type WorkSettings,
} from '@novelive/format/model'
import {
	type CrewTool,
	defineCrewTool,
	persistUiCard,
	recordUndoableProposal,
	sanitizeCardText,
	sanitizeUserFacingError,
	type UiCard,
	type UiCardField,
	undoRecordedProposal,
} from '../../agent-runtime'
import {
	chapterDisplayLabel,
	createDisplayTextResolver,
	proposalTargetDisplayLabel,
	volumeDisplayLabel,
} from '../../domain/assets'
import {
	CREW_ROLES,
	type CrewRole,
	type DomainProject,
	PROPOSAL_TARGET_KINDS,
	type ProposalRecord,
	type ProposalTargetKind,
	type RoleRuleRecord,
	type UndoProposalResult,
	WORKFLOW_GATES,
	WORKFLOW_SCOPE_KINDS,
	type WorkflowGate,
	type WorkflowPlanRecord,
	type WorkflowScopeKind,
	type WorkflowStep,
	type WorkRecord,
	type WorkStatus,
} from '../../domain/project'
import { saveSceneScript } from '../../domain/script'
import { roleDisplayName } from './crew-sync'

export interface WorkflowControlHooks {
	onPause?: (workId: string, reason?: string) => Promise<void> | void
	onResume?: (workId: string, reason?: string) => Promise<void> | void
	onPriorityChange?: (
		workId: string,
		priority: number,
		reason?: string,
	) => Promise<void> | void
	onFinalizeCanvas?: (workId: string, scopeId?: string) => Promise<void> | void
	onUndoProposal?: (
		proposal: ProposalRecord,
		snapshot: unknown,
		signal?: AbortSignal,
	) => Promise<string>
}

export interface WorkflowToolsContext {
	project: DomainProject
	workId: string
	volumeId: string
	role: CrewRole
	sessionId: string
	controlHooks?: WorkflowControlHooks
}

export interface WorkflowPresetStepDefinition {
	id: string
	label: string
	role: CrewRole
	enabled: boolean
	gate: WorkflowGate
	maxRetries?: number
	maxReviewRounds?: number
}

export type WorkflowPresetName = 'default' | 'full_auto'

export const WORKFLOW_PRESETS: Record<
	WorkflowPresetName,
	readonly WorkflowPresetStepDefinition[]
> = {
	default: [
		{
			id: 'outline',
			label: '卷大纲与资料整理',
			role: 'archivist',
			enabled: true,
			gate: 'manual',
			maxRetries: 2,
		},
		{
			id: 'first_chapter_visual',
			label: '首章视觉与画风定调',
			role: 'painter',
			enabled: true,
			gate: 'manual',
			maxRetries: 3,
		},
		{
			id: 'ch1_playtest',
			label: '第一章试玩验收',
			role: 'art_supervisor',
			enabled: true,
			gate: 'manual',
			maxRetries: 2,
		},
		{
			id: 'chapter_write',
			label: '第 2 章起自动编剧',
			role: 'writer',
			enabled: true,
			gate: 'auto',
			maxRetries: 3,
			maxReviewRounds: 3,
		},
		{
			id: 'chapter_review',
			label: '忠实度自动审校',
			role: 'reviewer',
			enabled: true,
			gate: 'auto',
			maxRetries: 2,
			maxReviewRounds: 3,
		},
		{
			id: 'chapter_direct',
			label: '舞台分镜调度',
			role: 'director',
			enabled: true,
			gate: 'auto',
			maxRetries: 2,
		},
		{
			id: 'chapter_paint',
			label: '后续章节自动出图',
			role: 'painter',
			enabled: true,
			gate: 'auto',
			maxRetries: 3,
		},
		{
			id: 'chapter_inspect',
			label: '美术视觉验收',
			role: 'art_supervisor',
			enabled: true,
			gate: 'auto',
			maxRetries: 2,
		},
	],
	full_auto: [
		{
			id: 'outline',
			label: '卷大纲与资料整理',
			role: 'archivist',
			enabled: true,
			gate: 'auto',
			maxRetries: 2,
		},
		{
			id: 'first_chapter_visual',
			label: '首章视觉与画风定调',
			role: 'painter',
			enabled: true,
			gate: 'auto',
			maxRetries: 3,
		},
		{
			id: 'ch1_playtest',
			label: '第一章试玩验收',
			role: 'art_supervisor',
			enabled: true,
			gate: 'auto',
			maxRetries: 2,
		},
		{
			id: 'chapter_write',
			label: '章节自动编剧',
			role: 'writer',
			enabled: true,
			gate: 'auto',
			maxRetries: 3,
			maxReviewRounds: 3,
		},
		{
			id: 'chapter_review',
			label: '忠实度自动审校',
			role: 'reviewer',
			enabled: true,
			gate: 'auto',
			maxRetries: 2,
			maxReviewRounds: 3,
		},
		{
			id: 'chapter_direct',
			label: '舞台分镜调度',
			role: 'director',
			enabled: true,
			gate: 'auto',
			maxRetries: 2,
		},
		{
			id: 'chapter_paint',
			label: '章节自动出图',
			role: 'painter',
			enabled: true,
			gate: 'auto',
			maxRetries: 3,
		},
		{
			id: 'chapter_inspect',
			label: '美术视觉验收',
			role: 'art_supervisor',
			enabled: true,
			gate: 'auto',
			maxRetries: 2,
		},
	],
}

const ACCENT_HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/

const WORK_STATUS_LABELS: Record<WorkStatus, string> = {
	idle: '空闲待命',
	running: '正在制作',
	waiting_confirm: '等待确认',
	queued: '排队等待',
	paused: '已暂停',
	needs_attention: '需要处理',
	done: '已完成',
}

const SCOPE_KIND_LABELS: Record<WorkflowScopeKind, string> = {
	work: '作品级',
	volume: '卷级',
	chapter: '章节级',
}

const ADAPTATION_LABELS: Record<WorkSettings['adaptation'], string> = {
	faithful: '忠实还原',
	balanced: '平衡改编',
	condensed: '精简节奏',
}

const DENSITY_LABELS: Record<WorkSettings['stagingDensity'], string> = {
	loose: '舒缓',
	standard: '标准',
	aggressive: '紧凑',
}

const DISPATCH_ACTION_LABELS = {
	redo_chapter: '重做整章内容',
	resynthesize_volume: '重新梳理整卷资料',
	batch_redraw: '批量重绘美术资产',
	finalize_canvas: '收尾封版画布',
	undo_proposal: '撤销已执行提案',
} as const

function toWorkflowSteps(
	items: readonly WorkflowPresetStepDefinition[],
): WorkflowStep[] {
	return items.map((item) => ({
		stepId: item.id,
		role: item.role,
		enabled: item.enabled,
		gate: item.gate,
		...(item.maxRetries !== undefined ? { maxRetries: item.maxRetries } : {}),
		options: {
			label: item.label,
			...(item.maxReviewRounds !== undefined
				? { maxReviewRounds: item.maxReviewRounds }
				: {}),
		},
	}))
}

function stepLabel(step: WorkflowStep): string {
	const raw = step.options?.label
	return typeof raw === 'string' && raw.length > 0 ? raw : '制作步骤'
}

function workflowError<T>(message: string, details: T) {
	return {
		content: [{ type: 'text' as const, text: message }],
		details,
		isError: true,
	}
}

function translateUndoError(
	reason:
		| 'not_found'
		| 'not_undoable'
		| 'invalid_status'
		| 'missing_snapshot'
		| 'target_not_found'
		| 'revision_conflict',
): string {
	switch (reason) {
		case 'not_found':
			return '未找到需要撤销的提案记录。'
		case 'not_undoable':
			return '该提案属于确认型操作，不支持直接自动回滚。'
		case 'invalid_status':
			return '该提案当前状态不允许撤销（可能已被撤销或尚未执行）。'
		case 'missing_snapshot':
			return '该提案缺少回滚快照，无法自动恢复修改前状态。'
		case 'target_not_found':
			return '目标对象已不存在，无法执行回滚。'
		case 'revision_conflict':
			return '目标内容已被后续修改覆盖，为避免丢失最新改动，已取消本次撤销。'
	}
}

function isSupportedWorkflowUndoProposal(
	proposal: ProposalRecord,
	hasUndoHook = false,
): boolean {
	const snapshot = proposal.undoSnapshot
	if (
		typeof snapshot !== 'object' ||
		snapshot === null ||
		Array.isArray(snapshot)
	) {
		return false
	}
	if (proposal.actionKind === 'workflow.update_plan') {
		return (
			'scopeKind' in snapshot &&
			typeof snapshot.scopeKind === 'string' &&
			'scopeId' in snapshot &&
			typeof snapshot.scopeId === 'string' &&
			'previousSteps' in snapshot
		)
	}
	if (proposal.actionKind === 'workflow.update_work_settings') {
		return (
			'volumeId' in snapshot &&
			typeof snapshot.volumeId === 'string' &&
			'workId' in snapshot &&
			typeof snapshot.workId === 'string' &&
			'previousDoc' in snapshot &&
			typeof snapshot.previousDoc === 'object' &&
			snapshot.previousDoc !== null
		)
	}
	if (proposal.actionKind === 'workflow.finalize_canvas') {
		return (
			'previousStatus' in snapshot &&
			typeof snapshot.previousStatus === 'string'
		)
	}
	if (proposal.actionKind === 'rules.write') {
		if (!('op' in snapshot)) {
			return false
		}
		if (snapshot.op === 'add') {
			return (
				'createdRuleId' in snapshot &&
				typeof snapshot.createdRuleId === 'string'
			)
		}
		if (snapshot.op === 'toggle') {
			return (
				'ruleId' in snapshot &&
				typeof snapshot.ruleId === 'string' &&
				'previousEnabled' in snapshot &&
				typeof snapshot.previousEnabled === 'boolean'
			)
		}
		if (snapshot.op === 'update' || snapshot.op === 'remove') {
			return (
				'previous' in snapshot &&
				typeof snapshot.previous === 'object' &&
				snapshot.previous !== null
			)
		}
		return false
	}
	if (proposal.actionKind.startsWith('edit_scene:')) {
		return (
			'chapterId' in snapshot &&
			typeof snapshot.chapterId === 'string' &&
			'volumeId' in snapshot &&
			typeof snapshot.volumeId === 'string' &&
			'sceneId' in snapshot &&
			typeof snapshot.sceneId === 'string' &&
			'previousSource' in snapshot &&
			typeof snapshot.previousSource === 'string'
		)
	}
	if (
		hasUndoHook &&
		(proposal.actionKind.startsWith('bible_write:') ||
			proposal.actionKind.startsWith('bible_resolve_conflict:') ||
			proposal.actionKind.startsWith('source_edit_volumes:') ||
			proposal.actionKind.startsWith('source_screen_illustrations:') ||
			proposal.actionKind === 'writer.config.write')
	) {
		return true
	}
	return false
}

const readPlanSchema = obj({
	volumeId: opt(str({ minLength: 1 })),
	chapterId: opt(str({ minLength: 1 })),
})

type ReadPlanArgs = Static<typeof readPlanSchema>

interface WorkSettingsSummary {
	adaptation: WorkSettings['adaptation']
	density: WorkSettings['stagingDensity']
	targetLanguage: string
	resolution: WorkSettings['outputResolution']
	accentColor?: string
	customMarks: WorkSettings['customMarks']
}

interface ReadPlanDetails {
	steps: WorkflowStep[]
	workStatus: WorkStatus | null
	settings: WorkSettingsSummary | null
	volumeId: string
	chapterId?: string
}

const workflowStepInputSchema = obj({
	id: str({ minLength: 1 }),
	label: opt(str({ minLength: 1 })),
	role: oneOf(CREW_ROLES),
	enabled: bool(),
	gate: oneOf(WORKFLOW_GATES),
	maxRetries: opt(int({ minimum: 0 })),
	maxReviewRounds: opt(int({ minimum: 1 })),
})

const updatePlanSchema = obj({
	scopeKind: opt(oneOf(WORKFLOW_SCOPE_KINDS)),
	scopeId: opt(str({ minLength: 1 })),
	preset: opt(oneOf(['default', 'full_auto'] as const)),
	steps: opt(arr(workflowStepInputSchema, { minItems: 1 })),
})

type UpdatePlanArgs = Static<typeof updatePlanSchema>

interface UpdatePlanDetails {
	plan?: WorkflowPlanRecord
	proposalId: string
	preset?: WorkflowPresetName
	scopeLabel: string
}

const customMarkInputSchema = obj({
	css: str(),
	perChar: bool(),
})

const updateWorkSettingsSchema = obj({
	adaptation: opt(oneOf(['faithful', 'balanced', 'condensed'] as const)),
	density: opt(oneOf(['loose', 'standard', 'aggressive'] as const)),
	targetLanguage: opt(str({ minLength: 1 })),
	resolution: opt(oneOf(['2K', '4K'] as const)),
	accentColor: opt(str({ minLength: 1 })),
	customMarks: opt(map(customMarkInputSchema)),
})

type UpdateWorkSettingsArgs = Static<typeof updateWorkSettingsSchema>

interface UpdateWorkSettingsDetails {
	settings: WorkSettingsSummary | null
	changedFields: string[]
	proposalId: string
}

const workflowControlSchema = obj({
	action: oneOf(['pause', 'resume', 'set_priority'] as const),
	priority: opt(int({ minimum: 0, maximum: 100 })),
	reason: opt(str()),
})

type WorkflowControlArgs = Static<typeof workflowControlSchema>

interface WorkflowControlDetails {
	action: WorkflowControlArgs['action']
	work?: WorkRecord
	priority?: number
	reason?: string
}

const workflowDispatchSchema = obj({
	actionKind: oneOf([
		'redo_chapter',
		'resynthesize_volume',
		'batch_redraw',
		'finalize_canvas',
		'undo_proposal',
	] as const),
	targetKind: opt(oneOf(PROPOSAL_TARGET_KINDS)),
	targetId: str({ minLength: 1 }),
	reason: opt(str()),
	scopeLabel: opt(str()),
	affectedCount: opt(int({ minimum: 1 })),
})

type WorkflowDispatchArgs = Static<typeof workflowDispatchSchema>

interface WorkflowDispatchDetails {
	mode: 'confirm_proposal' | 'executed' | 'undone'
	actionKind: WorkflowDispatchArgs['actionKind']
	targetId: string
	proposalId: string
	title: string
	summary: string
	fields: UiCardField[]
}

export function createWorkflowTools(ctx: WorkflowToolsContext): CrewTool[] {
	const resolveDisplayText = createDisplayTextResolver(ctx.project, ctx.workId)
	/** 回声模型侧 content 时的兜底：无中文则视为内部文案，用中文兜底替代。 */
	const cardEcho = (text: string | undefined, fallback: string): string =>
		text !== undefined && /[㐀-䶿一-鿿豈-﫿]/u.test(text)
			? resolveDisplayText(sanitizeCardText(text))
			: fallback

	const producerGuard = <T>(details: T) => {
		if (ctx.role === 'producer') {
			return null
		}
		return workflowError(
			`权限不足：工作流与作品设置仅限总控制片操作，当前角色为「${roleDisplayName(ctx.role)}」。`,
			details,
		)
	}

	const workflowReadPlan = defineCrewTool<
		typeof readPlanSchema,
		ReadPlanDetails
	>({
		name: 'workflow_read_plan',
		label: '读取工作流与作品配置',
		description:
			'读取当前生效的工作流计划（按作品、卷、章节层级合并）以及作品参数和当前运行状态。',
		parameters: readPlanSchema,
		executionMode: 'parallel',
		replay: 'safe',
		async execute(_toolCallId, params: ReadPlanArgs) {
			const volumeId = params.volumeId ?? ctx.volumeId
			const steps = ctx.project.store.resolveWorkflowPlan(ctx.workId, {
				volumeId,
				...(params.chapterId ? { chapterId: params.chapterId } : {}),
			})
			const workRecord = ctx.project.store.getWork(ctx.workId)
			const workDoc = await ctx.project.readOptional(
				projectFiles.work(volumeId, ctx.workId),
			)
			const settings: WorkSettingsSummary | null = workDoc
				? {
						adaptation: workDoc.settings.adaptation,
						density: workDoc.settings.stagingDensity,
						targetLanguage: workDoc.language,
						resolution: workDoc.settings.outputResolution,
						...(workDoc.settings.accent
							? { accentColor: workDoc.settings.accent }
							: {}),
						customMarks: workDoc.settings.customMarks,
					}
				: null

			const statusLabel = workRecord
				? WORK_STATUS_LABELS[workRecord.status]
				: '未登记状态'
			const stepLines =
				steps.length === 0
					? '尚未配置自定义工作流步骤（使用默认预设流程）。'
					: steps
							.map(
								(step, index) =>
									`${index + 1}. ${stepLabel(step)}（${roleDisplayName(step.role)}｜${step.enabled ? '启用' : '跳过'}｜${step.gate === 'manual' ? '需人工确认' : '自动推进'}）`,
							)
							.join('\n')

			return {
				content: [
					{
						type: 'text',
						text: `作品状态：${statusLabel}\n${stepLines}`,
					},
				],
				details: {
					steps,
					workStatus: workRecord?.status ?? null,
					settings,
					volumeId,
					...(params.chapterId ? { chapterId: params.chapterId } : {}),
				},
			}
		},
		present(_args, result, context) {
			if (context.status === 'error' || result?.isError) {
				return {
					kind: 'tool_result',
					status: 'error',
					title: '读取工作流计划失败',
					summary: cardEcho(
						result?.content[0]?.type === 'text'
							? result.content[0].text
							: undefined,
						'无法读取当前工作流计划。',
					),
				}
			}
			if (!result?.details) {
				return {
					kind: 'tool_result',
					status: 'running',
					title: '正在读取工作流计划',
					summary: '正在合并作品、卷与章节级工作流配置…',
				}
			}
			const { details } = result
			const manualCount = details.steps.filter(
				(step) => step.enabled && step.gate === 'manual',
			).length
			const autoCount = details.steps.filter(
				(step) => step.enabled && step.gate === 'auto',
			).length
			const fields: UiCardField[] = [
				{
					label: '作品状态',
					value: details.workStatus
						? WORK_STATUS_LABELS[details.workStatus]
						: '未登记',
				},
				{
					label: '流程节点',
					value:
						details.steps.length === 0
							? '未写入自定义节点'
							: `共 ${details.steps.length} 步（人工确认 ${manualCount} 步 / 自动 ${autoCount} 步）`,
				},
			]
			if (details.settings) {
				fields.push(
					{
						label: '改编与调度',
						value: `${ADAPTATION_LABELS[details.settings.adaptation]} / ${DENSITY_LABELS[details.settings.density]}`,
					},
					{
						label: '语言与分辨率',
						value: `${sanitizeCardText(details.settings.targetLanguage)} · ${details.settings.resolution}`,
					},
				)
			}
			return {
				kind: 'tool_result',
				status: 'success',
				title: '制作流程与作品配置',
				summary:
					details.steps.length === 0
						? '已读取作品配置，当前暂无覆盖步骤。'
						: `已加载 ${details.steps.length} 个制作步骤（${manualCount} 个需创作者确认）。`,
				fields,
			}
		},
	})

	const workflowUpdatePlan = defineCrewTool<
		typeof updatePlanSchema,
		UpdatePlanDetails
	>({
		name: 'workflow_update_plan',
		label: '更新工作流计划',
		description:
			'按默认/全自动预设或自定义步骤列表，更新作品级、卷级或章节级的工作流调度门禁配置。',
		parameters: updatePlanSchema,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, params: UpdatePlanArgs, signal) {
			const blocked = producerGuard<UpdatePlanDetails>({
				proposalId: '',
				scopeLabel: '',
			})
			if (blocked) {
				return blocked
			}

			const scopeKind: WorkflowScopeKind = params.scopeKind ?? 'work'
			const scopeId =
				params.scopeId ?? (scopeKind === 'volume' ? ctx.volumeId : ctx.workId)
			const scopeLabel =
				scopeKind === 'volume'
					? volumeDisplayLabel(scopeId)
					: scopeKind === 'chapter'
						? chapterDisplayLabel(ctx.project, ctx.workId, scopeId)
						: (() => {
								const work = ctx.project.store.getWork(ctx.workId)
								return work ? `「${work.title}」` : '当前作品'
							})()

			if (!params.preset && (!params.steps || params.steps.length === 0)) {
				return workflowError<UpdatePlanDetails>(
					'请指定工作流预设（default / full_auto）或提供明确的 steps 步骤列表。',
					{ proposalId: '', scopeLabel },
				)
			}

			const steps: WorkflowStep[] = params.preset
				? toWorkflowSteps(WORKFLOW_PRESETS[params.preset])
				: toWorkflowSteps(
						(params.steps ?? []).map((step) => ({
							id: step.id,
							label: step.label ?? '制作步骤',
							role: step.role,
							enabled: step.enabled,
							gate: step.gate,
							maxRetries: step.maxRetries,
							maxReviewRounds: step.maxReviewRounds,
						})),
					)

			const previousPlan = ctx.project.store.getWorkflowPlan(
				ctx.workId,
				scopeKind,
				scopeId,
			)
			signal?.throwIfAborted()
			const saved = ctx.project.store.upsertWorkflowPlan({
				workId: ctx.workId,
				scopeKind,
				scopeId,
				steps,
				updatedBy: ctx.role,
			})

			const title = params.preset
				? `应用「${params.preset === 'full_auto' ? '全自动' : '默认'}」工作流预设`
				: `更新${SCOPE_KIND_LABELS[scopeKind]}工作流步骤`
			const summary = `已在${scopeLabel}写入 ${saved.steps.length} 个工作流节点。`
			const { proposal } = recordUndoableProposal(ctx.project, {
				workId: ctx.workId,
				sessionId: ctx.sessionId,
				actionKind: 'workflow.update_plan',
				targetKind: 'workflow',
				targetId: `${scopeKind}:${scopeId}`,
				targetRevision: 1,
				title,
				summary,
				undoSnapshot: {
					scopeKind,
					scopeId,
					previousSteps: previousPlan?.steps ?? null,
				},
			})

			return {
				content: [{ type: 'text', text: `${title}：${summary}` }],
				details: {
					plan: saved,
					proposalId: proposal.proposalId,
					preset: params.preset,
					scopeLabel,
				},
			}
		},
		present(_args, result, context) {
			if (context.status === 'error' || result?.isError) {
				return {
					kind: 'tool_result',
					status: 'error',
					title: '更新工作流计划失败',
					summary: cardEcho(
						result?.content[0]?.type === 'text'
							? result.content[0].text
							: undefined,
						'保存工作流计划时出现异常。',
					),
				}
			}
			if (!result?.details?.plan) {
				return {
					kind: 'tool_result',
					status: 'running',
					title: '正在更新工作流计划',
					summary: '正在校验步骤结构并保存工作流计划…',
				}
			}
			const { plan, proposalId, preset, scopeLabel } = result.details
			const manualSteps = plan.steps.filter((step) => step.gate === 'manual')
			return {
				kind: 'tool_result',
				status: 'success',
				title: '工作流计划已更新',
				summary: `已更新${sanitizeCardText(scopeLabel)}的工作流计划，共 ${plan.steps.length} 个步骤。`,
				fields: [
					{ label: '生效范围', value: sanitizeCardText(scopeLabel) },
					{
						label: '调度模式',
						value:
							preset === 'full_auto'
								? '全自动预设'
								: preset === 'default'
									? '默认预设（关键节点确认）'
									: '自定义步骤配置',
					},
					{
						label: '需人工确认',
						value:
							manualSteps.length === 0
								? '无（全部自动推进）'
								: manualSteps
										.map((step) =>
											resolveDisplayText(sanitizeCardText(stepLabel(step))),
										)
										.join('、'),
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

	const workflowUpdateWorkSettings = defineCrewTool<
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
			const blocked = producerGuard<UpdateWorkSettingsDetails>({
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
					summary: cardEcho(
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

	const workflowControl = defineCrewTool<
		typeof workflowControlSchema,
		WorkflowControlDetails
	>({
		name: 'workflow_control',
		label: '工作流硬控制',
		description:
			'直接暂停、恢复当前作品制作流程，或调整队列优先级（立即生效，无需等待模型响应）。',
		parameters: workflowControlSchema,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, params: WorkflowControlArgs, signal) {
			const blocked = producerGuard<WorkflowControlDetails>({
				action: params.action,
			})
			if (blocked) {
				return blocked
			}

			const existing = ctx.project.store.getWork(ctx.workId)
			if (!existing) {
				return workflowError<WorkflowControlDetails>(
					'未找到当前作品记录，无法执行调度控制。',
					{ action: params.action },
				)
			}

			if (params.action === 'pause') {
				signal?.throwIfAborted()
				const updated = ctx.project.store.updateWorkStatus(ctx.workId, 'paused')
				await ctx.controlHooks?.onPause?.(ctx.workId, params.reason)
				return {
					content: [
						{
							type: 'text',
							text: `已暂停作品制作${params.reason ? `：${params.reason}` : '。'}`,
						},
					],
					details: {
						action: 'pause',
						work: updated,
						reason: params.reason,
					},
				}
			}

			if (params.action === 'resume') {
				signal?.throwIfAborted()
				const updated = ctx.project.store.updateWorkStatus(
					ctx.workId,
					'running',
				)
				await ctx.controlHooks?.onResume?.(ctx.workId, params.reason)
				return {
					content: [
						{
							type: 'text',
							text: `已恢复作品制作${params.reason ? `：${params.reason}` : '。'}`,
						},
					],
					details: {
						action: 'resume',
						work: updated,
						reason: params.reason,
					},
				}
			}

			if (params.priority === undefined) {
				return workflowError<WorkflowControlDetails>(
					'调整调度优先级时必须提供 0 到 100 之间的 priority 数值。',
					{ action: 'set_priority' },
				)
			}

			signal?.throwIfAborted()
			const updated = ctx.project.store.upsertWork({
				workId: existing.workId,
				volumeId: existing.volumeId,
				title: existing.title,
				status: existing.status,
				revision: existing.revision,
				metadata: {
					...existing.metadata,
					priority: params.priority,
					...(params.reason ? { priorityReason: params.reason } : {}),
				},
			})
			await ctx.controlHooks?.onPriorityChange?.(
				ctx.workId,
				params.priority,
				params.reason,
			)

			return {
				content: [
					{
						type: 'text',
						text: `已将作品队列优先级调整为 ${params.priority}${params.reason ? `（${params.reason}）` : ''}。`,
					},
				],
				details: {
					action: 'set_priority',
					work: updated,
					priority: params.priority,
					reason: params.reason,
				},
			}
		},
		present(_args, result, context) {
			if (context.status === 'error' || result?.isError) {
				return {
					kind: 'tool_result',
					status: 'error',
					title: '调度控制失败',
					summary: cardEcho(
						result?.content[0]?.type === 'text'
							? result.content[0].text
							: undefined,
						'执行制作队列控制时出现异常。',
					),
				}
			}
			if (!result?.details?.work) {
				return {
					kind: 'tool_result',
					status: 'running',
					title: '正在执行调度控制',
					summary: '正在更新作品制作状态…',
				}
			}
			const { action, work, priority, reason } = result.details
			const title =
				action === 'pause'
					? '已暂停制作'
					: action === 'resume'
						? '已恢复制作'
						: '已调整调度优先级'
			const fields: UiCardField[] = [
				{ label: '当前状态', value: WORK_STATUS_LABELS[work.status] },
			]
			if (priority !== undefined) {
				fields.push({ label: '优先级', value: String(priority) })
			}
			if (reason) {
				fields.push({
					label: '说明',
					value: resolveDisplayText(sanitizeCardText(reason)),
				})
			}
			return {
				kind: 'tool_result',
				status: 'success',
				title,
				summary:
					action === 'set_priority' && priority !== undefined
						? `当前队列优先级已调整为 ${priority}。`
						: `作品状态已切换为「${WORK_STATUS_LABELS[work.status]}」。`,
				fields,
			}
		},
	})

	const workflowDispatch = defineCrewTool<
		typeof workflowDispatchSchema,
		WorkflowDispatchDetails
	>({
		name: 'workflow_dispatch',
		label: '工作流任务调度',
		description:
			'调度重做章节、重整卷资料、批量重绘（生成持久化确认提案等待创作者批准），或直接执行封版收尾与撤销已执行提案。',
		parameters: workflowDispatchSchema,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, params: WorkflowDispatchArgs, signal) {
			const blocked = producerGuard<WorkflowDispatchDetails>({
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
					params.scopeLabel !== undefined && params.scopeLabel.trim().length > 0
						? resolveDisplayText(sanitizeCardText(params.scopeLabel))
						: proposalTargetDisplayLabel(
								ctx.project,
								ctx.workId,
								targetKind,
								params.targetId,
							)
				const summary = params.reason
					? resolveDisplayText(sanitizeCardText(params.reason))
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
				ctx.project.store.updateSessionStatus(ctx.sessionId, 'waiting_confirm')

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
				await ctx.controlHooks?.onFinalizeCanvas?.(ctx.workId, params.targetId)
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
					params.scopeLabel !== undefined && params.scopeLabel.trim().length > 0
						? resolveDisplayText(sanitizeCardText(params.scopeLabel))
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
			if (!isSupportedWorkflowUndoProposal(targetProposal, Boolean(undoHook))) {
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
				const msg = resolveDisplayText(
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
					? resolveDisplayText(sanitizeCardText(rawUndoneTitle))
					: undefined
			const undoResultText = resolveDisplayText(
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
					summary: cardEcho(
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
	})

	return [
		workflowReadPlan,
		workflowUpdatePlan,
		workflowUpdateWorkSettings,
		workflowControl,
		workflowDispatch,
	] as CrewTool[]
}
