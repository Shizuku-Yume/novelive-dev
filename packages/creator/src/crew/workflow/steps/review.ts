import { anchorDisplayLabel } from '../../../domain/assets'
import type { ChapterRecord, DomainProject } from '../../../domain/project'
import type {
	ReviewRequiredFix,
	ReviewReturnToWriterDetails,
	ReviewSubmitDetails,
} from '../../tools'
import { evaluateChapterPlan, getStepReviewCap, isStepEnabled } from '../plan'
import { canReusePipelineStep } from '../recovery'
import {
	checkStepGate,
	computeWorkflowStepHash,
	defaultSessionTitle,
	emitStepResult,
	findOrCreateAnchoredSession,
	getLatestEntrySeq,
	isPlainRecord,
} from './helpers'
import type {
	StepExecutionContext,
	StepExecutionInput,
	StepExecutionResult,
	StepExecutor,
} from './types'
import { runWriterRevision } from './write'

export interface ReviewRoundOutcome {
	verdict: 'pass' | 'revise'
	summary: string
	requiredFixes: ReviewRequiredFix[]
}

/** A status card or an assistant's “pass” isn't a signed review. Only
 * successful, chapter-bound tool receipts produced in this turn count. */
export function extractLatestReviewVerdict(
	project: DomainProject,
	reviewerSessionId: string,
	chapterId: string,
	sinceSeq: number,
): ReviewRoundOutcome | undefined {
	let outcome: ReviewRoundOutcome | undefined
	const entries = project.store.listSessionEntries(reviewerSessionId)
	for (const entry of entries) {
		if (entry.seq <= sinceSeq || entry.kind !== 'tool') continue
		const message = entry.content.message
		if (
			!isPlainRecord(message) ||
			message.role !== 'toolResult' ||
			message.isError === true ||
			!isPlainRecord(message.details) ||
			message.details.chapterId !== chapterId ||
			message.details.ok !== true
		)
			continue
		if (message.toolName === 'review_return_to_writer') {
			const details = message.details as unknown as ReviewReturnToWriterDetails
			outcome = {
				verdict: 'revise',
				summary: details.summary ?? '',
				requiredFixes: details.requiredFixes ?? [],
			}
		} else if (message.toolName === 'review_submit') {
			const { record } = message.details as unknown as ReviewSubmitDetails
			if (!record) continue
			const fixes: ReviewRequiredFix[] = record.issues.map((issue) => ({
				sceneId: issue.sceneId,
				lineId: issue.lineId,
				sourceParagraphId: issue.sourceParagraphId,
				issue: issue.description,
				guidance: issue.suggestion,
			}))
			outcome = {
				verdict: record.verdict,
				summary: record.summary,
				requiredFixes:
					record.verdict === 'revise' && outcome?.requiredFixes.length
						? outcome.requiredFixes
						: fixes,
			}
		}
	}
	return outcome
}

export function formatReviewRevisionPrompt(
	chapter: ChapterRecord,
	outcome: ReviewRoundOutcome,
): string {
	const fixLines = outcome.requiredFixes.map((fix, idx) => {
		const loc = [
			fix.sceneId ? `场景 ${fix.sceneId}` : undefined,
			fix.lineId ? `句 #${fix.lineId}` : undefined,
			fix.sourceParagraphId ? `原文 ${fix.sourceParagraphId}` : undefined,
		]
			.filter(Boolean)
			.join(' / ')
		return `${idx + 1}. ${loc ? `[${loc}] ` : ''}${fix.issue} -> 修改要求：${fix.guidance}`
	})
	return [
		`审校编辑对章节「${chapter.title}」（${chapter.chapterId}）提出了修改意见，请根据以下要求修改本章节剧本（直接输出修正后的完整 .nvs 剧本正文，本轮不开放工具）：`,
		outcome.summary ? `总评：${outcome.summary}` : '',
		...fixLines,
	]
		.filter(Boolean)
		.join('\n')
}

