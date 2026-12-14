import type { AgentMessage, FinishTurn } from '@earendil-works/pi-agent-core'
import { type ChapterRef, projectFiles } from '@novelive/format/model'
import {
	anchorDisplayLabel,
	resolveInheritedAssetRegistry,
} from '../../../domain/assets'
import { resolveInheritedBible } from '../../../domain/bible'
import type { ChapterRecord, SessionRecord } from '../../../domain/project'
import { readChapterScripts } from '../../../domain/script'
import {
	buildWriterDraftContext,
	createWriterChapterDraftHook,
} from '../../roles'
import type { WriterReplacementRule } from '../../tools'
import { evaluateChapterPlan, isStepEnabled } from '../plan'
import { canReusePipelineStep } from '../recovery'
import {
	checkStepGate,
	computeWorkflowStepHash,
	defaultSessionTitle,
	emitStepResult,
	findOrCreateAnchoredSession,
} from './helpers'
import type {
	StepExecutionContext,
	StepExecutionInput,
	StepExecutionResult,
	StepExecutor,
} from './types'

export interface PreparedWriterExecution {
	systemAddendum?: string
	userPrompt: string
	finishTurn: FinishTurn
	wasDelivered: () => boolean
}

export async function prepareWriterExecution(
	ctx: StepExecutionContext,
	workId: string,
	chapter: ChapterRecord,
	writerSession: SessionRecord,
): Promise<PreparedWriterExecution> {
	const { project, runtime, options } = ctx
	const ref: ChapterRef = {
		workId,
		volumeId: chapter.volumeId,
		chapterId: chapter.chapterId,
	}

	const baseCtx = options.toolContextFactory
		? await options.toolContextFactory({
				project,
				workId,
				volumeId: chapter.volumeId,
				role: 'writer',
				sessionId: writerSession.sessionId,
			})
		: { project, workId, volumeId: chapter.volumeId }

	let writerStyle: string | undefined
	let writerConstraints: string | undefined
	let replacements: WriterReplacementRule[] | undefined
	if (baseCtx.writerConfigStore) {
		try {
			const cfg = await baseCtx.writerConfigStore.read()
			writerStyle = cfg.style
			writerConstraints = cfg.constraints
			replacements = cfg.replacements
		} catch {
			// Ignore unreadable writer config and proceed with defaults
		}
	}

	let systemAddendum: string | undefined
	let userPrompt = `请创作章节「${chapter.title}」（${chapter.chapterId}）的视觉小说剧本（.nvs 格式）。请结合设定集与前情提要，直接以纯文本输出完整可解析的 .nvs 剧本内容（以 scene <标题> 开头）。`

	const chapterTextPath = projectFiles.chapterText(chapter.chapterId)
	if (await project.exists(chapterTextPath)) {
		try {
			const draftCtx = await buildWriterDraftContext(project, {
				workId,
				volumeId: chapter.volumeId,
				chapterId: chapter.chapterId,
				customMarks: baseCtx.customMarks
					? Array.from(baseCtx.customMarks)
					: undefined,
				writerStyle,
				writerConstraints,
			})
			systemAddendum = draftCtx.systemAddendum
			userPrompt = draftCtx.userPrompt
		} catch {
			// Fall back to prompt if source text cannot be loaded
		}
	}

	const bible = await resolveInheritedBible(project, {
		level: 'work',
		volumeId: chapter.volumeId,
		workId,
	})
	const knownCharacterIds =
		bible.character.length > 0
			? new Set(bible.character.map((c) => c.id))
			: undefined

	const resolvedRegistry = await resolveInheritedAssetRegistry(project, {
		level: 'work',
		volumeId: chapter.volumeId,
		workId,
	})
	const registryEntries = resolvedRegistry.registry.entries
	const storeAssets = project.store.listAssets(workId)
	const knownAssetIds =
		storeAssets.length > 0 || registryEntries.length > 0
			? new Set([
					...storeAssets.map((a) => a.assetId),
					...registryEntries.map((e) => e.id),
				])
			: undefined

	let delivered = false
	const finishTurn = createWriterChapterDraftHook({
		project,
		ref,
		customMarks: baseCtx.customMarks,
		knownCharacterIds,
		knownAssetIds,
		replacements,
		onSteerFix: async (fixPrompt, signal) => {
			// 内部修复提示只进入模型上下文（steer），不落会话条目，
			// 会话 DTO 不下发这类面向模型的技术指令。
			signal?.throwIfAborted()
			const msg: AgentMessage = {
				role: 'user',
				content: [{ type: 'text', text: fixPrompt }],
				timestamp: Date.now(),
			}
			runtime.registry.steer(writerSession.sessionId, msg)
		},
		onSaved: () => {
			delivered = true
		},
	})

	return {
		systemAddendum,
		userPrompt,
		finishTurn,
		wasDelivered: () => delivered,
	}
}

