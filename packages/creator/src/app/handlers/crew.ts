import { createEmptyRoleSummaries } from '../../agent-runtime'
import type { CommandOutput, RoleSummaryDto } from '../../contract'
import {
	CREW_ROLES,
	type CrewRole,
	type DomainProject,
	DomainProjectError,
	type SessionRecord,
} from '../../domain'
import {
	ALL_MEMBER_MODEL_ROLES,
	readWorkMemberOverrides,
	toCrewQueueSnapshotDto,
	toMemberModelBindingDto,
	toProposalDto,
	toRoleRuleDto,
	toSessionSummaryDto,
} from './dto'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'

function computeRoleSummaries(
	ctx: CrewHandlerContext,
	project: DomainProject,
	workId: string,
): RoleSummaryDto[] {
	const runtime = ctx.getRoleRuntime(workId, project)
	const sessions = project.store.listSessions(workId)
	const pendingProposals = project.store.listProposals(workId, {
		status: 'pending',
	})
	const liveActive = runtime.registry.listActive(workId)
	const sessionById = new Map<string, SessionRecord>()
	for (const s of sessions) sessionById.set(s.sessionId, s)
	const pendingByRole = new Map<CrewRole, number>()
	for (const p of pendingProposals) {
		const owner = sessionById.get(p.sessionId)
		if (!owner) continue
		pendingByRole.set(owner.role, (pendingByRole.get(owner.role) ?? 0) + 1)
	}
	const empty = createEmptyRoleSummaries()
	return CREW_ROLES.map((role) => {
		const roleSessions = sessions.filter((s) => s.role === role)
		const liveForRole = liveActive.filter((e) => e.role === role)
		const runningDb = roleSessions.filter((s) => s.status === 'running')
		const waitingDb = roleSessions.filter((s) => s.status === 'waiting_confirm')
		const errorDb = roleSessions.filter((s) => s.status === 'error')
		const interruptedDb = roleSessions.filter((s) => s.status === 'interrupted')
		const pendingConfirmCount = pendingByRole.get(role) ?? 0
		let status = empty[role].status
		let activeSessionId: string | null = null
		let activeCount = 0
		if (liveForRole.length > 0 || runningDb.length > 0) {
			status = 'running'
			activeSessionId =
				liveForRole[0]?.sessionId ?? runningDb.at(-1)?.sessionId ?? null
			activeCount = Math.max(liveForRole.length, runningDb.length)
		} else if (pendingConfirmCount > 0 || waitingDb.length > 0) {
			status = 'waiting_confirm'
			activeSessionId = waitingDb.at(-1)?.sessionId ?? null
			activeCount = waitingDb.length
		} else if (errorDb.length > 0) {
			status = 'error'
			activeSessionId = errorDb.at(-1)?.sessionId ?? null
		} else if (interruptedDb.length > 0) {
			status = 'interrupted'
			activeSessionId = interruptedDb.at(-1)?.sessionId ?? null
		}
		return {
			role,
			status,
			activeSessionId,
			activities: roleSessions.map((session) =>
				toSessionSummaryDto(project, session),
			),
			activeCount,
			pendingConfirmCount,
		}
	})
}

