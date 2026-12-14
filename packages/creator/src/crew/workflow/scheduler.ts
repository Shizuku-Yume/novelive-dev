import { projectFiles } from '@novelive/format/model'
import {
	type RecoveredSessionInfo,
	RoleSessionRuntime,
	type RunRoleSessionResult,
} from '../../agent-runtime'
import { anchorDisplayLabel } from '../../domain/assets'
import { type ProductionDemand, stopIntent } from '../../domain/execution'
import {
	type ChapterRecord,
	type DomainProject,
	DomainProjectError,
} from '../../domain/project'
import { currentPublicationId } from '../../domain/publication'
import {
	assembleRoleSession,
	formatMessageFocusContext,
	getRoleDefinition,
	isAnchorAllowedForRole,
	RoleBoundaryError,
} from '../roles'
import type { WorkflowControlHooks } from '../tools'
import { ConcurrentAssetPool } from './asset-pool'
import {
	DEFAULT_ASSET_CONCURRENCY,
	evaluateWorkflowPlan,
	gateDisplayLabel,
	groupChaptersByVolume,
	listClearedGates,
} from './plan'
import { executeProjected } from './projection'
import {
	type ProductionQueueSnapshot,
	ProductionSlotQueue,
	type QueuedWorkEntry,
	type WorkRunOutcome,
} from './queue'
import { selectableChapters } from './queue/selection'
import {
	createAbortedRuntimeError,
	handleWorkRunFailure,
	recoverWorkflowSessionsOnStartup,
	stopWorkExecution,
} from './recovery'
import {
	type CrewWorkflowSchedulerOptions,
	checkStepGate,
	computeStepInputHash,
	createDefaultStepExecutors,
	type DirectRoleChatInput,
	type DirectRoleChatResult,
	defaultAnchorForRole,
	defaultSessionTitle,
	type FindOrCreateAnchoredSessionInput,
	findOrCreateAnchoredSession,
	findStepExecutor,
	isChapterAlreadyPublishedAndSettled,
	runSingleAsset,
	type SchedulerEvent,
	type StepExecutionContext,
	type StepExecutionInput,
	type StepExecutionResult,
	type StepExecutor,
	type StepRunRoleTurnInput,
} from './steps'

export type {
	CrewWorkflowSchedulerOptions,
	DirectRoleChatInput,
	DirectRoleChatResult,
	FindOrCreateAnchoredSessionInput,
	SchedulerEvent,
}
export {
	computeStepInputHash,
	findOrCreateAnchoredSession,
	gateDisplayLabel,
	listClearedGates,
}

export class CrewWorkflowScheduler {
	readonly project: DomainProject
	readonly queue: ProductionSlotQueue
	readonly assetPool: ConcurrentAssetPool
	readonly assetConcurrency: number
	private readonly options: CrewWorkflowSchedulerOptions
	private readonly stepExecutors: readonly StepExecutor[]
	private readonly runtimeCache = new WeakMap<
		DomainProject,
		RoleSessionRuntime
	>()

	constructor(options: CrewWorkflowSchedulerOptions) {
		this.options = options
		this.project = options.project
		if (options.runtime) {
			this.runtimeCache.set(options.project, options.runtime)
		}
		this.assetConcurrency =
			options.assetConcurrency ?? DEFAULT_ASSET_CONCURRENCY
		this.assetPool =
			options.assetPool ?? new ConcurrentAssetPool(this.assetConcurrency)
		this.stepExecutors = options.stepExecutors ?? createDefaultStepExecutors()
		this.queue = new ProductionSlotQueue({
			runner: (workId, signal, task) => this.runWork(workId, signal, task),
			resolveProject: (id) => this.getProject(id),
		})
	}

	getProject(workId?: string): DomainProject {
		if (workId !== undefined && this.options.resolveProject) {
			return this.options.resolveProject(workId)
		}
		return this.project
	}