export const reviewStepExecutor: StepExecutor = {
	id: 'chapter_review',

	matches(stepId: string): boolean {
		return stepId === 'chapter_review'
	},

	async execute(
		ctx: StepExecutionContext,
		input: StepExecutionInput,
	): Promise<StepExecutionResult> {
		const { chapter, workId, signal } = input
		if (!chapter) {
			return { ran: false }
		}

		let chapterPlan = evaluateChapterPlan(ctx.project, workId, chapter)
		if (!isStepEnabled(chapterPlan, 'chapter_review')) {
			return { ran: false }
		}

		const maxReviewRounds = Math.max(
			1,
			getStepReviewCap(chapterPlan, 'chapter_review'),
		)
		const chapterAnchorLabel = await anchorDisplayLabel(
			ctx.project,
			workId,
			'chapter',
			chapter.chapterId,
		)
		signal?.throwIfAborted()

		const writerSession =
			input.writerSession ??
			findOrCreateAnchoredSession(ctx.project, {
				workId,
				role: 'writer',
				anchorKind: 'chapter',
				anchorId: chapter.chapterId,
				origin: 'pipeline',
				title: defaultSessionTitle('writer', 'chapter', chapterAnchorLabel),
			})

		const reviewerSession = findOrCreateAnchoredSession(ctx.project, {
			workId,
			role: 'reviewer',
			anchorKind: 'chapter',
			anchorId: chapter.chapterId,
			origin: 'pipeline',
			title: defaultSessionTitle('reviewer', 'chapter', chapterAnchorLabel),
			linkedSessionId: writerSession.sessionId,
		})

		for (let round = 1; round <= maxReviewRounds; round++) {
			if (signal?.aborted) {
				return {
					haltOutcome: { status: 'paused', detail: '章节审校步骤已中止。' },
					ran: true,
					session: reviewerSession,
				}
			}

			chapterPlan = evaluateChapterPlan(ctx.project, workId, chapter)
			if (!isStepEnabled(chapterPlan, 'chapter_review')) {
				break
			}

			const reviewHash = await computeWorkflowStepHash(ctx, {
				stepId: 'chapter_review',
				workId,
				volumeId: chapter.volumeId,
				chapterId: chapter.chapterId,
				role: 'reviewer',
				plan: chapterPlan,
			})
			signal?.throwIfAborted()

			const willReuse = canReusePipelineStep(
				ctx.project,
				reviewerSession,
				reviewHash,
			)
			if (!willReuse && chapter.status !== 'published') {
				ctx.project.store.updateChapterStatus(
					workId,
					chapter.chapterId,
					'reviewing',
				)
			}

			const sinceSeq = getLatestEntrySeq(ctx.project, reviewerSession.sessionId)
			ctx.emit({
				type: 'step_started',
				workId,
				stepId: 'chapter_review',
				role: 'reviewer',
				sessionId: reviewerSession.sessionId,
				chapterId: chapter.chapterId,
				origin: reviewerSession.origin,
			})

			const reviewResult = await ctx.runRoleTurn({
				project: ctx.project,
				runtime: ctx.runtime,
				workId,
				volumeId: chapter.volumeId,
				session: reviewerSession,
				prompt: {
					text: `请审校章节「${chapter.title}」（${chapter.chapterId}，第 ${round}/${maxReviewRounds} 轮审校）：先调用 source_read 与 script_read_chapter 对照原文与剧本，核对${chapterPlan.stepMap.chapter_review.options?.fidelityReview === false ? '' : '忠实度、'}${chapterPlan.stepMap.chapter_review.options?.styleReview === true ? '文风、' : ''}连贯性、术语与剧本格式，然后调用 review_submit 提交结论；如需编剧修改，请同时调用 review_return_to_writer 说明具体修改项。`,
					displaySummary: `审校第 ${chapter.seq} 章「${chapter.title}」剧本（第 ${round} 轮）`,
				},
				chapterId: chapter.chapterId,
				inputHash: reviewHash,
				signal,
			})
			signal?.throwIfAborted()

			if (signal?.aborted) {
				return {
					haltOutcome: { status: 'paused', detail: '章节审校步骤已中止。' },
					ran: true,
					session: reviewerSession,
				}
			}

			const outcome = extractLatestReviewVerdict(
				ctx.project,
				reviewerSession.sessionId,
				chapter.chapterId,
				reviewResult.reused ? 0 : sinceSeq,
			)
			if (outcome?.verdict === 'pass') {
				emitStepResult(
					ctx,
					workId,
					'chapter_review',
					'reviewer',
					reviewerSession.sessionId,
					chapter.chapterId,
					reviewResult.reused,
				)
				break
			}
			if (
				!outcome ||
				round >= maxReviewRounds ||
				!isStepEnabled(chapterPlan, 'chapter_write')
			) {
				const detail = !outcome
					? '未收到本轮审稿结论，请核对审稿记录。'
					: !isStepEnabled(chapterPlan, 'chapter_write')
						? '审稿要求返修，但本章编剧步骤已关闭。'
						: '本章审稿仍需返修，已达所设总轮数。'
				ctx.project.store.updateChapterStatus(
					workId,
					chapter.chapterId,
					'needs_attention',
				)
				ctx.project.store.updateWorkStatus(workId, 'needs_attention')
				ctx.emit({ type: 'work_needs_attention', workId, detail })
				return {
					haltOutcome: { status: 'needs_attention', detail },
					needsAttention: true,
					ran: true,
					session: reviewerSession,
				}
			}
			const revisionPrompt = formatReviewRevisionPrompt(chapter, outcome)
			await runWriterRevision(ctx, {
				workId,
				chapter,
				writerSession,
				revisionPrompt,
				signal,
			})
		}

		chapterPlan = evaluateChapterPlan(ctx.project, workId, chapter)
		const reviewGate = checkStepGate(
			ctx,
			workId,
			chapterPlan,
			'chapter_review',
			`chapter_review:${chapter.chapterId}`,
			chapter,
		)
		return {
			...(reviewGate ? { haltOutcome: reviewGate } : {}),
			ran: true,
			session: reviewerSession,
		}
	},
}
