import type { AgentToolResult } from '@earendil-works/pi-agent-core'
import { arr, int, num, obj, oneOf, opt, str } from '@earendil-works/pi-schema'
import {
	defineCrewTool,
	persistUiCard,
	sanitizeCardText,
	type UiCard,
	type UiCardField,
} from '../../agent-runtime'
import {
	type CrewRole,
	type DomainProject,
	DomainProjectError,
} from '../../domain/project'

export interface ReviewToolsContext {
	project: DomainProject
	workId: string
	volumeId: string
	sessionId: string
	role: CrewRole
}

export type ReviewIssueCategory =
	| 'fidelity'
	| 'continuity'
	| 'character_voice'
	| 'terminology'
	| 'pacing'
	| 'formatting'

export type ReviewIssueSeverity = 'critical' | 'major' | 'minor'

export interface ReviewIssue {
	category: ReviewIssueCategory
	severity: ReviewIssueSeverity
	sceneId?: string
	lineId?: string
	sourceParagraphId?: string
	description: string
	suggestion: string
}

export interface ReviewVerdictRecord {
	chapterId: string
	chapterTitle: string
	chapterRevision: number
	verdict: 'pass' | 'revise'
	fidelityScore?: number
	continuityScore?: number
	summary: string
	issues: ReviewIssue[]
	submittedAt: number
}

export interface ReviewRequiredFix {
	sceneId?: string
	lineId?: string
	sourceParagraphId?: string
	issue: string
	guidance: string
}

export interface ReviewSubmitDetails {
	ok: boolean
	chapterId: string
	record?: ReviewVerdictRecord
	persistedEntryId?: string
	errorMessage?: string
}

export interface ReviewReturnToWriterDetails {
	ok: boolean
	chapterId: string
	chapterTitle?: string
	chapterRevision?: number
	summary?: string
	requiredFixes?: ReviewRequiredFix[]
	syncEntryIds?: string[]
	errorMessage?: string
}

const CATEGORY_LABELS: Record<ReviewIssueCategory, string> = {
	fidelity: '忠实度',
	continuity: '连贯性',
	character_voice: '角色口吻',
	terminology: '术语译名',
	pacing: '节奏把控',
	formatting: '剧本格式',
}

const SEVERITY_LABELS: Record<ReviewIssueSeverity, string> = {
	critical: '严重',
	major: '主要',
	minor: '轻微',
}

function translateReviewError(error: unknown, fallback: string): string {
	if (error instanceof DomainProjectError) {
		switch (error.code) {
			case 'not_found':
				return '找不到指定的章节或会话记录，请确认编号后重试。'
			case 'invalid_document':
				return '审校内容格式不符合规范，请核对后重试。'
			default:
				return fallback
		}
	}
	if (error instanceof Error) {
		const msg = error.message.trim()
		if (
			msg.length > 0 &&
			!/\b(?:ENOENT|EACCES|EPERM|E_[A-Z0-9_]+)\b/.test(msg) &&
			!/^\s+at\s+\S+/m.test(msg) &&
			!msg.startsWith('{')
		) {
			return msg
		}
	}
	return fallback
}

function errorResult<TDetails extends { ok: false; errorMessage?: string }>(
	message: string,
	details: TDetails,
): AgentToolResult<TDetails> {
	return {
		isError: true,
		content: [{ type: 'text', text: message }],
		details,
	}
}

function errorCard(title: string, summary: string): UiCard {
	return {
		kind: 'review',
		status: 'error',
		title: sanitizeCardText(title),
		summary: sanitizeCardText(summary),
	}
}

function formatLocationTag(item: {
	sceneId?: string
	lineId?: string
	sourceParagraphId?: string
}): string {
	const parts = [
		item.sceneId ? `场景 ${item.sceneId}` : undefined,
		item.lineId ? `句 #${item.lineId.replace(/^#/, '')}` : undefined,
		item.sourceParagraphId ? `原文 ${item.sourceParagraphId}` : undefined,
	].filter(Boolean)
	return parts.length > 0 ? `[${parts.join(' / ')}] ` : ''
}

