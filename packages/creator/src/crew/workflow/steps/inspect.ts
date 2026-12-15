import type { ImageContent } from '@earendil-works/pi-ai'
import { sanitizeUserFacingError } from '../../../agent-runtime'
import {
	assetCardLabel,
	listAssetCandidates,
	primaryStyle,
} from '../../../domain/assets'
import { ExecutionStore } from '../../../domain/execution'
import type {
	AssetPoolInspectInput,
	AssetPoolInspectVerdict,
} from '../asset-pool'
import {
	type EffectiveWorkflowPlan,
	evaluateChapterPlan,
	isStepEnabled,
} from '../plan'
import type { WorkRunOutcome } from '../queue'
import { isAbortError } from '../recovery'
import {
	checkStepGate,
	computeWorkflowStepHash,
	defaultSessionTitle,
	emitStepResult,
	extractTextFromAssistantMessage,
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

export async function defaultInspectAsset(
	ctx: StepExecutionContext,
	workId: string,
	volumeId: string,
	input: AssetPoolInspectInput,
): Promise<AssetPoolInspectVerdict> {
	const { project, runtime } = ctx
	if (input.signal?.aborted) {
		return { approved: false, feedback: '美术验收已取消。' }
	}

	let imageBlock: ImageContent | undefined
	try {
		if (await project.exists(input.filePath)) {
			const bytes = await project.readFile(input.filePath)
			imageBlock = {
				type: 'image',
				data: bytes.toString('base64'),
				mimeType: input.filePath.endsWith('.png') ? 'image/png' : 'image/webp',
			}
		}
	} catch {
		imageBlock = undefined
	}

	const executions = new ExecutionStore(project)
	const priorInterruptedTurn = executions.interruptedTurn(
		input.supervisorSession.sessionId,
	)
	const turnNeedsReconciliation = () => {
		const current = executions.interruptedTurn(
			input.supervisorSession.sessionId,
		)
		return current !== undefined && current !== priorInterruptedTurn
	}
	const sinceSeq = getLatestEntrySeq(project, input.supervisorSession.sessionId)
	const promptText = [
		`请验收资产「${input.task.assetId}」的候选版本「${input.versionId}」（第 ${input.attempt}/${input.maxAttempts} 次验收）。`,
		input.task.promptSummary
			? `预期画面说明：${input.task.promptSummary}`
			: undefined,
		'请对照设定集与候选图像，调用 art_inspect 提交验收结论：',
		'- 符合要求则 verdict 设为 pass；',
		'- 存在偏差需重绘则 verdict 设为 reject，并将 retriesExhausted 设为 false（由调度池统一控制重试与占位回退）；',
		'- 如需内容降敏调整则 verdict 设为 desensitize_proposal。',
	]
		.filter(Boolean)
		.join('\n')

	try {
		const result = await ctx.runRoleTurn({
			project,
			runtime,
			workId,
			volumeId,
			session: input.supervisorSession,
			prompt: {
				text: promptText,
				displaySummary: `验收美术资产「${assetCardLabel(input.task.assetId)}」候选版本`,
				...(imageBlock ? { images: [imageBlock] } : {}),
			},
			chapterId: input.task.chapterId,
			signal: input.signal,
		})

		if (input.signal?.aborted) {
			return { approved: false, feedback: '美术验收已取消。' }
		}

		const newEntries = project.store
			.listSessionEntries(input.supervisorSession.sessionId)
			.filter((entry) => entry.seq > sinceSeq)

		for (let i = newEntries.length - 1; i >= 0; i--) {
			const entry = newEntries[i]
			if (entry.kind !== 'tool' || !isPlainRecord(entry.content.message)) {
				continue
			}
			const rawMsg = entry.content.message
			if (
				rawMsg.role !== 'toolResult' ||
				rawMsg.toolName !== 'art_inspect' ||
				rawMsg.isError === true ||
				!isPlainRecord(rawMsg.details)
			) {
				continue
			}
			const details = rawMsg.details
			if (details.assetId !== input.task.assetId) {
				continue
			}
			const feedback =
				typeof details.feedback === 'string' &&
				details.feedback.trim().length > 0
					? details.feedback
					: '视觉验收已给出结论。'
			if (details.verdict === 'pass') {
				return { approved: true, feedback }
			}
			if (details.verdict === 'desensitize_proposal') {
				return {
					approved: false,
					feedback,
					contentPolicyRevisionRequired: true,
				}
			}
			return { approved: false, feedback }
		}

		if (turnNeedsReconciliation()) {
			return {
				approved: false,
				requestUncertain: true,
				feedback: '美术验收请求结果尚未核实。',
			}
		}
		const assistantText = extractTextFromAssistantMessage(
			result.lastAssistantMessage,
		)
		return {
			approved: false,
			feedback:
				assistantText ||
				'美术总监未调用 art_inspect 提交结构化验收结论，需重新验收。',
		}
	} catch (error) {
		if (isAbortError(error, input.signal)) {
			return { approved: false, feedback: '美术验收已取消。' }
		}
		if (turnNeedsReconciliation()) {
			return {
				approved: false,
				requestUncertain: true,
				feedback: '美术验收请求结果尚未核实。',
			}
		}
		return {
			approved: false,
			feedback: sanitizeUserFacingError(
				error,
				'美术验收过程发生异常，请调整后重试。',
			),
		}
	}
}

export async function runStyleVisualInspection(
	ctx: StepExecutionContext,
	input: {
		workId: string
		volumeId: string
		workTitle: string
		plan: EffectiveWorkflowPlan
		painterSessionId: string
		painterInputHash: string
		signal?: AbortSignal
	},
): Promise<WorkRunOutcome | undefined> {
	const {
		workId,
		volumeId,
		workTitle,
		plan,
		painterSessionId,
		painterInputHash,
		signal,
	} = input
	const supervisorSession = findOrCreateAnchoredSession(ctx.project, {
		workId,
		role: 'art_supervisor',
		anchorKind: 'style',
		anchorId: workId,
		origin: 'pipeline',
		title: defaultSessionTitle('art_supervisor', 'style'),
		linkedSessionId: painterSessionId,
	})
	const inspectHash = await computeWorkflowStepHash(ctx, {
		stepId: 'first_chapter_visual:inspect',
		workId,
		volumeId,
		role: 'art_supervisor',
		plan,
		extra: { painterInputHash },
	})
	signal?.throwIfAborted()
	ctx.emit({
		type: 'step_started',
		workId,
		stepId: 'first_chapter_visual',
		role: 'art_supervisor',
		sessionId: supervisorSession.sessionId,
		origin: supervisorSession.origin,
	})
	const styleAsset = primaryStyle(ctx.project, workId)
	const styleCandidate = styleAsset
		? listAssetCandidates(ctx.project, workId, styleAsset.assetId)
				.filter((candidate) => candidate.state === 'pending')
				.at(-1)
		: undefined
	let imageBlock: ImageContent | undefined
	if (styleCandidate?.filePath) {
		try {
			if (await ctx.project.exists(styleCandidate.filePath)) {
				const bytes = await ctx.project.readFile(styleCandidate.filePath)
				imageBlock = {
					type: 'image',
					data: bytes.toString('base64'),
					mimeType: styleCandidate.filePath.endsWith('.png')
						? 'image/png'
						: 'image/webp',
				}
			}
		} catch {
			imageBlock = undefined
		}
	}
	const inspectResult = await ctx.runRoleTurn({
		project: ctx.project,
		runtime: ctx.runtime,
		workId,
		volumeId,
		session: supervisorSession,
		prompt: {
			text: `请验收作品「${workTitle}」的主视觉与首章视觉定调候选资产${styleAsset ? `（${styleAsset.assetId}）` : ''}，调用 assets_read 查看待核对候选版本，对照画风设定与候选图通过 art_inspect 提交验收结论。`,
			displaySummary: `验收「${workTitle}」主视觉与首章视觉定调候选资产`,
			...(imageBlock ? { images: [imageBlock] } : {}),
		},
		inputHash: inspectHash,
		signal,
	})
	signal?.throwIfAborted()
	emitStepResult(
		ctx,
		workId,
		'first_chapter_visual',
		'art_supervisor',
		supervisorSession.sessionId,
		undefined,
		inspectResult.reused,
	)
	if (signal?.aborted) {
		return { status: 'paused', detail: '首章视觉验收已中止。' }
	}
	return undefined
}

export const inspectStepExecutor: StepExecutor = {
	id: 'chapter_inspect',

	matches(stepId: string): boolean {
		return stepId === 'chapter_inspect'
	},

	async execute(
		ctx: StepExecutionContext,
		input: StepExecutionInput,
	): Promise<StepExecutionResult> {
		const { chapter, workId } = input
		if (!chapter) {
			return { ran: false, needsAttention: input.needsAttention }
		}

		if (input.paintStepRan === false) {
			return { ran: false, needsAttention: input.needsAttention }
		}

		const chapterPlan = evaluateChapterPlan(ctx.project, workId, chapter)
		if (
			input.paintStepRan === undefined &&
			!isStepEnabled(chapterPlan, 'chapter_paint')
		) {
			return { ran: false, needsAttention: input.needsAttention }
		}

		const inspectGate = checkStepGate(
			ctx,
			workId,
			chapterPlan,
			'chapter_inspect',
			`chapter_inspect:${chapter.chapterId}`,
			chapter,
		)
		return {
			...(inspectGate ? { haltOutcome: inspectGate } : {}),
			needsAttention: input.needsAttention,
			ran: true,
		}
	},
}
