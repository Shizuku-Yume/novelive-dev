import type {
	CrewRole,
	DomainProject,
	WorkflowGate,
	WorkflowPlanRecord,
	WorkflowScopeKind,
	WorkflowStep,
} from '../../domain/project'
import {
	WORKFLOW_PRESETS,
	type WorkflowPresetName,
	type WorkflowPresetStepDefinition,
} from '../tools'

export type WorkflowBatchingMode =
	| 'chapter_by_chapter'
	| 'write_volume_then_paint'

export type StandardWorkflowStepId =
	| 'outline'
	| 'first_chapter_visual'
	| 'ch1_playtest'
	| 'chapter_write'
	| 'chapter_review'
	| 'chapter_direct'
	| 'chapter_paint'
	| 'chapter_inspect'

export const STANDARD_WORKFLOW_STEP_IDS: readonly StandardWorkflowStepId[] = [
	'outline',
	'first_chapter_visual',
	'ch1_playtest',
	'chapter_write',
	'chapter_review',
	'chapter_direct',
	'chapter_paint',
	'chapter_inspect',
]

export const CHAPTER_PIPELINE_STEP_IDS: readonly StandardWorkflowStepId[] = [
	'chapter_write',
	'chapter_review',
	'chapter_direct',
	'chapter_paint',
	'chapter_inspect',
]

export const DEFAULT_MAX_RETRIES = 3
export const DEFAULT_MAX_REVIEW_ROUNDS = 3
export const DEFAULT_ASSET_CONCURRENCY = 8

const BATCHING_MODES: readonly WorkflowBatchingMode[] = [
	'chapter_by_chapter',
	'write_volume_then_paint',
]

export interface ResolvedWorkflowStep extends WorkflowStep {
	label: string
	maxRetries: number
	maxReviewRounds: number
	batchingMode: WorkflowBatchingMode
	pauseAfter: boolean
	sourceScope: WorkflowScopeKind | 'preset'
}

export interface EffectiveWorkflowPlan {
	workId: string
	volumeId?: string
	chapterId?: string
	chapterSeq?: number
	preset: WorkflowPresetName | 'custom'
	batchingMode: WorkflowBatchingMode
	steps: ResolvedWorkflowStep[]
	stepMap: Record<string, ResolvedWorkflowStep>
}

function isBatchingMode(value: unknown): value is WorkflowBatchingMode {
	return (
		typeof value === 'string' &&
		(BATCHING_MODES as readonly string[]).includes(value)
	)
}

function readNumberOption(
	options: Record<string, unknown> | undefined,
	key: string,
): number | undefined {
	const value = options?.[key]
	return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function readStringOption(
	options: Record<string, unknown> | undefined,
	key: string,
): string | undefined {
	const value = options?.[key]
	return typeof value === 'string' && value.length > 0 ? value : undefined
}

function stepDefinitionToWorkflowStep(
	item: WorkflowPresetStepDefinition,
	batchingMode?: WorkflowBatchingMode,
): WorkflowStep {
	return {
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
			...(batchingMode !== undefined ? { batchingMode } : {}),
		},
	}
}

export function createPresetWorkflowSteps(
	preset: WorkflowPresetName,
	options?: { batchingMode?: WorkflowBatchingMode },
): WorkflowStep[] {
	return WORKFLOW_PRESETS[preset].map((item) =>
		stepDefinitionToWorkflowStep(item, options?.batchingMode),
	)
}

export function ensureDefaultWorkflowPlan(
	project: DomainProject,
	workId: string,
	options?: {
		preset?: WorkflowPresetName
		batchingMode?: WorkflowBatchingMode
		updatedBy?: string
	},
): WorkflowPlanRecord {
	const existing = project.store.getWorkflowPlan(workId, 'work', workId)
	if (existing) {
		return existing
	}
	return project.store.upsertWorkflowPlan({
		workId,
		scopeKind: 'work',
		scopeId: workId,
		steps: createPresetWorkflowSteps(options?.preset ?? 'default', {
			batchingMode: options?.batchingMode,
		}),
		updatedBy: options?.updatedBy ?? 'producer',
	})
}

export function applyWorkflowPreset(
	project: DomainProject,
	workId: string,
	preset: WorkflowPresetName,
	options?: {
		scopeKind?: WorkflowScopeKind
		scopeId?: string
		batchingMode?: WorkflowBatchingMode
		updatedBy?: string
	},
): WorkflowPlanRecord {
	const scopeKind = options?.scopeKind ?? 'work'
	const scopeId = options?.scopeId ?? workId
	return project.store.upsertWorkflowPlan({
		workId,
		scopeKind,
		scopeId,
		steps: createPresetWorkflowSteps(preset, {
			batchingMode: options?.batchingMode,
		}),
		updatedBy: options?.updatedBy ?? 'producer',
	})
}