function buildReviewSubmitCard(record: ReviewVerdictRecord): UiCard {
	const criticalCount = record.issues.filter(
		(i) => i.severity === 'critical',
	).length
	const majorCount = record.issues.filter((i) => i.severity === 'major').length
	const minorCount = record.issues.filter((i) => i.severity === 'minor').length

	const badges: string[] = [record.verdict === 'pass' ? '审校通过' : '建议修改']
	if (criticalCount > 0) badges.push(`严重 ${criticalCount} 项`)
	if (majorCount > 0) badges.push(`主要 ${majorCount} 项`)
	if (minorCount > 0) badges.push(`轻微 ${minorCount} 项`)

	const fields: UiCardField[] = [
		{
			label: '审校章节',
			value: sanitizeCardText(
				`${record.chapterTitle}（v${record.chapterRevision}）`,
			),
		},
		{
			label: '问题统计',
			value: `共 ${record.issues.length} 项（严重 ${criticalCount} / 主要 ${majorCount} / 轻微 ${minorCount}）`,
		},
	]
	if (record.fidelityScore !== undefined) {
		fields.push({
			label: '忠实度评分',
			value: `${Math.round(record.fidelityScore)} / 100`,
		})
	}
	if (record.continuityScore !== undefined) {
		fields.push({
			label: '连贯性评分',
			value: `${Math.round(record.continuityScore)} / 100`,
		})
	}
	for (const [idx, issue] of record.issues.slice(0, 4).entries()) {
		const loc = formatLocationTag(issue)
		fields.push({
			label: `问题 ${idx + 1}（${CATEGORY_LABELS[issue.category]} · ${SEVERITY_LABELS[issue.severity]}）`,
			value: sanitizeCardText(
				`${loc}${issue.description}；建议：${issue.suggestion}`,
			),
		})
	}

	return {
		kind: 'review',
		status: record.verdict === 'pass' ? 'success' : 'warning',
		title: sanitizeCardText(
			`${record.chapterTitle}审校${record.verdict === 'pass' ? '通过' : '需修改'}`,
		),
		summary: sanitizeCardText(record.summary),
		fields,
		badges,
	}
}

