/** Crew app assembly: instantiates crew domain services, registers crew capability handler modules, and manages crew work lifecycle/shutdown (host runtime assembly lives in `./host/runtime.ts`). */
import {
	AgentRuntimeError,
	CrewStreamBus,
	RoleSessionRuntime,
} from '../agent-runtime'
import type { CommandOutput } from '../contract'
import { CrewWorkflowScheduler } from '../crew'
import { type DomainProject, DomainProjectError } from '../domain'
import { toCrewCommandError } from './command-errors'
import {
	type CrewAppDependencies,
	type CrewCommandHandlers,
	type CrewCommandName,
	type CrewCommandRegistryLike,
	type CrewHandlerContext,
	type CrewResolvedModelTarget,
	collectCrewHandlers,
	readWorkMemberOverrides,
	recordExternalAssetReplaced as runRecordExternalAssetReplaced,
	recordManualChapterSave as runRecordManualChapterSave,
	undoProposalAction,
	type WorkTurn,
} from './handlers'
import {
	type CrewAssetCache,
	type CrewEventProjector,
	type CrewSchedulerEventService,
	createCrewAssetCache,
	createCrewEventProjector,
	createSchedulerEventService,
	createWorkProjectRegistry,
	type WorkProjectRegistry,
} from './services'

export type {
	CrewAppDependencies,
	CrewCommandHandlers,
	CrewCommandRegistryLike,
	CrewResolvedModelTarget,
}

export class CrewAppRuntime {
	private readonly deps: CrewAppDependencies
	private readonly streamBus: CrewStreamBus
	private readonly projectRegistry: WorkProjectRegistry
	private readonly assetCache: CrewAssetCache
	private readonly eventProjector: CrewEventProjector
	private readonly schedulerEvents: CrewSchedulerEventService
	private readonly runtimes = new Map<string, RoleSessionRuntime>()
	private readonly subscribedSessions = new Map<
		string,
		{ workId: string; unsubscribe: () => void }
	>()
	private readonly activeSessionTurns = new Map<string, AbortController>()
	private scheduler: CrewWorkflowScheduler | null = null
	private readonly manuallyStoppedWorks = new Set<string>()
	private readonly workTurns = new Map<string, Set<WorkTurn>>()
	private readonly workStops = new Map<
		string,
		Promise<CommandOutput<'crew.stop'>>
	>()
	private unsubSummary: (() => void) | null = null
	private closed = false
	private readonly handlerContext: CrewHandlerContext

	constructor(deps: CrewAppDependencies) {
		this.deps = deps
		this.streamBus = new CrewStreamBus({
			summaryIntervalMs: 200,
			deltaIntervalMs: 50,
		})
		this.projectRegistry = createWorkProjectRegistry({
			resolveProjectDir: (workId) => this.deps.resolveProjectDir(workId),
			isClosed: () => this.closed,
		})
		this.assetCache = createCrewAssetCache(this.deps.cacheDir)
		this.eventProjector = createCrewEventProjector({
			publishEvent: (envelope) => this.deps.publishEvent(envelope),
			getOpenProject: (workId) => this.projectRegistry.getOpen(workId),
		})
		this.schedulerEvents = createSchedulerEventService({
			assetCache: this.assetCache,
			eventProjector: this.eventProjector,
			getRuntime: (workId) => this.runtimes.get(workId),
			getOpenProject: (workId) => this.projectRegistry.getOpen(workId),
		})
		this.unsubSummary = this.streamBus.subscribeSummary((event) => {
			this.eventProjector.publishSummaryEvent(event)
		})
		this.handlerContext = {
			deps: this.deps,
			streamBus: this.streamBus,
			runtimes: this.runtimes,
			subscribedSessions: this.subscribedSessions,
			activeSessionTurns: this.activeSessionTurns,
			sessionDeltaTail: this.eventProjector.sessionDeltaTail,
			manuallyStoppedWorks: this.manuallyStoppedWorks,
			workTurns: this.workTurns,
			workStops: this.workStops,
			isClosed: () => this.closed,
			getScheduler: () => this.scheduler,
			openProjectForWork: (workId) => this.projectRegistry.openForWork(workId),
			getRoleRuntime: (workId, project) => this.getRoleRuntime(workId, project),
			ensureScheduler: (workId, project) =>
				this.ensureScheduler(workId, project),
			publishWorkEvent: (workId, event) =>
				this.eventProjector.publishWorkEvent(workId, event),
			publishSessionDeltaEvent: (delta) =>
				this.eventProjector.publishSessionDeltaEvent(delta),
			publishAlert: (workId, payload) =>
				this.eventProjector.publishAlert(workId, payload),
			copyProjectImageToCache: (project, relativePath) =>
				this.assetCache.copyProjectImageToCache(project, relativePath),
			withWorkTurn: (workId, fn) => this.withWorkTurn(workId, fn),
			runWrapped: (fn) => this.runWrapped(fn),
		}
	}

