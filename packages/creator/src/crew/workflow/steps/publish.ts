import { adaptationChapters } from '../../../domain/outline'
import type { ChapterRecord } from '../../../domain/project'
import { evaluateChapterPlan, isStepEnabled } from '../plan'
import { currentCompletion } from '../plan/review'
import { checkStepGate, collectPendingChapterAssets } from './helpers'
import type {
	StepExecutionContext,
	StepExecutionInput,
	StepExecutionResult,
	StepExecutor,
} from './types'

export async function isChapterAlreadyPublishedAndSettled(
	ctx: StepExecutionContext,
	workId: string,
	chapter: ChapterRecord,
): Promise<boolean> {
	const { project, options } = ctx
	const currentChapter =
		project.store.getChapter(workId, chapter.chapterId) ?? chapter
	if (!(currentChapter.published && currentChapter.status === 'published')) {
		return false
	}
	const chapterPlan = evaluateChapterPlan(project, workId, currentChapter)
	if (
		chapterPlan.stepMap.ch1_playtest.enabled &&
		chapterPlan.stepMap.ch1_playtest.gate === 'manual' &&
		adaptationChapters(project, workId)[0]?.chapterId ===
			currentChapter.chapterId &&
		!currentCompletion(
			project,
			workId,
			'ch1_playtest',
			currentChapter.chapterId,
		)
	) {
		return false
	}
	const inspectEnabled = isStepEnabled(chapterPlan, 'chapter_inspect')
	const pendingAssets = options.collectChapterAssets
		? await options.collectChapterAssets({
				project,
				workId,
				volumeId: currentChapter.volumeId,
				chapter: currentChapter,
				plan: chapterPlan,
			})
		: collectPendingChapterAssets(
				project,
				workId,
				currentChapter,
				!inspectEnabled,
			)
	return pendingAssets.length === 0
}

export const publishStepExecutor: StepExecutor = {
	id: 'chapter_publish',

	matches(stepId: string): boolean {
		return stepId === 'chapter_publish'
	},

	async execute(
		ctx: StepExecutionContext,
		input: StepExecutionInput,
	): Promise<StepExecutionResult> {
		const { chapter, workId, signal } = input
		const chapterNeedsAttention = Boolean(input.needsAttention)
		if (!chapter) {
			return { ran: false, needsAttention: chapterNeedsAttention }
		}

		if (signal?.aborted) {
			return {
				haltOutcome: {
					status: 'paused',
					detail: '制作流程已中止，未发布章节。',
				},
				needsAttention: chapterNeedsAttention,
				ran: true,
			}
		}

		if (chapterNeedsAttention) {
			ctx.project.store.updateChapterStatus(
				workId,
				chapter.chapterId,
				'needs_attention',
				{ published: false },
			)
		} else {
			const latestChapter = ctx.project.store.getChapter(
				workId,
				chapter.chapterId,
			)
			if (!(latestChapter?.published && latestChapter.status === 'published')) {
				ctx.project.store.upsertChapter({
					workId,
					chapterId: chapter.chapterId,
					volumeId: chapter.volumeId,
					title: chapter.title,
					seq: chapter.seq,
					status: 'published',
					published: true,
				})
				ctx.emit({
					type: 'chapter_published',
					workId,
					chapterId: chapter.chapterId,
					seq: chapter.seq,
				})
			}
		}

		const plan = evaluateChapterPlan(ctx.project, workId, chapter)
		if (
			!chapterNeedsAttention &&
			plan.stepMap.chapter_publish?.enabled &&
			plan.stepMap.chapter_publish.pauseAfter
		) {
			const haltOutcome = checkStepGate(
				ctx,
				workId,
				plan,
				'chapter_publish',
				`chapter_publish:${chapter.chapterId}`,
				chapter,
			)
			if (haltOutcome) return { haltOutcome, needsAttention: false, ran: true }
		}
		return {
			needsAttention: chapterNeedsAttention,
			ran: true,
		}
	},
}