export function createReviewTools(ctx: ReviewToolsContext) {
	const issueSchema = obj({
		category: oneOf([
			'fidelity',
			'continuity',
			'character_voice',
			'terminology',
			'pacing',
			'formatting',
		]),
		severity: oneOf(['critical', 'major', 'minor']),
		sceneId: opt(str({ minLength: 1 })),
		lineId: opt(str({ minLength: 1 })),
		sourceParagraphId: opt(str({ minLength: 1 })),
		description: str({ minLength: 1 }),
		suggestion: str({ minLength: 1 }),
	})

	const reviewSubmitParams = obj({
		chapterId: str({ minLength: 1 }),
		verdict: oneOf(['pass', 'revise']),
		fidelityScore: opt(num({ minimum: 0, maximum: 100 })),
		continuityScore: opt(num({ minimum: 0, maximum: 100 })),
		summary: str({ minLength: 1 }),
		issues: arr(issueSchema),
	})

	const reviewSubmitTool = defineCrewTool<
		typeof reviewSubmitParams,
		ReviewSubmitDetails
	>({
		name: 'review_submit',
		label: '提交章节审校结论',
		description:
			'提交对指定章节的忠实度与连贯性结构化审校结果并生成审校卡片（仅审校 reviewer 可用，绝不修改剧本文件或章节版本号）。',
		parameters: reviewSubmitParams,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, params) {
			if (ctx.role !== 'reviewer') {
				const msg =
					'仅审校（reviewer）可执行审校结论提交操作，当前角色无权执行。'
				return errorResult(msg, {
					ok: false,
					chapterId: params.chapterId,
					errorMessage: msg,
				})
			}

			try {
				const chapter = ctx.project.store.getChapter(
					ctx.workId,
					params.chapterId,
				)
				if (!chapter) {
					const msg = `找不到章节「${params.chapterId}」，无法提交审校结果。`
					return errorResult(msg, {
						ok: false,
						chapterId: params.chapterId,
						errorMessage: msg,
					})
				}

				const record: ReviewVerdictRecord = {
					chapterId: chapter.chapterId,
					chapterTitle: chapter.title,
					chapterRevision: chapter.revision,
					verdict: params.verdict,
					...(params.fidelityScore !== undefined
						? { fidelityScore: params.fidelityScore }
						: {}),
					...(params.continuityScore !== undefined
						? { continuityScore: params.continuityScore }
						: {}),
					summary: params.summary,
					issues: params.issues,
					submittedAt: Date.now(),
				}

				const card = buildReviewSubmitCard(record)
				let persistedEntryId: string | undefined
				if (ctx.project.store.getSession(ctx.sessionId)) {
					const entry = persistUiCard(ctx.project, ctx.sessionId, card, {
						actor: 'reviewer',
						focus: { kind: 'chapter', id: chapter.chapterId },
					})
					persistedEntryId = entry.entryId
				}

				const issueSummary =
					params.issues.length === 0
						? '未发现问题'
						: `共记录 ${params.issues.length} 项问题`
				const text = [
					`已提交章节「${chapter.title}」（${chapter.chapterId}，v${chapter.revision}）审校结论：${params.verdict === 'pass' ? '通过' : '需修改'}（${issueSummary}）。`,
					`总评：${params.summary}`,
					...params.issues.map(
						(item, idx) =>
							`${idx + 1}. [${CATEGORY_LABELS[item.category]}/${SEVERITY_LABELS[item.severity]}] ${formatLocationTag(item)}${item.description} -> 建议：${item.suggestion}`,
					),
				].join('\n')

				return {
					content: [{ type: 'text', text }],
					details: {
						ok: true,
						chapterId: chapter.chapterId,
						record,
						...(persistedEntryId ? { persistedEntryId } : {}),
					},
				}
			} catch (error) {
				const msg = translateReviewError(
					error,
					`提交章节「${params.chapterId}」审校结论失败，请重试。`,
				)
				return errorResult(msg, {
					ok: false,
					chapterId: params.chapterId,
					errorMessage: msg,
				})
			}
		},
		present(args, result, context) {
			if (context.status === 'running' && !result) {
				return {
					kind: 'review',
					status: 'running',
					title: '提交章节审校结论',
					summary: sanitizeCardText(
						`正在整理章节「${args.chapterId}」的审校结论…`,
					),
				}
			}
			const details = result?.details
			if (
				context.status === 'error' ||
				result?.isError ||
				!details?.ok ||
				!details.record
			) {
				return errorCard(
					'提交审校结论失败',
					details?.errorMessage ??
						`无法提交章节「${args.chapterId}」的审校结论。`,
				)
			}
			return buildReviewSubmitCard(details.record)
		},
	})

	const requiredFixSchema = obj({
		sceneId: opt(str({ minLength: 1 })),
		lineId: opt(str({ minLength: 1 })),
		sourceParagraphId: opt(str({ minLength: 1 })),
		issue: str({ minLength: 1 }),
		guidance: str({ minLength: 1 }),
	})

	const reviewReturnParams = obj({
		chapterId: str({ minLength: 1 }),
		summary: str({ minLength: 1 }),
		requiredFixes: arr(requiredFixSchema, { minItems: 1 }),
		chapterRevision: opt(int({ minimum: 0 })),
	})

	const reviewReturnToWriterTool = defineCrewTool<
		typeof reviewReturnParams,
		ReviewReturnToWriterDetails
	>({
		name: 'review_return_to_writer',
		label: '退回编剧修改',
		description:
			'向本章编剧会话与制片人发送结构化退回修改工单与同步通知（仅审校 reviewer 可用，至少包含 1 条具体修改意见，绝不直接修改剧本）。',
		parameters: reviewReturnParams,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, params) {
			if (ctx.role !== 'reviewer') {
				const msg =
					'仅审校（reviewer）可执行退回编剧修改操作，当前角色无权执行。'
				return errorResult(msg, {
					ok: false,
					chapterId: params.chapterId,
					errorMessage: msg,
				})
			}

			if (params.requiredFixes.length === 0) {
				const msg = '退回修改至少需要提供 1 条具体的修改意见。'
				return errorResult(msg, {
					ok: false,
					chapterId: params.chapterId,
					errorMessage: msg,
				})
			}

			try {
				const chapter = ctx.project.store.getChapter(
					ctx.workId,
					params.chapterId,
				)
				if (!chapter) {
					const msg = `找不到章节「${params.chapterId}」，无法发送退回修改通知。`
					return errorResult(msg, {
						ok: false,
						chapterId: params.chapterId,
						errorMessage: msg,
					})
				}

				const targetRevision = params.chapterRevision ?? chapter.revision
				const cleanSummary = sanitizeCardText(params.summary)
				const cleanFixes = params.requiredFixes.map((fix) => ({
					...fix,
					issue: sanitizeCardText(fix.issue),
					guidance: sanitizeCardText(fix.guidance),
				}))

				const instructionsText = [
					`审校已将章节「${chapter.title}」（v${targetRevision}）退回修改：${cleanSummary}`,
					...cleanFixes.map(
						(fix, idx) =>
							`${idx + 1}. ${formatLocationTag(fix)}问题：${fix.issue}；修改要求：${fix.guidance}`,
					),
				].join('\n')

				const syncEntries = ctx.project.store.emitSyncEntry({
					workId: ctx.workId,
					targetRole: 'writer',
					anchorKind: 'chapter',
					anchorId: chapter.chapterId,
					actor: 'reviewer',
					summary: {
						kind: 'review_return_to_writer',
						chapterId: chapter.chapterId,
						chapterTitle: chapter.title,
						chapterRevision: targetRevision,
						summary: cleanSummary,
						instructions: instructionsText,
						requiredFixes: cleanFixes,
					},
					focus: { kind: 'chapter', id: chapter.chapterId },
					alsoNotifyProducer: true,
				})

				return {
					content: [{ type: 'text', text: instructionsText }],
					details: {
						ok: true,
						chapterId: chapter.chapterId,
						chapterTitle: chapter.title,
						chapterRevision: targetRevision,
						summary: cleanSummary,
						requiredFixes: cleanFixes,
						syncEntryIds: syncEntries.map((entry) => entry.entryId),
					},
				}
			} catch (error) {
				const msg = translateReviewError(
					error,
					`向章节「${params.chapterId}」发送退回修改通知失败，请重试。`,
				)
				return errorResult(msg, {
					ok: false,
					chapterId: params.chapterId,
					errorMessage: msg,
				})
			}
		},
		present(args, result, context) {
			if (context.status === 'running' && !result) {
				return {
					kind: 'review',
					status: 'running',
					title: '退回编剧修改',
					summary: sanitizeCardText(
						`正在向章节「${args.chapterId}」编剧发送修改工单…`,
					),
				}
			}
			const details = result?.details
			if (context.status === 'error' || result?.isError || !details?.ok) {
				return errorCard(
					'退回编剧修改失败',
					details?.errorMessage ??
						`无法发送章节「${args.chapterId}」的退回修改通知。`,
				)
			}

			const fixes = details.requiredFixes ?? []
			const fields: UiCardField[] = [
				{
					label: '退回章节',
					value: sanitizeCardText(
						`${details.chapterTitle ?? args.chapterId}（v${details.chapterRevision ?? 1}）`,
					),
				},
				{
					label: '修改项数',
					value: `共 ${fixes.length} 条必改项（已同步通知编剧与制片人）`,
				},
			]
			for (const [idx, fix] of fixes.slice(0, 4).entries()) {
				fields.push({
					label: `修改要求 ${idx + 1}`,
					value: sanitizeCardText(
						`${formatLocationTag(fix)}${fix.issue}；要求：${fix.guidance}`,
					),
				})
			}

			return {
				kind: 'review',
				status: 'warning',
				title: sanitizeCardText(
					`${details.chapterTitle ?? args.chapterId}已退回编剧修改`,
				),
				summary: sanitizeCardText(details.summary ?? args.summary),
				fields,
				badges: ['退回修改', `共 ${fixes.length} 项修改意见`],
			}
		},
	})

	return [reviewSubmitTool, reviewReturnToWriterTool]
}