export async function runWriterRevision(
	ctx: StepExecutionContext,
	input: {
		workId: string
		chapter: ChapterRecord
		writerSession: SessionRecord
		revisionPrompt: string
		signal?: AbortSignal
	},
): Promise<void> {
	const { workId, chapter, writerSession, revisionPrompt, signal } = input
	const { systemAddendum, finishTurn } = await prepareWriterExecution(
		ctx,
		workId,
		chapter,
		writerSession,
	)
	await ctx.runRoleTurn({
		project: ctx.project,
		runtime: ctx.runtime,
		workId,
		volumeId: chapter.volumeId,
		session: writerSession,
		prompt: {
			text: revisionPrompt,
			displaySummary: `按审校意见修改第 ${chapter.seq} 章「${chapter.title}」剧本`,
		},
		chapterId: chapter.chapterId,
		systemAddendum,
		finishTurn,
		signal,
	})
	signal?.throwIfAborted()
}

export const writeStepExecutor: StepExecutor = {
	id: 'chapter_write',

	matches(stepId: string): boolean {
		return stepId === 'chapter_write'
	},

	async execute(
		ctx: StepExecutionContext,
		input: StepExecutionInput,
	): Promise<StepExecutionResult> {
		const { chapter, workId, signal } = input
		if (!chapter) {
			return { ran: false }
		}

		signal?.throwIfAborted()
		let chapterPlan = evaluateChapterPlan(ctx.project, workId, chapter)

		const writerAnchorLabel = await anchorDisplayLabel(
			ctx.project,
			workId,
			'chapter',
			chapter.chapterId,
		)
		signal?.throwIfAborted()
		const writerSession = findOrCreateAnchoredSession(ctx.project, {
			workId,
			role: 'writer',
			anchorKind: 'chapter',
			anchorId: chapter.chapterId,
			origin: 'pipeline',
			title: defaultSessionTitle('writer', 'chapter', writerAnchorLabel),
		})

		if (!isStepEnabled(chapterPlan, 'chapter_write')) {
			return { ran: false, session: writerSession }
		}

		const inputHash = await computeWorkflowStepHash(ctx, {
			stepId: 'chapter_write',
			workId,
			volumeId: chapter.volumeId,
			chapterId: chapter.chapterId,
			role: 'writer',
			plan: chapterPlan,
		})
		signal?.throwIfAborted()

		const willReuse = canReusePipelineStep(
			ctx.project,
			writerSession,
			inputHash,
		)
		if (!willReuse && chapter.status !== 'published') {
			ctx.project.store.updateChapterStatus(
				workId,
				chapter.chapterId,
				'writing',
			)
		}

		const { systemAddendum, userPrompt, finishTurn, wasDelivered } =
			await prepareWriterExecution(ctx, workId, chapter, writerSession)

		signal?.throwIfAborted()
		ctx.emit({
			type: 'step_started',
			workId,
			stepId: 'chapter_write',
			role: 'writer',
			sessionId: writerSession.sessionId,
			chapterId: chapter.chapterId,
			origin: writerSession.origin,
		})

		const writeResult = await ctx.runRoleTurn({
			project: ctx.project,
			runtime: ctx.runtime,
			workId,
			volumeId: chapter.volumeId,
			session: writerSession,
			prompt: {
				text: userPrompt,
				displaySummary: `创作第 ${chapter.seq} 章「${chapter.title}」剧本`,
			},
			chapterId: chapter.chapterId,
			systemAddendum,
			finishTurn,
			inputHash,
			signal,
		})
		signal?.throwIfAborted()

		if (signal?.aborted) {
			return {
				haltOutcome: { status: 'paused', detail: '章节编剧步骤已中止。' },
				ran: true,
				session: writerSession,
			}
		}

		const { scenes } = await readChapterScripts(ctx.project, chapter)
		const hasValidScript =
			scenes.length > 0 && scenes.every((scene) => scene.parsed.length > 0)
		if (!hasValidScript || (!writeResult.reused && !wasDelivered())) {
			const detail = '编剧未交付有效的本章剧本，请检查编剧输出后重试。'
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
				session: writerSession,
			}
		}

		emitStepResult(
			ctx,
			workId,
			'chapter_write',
			'writer',
			writerSession.sessionId,
			chapter.chapterId,
			writeResult.reused,
		)

		chapterPlan = evaluateChapterPlan(ctx.project, workId, chapter)
		const writeGate = checkStepGate(
			ctx,
			workId,
			chapterPlan,
			'chapter_write',
			`chapter_write:${chapter.chapterId}`,
			chapter,
		)
		return {
			...(writeGate ? { haltOutcome: writeGate } : {}),
			ran: true,
			session: writerSession,
		}
	},
}