	getRuntime(workId?: string): RoleSessionRuntime {
		const proj = this.getProject(workId)
		if (this.options.resolveRuntime && workId !== undefined) {
			return this.options.resolveRuntime(workId, proj)
		}
		if (this.options.runtime && proj === this.project) {
			return this.options.runtime
		}
		let runtime = this.runtimeCache.get(proj)
		if (!runtime) {
			runtime = new RoleSessionRuntime({ project: proj })
			this.runtimeCache.set(proj, runtime)
		}
		return runtime
	}

	listClearedGates(workId: string): Set<string> {
		return listClearedGates(this.getProject(workId), workId)
	}

	enqueueWork(
		workId: string,
		options?: {
			title?: string
			priority?: number
			autoStart?: boolean
			demand?: ProductionDemand
			front?: boolean
		},
	): QueuedWorkEntry {
		return this.queue.enqueue(workId, options)
	}

	async switchPriorityWork(
		workId: string,
		options?: { title?: string; preemptActive?: boolean },
	): Promise<void> {
		await this.queue.prioritizeAndSwitch(workId, options)
	}

	async hardStopWork(workId: string, reason?: string): Promise<boolean> {
		stopIntent(this.getProject(workId), workId, reason)
		return stopWorkExecution({
			project: this.getProject(workId),
			runtime: this.getRuntime(workId),
			queue: this.queue,
			workId,
			reason,
			emit: (event) => this.emit(event),
		})
	}

	async resumeWork(workId: string, chapterId?: string): Promise<void> {
		await this.queue.resume(workId, chapterId)
	}

	getQueueSnapshot(): ProductionQueueSnapshot {
		return this.queue.getSnapshot()
	}

	subscribeQueue(
		listener: (snapshot: ProductionQueueSnapshot) => void,
	): () => void {
		return this.queue.subscribe(listener)
	}

	waitForIdle(workId?: string): Promise<void> {
		return this.queue.waitForIdle(workId)
	}

	async recoverOnStartup(workId?: string): Promise<RecoveredSessionInfo[]> {
		return recoverWorkflowSessionsOnStartup({
			project: this.project,
			getRuntime: (id) => this.getRuntime(id),
			workId,
		})
	}

	async chatWithRole(
		input: DirectRoleChatInput,
	): Promise<DirectRoleChatResult> {
		const project = this.getProject(input.workId)
		const runtime = this.getRuntime(input.workId)
		const work = project.store.getWork(input.workId)
		const volumeId = work?.volumeId ?? 'vol-1'

		const fallbackAnchor = defaultAnchorForRole(
			project,
			input.role,
			input.workId,
			input.focus,
		)
		const anchorKind = input.anchorKind ?? fallbackAnchor.anchorKind
		const anchorId = input.anchorId ?? fallbackAnchor.anchorId

		if (!isAnchorAllowedForRole(input.role, anchorKind)) {
			const definition = getRoleDefinition(input.role)
			const error = new RoleBoundaryError(
				input.role,
				'write_domain',
				`anchor:${anchorKind}`,
			)
			error.message = `角色「${definition.title}」不支持锚点类型「${anchorKind}」（允许：${definition.anchors.join('、')}）`
			throw error
		}
		const title =
			input.title ??
			defaultSessionTitle(
				input.role,
				anchorKind,
				await anchorDisplayLabel(project, input.workId, anchorKind, anchorId),
			)
		input.signal?.throwIfAborted()

		const session = findOrCreateAnchoredSession(project, {
			workId: input.workId,
			role: input.role,
			anchorKind,
			anchorId,
			origin: input.origin ?? 'user',
			title,
			linkedSessionId: input.linkedSessionId,
		})

		const focusText = input.focus
			? formatMessageFocusContext(input.focus)
			: undefined
		const promptText = focusText
			? `${focusText}\n\n${input.message}`
			: input.message

		if (input.proposalOnly && runtime.registry.isRunning(session.sessionId))
			throw new DomainProjectError('conflict', '制片正在处理另一个问题。')
		if (runtime.registry.isRunning(session.sessionId)) {
			await runtime.steer(session.sessionId, {
				text: promptText,
				focus: input.focus ?? null,
				displaySummary: input.message,
				...(input.images ? { images: input.images } : {}),
			})
			return {
				mode: 'steered',
				sessionId: session.sessionId,
			}
		}

		const result = await this.runRoleTurn({
			proposalOnly: input.proposalOnly,
			project,
			runtime,
			workId: input.workId,
			volumeId,
			session,
			prompt: {
				text: promptText,
				focus: input.focus ?? null,
				displaySummary: input.message,
				...(input.images ? { images: input.images } : {}),
			},
			chapterId:
				input.focus?.chapterId ??
				(anchorKind === 'chapter' ? anchorId : undefined),
			focus: input.focus ?? null,
			isPainterVariant: input.isPainterVariant,
			promptVars: input.promptVars,
			signal: input.signal,
		})

		return {
			mode: 'completed',
			sessionId: session.sessionId,
			result,
		}
	}

