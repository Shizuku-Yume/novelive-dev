import type { CommandInput, CommandOutput } from '../../contract'
import type {
	ProductionRole,
	RoleModelBinding,
} from '../../contract/config-schema'
import type { RoleSettingsPatch } from '../../contract/settings'
import {
	assembleRoleTools,
	buildRoleSystemPrompt,
	type CrewConfigLike,
	canRoleUseTool,
	evaluateWorkflowPlan,
	hasCrewModelVision,
	resolveCrewRoleModel,
	saveCheckedPlan,
} from '../../crew'
import type { DomainProject, WorkflowStep } from '../../domain/project'
import {
	editableStep,
	ensureRevision,
	normalizePlanInput,
	preferences,
	rolePreference,
	settingsRevision,
	writePreferences,
} from '../../domain/settings'
import { defaultBindingForMemberRole } from './dto'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'

type Request = CommandInput<'crew.roleSettings.get'>
type View = CommandOutput<'crew.roleSettings.get'>
type Binding = View['effectiveBinding']
function resolveBinding(
	input: Request,
	config: CrewConfigLike,
	prefs: ReturnType<typeof preferences>,
	stepBinding?: RoleModelBinding,
	fast = false,
): Binding {
	const key = input.role
	const local = fast
		? prefs.memberFastModelOverrides?.[key]
		: prefs.memberModelOverrides?.[key]
	const global = fast
		? config.production?.roleFastModels?.[key]
		: config.production?.roleModels?.[key]
	if (fast && !local && !global)
		return {
			...resolveBinding(input, config, prefs, stepBinding),
			source: 'regular',
			fallbackReason: 'fast_unset',
		}
	const binding =
		stepBinding ?? local ?? global ?? defaultBindingForMemberRole(key)
	const role = key === 'painterVariant' ? 'painter' : key
	const model = resolveCrewRoleModel(config, role, {
		isPainterVariant: key === 'painterVariant',
		stepBinding,
		workOverrides: prefs.memberModelOverrides,
		workFastOverrides: prefs.memberFastModelOverrides,
		fast,
	})
	const source = stepBinding
		? 'step'
		: local
			? 'work'
			: global
				? 'global'
				: 'default'
	if (!model.ok)
		return {
			source,
			binding,
			slot: model.slot,
			actualModel: null,
			capabilities: [],
			fallbackReason: model.reason,
		}
	const name = model.resolved.model.trim()
	return {
		source,
		binding,
		slot: model.slot,
		actualModel: name || null,
		providerId: model.provider?.id,
		capabilities: name
			? hasCrewModelVision(model.resolved)
				? ['text', 'vision']
				: ['text']
			: [],
		fallbackReason: !name
			? 'missing_model'
			: model.fallbackFrom
				? 'slot_unavailable'
				: typeof binding === 'object' && !model.directRef
					? 'binding_unavailable'
					: null,
	}
}
function roleView(
	project: DomainProject,
	input: Request,
	config: CrewConfigLike,
): View {
	const { workId, role: key } = input
	const role = key === 'painterVariant' ? 'painter' : key
	const volumeId = project.store.getWork(workId)!.volumeId
	const prefs = preferences(project, workId)
	const global = config.production?.roleSettings?.[role]
	const local = prefs.roleOverrides?.[role]
	const effective = rolePreference(global, local)
	const plan = evaluateWorkflowPlan(project, {
		workId,
		volumeId,
		chapterId: input.chapterId,
	})
	const step = input.stepId ? plan.stepMap[input.stepId] : undefined
	if (input.stepId && step?.role !== role)
		throw { code: 'validation', message: '目标步骤不属于所选职务。' }
	const stepBinding =
		key === 'painterVariant'
			? undefined
			: (step?.options?.modelBinding as RoleModelBinding | undefined)
	const tools = assembleRoleTools(role, {
		project,
		workId,
		volumeId,
		sessionId:
			project.store.listSessions(workId).find((s) => s.role === role)
				?.sessionId ?? '',
	})
	const own = Object.hasOwn
	const binding = prefs.memberModelOverrides?.[key] ?? null
	const fastBinding = prefs.memberFastModelOverrides?.[key] ?? null
	const writer = prefs.writerOverride ?? config.production?.writer
	return {
		workId,
		role: key,
		revision: settingsRevision(prefs, plan.planRevision, config.production),
		planRevision: plan.planRevision,
		binding,
		fastBinding,
		effectiveBinding: resolveBinding(input, config, prefs, stepBinding),
		effectiveFastBinding: resolveBinding(
			input,
			config,
			prefs,
			stepBinding,
			true,
		),
		builtInPrompt: buildRoleSystemPrompt(role),
		promptAddition: effective.promptAddition ?? '',
		promptSource:
			local?.promptAddition !== undefined
				? 'work'
				: global?.promptAddition !== undefined
					? 'global'
					: 'default',
		tools: tools.map((tool) => ({
			name: tool.name,
			description: tool.description,
			enabled: effective.toolPermissions?.[tool.name] !== false,
			source: own(local?.toolPermissions ?? {}, tool.name)
				? 'work'
				: own(global?.toolPermissions ?? {}, tool.name)
					? 'global'
					: 'default',
		})),
		responsibilities: plan.steps
			.filter((s) => s.role === role)
			.map((s) => ({
				stepId: s.stepId,
				enabled: s.enabled,
				maxReviewRounds: s.maxReviewRounds,
				autoAccept:
					s.options?.autoAccept === undefined
						? s.gate === 'auto'
						: s.options.autoAccept === true,
			})),
		...(role === 'writer' && writer
			? {
					writer,
					writerSource: prefs.writerOverride
						? ('work' as const)
						: ('global' as const),
				}
			: {}),
		overrides: {
			...local,
			...(binding ? { binding } : {}),
			...(fastBinding ? { fastBinding } : {}),
			...(role === 'writer' && prefs.writerOverride
				? { writer: prefs.writerOverride }
				: {}),
		},
		effectiveFrom: 'next_request',
	}
}
function modifiedBindings(
	before: Partial<Record<ProductionRole, RoleModelBinding>> | undefined,
	role: ProductionRole,
	binding: RoleModelBinding | null | undefined,
) {
	const result = { ...before }
	if (binding === null) delete result[role]
	else if (binding) result[role] = binding
	return Object.keys(result).length ? result : undefined
}
function applyRolePatch(
	project: DomainProject,
	input: Request,
	patch: RoleSettingsPatch,
	config: CrewConfigLike,
) {
	const { workId, role: key } = input
	const role = key === 'painterVariant' ? 'painter' : key
	const prefs = preferences(project, workId)
	const roles = { ...prefs.roleOverrides }
	const next = { ...roles[role] }
	if (patch.writer !== undefined && role !== 'writer')
		throw { code: 'validation', message: '只有编剧可设置编剧预设。' }
	if (
		key === 'painterVariant' &&
		Object.keys(patch).some((key) => key !== 'binding')
	)
		throw { code: 'validation', message: '画师差分是独立模型绑定。' }
	if (patch.toolPermissions === null) delete next.toolPermissions
	else if (patch.toolPermissions) {
		const permissions = { ...next.toolPermissions }
		for (const [name, enabled] of Object.entries(patch.toolPermissions)) {
			if (!canRoleUseTool(role, name))
				throw {
					code: 'validation',
					message: '不能启用职务法定领域之外的工具：' + name,
				}
			if (enabled === null) delete permissions[name]
			else permissions[name] = enabled
		}
		if (Object.keys(permissions).length) next.toolPermissions = permissions
		else delete next.toolPermissions
	}
	if (patch.promptAddition === null) delete next.promptAddition
	else if (patch.promptAddition !== undefined)
		next.promptAddition = patch.promptAddition
	let steps: WorkflowStep[] | undefined
	if (patch.responsibilities !== undefined) {
		const plan = evaluateWorkflowPlan(project, { workId })
		const saved =
			project.store.getWorkflowPlan(workId, 'work', workId)?.steps ?? []
		steps = saved.map((s) => ({ ...s, options: { ...s.options } }))
		const duties = patch.responsibilities ?? []
		for (const previous of next.responsibilities ?? []) {
			const index = steps.findIndex((s) => s.stepId === previous.stepId)
			const original = steps[index]?.options?.beforeDuty
			if (original === null) steps.splice(index, 1)
			else if (original && typeof original === 'object')
				steps[index] = original as WorkflowStep
		}
		if (patch.responsibilities === null) delete next.responsibilities
		else next.responsibilities = duties
		for (const duty of duties) {
			const old = plan.stepMap[duty.stepId]
			if (!old || old.role !== role)
				throw { code: 'validation', message: '只能编辑本职务的步骤。' }
			const index = steps.findIndex((s) => s.stepId === old.stepId)
			const base = editableStep(steps[index] ?? old)
			if (duty.maxReviewRounds !== undefined) delete base.maxRetries
			const [item] = normalizePlanInput([{ ...base, ...duty }])
			item.options = {
				...item.options,
				explicitDuty: true,
				beforeDuty: steps[index] ?? null,
			}
			if (index === -1) steps.push(item)
			else steps[index] = item
		}
	}
	if (Object.keys(next).length) roles[role] = next
	else delete roles[role]
	project.store.runInTransaction(() => {
		if (steps)
			saveCheckedPlan(project, {
				workId,
				scopeKind: 'work',
				scopeId: workId,
				steps,
				updatedBy: 'user',
			})
		writePreferences(project, workId, {
			memberModelOverrides: modifiedBindings(
				prefs.memberModelOverrides,
				key,
				patch.binding,
			),
			memberFastModelOverrides: modifiedBindings(
				prefs.memberFastModelOverrides,
				key,
				patch.fastBinding,
			),
			roleOverrides: Object.keys(roles).length ? roles : undefined,
			...(patch.writer !== undefined
				? { writerOverride: patch.writer ?? undefined }
				: {}),
		})
	})
}
export const settingsHandlerModule: CapabilityHandlerModule<CrewHandlerContext> =
	{
		capability: 'roleSettings',
		register(registry, ctx) {
			registry.register('crew.roleSettings.get', (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					return roleView(
						project,
						input,
						(await ctx.deps.readCrewConfig?.()) ?? {},
					)
				}),
			)
			registry.register('crew.roleSettings.save', (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					return project.locks.withLock(
						'settings:' + input.workId,
						async () => {
							const config = (await ctx.deps.readCrewConfig?.()) ?? {}
							const before = roleView(project, input, config)
							ensureRevision(input.revision, before.revision)
							applyRolePatch(project, input, input.patch, config)
							const view = roleView(project, input, config)
							ctx.publishWorkEvent(input.workId, {
								type: 'crew.settingsChanged',
								payload: {
									workId: input.workId,
									roles: [input.role],
									revision: view.revision,
									planRevision: view.planRevision,
									changedFields: Object.keys(input.patch),
								},
							})
							return view
						},
					)
				}),
			)
		},
	}
