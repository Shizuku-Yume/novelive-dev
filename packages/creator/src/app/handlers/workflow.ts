import { projectFiles } from '@novelive/format/model'
import {
	applyWorkflowPreset,
	evaluateWorkflowPlan,
	retireChangedReviews,
} from '../../crew'
import {
	chapterDisplayLabel,
	type DomainProject,
	DomainProjectError,
	type WorkflowStep,
} from '../../domain'
import { chapterAssetIds } from '../../domain/board'
import { intent, productionDemand } from '../../domain/execution'
import { adaptationChapters } from '../../domain/outline'
import { resolveAssetAnchor } from '../../domain/sessions'
import { readProjectedSteps } from './board'
import { toSessionSummaryDto, toWorkflowPlanDto } from './dto'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'

function refreshReview(
	ctx: CrewHandlerContext,
	project: DomainProject,
	workId: string,
) {
	if (!retireChangedReviews(project, workId)) return
	const saved = intent(project, workId)
	if (saved.productionRequested) {
		const scheduler = ctx.ensureScheduler(workId, project)
		scheduler.queue.enqueue(workId, {
			front: true,
			autoStart: Boolean(ctx.deps.resolveModel),
		})
	}
}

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
							...(s.pauseAfter !== undefined
								? { pauseAfter: s.pauseAfter }
								: {}),
							...(s.pauseNote !== undefined ? { pauseNote: s.pauseNote } : {}),
							...(s.confirmIllustrations !== undefined
								? { confirmIllustrations: s.confirmIllustrations }
								: {}),
							...(s.confirmCharacters !== undefined
								? { confirmCharacters: s.confirmCharacters }
								: {}),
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
					refreshReview(ctx, project, input.workId)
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
					refreshReview(ctx, project, input.workId)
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
					if (
						!adaptationChapters(project, input.workId).some(
							(c) => c.chapterId === input.chapterId,
						)
					)
						throw new DomainProjectError(
							'conflict',
							'只作参考的章节不参与制作。',
						)
					const updated = project.store.updateChapterStatus(
						input.workId,
						input.chapterId,
						'pending',
						{ published: false, bumpRevision: true },
					)
					let queued = false
					if (input.startProduction !== false) {
						const scheduler = ctx.ensureScheduler(input.workId, project)
						const saved = intent(project, input.workId)
						scheduler.enqueueWork(input.workId, {
							autoStart: Boolean(ctx.deps.resolveModel),
							demand: {
								...productionDemand(input.workId, input.chapterId),
								kind: 'repair',
								targetId: input.chapterId,
								inputRef: {
									chapterId: input.chapterId,
									inputChapterRevision: updated.revision,
									upstreamResultRefs: [],
								},
							},
						})
						queued = !saved.manualStop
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
					const chapterAssets = chapterAssetIds(
						project,
						input.workId,
						input.chapterId,
					).flatMap((id) => {
						const asset = project.store.getAsset(input.workId, id)
						return asset ? [asset] : []
					})
					const steps = readProjectedSteps(project, chapter)
					const doc = await project.readOptional(projectFiles.chapter(chapter))
					const scenes = (doc?.sceneIds ?? []).map((sceneId) => ({
						sceneId,
						assetIds: project.database
							.prepare(
								'SELECT DISTINCT asset_id FROM chapter_asset_ref WHERE work_id=? AND chapter_id=? AND scene_id=? ORDER BY asset_id',
							)
							.all(input.workId, input.chapterId, sceneId)
							.map((row) => String(row.asset_id)),
					}))
					const assetEntries = chapterAssets.map((asset) => {
						const { anchorKind, anchorId } = resolveAssetAnchor(
							input.workId,
							asset,
						)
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
						steps,
						scenes,
						resumeRefs: steps.flatMap((s) =>
							s.resumeRef ? [s.resumeRef] : [],
						),
					}
				}),
			)
		},
	}