export function saveWorkflowPlanOverride(
	project: DomainProject,
	input: {
		workId: string
		scopeKind: WorkflowScopeKind
		scopeId: string
		steps: WorkflowStep[]
		updatedBy: string
	},
): WorkflowPlanRecord {
	return project.store.upsertWorkflowPlan({
		workId: input.workId,
		scopeKind: input.scopeKind,
		scopeId: input.scopeId,
		steps: input.steps,
		updatedBy: input.updatedBy,
	})
}

export interface WorkflowStepPatch {
	enabled?: boolean
	gate?: WorkflowGate
	maxRetries?: number
	maxReviewRounds?: number
	pauseAfter?: boolean
	batchingMode?: WorkflowBatchingMode
	label?: string
	role?: CrewRole
	options?: Record<string, unknown>
}

function applyPatchToStep(
	step: WorkflowStep,
	patch: WorkflowStepPatch,
): WorkflowStep {
	const nextOptions: Record<string, unknown> = { ...step.options }
	if (patch.label !== undefined) {
		nextOptions.label = patch.label
	}
	if (patch.maxReviewRounds !== undefined) {
		nextOptions.maxReviewRounds = patch.maxReviewRounds
	}
	if (patch.pauseAfter !== undefined) {
		nextOptions.pauseAfter = patch.pauseAfter
	}
	if (patch.batchingMode !== undefined) {
		nextOptions.batchingMode = patch.batchingMode
	}
	if (patch.options) {
		Object.assign(nextOptions, patch.options)
	}
	return {
		stepId: step.stepId,
		role: patch.role ?? step.role,
		enabled: patch.enabled ?? step.enabled,
		gate: patch.gate ?? step.gate,
		...(patch.maxRetries !== undefined
			? { maxRetries: patch.maxRetries }
			: step.maxRetries !== undefined
				? { maxRetries: step.maxRetries }
				: {}),
		options: nextOptions,
	}
}

interface PlanLayer {
	scope: WorkflowScopeKind | 'preset'
	steps: WorkflowStep[]
}

function collectPlanLayers(
	project: DomainProject,
	input: {
		workId: string
		volumeId?: string
		chapterId?: string
		fallbackPreset?: WorkflowPresetName
	},
): PlanLayer[] {
	const preset = input.fallbackPreset ?? 'default'
	const layers: PlanLayer[] = [
		{ scope: 'preset', steps: createPresetWorkflowSteps(preset) },
	]
	const workPlan = project.store.getWorkflowPlan(
		input.workId,
		'work',
		input.workId,
	)
	if (workPlan) {
		layers.push({ scope: 'work', steps: workPlan.steps })
	}
	if (input.volumeId) {
		const volumePlan = project.store.getWorkflowPlan(
			input.workId,
			'volume',
			input.volumeId,
		)
		if (volumePlan) {
			layers.push({ scope: 'volume', steps: volumePlan.steps })
		}
	}
	if (input.chapterId) {
		const chapterPlan = project.store.getWorkflowPlan(
			input.workId,
			'chapter',
			input.chapterId,
		)
		if (chapterPlan) {
			layers.push({ scope: 'chapter', steps: chapterPlan.steps })
		}
	}
	return layers
}

function mergeLayerSteps(layers: PlanLayer[]): {
	stepId: string
	step: WorkflowStep
	sourceScope: WorkflowScopeKind | 'preset'
}[] {
	const merged: {
		stepId: string
		step: WorkflowStep
		sourceScope: WorkflowScopeKind | 'preset'
	}[] = []
	const indexById = new Map<string, number>()
	for (const layer of layers) {
		for (const step of layer.steps) {
			const existingIndex = indexById.get(step.stepId)
			if (existingIndex === undefined) {
				indexById.set(step.stepId, merged.length)
				merged.push({ stepId: step.stepId, step, sourceScope: layer.scope })
				continue
			}
			const base = merged[existingIndex]
			const mergedStep: WorkflowStep = {
				stepId: step.stepId,
				role: step.role ?? base.step.role,
				enabled: step.enabled ?? base.step.enabled,
				gate: step.gate ?? base.step.gate,
				...(step.maxRetries !== undefined
					? { maxRetries: step.maxRetries }
					: base.step.maxRetries !== undefined
						? { maxRetries: base.step.maxRetries }
						: {}),
				options: { ...base.step.options, ...step.options },
			}
			merged[existingIndex] = {
				stepId: step.stepId,
				step: mergedStep,
				sourceScope: layer.scope,
			}
		}
	}
	return merged
}