	async runWork(
		workId: string,
		signal?: AbortSignal,
		task?: ProductionDemand,
	): Promise<WorkRunOutcome> {
		const project = this.getProject(workId)
		const runtime = this.getRuntime(workId)
		const work = project.store.getWork(workId)

		if (!work) {
			const detail = '未找到当前作品，无法启动制作流程。'
			this.emit({ type: 'work_needs_attention', workId, detail })
			return { status: 'needs_attention', detail }
		}

		if (signal?.aborted) {
			return { status: 'paused', detail: '制作流程已取消。' }
		}

		project.store.updateWorkStatus(workId, 'running')
		let anyNeedsAttention = false
		const stepCtx = this.createStepContext(project, runtime)
		stepCtx.executionId = task?.executionId

		try {
			if (task?.kind === 'asset')
				return await runSingleAsset(
					stepCtx,
					task,
					(chapterId) => this.reviewPublication(workId, chapterId),
					signal,
				)
			if (
				task?.kind !== 'repair' &&
				task?.kind !== 'visual' &&
				task?.kind !== 'batch'
			) {
				// Stage A: outline (archivist)
				const outlineResult = await this.executeStep(stepCtx, {
					stepId: 'outline',
					workId,
					volumeId: work.volumeId,
					workTitle: work.title,
					signal,
				})
				if (outlineResult.haltOutcome) {
					return outlineResult.haltOutcome
				}
			}
			if (task?.kind !== 'repair') {
				// Stage B: first_chapter_visual (painter + art_supervisor)
				const visualResult = await this.executeStep(stepCtx, {
					stepId: 'first_chapter_visual',
					workId,
					volumeId: work.volumeId,
					workTitle: work.title,
					signal,
				})
				if (visualResult.needsAttention) {
					anyNeedsAttention = true
				}
				if (visualResult.haltOutcome) {
					return visualResult.haltOutcome
				}

				if (task?.kind === 'visual' || task?.kind === 'batch')
					return { status: anyNeedsAttention ? 'needs_attention' : 'done' }
			}
			// Stage C: Chapters pipeline (obeys plan.batchingMode)
			const chapters = selectableChapters(project, workId, task)
			if (chapters.length === 0) {
				project.store.updateWorkStatus(workId, 'done')
				this.emit({
					type: 'work_completed',
					workId,
					needsAttention: false,
				})
				return {
					status: 'done',
					detail: '已完成作品前期准备，暂无待制作章节。',
				}
			}

			const plan = evaluateWorkflowPlan(project, {
				workId,
				volumeId: work.volumeId,
			})

			if (plan.batchingMode === 'write_volume_then_paint') {
				const volumeGroups = groupChaptersByVolume(chapters)
				for (const group of volumeGroups) {
					for (const chapter of group) {
						if (signal?.aborted) {
							return { status: 'paused', detail: '制作流程已中止。' }
						}
						if (
							await isChapterAlreadyPublishedAndSettled(
								stepCtx,
								workId,
								chapter,
							)
						) {
							continue
						}
						const writeOutcome = await this.runChapterWriteAndReview(
							stepCtx,
							workId,
							chapter,
							signal,
						)
						if (writeOutcome) {
							return writeOutcome
						}
					}
					for (const chapter of group) {
						if (signal?.aborted) {
							return { status: 'paused', detail: '制作流程已中止。' }
						}
						if (
							await isChapterAlreadyPublishedAndSettled(
								stepCtx,
								workId,
								chapter,
							)
						) {
							continue
						}
						const paintOutcome = await this.runChapterDirectPaintAndPublish(
							stepCtx,
							workId,
							chapter,
							signal,
						)
						if (paintOutcome.haltOutcome) {
							return paintOutcome.haltOutcome
						}
						if (paintOutcome.needsAttention) {
							anyNeedsAttention = true
						}
					}
				}
			} else {
				for (const chapter of chapters) {
					if (signal?.aborted) {
						return { status: 'paused', detail: '制作流程已中止。' }
					}
					if (
						await isChapterAlreadyPublishedAndSettled(stepCtx, workId, chapter)
					) {
						continue
					}
					const writeOutcome = await this.runChapterWriteAndReview(
						stepCtx,
						workId,
						chapter,
						signal,
					)
					if (writeOutcome) {
						return writeOutcome
					}
					const paintOutcome = await this.runChapterDirectPaintAndPublish(
						stepCtx,
						workId,
						chapter,
						signal,
					)
					if (paintOutcome.haltOutcome) {
						return paintOutcome.haltOutcome
					}
					if (paintOutcome.needsAttention) {
						anyNeedsAttention = true
					}
				}
			}

			signal?.throwIfAborted()
			const finalStatus = anyNeedsAttention ? 'needs_attention' : 'done'
			project.store.updateWorkStatus(workId, finalStatus)
			if (anyNeedsAttention) {
				const detail =
					'所有章节已处理完毕，但存在待处理的占位美术资产或需人工确认项。'
				this.emit({ type: 'work_needs_attention', workId, detail })
				return {
					status: 'needs_attention',
					detail,
					disposition: 'awaiting_assets',
				}
			}
			this.emit({
				type: 'work_completed',
				workId,
				needsAttention: false,
			})
			return { status: 'done' }
		} catch (error) {
			return handleWorkRunFailure({
				project,
				workId,
				error,
				signal,
				emit: (event) => this.emit(event),
			})
		}
	}