	private getRoleRuntime(
		workId: string,
		project: DomainProject,
	): RoleSessionRuntime {
		let runtime = this.runtimes.get(workId)
		if (!runtime) {
			runtime = new RoleSessionRuntime({
				project,
				streamBus: this.streamBus,
			})
			this.runtimes.set(workId, runtime)
		}
		return runtime
	}

	private resolveProject(targetWorkId: string): DomainProject {
		const project =
			this.projectRegistry.getOpen(targetWorkId) ??
			this.runtimes.get(targetWorkId)?.project
		if (!project) {
			throw new DomainProjectError(
				'not_found',
				'未找到对应的作品工程',
				targetWorkId,
			)
		}
		return project
	}

	private ensureScheduler(
		workId: string,
		project: DomainProject,
	): CrewWorkflowScheduler {
		this.projectRegistry.registerOpen(workId, project)
		this.getRoleRuntime(workId, project)
		if (this.scheduler) {
			const snapshot = this.scheduler.getQueueSnapshot()
			if (
				!this.projectRegistry.isTrackedOpen(this.scheduler.project) &&
				snapshot.entries.length === 0 &&
				snapshot.activeWorkId === null
			) {
				this.scheduler = null
			} else {
				return this.scheduler
			}
		}
		const customPaintAsset = this.deps.paintAsset
		this.scheduler = new CrewWorkflowScheduler({
			project,
			resolveProject: (targetWorkId) => this.resolveProject(targetWorkId),
			resolveRuntime: (targetWorkId, targetProject) =>
				this.getRoleRuntime(targetWorkId, targetProject),
			resolveModel: async (role, context) => {
				if (!this.deps.resolveModel) {
					throw new AgentRuntimeError({
						code: 'invalid_state',
						title: '模型解析未就绪',
						message: '当前运行时尚未配置模型解析器，请在设置中完成模型配置。',
						suggestion: '前往设置页配置文本与图像模型。',
						actions: ['open_settings'],
						retryable: false,
					})
				}
				const proj = this.resolveProject(context.workId)
				const work = proj.store.getWork(context.workId)
				const overrides = readWorkMemberOverrides(work?.metadata)
				const resolved = await this.deps.resolveModel(role, {
					...context,
					workOverrides: overrides,
				})
				return resolved.model
			},
			resolveApiKey: async (role, context) => {
				if (!this.deps.resolveModel) return undefined
				const proj = this.resolveProject(context.workId)
				const work = proj.store.getWork(context.workId)
				const overrides = readWorkMemberOverrides(work?.metadata)
				const resolved = await this.deps.resolveModel(role, {
					workId: context.workId,
					sessionId: context.sessionId,
					isPainterVariant: context.isPainterVariant,
					workOverrides: overrides,
				})
				return resolved.apiKey
			},
			toolContextFactory: async (ctxInput) => {
				const base = this.deps.toolContextFactory
					? await this.deps.toolContextFactory(ctxInput)
					: {
							project: ctxInput.project,
							workId: ctxInput.workId,
							volumeId: ctxInput.volumeId,
						}
				return {
					...base,
					controlHooks: {
						...base.controlHooks,
						onUndoProposal:
							base.controlHooks?.onUndoProposal ??
							((proposal, snapshot, signal) =>
								undoProposalAction(
									this.handlerContext,
									ctxInput.project,
									proposal,
									snapshot,
									signal,
								)),
					},
				}
			},
			streamFn: this.deps.streamFn,
			fetch: this.deps.fetch,
			paintAsset: customPaintAsset
				? this.schedulerEvents.wrapPaintAsset(customPaintAsset)
				: undefined,
			inspectAsset: this.deps.inspectAsset,
			onEvent: (event) => this.schedulerEvents.handleEvent(event),
		})
		return this.scheduler
	}