function resolveStep(
	step: WorkflowStep,
	sourceScope: WorkflowScopeKind | 'preset',
	planBatchingMode: WorkflowBatchingMode,
): ResolvedWorkflowStep {
	const label = readStringOption(step.options, 'label') ?? step.stepId
	const stepBatching = step.options?.batchingMode
	return {
		...step,
		label,
		maxRetries: step.maxRetries ?? DEFAULT_MAX_RETRIES,
		maxReviewRounds:
			readNumberOption(step.options, 'maxReviewRounds') ??
			DEFAULT_MAX_REVIEW_ROUNDS,
		batchingMode: isBatchingMode(stepBatching)
			? stepBatching
			: planBatchingMode,
		pauseAfter: step.options?.pauseAfter === true,
		sourceScope,
	}
}

function detectPreset(
	steps: ResolvedWorkflowStep[],
): WorkflowPresetName | 'custom' {
	for (const presetName of ['default', 'full_auto'] as const) {
		const presetSteps = WORKFLOW_PRESETS[presetName]
		if (presetSteps.length !== steps.length) {
			continue
		}
		let matches = true
		for (let index = 0; index < presetSteps.length; index += 1) {
			const presetStep = presetSteps[index]
			const step = steps[index]
			if (
				step.stepId !== presetStep.id ||
				step.enabled !== presetStep.enabled ||
				step.gate !== presetStep.gate ||
				step.role !== presetStep.role
			) {
				matches = false
				break
			}
		}
		if (matches) {
			return presetName
		}
	}
	return 'custom'
}

function resolvePlanBatchingMode(layers: PlanLayer[]): WorkflowBatchingMode {
	for (const layer of [...layers].reverse()) {
		for (const step of layer.steps) {
			const value = step.options?.batchingMode
			if (isBatchingMode(value)) {
				return value
			}
		}
	}
	return 'chapter_by_chapter'
}

export function evaluateWorkflowPlan(
	project: DomainProject,
	input: {
		workId: string
		volumeId?: string
		chapterId?: string
		chapterSeq?: number
		fallbackPreset?: WorkflowPresetName
	},
): EffectiveWorkflowPlan {
	const layers = collectPlanLayers(project, input)
	const merged = mergeLayerSteps(layers)
	const batchingMode = resolvePlanBatchingMode(layers)
	const steps = merged.map((entry) =>
		resolveStep(entry.step, entry.sourceScope, batchingMode),
	)
	const stepMap: Record<string, ResolvedWorkflowStep> = {}
	for (const step of steps) {
		stepMap[step.stepId] = step
	}
	const plan: EffectiveWorkflowPlan = {
		workId: input.workId,
		preset: detectPreset(steps),
		batchingMode,
		steps,
		stepMap,
	}
	if (input.volumeId !== undefined) {
		plan.volumeId = input.volumeId
	}
	if (input.chapterId !== undefined) {
		plan.chapterId = input.chapterId
	}
	if (input.chapterSeq !== undefined) {
		plan.chapterSeq = input.chapterSeq
	}
	return plan
}

export function patchWorkflowPlanStep(
	project: DomainProject,
	input: {
		workId: string
		scopeKind: WorkflowScopeKind
		scopeId: string
		stepId: string
		patch: WorkflowStepPatch
		updatedBy: string
		volumeId?: string
		chapterId?: string
	},
): WorkflowPlanRecord {
	const existing = project.store.getWorkflowPlan(
		input.workId,
		input.scopeKind,
		input.scopeId,
	)
	const scopeSteps: WorkflowStep[] = existing
		? existing.steps.map((step) => ({
				...step,
				options: step.options ? { ...step.options } : undefined,
			}))
		: []

	const index = scopeSteps.findIndex((step) => step.stepId === input.stepId)
	if (index >= 0) {
		scopeSteps[index] = applyPatchToStep(scopeSteps[index], input.patch)
	} else {
		const lowerPlan = evaluateWorkflowPlan(project, {
			workId: input.workId,
			volumeId: input.volumeId,
			chapterId: input.chapterId,
		})
		const inherited = lowerPlan.stepMap[input.stepId]
		if (!inherited) {
			throw new Error(
				`无法为未知工作流步骤「${input.stepId}」打补丁：下层流程中不存在该步骤，请先通过完整覆盖写入定义。`,
			)
		}
		const minimal: WorkflowStep = {
			stepId: inherited.stepId,
			role: inherited.role,
			enabled: inherited.enabled,
			gate: inherited.gate,
			...(inherited.maxRetries !== undefined
				? { maxRetries: inherited.maxRetries }
				: {}),
			options: { label: inherited.label },
		}
		scopeSteps.push(applyPatchToStep(minimal, input.patch))
	}

	return project.store.upsertWorkflowPlan({
		workId: input.workId,
		scopeKind: input.scopeKind,
		scopeId: input.scopeId,
		steps: scopeSteps,
		updatedBy: input.updatedBy,
	})
}