	reviewPublication(workId: string, chapterId: string) {
		const project = this.getProject(workId)
		const chapter = project.store.getChapter(workId, chapterId)
		if (!chapter || !currentPublicationId(project, workId, chapterId)) return
		const plan = evaluateWorkflowPlan(project, {
			workId,
			volumeId: chapter.volumeId,
			chapterId,
			chapterSeq: chapter.seq,
		})
		const ctx = this.createStepContext(project, this.getRuntime(workId))
		const outcome = checkStepGate(
			ctx,
			workId,
			plan,
			'ch1_playtest',
			'ch1_playtest',
			chapter,
		)
		this.queue.advance()
		this.queue.publish()
		return outcome
	}
	private createStepContext(
		project: DomainProject,
		runtime: RoleSessionRuntime,
	): StepExecutionContext {
		return {
			project,
			runtime,
			assetPool: this.assetPool,
			assetConcurrency: this.assetConcurrency,
			options: this.options,
			runRoleTurn: (turnInput) => this.runRoleTurn(turnInput),
			emit: (event) => this.emit(event),
		}
	}

	private async executeStep(
		ctx: StepExecutionContext,
		input: StepExecutionInput,
	): Promise<StepExecutionResult> {
		const executor = findStepExecutor(this.stepExecutors, input.stepId)
		if (!executor) {
			throw new Error(`未找到匹配工作流步骤「${input.stepId}」的执行器。`)
		}
		return executeProjected(ctx, executor, input)
	}

