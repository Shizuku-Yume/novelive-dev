import type { AgentMessage } from '@earendil-works/pi-agent-core'
import type { UiCard } from '../../../agent-runtime'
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

export function extractLatestReviewVerdict(
	project: DomainProject,
	reviewerSessionId: string,
	messages: readonly AgentMessage[],
	sinceSeq: number,
): ReviewRoundOutcome {
	let verdict: 'pass' | 'revise' = 'pass'
	let summary = ''
	const requiredFixes: ReviewRequiredFix[] = []

	// First inspect new session entries persisted since this turn began
	const newEntries = project.store
		.listSessionEntries(reviewerSessionId)
		.filter((entry) => entry.seq > sinceSeq)

	for (const entry of newEntries) {
		if (entry.kind === 'tool' && isPlainRecord(entry.content.message)) {
			const rawMsg = entry.content.message
			if (
				rawMsg.role === 'toolResult' &&
				rawMsg.isError !== true &&
				isPlainRecord(rawMsg.details)
			) {
				if (rawMsg.toolName === 'review_return_to_writer') {
					const details =
						rawMsg.details as unknown as ReviewReturnToWriterDetails
					if (details.ok) {
						verdict = 'revise'
						summary = details.summary ?? summary
						if (Array.isArray(details.requiredFixes)) {
							requiredFixes.splice(
								0,
								requiredFixes.length,
								...details.requiredFixes,
							)
						}
					}
				} else if (rawMsg.toolName === 'review_submit') {
					const details = rawMsg.details as unknown as ReviewSubmitDetails
					if (details.ok && details.record) {
						verdict = details.record.verdict
						summary = details.record.summary
						if (
							details.record.verdict === 'revise' &&
							requiredFixes.length === 0
						) {
							for (const issue of details.record.issues) {
								requiredFixes.push({
									...(issue.sceneId ? { sceneId: issue.sceneId } : {}),
									...(issue.lineId ? { lineId: issue.lineId } : {}),
									...(issue.sourceParagraphId
										? { sourceParagraphId: issue.sourceParagraphId }
										: {}),
									issue: issue.description,
									guidance: issue.suggestion,
								})
							}
						}
					}
				}
			}
		} else if (entry.kind === 'card' && isPlainRecord(entry.content.card)) {
			const card = entry.content.card as unknown as UiCard
			if (card.kind === 'review') {
				const badges = card.badges ?? []
				if (
					badges.some(
						(b) => b.includes('退回修改') || b.includes('建议修改'),
					) ||
					card.status === 'warning'
				) {
					verdict = 'revise'
					if (!summary) {
						summary = card.summary
					}
				} else if (
					badges.some((b) => b.includes('审校通过')) ||
					card.status === 'success'
				) {
					verdict = 'pass'
					if (!summary) {
						summary = card.summary
					}
				}
			}
		}
	}

	// Also scan in-memory returned toolResult messages if needed
	if (newEntries.length === 0) {
		for (const msg of messages) {
			if (msg.role !== 'toolResult' || msg.isError) continue
			if (!isPlainRecord(msg.details)) continue
			if (msg.toolName === 'review_return_to_writer') {
				const details = msg.details as unknown as ReviewReturnToWriterDetails
				if (details.ok) {
					verdict = 'revise'
					summary = details.summary ?? summary
					if (Array.isArray(details.requiredFixes)) {
						requiredFixes.splice(
							0,
							requiredFixes.length,
							...details.requiredFixes,
						)
					}
				}
			} else if (msg.toolName === 'review_submit') {
				const details = msg.details as unknown as ReviewSubmitDetails
				if (details.ok && details.record) {
					verdict = details.record.verdict
					summary = details.record.summary
				}
			}
		}
	}

	return { verdict, summary, requiredFixes }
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
		`审校编辑对章节「${chapter.title}」（${chapter.chapterId}）提出了修改意见，请根据以下要求修改本章节剧本（可调用 edit_scene 局部修改或直接输出修正后的完整 .nvs 剧本正文）：`,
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
					text: `请审校章节「${chapter.title}」（${chapter.chapterId}，第 ${round}/${maxReviewRounds} 轮审校）：先调用 source_read 与 script_read_chapter 对照原文与剧本，核对忠实度、连贯性、术语与剧本格式，然后调用 review_submit 提交结论；如需编剧修改，请同时调用 review_return_to_writer 说明具体修改项。`,
					displaySummary: `审校第 ${chapter.seq} 章「${chapter.title}」剧本（第 ${round} 轮）`,
				},
				chapterId: chapter.chapterId,
				inputHash: reviewHash,
				signal,
			})
			signal?.throwIfAborted()

			emitStepResult(
				ctx,
				workId,
				'chapter_review',
				'reviewer',
				reviewerSession.sessionId,
				chapter.chapterId,
				reviewResult.reused,
			)

			if (signal?.aborted) {
				return {
					haltOutcome: { status: 'paused', detail: '章节审校步骤已中止。' },
					ran: true,
					session: reviewerSession,
				}
			}

			if (reviewResult.reused) {
				break
			}

			const outcome = extractLatestReviewVerdict(
				ctx.project,
				reviewerSession.sessionId,
				reviewResult.messages,
				sinceSeq,
			)

			if (outcome.verdict !== 'revise' || round >= maxReviewRounds) {
				break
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
