import { applyWorkflowPreset, evaluateWorkflowPlan } from '../../crew'
import {
	type AnchorKind,
	chapterDisplayLabel,
	DomainProjectError,
	type WorkflowStep,
} from '../../domain'
import { toSessionSummaryDto, toWorkflowPlanDto } from './dto'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'

export const workflowHandlerModule: CapabilityHandlerModule<CrewHandlerContext> =
	{
		capability: 'workflow',
		register(registry, ctx) {
			registry.register('workflow.get', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const volumeId = input.volumeId ?? work.volumeId
					const chapter = input.chapterId
						? project.store.getChapter(input.workId, input.chapterId)
						: undefined
					const plan = evaluateWorkflowPlan(project, {
						workId: input.workId,
						volumeId,
						...(input.chapterId ? { chapterId: input.chapterId } : {}),
						...(chapter ? { chapterSeq: chapter.seq } : {}),
					})
					return toWorkflowPlanDto(
						project,
						input.workId,
						volumeId,
						plan,
						input.chapterId,
					)
				}),
			)

			registry.register('workflow.update', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const scopeId =
						input.scopeId ??
						(input.scopeKind === 'volume' ? work.volumeId : input.workId)
					const normalizedSteps: WorkflowStep[] = input.steps.map((s) => ({
						stepId: s.stepId,
						role: s.role,
						enabled: s.enabled,
						gate: s.gate,
						...(s.maxRetries !== undefined ? { maxRetries: s.maxRetries } : {}),
						options: {
							...(s.maxReviewRounds !== undefined
								? { maxReviewRounds: s.maxReviewRounds }
								: {}),
							...(s.batchingMode !== undefined
								? { batchingMode: s.batchingMode }
								: {}),
						},
					}))
					project.store.upsertWorkflowPlan({
						workId: input.workId,
						scopeKind: input.scopeKind,
						scopeId,
						steps: normalizedSteps,
						updatedBy: 'user',
					})
					const chapterId = input.scopeKind === 'chapter' ? scopeId : undefined
					const chapter = chapterId
						? project.store.getChapter(input.workId, chapterId)
						: undefined
					const plan = evaluateWorkflowPlan(project, {
						workId: input.workId,
						volumeId: work.volumeId,
						...(chapterId ? { chapterId } : {}),
						...(chapter ? { chapterSeq: chapter.seq } : {}),
					})
					return toWorkflowPlanDto(
						project,
						input.workId,
						work.volumeId,
						plan,
						chapterId,
					)
				}),
			)

			registry.register('workflow.applyPreset', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const scopeKind = input.scopeKind ?? 'work'
					const scopeId =
						input.scopeId ??
						(scopeKind === 'volume' ? work.volumeId : input.workId)
					applyWorkflowPreset(project, input.workId, input.preset, {
						scopeKind,
						scopeId,
						updatedBy: 'user',
						...(input.batchingMode ? { batchingMode: input.batchingMode } : {}),
					})
					const chapterId = scopeKind === 'chapter' ? scopeId : undefined
					const plan = evaluateWorkflowPlan(project, {
						workId: input.workId,
						volumeId: work.volumeId,
						...(chapterId ? { chapterId } : {}),
					})
					return toWorkflowPlanDto(
						project,
						input.workId,
						work.volumeId,
						plan,
						chapterId,
					)
				}),
			)

			registry.register('workflow.chapter.retry', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const chapter = project.store.getChapter(
						input.workId,
						input.chapterId,
					)
					if (!chapter) {
						throw new DomainProjectError(
							'not_found',
							`找不到${chapterDisplayLabel(project, input.workId, input.chapterId)}`,
							input.chapterId,
						)
					}
					const updated = project.store.updateChapterStatus(
						input.workId,
						input.chapterId,
						'pending',
						{ published: false, bumpRevision: true },
					)
					let queued = false
					if (input.startProduction !== false) {
						const scheduler = ctx.ensureScheduler(input.workId, project)
						scheduler.enqueueWork(input.workId, { autoStart: true })
						queued = true
					}
					return {
						workId: input.workId,
						chapterId: input.chapterId,
						status: updated.status,
						queued,
					}
				}),
			)

			registry.register('workflow.chapter.chain', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const chapter = project.store.getChapter(
						input.workId,
						input.chapterId,
					)
					if (!chapter) {
						throw new DomainProjectError(
							'not_found',
							`找不到${chapterDisplayLabel(project, input.workId, input.chapterId)}`,
							input.chapterId,
						)
					}
					const writerSession = project.store.findSessionByAnchor(
						input.workId,
						'writer',
						'chapter',
						input.chapterId,
					)
					const reviewerSession = project.store.findSessionByAnchor(
						input.workId,
						'reviewer',
						'chapter',
						input.chapterId,
					)
					const directorSession = project.store.findSessionByAnchor(
						input.workId,
						'director',
						'chapter',
						input.chapterId,
					)
					const chapterAssets = project.store
						.listAssets(input.workId)
						.filter((asset) => {
							const meta = asset.metadata
							if (meta.chapterId === input.chapterId) return true
							return asset.assetId.includes(input.chapterId)
						})
					const assetEntries = chapterAssets.map((asset) => {
						const anchorKind: AnchorKind =
							asset.kind === 'character' || asset.kind === 'expression'
								? 'character'
								: asset.kind === 'location' || asset.kind === 'variant'
									? 'location'
									: asset.kind === 'cg'
										? 'cg'
										: 'style'
						const anchorId =
							anchorKind === 'character' || anchorKind === 'location'
								? (asset.assetId.split('/')[0] ?? asset.assetId)
								: asset.assetId
						const painter = project.store.findSessionByAnchor(
							input.workId,
							'painter',
							anchorKind,
							anchorId,
						)
						const supervisor = project.store.findSessionByAnchor(
							input.workId,
							'art_supervisor',
							anchorKind,
							anchorId,
						)
						return {
							assetId: asset.assetId,
							kind: asset.kind,
							status: asset.status,
							painter: painter ? toSessionSummaryDto(project, painter) : null,
							artSupervisor: supervisor
								? toSessionSummaryDto(project, supervisor)
								: null,
						}
					})
					return {
						workId: input.workId,
						chapterId: input.chapterId,
						writer: writerSession
							? toSessionSummaryDto(project, writerSession)
							: null,
						reviewer: reviewerSession
							? toSessionSummaryDto(project, reviewerSession)
							: null,
						director: directorSession
							? toSessionSummaryDto(project, directorSession)
							: null,
						assets: assetEntries,
					}
				}),
			)
		},
	}