	private async runChapterWriteAndReview(
		ctx: StepExecutionContext,
		workId: string,
		chapter: ChapterRecord,
		signal?: AbortSignal,
	): Promise<WorkRunOutcome | undefined> {
		if (currentPublicationId(ctx.project, workId, chapter.chapterId)) return
		const writeResult = await this.executeStep(ctx, {
			stepId: 'chapter_write',
			workId,
			volumeId: chapter.volumeId,
			chapter,
			signal,
		})
		if (writeResult.haltOutcome) {
			return writeResult.haltOutcome
		}

		const reviewResult = await this.executeStep(ctx, {
			stepId: 'chapter_review',
			workId,
			volumeId: chapter.volumeId,
			chapter,
			writerSession: writeResult.session,
			signal,
		})
		return reviewResult.haltOutcome
	}

	private async runChapterDirectPaintAndPublish(
		ctx: StepExecutionContext,
		workId: string,
		chapter: ChapterRecord,
		signal?: AbortSignal,
	): Promise<{ haltOutcome?: WorkRunOutcome; needsAttention: boolean }> {
		let chapterNeedsAttention = false

		if (currentPublicationId(ctx.project, workId, chapter.chapterId)) {
			const plan = evaluateWorkflowPlan(ctx.project, {
				workId,
				volumeId: chapter.volumeId,
				chapterId: chapter.chapterId,
			})
			if (plan.stepMap.chapter_publish?.pauseAfter) {
				const result = await this.executeStep(ctx, {
					stepId: 'chapter_publish',
					workId,
					volumeId: chapter.volumeId,
					chapter,
					signal,
				})
				if (result.haltOutcome)
					return { haltOutcome: result.haltOutcome, needsAttention: false }
			}
			const result = await this.executeStep(ctx, {
				stepId: 'ch1_playtest',
				workId,
				volumeId: chapter.volumeId,
				chapter,
				signal,
			})
			return { haltOutcome: result.haltOutcome, needsAttention: false }
		}
		const directResult = await this.executeStep(ctx, {
			stepId: 'chapter_direct',
			workId,
			volumeId: chapter.volumeId,
			chapter,
			signal,
		})
		if (directResult.haltOutcome) {
			return {
				haltOutcome: directResult.haltOutcome,
				needsAttention: false,
			}
		}

		// 演出提交后的修订是本轮出图及发布唯一允许的输入。
		chapter = ctx.project.store.getChapter(workId, chapter.chapterId)!
		const paintResult = await this.executeStep(ctx, {
			stepId: 'chapter_paint',
			workId,
			volumeId: chapter.volumeId,
			chapter,
			signal,
		})
		if (paintResult.needsAttention) {
			chapterNeedsAttention = true
		}
		if (paintResult.haltOutcome) {
			return {
				haltOutcome: paintResult.haltOutcome,
				needsAttention: chapterNeedsAttention,
			}
		}

		const inspectResult = await this.executeStep(ctx, {
			stepId: 'chapter_inspect',
			workId,
			volumeId: chapter.volumeId,
			chapter,
			paintStepRan: paintResult.ran ?? false,
			needsAttention: chapterNeedsAttention,
			signal,
		})
		if (inspectResult.haltOutcome) {
			return {
				haltOutcome: inspectResult.haltOutcome,
				needsAttention: chapterNeedsAttention,
			}
		}

		const publishResult = await this.executeStep(ctx, {
			stepId: 'chapter_publish',
			workId,
			volumeId: chapter.volumeId,
			chapter,
			needsAttention: chapterNeedsAttention,
			signal,
		})
		chapterNeedsAttention ||= Boolean(publishResult.needsAttention)
		if (publishResult.haltOutcome) {
			return {
				haltOutcome: publishResult.haltOutcome,
				needsAttention: chapterNeedsAttention,
			}
		}

		const playtestResult = await this.executeStep(ctx, {
			stepId: 'ch1_playtest',
			workId,
			volumeId: chapter.volumeId,
			chapter,
			needsAttention: chapterNeedsAttention,
			signal,
		})
		if (playtestResult.haltOutcome) {
			return {
				haltOutcome: playtestResult.haltOutcome,
				needsAttention: chapterNeedsAttention,
			}
		}

		return { needsAttention: chapterNeedsAttention }
	}