export const crewHandlerModule: CapabilityHandlerModule<CrewHandlerContext> = {
	capability: 'crew',
	register(registry, ctx) {
		registry.register('crew.overview', async (input) =>
			ctx.runWrapped(async () => {
				const project = await ctx.openProjectForWork(input.workId)
				const work = project.store.getWork(input.workId)
				if (!work) {
					throw new DomainProjectError('not_found', '找不到作品', input.workId)
				}
				const scheduler = ctx.ensureScheduler(input.workId, project)
				const roles = computeRoleSummaries(ctx, project, input.workId)
				const chapters = project.store.listChapters(input.workId)
				const pendingProposals = project.store
					.listProposals(input.workId, { status: 'pending' })
					.map((p) => toProposalDto(project, p))
				const runtime = ctx.getRoleRuntime(input.workId, project)
				return {
					workId: work.workId,
					volumeId: work.volumeId,
					title: work.title,
					status: work.status,
					revision: work.revision,
					roles,
					chapters: chapters.map((c) => ({
						chapterId: c.chapterId,
						title: c.title,
						seq: c.seq,
						status: c.status,
						published: c.published,
						revision: c.revision,
					})),
					pendingProposals,
					activeSessionsCount: runtime.registry.listActive(input.workId).length,
					queue: toCrewQueueSnapshotDto(scheduler.getQueueSnapshot()),
					updatedAt: work.updatedAt,
				}
			}),
		)

		registry.register('crew.start', async (input) =>
			ctx.withWorkTurn(input.workId, async ({ controller }) => {
				const project = await ctx.openProjectForWork(input.workId)
				controller.signal.throwIfAborted()
				const work = project.store.getWork(input.workId)
				if (!work) {
					throw new DomainProjectError('not_found', '找不到作品', input.workId)
				}
				ctx.manuallyStoppedWorks.delete(input.workId)
				const scheduler = ctx.ensureScheduler(input.workId, project)
				scheduler.enqueueWork(input.workId, {
					title: work.title,
					...(input.priority !== undefined ? { priority: input.priority } : {}),
					...(input.autoStart !== undefined
						? { autoStart: input.autoStart }
						: {}),
				})
				const updated = project.store.getWork(input.workId) ?? work
				ctx
					.getRoleRuntime(input.workId, project)
					.publishWorkRoleSummary(input.workId)
				return {
					queued: true,
					workStatus: updated.status,
					queue: toCrewQueueSnapshotDto(scheduler.getQueueSnapshot()),
				}
			}),
		)

		registry.register('crew.stop', async (input) =>
			ctx.runWrapped(async () => {
				const { workId, reason } = input
				const inProgress = ctx.workStops.get(workId)
				if (inProgress) return inProgress
				ctx.manuallyStoppedWorks.add(workId)
				// Invalidate every turn in this work generation, including turns
				// awaiting model, tool context, attachments or history setup.
				const turns = [...(ctx.workTurns.get(workId) ?? [])]
				const existingRuntime = ctx.runtimes.get(workId)
				const activeRuns = existingRuntime?.registry.listActive(workId) ?? []
				const stop = (async () => {
					const project = await ctx.openProjectForWork(workId)
					const scheduler = ctx.ensureScheduler(workId, project)
					const runtime = ctx.getRoleRuntime(workId, project)
					const [stoppedQueue] = await Promise.all([
						scheduler.hardStopWork(workId, reason),
						Promise.allSettled([
							...turns.map((turn) => turn.settled),
							...activeRuns.map((entry) => entry.runPromise),
						]),
					])
					for (const turn of turns) {
						if (!turn.sessionId) continue
						const session = project.store.getSession(turn.sessionId)
						if (session?.status === 'running' || session?.status === 'idle') {
							project.store.updateSessionStatus(turn.sessionId, 'interrupted')
						}
					}
					runtime.publishWorkRoleSummary(workId)
					return {
						stopped: stoppedQueue || turns.length > 0 || activeRuns.length > 0,
						workStatus: project.store.getWork(workId)?.status ?? 'paused',
						queue: toCrewQueueSnapshotDto(scheduler.getQueueSnapshot()),
					} satisfies CommandOutput<'crew.stop'>
				})()
				ctx.workStops.set(workId, stop)
				for (const turn of turns) turn.controller.abort()
				existingRuntime?.abortWork(workId)
				try {
					return await stop
				} finally {
					ctx.workStops.delete(workId)
				}
			}),
		)

		registry.register('crew.resume', async (input) =>
			ctx.withWorkTurn(input.workId, async ({ controller }) => {
				const project = await ctx.openProjectForWork(input.workId)
				controller.signal.throwIfAborted()
				const work = project.store.getWork(input.workId)
				if (!work) {
					throw new DomainProjectError('not_found', '找不到作品', input.workId)
				}
				ctx.manuallyStoppedWorks.delete(input.workId)
				const scheduler = ctx.ensureScheduler(input.workId, project)
				const snapshotBefore = scheduler.getQueueSnapshot()
				const inQueue = snapshotBefore.entries.some(
					(e) => e.workId === input.workId,
				)
				if (inQueue) {
					await scheduler.resumeWork(input.workId)
				} else {
					scheduler.enqueueWork(input.workId, {
						title: work.title,
						autoStart: true,
					})
				}
				const updated = project.store.getWork(input.workId) ?? work
				ctx
					.getRoleRuntime(input.workId, project)
					.publishWorkRoleSummary(input.workId)
				return {
					resumed: true,
					workStatus: updated.status,
					queue: toCrewQueueSnapshotDto(scheduler.getQueueSnapshot()),
				}
			}),
		)

		registry.register('crew.queue', async () =>
			ctx.runWrapped(async () => {
				const scheduler = ctx.getScheduler()
				if (!scheduler) {
					return {
						slotState: 'idle' as const,
						activeWorkId: null,
						entries: [],
					}
				}
				return toCrewQueueSnapshotDto(scheduler.getQueueSnapshot())
			}),
		)

		registry.register('crew.prioritize', async (input) =>
			ctx.runWrapped(async () => {
				const project = await ctx.openProjectForWork(input.workId)
				const work = project.store.getWork(input.workId)
				const scheduler = ctx.ensureScheduler(input.workId, project)
				await scheduler.switchPriorityWork(input.workId, {
					...(work ? { title: work.title } : {}),
					...(input.preemptActive !== undefined
						? { preemptActive: input.preemptActive }
						: {}),
				})
				return toCrewQueueSnapshotDto(scheduler.getQueueSnapshot())
			}),
		)

		registry.register('crew.rules.list', async (input) =>
			ctx.runWrapped(async () => {
				const project = await ctx.openProjectForWork(input.workId)
				const rules = project.store
					.listRoleRules(input.workId, {
						...(input.role ? { role: input.role } : {}),
						...(input.chapterId ? { chapterId: input.chapterId } : {}),
						...(input.enabledOnly ? { enabledOnly: input.enabledOnly } : {}),
					})
					.map(toRoleRuleDto)
				const writerConfig = ctx.deps.readWriterConfig
					? await ctx.deps.readWriterConfig()
					: undefined
				return {
					rules,
					...(writerConfig ? { writerConfig } : {}),
				}
			}),
		)

		registry.register('crew.rules.add', async (input) =>
			ctx.runWrapped(async () => {
				const project = await ctx.openProjectForWork(input.workId)
				const rule = project.store.addRoleRule({
					workId: input.workId,
					role: input.role,
					...(input.scopeChapterId
						? { scopeChapterId: input.scopeChapterId }
						: {}),
					text: input.text,
					...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
				})
				return { rule: toRoleRuleDto(rule) }
			}),
		)

		registry.register('crew.rules.update', async (input) =>
			ctx.runWrapped(async () => {
				const project = await ctx.openProjectForWork(input.workId)
				const allRules = project.store.listRoleRules(input.workId)
				const existing = allRules.find((r) => r.ruleId === input.ruleId)
				if (!existing) {
					throw new DomainProjectError('not_found', '找不到规则', input.ruleId)
				}
				if (
					input.role === undefined &&
					input.scopeChapterId === undefined &&
					input.text === undefined &&
					input.enabled !== undefined
				) {
					const toggled = project.store.toggleRoleRule(
						input.ruleId,
						input.enabled,
					)
					return { rule: toRoleRuleDto(toggled) }
				}
				project.store.deleteRoleRule(existing.ruleId)
				const next = project.store.addRoleRule({
					ruleId: existing.ruleId,
					workId: existing.workId,
					role: input.role ?? existing.role,
					scopeChapterId:
						input.scopeChapterId !== undefined
							? (input.scopeChapterId ?? undefined)
							: (existing.scopeChapterId ?? undefined),
					text: input.text ?? existing.text,
					enabled: input.enabled ?? existing.enabled,
					sourceSessionId: existing.sourceSessionId ?? undefined,
					now: existing.createdAt,
				})
				return { rule: toRoleRuleDto(next) }
			}),
		)

		registry.register('crew.rules.remove', async (input) =>
			ctx.runWrapped(async () => {
				const project = await ctx.openProjectForWork(input.workId)
				const removed = project.store.deleteRoleRule(input.ruleId)
				return { removed }
			}),
		)

		registry.register('crew.memberModel.list', async (input) =>
			ctx.runWrapped(async () => {
				const project = await ctx.openProjectForWork(input.workId)
				const work = project.store.getWork(input.workId)
				if (!work) {
					throw new DomainProjectError('not_found', '找不到作品', input.workId)
				}
				const workOverrides = readWorkMemberOverrides(work.metadata)
				const config = ctx.deps.readCrewConfig
					? await ctx.deps.readCrewConfig()
					: undefined
				const bindings = ALL_MEMBER_MODEL_ROLES.map((role) =>
					toMemberModelBindingDto(
						role,
						workOverrides,
						config?.production?.roleModels,
					),
				)
				return { bindings }
			}),
		)

		registry.register('crew.memberModel.set', async (input) =>
			ctx.runWrapped(async () => {
				const project = await ctx.openProjectForWork(input.workId)
				const work = project.store.getWork(input.workId)
				if (!work) {
					throw new DomainProjectError('not_found', '找不到作品', input.workId)
				}
				const currentOverrides = readWorkMemberOverrides(work.metadata)
				const nextOverrides: Record<string, unknown> = { ...currentOverrides }
				if (input.binding === null) {
					delete nextOverrides[input.role]
				} else {
					nextOverrides[input.role] = input.binding
				}
				project.store.upsertWork({
					workId: work.workId,
					volumeId: work.volumeId,
					title: work.title,
					status: work.status,
					revision: work.revision,
					metadata: {
						...work.metadata,
						memberModelOverrides: nextOverrides,
					},
				})

				// Hot-swap model for any active live session of this role
				const runtime = ctx.getRoleRuntime(input.workId, project)
				const targetRole: CrewRole =
					input.role === 'painterVariant' ? 'painter' : input.role
				const parsedOverrides = readWorkMemberOverrides({
					memberModelOverrides: nextOverrides,
				})
				if (ctx.deps.resolveModel) {
					const liveSessions = runtime.registry
						.listActive(input.workId)
						.filter((entry) => entry.role === targetRole)
					for (const entry of liveSessions) {
						try {
							const resolved = await ctx.deps.resolveModel(targetRole, {
								workId: input.workId,
								sessionId: entry.sessionId,
								isPainterVariant: input.role === 'painterVariant',
								workOverrides: parsedOverrides,
							})
							runtime.swapModel(entry.sessionId, {
								model: resolved.model,
								apiKey: resolved.apiKey,
							})
						} catch {
							// Hot swap is best-effort for active turns; new turns always resolve fresh
						}
					}
				}

				const config = ctx.deps.readCrewConfig
					? await ctx.deps.readCrewConfig()
					: undefined
				const bindings = ALL_MEMBER_MODEL_ROLES.map((role) =>
					toMemberModelBindingDto(
						role,
						parsedOverrides,
						config?.production?.roleModels,
					),
				)
				const updatedBinding = bindings.find((b) => b.role === input.role)
				if (!updatedBinding) {
					throw new DomainProjectError('not_found', '找不到指定角色模型配置')
				}
				return { binding: updatedBinding, bindings }
			}),
		)
	},
}