	private async withWorkTurn<T>(
		workId: string,
		fn: (turn: WorkTurn) => Promise<T>,
	): Promise<T> {
		return this.runWrapped(async () => {
			if (this.workStops.has(workId)) {
				throw new AgentRuntimeError({
					code: 'aborted',
					title: '会话已取消',
					message: '作品已停止制作，当前启动已取消。',
					suggestion: '如需继续，请重新发起执行。',
					actions: ['retry'],
					retryable: true,
				})
			}
			const controller = new AbortController()
			const { promise: settled, resolve } = Promise.withResolvers<void>()
			const turn: WorkTurn = { controller, settled }
			let turns = this.workTurns.get(workId)
			if (!turns) {
				turns = new Set()
				this.workTurns.set(workId, turns)
			}
			turns.add(turn)
			const finish = () => {
				turns.delete(turn)
				if (turns.size === 0) this.workTurns.delete(workId)
				resolve()
			}
			try {
				return await fn(turn)
			} catch (error) {
				if (turn.controller.signal.aborted) {
					throw new AgentRuntimeError(
						{
							code: 'aborted',
							title: '会话已取消',
							message: '作品已停止制作，当前启动已取消。',
							suggestion: '如需继续，请重新发起执行。',
							actions: ['retry'],
							retryable: true,
						},
						error,
					)
				}
				throw error
			} finally {
				if (turn.run) void turn.run.then(finish, finish)
				else finish()
			}
		})
	}

	private async runWrapped<T>(fn: () => Promise<T>): Promise<T> {
		try {
			return await fn()
		} catch (error) {
			throw toCrewCommandError(error)
		}
	}

	getHandlers(): CrewCommandHandlers {
		return collectCrewHandlers(this.handlerContext)
	}

	register(registry: CrewCommandRegistryLike): void {
		const handlers = collectCrewHandlers(this.handlerContext)
		for (const [name, handler] of Object.entries(handlers)) {
			registry.register(
				name as CrewCommandName,
				handler as CrewCommandHandlers[CrewCommandName],
			)
		}
	}

	async recordManualChapterSave(input: {
		workId: string
		chapterId: string
		reason: 'edit' | 'undo' | 'rewrite' | 'history'
		sceneId?: string
		summaryText?: string
	}): Promise<{
		chapterRevision?: number
		syncEntryIds: string[]
		conflictProposalId?: string
	}> {
		return runRecordManualChapterSave(this.handlerContext, input)
	}

	async recordExternalAssetReplaced(
		workId: string,
		assetId: string,
	): Promise<{ revision?: number; cachePath?: string }> {
		return runRecordExternalAssetReplaced(this.handlerContext, workId, assetId)
	}

	async evictWork(workId: string): Promise<void> {
		this.manuallyStoppedWorks.delete(workId)
		for (const [sessionId, sub] of this.subscribedSessions) {
			if (sub.workId === workId) {
				sub.unsubscribe()
				this.eventProjector.clearSessionTail(sessionId)
				this.subscribedSessions.delete(sessionId)
			}
		}
		for (const [sessionId, controller] of this.activeSessionTurns) {
			const runtime = this.runtimes.get(workId)
			if (runtime?.registry.get(sessionId)) {
				controller.abort()
			}
		}
		if (this.scheduler) {
			if (this.projectRegistry.getOpen(workId) || this.runtimes.has(workId)) {
				await this.scheduler.hardStopWork(workId, '作品工程已释放')
			}
			await this.scheduler.queue.remove(workId)
		}
		this.schedulerEvents.clearWork(workId)
		const runtime = this.runtimes.get(workId)
		if (runtime) {
			runtime.abortWork(workId)
			this.runtimes.delete(workId)
		}
		await this.projectRegistry.evictWork(workId)
		if (this.scheduler) {
			const snapshot = this.scheduler.getQueueSnapshot()
			if (
				!this.projectRegistry.isTrackedOpen(this.scheduler.project) &&
				snapshot.entries.length === 0 &&
				snapshot.activeWorkId === null
			) {
				this.scheduler = null
			}
		}
	}

	async shutdown(): Promise<void> {
		if (this.closed) return
		this.closed = true
		this.manuallyStoppedWorks.clear()
		for (const sub of this.subscribedSessions.values()) {
			sub.unsubscribe()
		}
		this.subscribedSessions.clear()
		for (const controller of this.activeSessionTurns.values()) {
			controller.abort()
		}
		this.activeSessionTurns.clear()
		for (const [workId, runtime] of this.runtimes) {
			runtime.abortWork(workId)
		}
		this.streamBus.flushNow()
		this.unsubSummary?.()
		this.unsubSummary = null
		this.streamBus.dispose()
		this.eventProjector.clearAllTails()
		this.schedulerEvents.clearAll()
		this.assetCache.clear()

		if (this.scheduler) {
			const snapshot = this.scheduler.getQueueSnapshot()
			await Promise.allSettled(
				snapshot.entries.map((entry) =>
					this.scheduler?.hardStopWork(entry.workId, '创作端正在关闭'),
				),
			)
			this.scheduler = null
		}

		this.runtimes.clear()
		await this.projectRegistry.closeAll()
	}
}

export function createCrewAppRuntime(
	deps: CrewAppDependencies,
): CrewAppRuntime {
	return new CrewAppRuntime(deps)
}