	private async runRoleTurn(
		input: StepRunRoleTurnInput,
	): Promise<RunRoleSessionResult> {
		const {
			project,
			runtime,
			workId,
			volumeId,
			session,
			isPainterVariant,
			signal,
		} = input

		return project.locks.withLock(`session:${session.sessionId}`, async () => {
			if (signal?.aborted) {
				throw createAbortedRuntimeError()
			}

			const workDoc = await project.readOptional(
				projectFiles.work(volumeId, workId),
			)
			const targetLanguage = workDoc?.language ?? 'zh-CN'

			const baseToolCtx = this.options.toolContextFactory
				? await this.options.toolContextFactory({
						project,
						workId,
						volumeId,
						role: session.role,
						sessionId: session.sessionId,
					})
				: { project, workId, volumeId }

			const mergedControlHooks: WorkflowControlHooks = {
				...baseToolCtx.controlHooks,
				onPause: async (targetWorkId, reason) => {
					await baseToolCtx.controlHooks?.onPause?.(targetWorkId, reason)
					signal?.throwIfAborted()
					// hardStopWork awaits the in-flight scheduler dispatch — which is
					// this tool's own turn — so awaiting it here deadlocks (the
					// dispatch cannot settle until this hook returns). The abort
					// lands synchronously inside hardStopWork/queue.hardStop, so
					// detach: paused bookkeeping settles once this turn unwinds.
					void this.hardStopWork(targetWorkId, reason).catch(() => {
						// The abort itself already landed; a late failure only skips
						// paused bookkeeping, which startup recovery repairs.
					})
				},
				onResume: async (targetWorkId, reason) => {
					await baseToolCtx.controlHooks?.onResume?.(targetWorkId, reason)
					signal?.throwIfAborted()
					await this.resumeWork(targetWorkId)
				},
				onPriorityChange: async (targetWorkId, priority, reason) => {
					await baseToolCtx.controlHooks?.onPriorityChange?.(
						targetWorkId,
						priority,
						reason,
					)
					signal?.throwIfAborted()
					this.queue.setPriority(targetWorkId, priority)
				},
			}

			const assembled = assembleRoleSession({
				role: session.role,
				anchorKind: session.anchorKind,
				anchorId: session.anchorId,
				context: {
					...baseToolCtx,
					project,
					workId,
					volumeId,
					sessionId: session.sessionId,
					controlHooks: mergedControlHooks,
				},
				promptVars: {
					targetLanguage,
					...input.promptVars,
				},
				focus: input.focus,
				isPainterVariant,
			})

			const systemPrompt = input.systemAddendum
				? `${assembled.systemPrompt}\n\n${input.systemAddendum}`
				: assembled.systemPrompt

			const model = await this.options.resolveModel(session.role, {
				workId,
				sessionId: session.sessionId,
				isPainterVariant,
			})
			const apiKey = this.options.resolveApiKey
				? await this.options.resolveApiKey(session.role, {
						workId,
						sessionId: session.sessionId,
						model,
						isPainterVariant,
					})
				: undefined

			return runtime.runSession({
				sessionId: session.sessionId,
				model,
				systemPrompt,
				tools: input.proposalOnly ? [] : assembled.tools,
				prompt: input.prompt,
				apiKey,
				streamFn: this.options.streamFn,
				fetch: this.options.fetch,
				stallGuard: this.options.stallGuard,
				chapterId: input.chapterId,
				finishTurn: input.finishTurn,
				inputHash: input.inputHash,
				signal,
			})
		})
	}

	private emit(event: SchedulerEvent): void {
		try {
			this.options.onEvent?.(event)
		} catch {
			// Ignore event listener errors to preserve scheduler stability.
		}
	}
}