export function setWorkflowBatchingMode(
	project: DomainProject,
	input: {
		workId: string
		scopeKind?: WorkflowScopeKind
		scopeId?: string
		batchingMode: WorkflowBatchingMode
		updatedBy: string
	},
): WorkflowPlanRecord {
	const scopeKind = input.scopeKind ?? 'work'
	const scopeId = input.scopeId ?? input.workId
	const existing = project.store.getWorkflowPlan(
		input.workId,
		scopeKind,
		scopeId,
	)
	let steps: WorkflowStep[]
	if (existing) {
		steps = existing.steps.map((step) => ({
			...step,
			options: { ...step.options, batchingMode: input.batchingMode },
		}))
	} else {
		const resolved = evaluateWorkflowPlan(project, { workId: input.workId })
		steps = resolved.steps.map((step) => ({
			stepId: step.stepId,
			role: step.role,
			enabled: step.enabled,
			gate: step.gate,
			...(step.maxRetries !== undefined ? { maxRetries: step.maxRetries } : {}),
			options: {
				...step.options,
				batchingMode: input.batchingMode,
			},
		}))
	}
	return project.store.upsertWorkflowPlan({
		workId: input.workId,
		scopeKind,
		scopeId,
		steps,
		updatedBy: input.updatedBy,
	})
}

export function insertPauseCheckpoint(
	project: DomainProject,
	input: {
		workId: string
		scopeKind: WorkflowScopeKind
		scopeId: string
		afterStepId: string
		label?: string
		updatedBy: string
		volumeId?: string
		chapterId?: string
	},
): WorkflowPlanRecord {
	const patch: WorkflowStepPatch = {
		gate: 'manual',
		pauseAfter: true,
		options: {
			pauseCheckpoint: true,
			...(input.label !== undefined
				? { pauseNote: input.label }
				: { pauseNote: '流程将在此步骤完成后暂停，等待创作者确认。' }),
		},
	}
	if (input.label !== undefined) {
		patch.label = input.label
	}
	return patchWorkflowPlanStep(project, {
		workId: input.workId,
		scopeKind: input.scopeKind,
		scopeId: input.scopeId,
		stepId: input.afterStepId,
		patch,
		updatedBy: input.updatedBy,
		...(input.volumeId !== undefined ? { volumeId: input.volumeId } : {}),
		...(input.chapterId !== undefined ? { chapterId: input.chapterId } : {}),
	})
}

export function getResolvedStep(
	plan: EffectiveWorkflowPlan,
	stepId: string,
): ResolvedWorkflowStep | undefined {
	return plan.stepMap[stepId]
}

export function isStepEnabled(
	plan: EffectiveWorkflowPlan,
	stepId: string,
): boolean {
	return plan.stepMap[stepId]?.enabled === true
}

export function shouldPauseAfterStep(
	plan: EffectiveWorkflowPlan,
	stepId: string,
): boolean {
	const step = plan.stepMap[stepId]
	if (!step?.enabled) {
		return false
	}
	return step.gate === 'manual' || step.pauseAfter === true
}

export function getStepRetryCap(
	plan: EffectiveWorkflowPlan,
	stepId: string,
): number {
	return plan.stepMap[stepId]?.maxRetries ?? DEFAULT_MAX_RETRIES
}

export function getStepReviewCap(
	plan: EffectiveWorkflowPlan,
	stepId: string,
): number {
	return plan.stepMap[stepId]?.maxReviewRounds ?? DEFAULT_MAX_REVIEW_ROUNDS
}

export function shouldPauseAfterChapter1(
	plan: EffectiveWorkflowPlan,
	chapterSeq: number,
): boolean {
	return (
		chapterSeq === 1 &&
		isStepEnabled(plan, 'ch1_playtest') &&
		shouldPauseAfterStep(plan, 'ch1_playtest')
	)
}
