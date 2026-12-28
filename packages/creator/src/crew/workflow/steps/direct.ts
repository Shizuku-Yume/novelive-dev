import { projectFiles } from '@novelive/format/model'
import { anchorDisplayLabel, chapterHeading } from '../../../domain/assets'
import type { ChapterRecord, DomainProject } from '../../../domain/project'
import { defaultSessionTitle } from '../../../domain/session-title'
import { effectiveWork, preferences } from '../../../domain/settings'
import { savePictureForecast } from '../../../domain/usage'
import { evaluateChapterPlan, isStepEnabled } from '../plan'
import { canReusePipelineStep } from '../recovery'
import { directBrief } from './brief'
import {
	checkStepGate,
	computeWorkflowStepHash,
	emitStepResult,
	findOrCreateAnchoredSession,
	isPlainRecord,
} from './helpers'
import type {
	StepExecutionContext,
	StepExecutionInput,
	StepExecutionResult,
	StepExecutor,
} from './types'

const densityGuide = {
	loose: '演出从简：表情只在情绪转折处换，不画新 CG。',
	standard:
		'演出适中：先用现有表情接住人物反应。只有立绘表现不了的关键画面才安排 CG。',
	aggressive:
		'演出饱满：突出对话双方的反应和动作转折，重要场面可用 CG，给安静的段落留白。',
}

/** 首次编排与返工重排用同一份资料，返工时再附上创作者的要求。 */
export async function directPrompt(
	project: DomainProject,
	{ workId, volumeId, chapterId, title }: ChapterRecord,
	request?: string,
) {
	const work = await project.readOptional(projectFiles.work(volumeId, workId))
	const density = work
		? effectiveWork(work, preferences(project, workId)).settings.stagingDensity
		: 'standard'
	const progress = project.store.findSessionByAnchor(
		workId,
		'writer',
		'chapter',
		chapterId,
	)?.progress
	const output = progress?.validatedOutputRef
	const notes = progress?.stageNotes
	const current =
		Array.isArray(notes) &&
		notes.length > 0 &&
		isPlainRecord(output) &&
		output.chapterId === chapterId &&
		output.revision === project.store.getChapter(workId, chapterId)?.revision
	return [
		request
			? `创作者要求重排章节「${title}」（${chapterId}）的演出：${request}\n台词不动。剧本、角色造型、地点和已有素材都附在下面，直接调用一次 art_direct，在 scenes 里交齐全部场次。仅在重排画面的场次填 replaceScene: true 并给出完整指令；只改声音时填 directives: []，不替换画面、不登记新图。`
			: `请完成章节「${title}」（${chapterId}）的舞台分镜调度。剧本、角色造型、地点和已有素材都附在下面，直接调用一次 art_direct，在 scenes 里交齐全部场次，编排背景、立绘站位、表情切换与 CG，并登记要新画的素材。已有调度保留，只补缺少的指令，不要重复或整场替换。`,
		`在 art_direct 的 summary 里用一两句话说明本章的演出重点，不另发总结。沿用舞台、不加指令的场次也要列出，填 directives: []。补交时只提交缺少或失败的场次。\n${densityGuide[density]}`,
		request
			? '按创作者的要求编排动作，不为动作补图。'
			: '先通读整章再分配图。按信息而非拍数取舍：对手、揭示身份、动作成败、关系转折和物件变化只有一拍也要交代。先复用已有状态和演出，别为同一作用重复画图；仅亮暗变化用 filter，仅局部变化优先 localEdit。需要新姿势时在本场登记 pose 并安排切回。不为只在插画里出现的造型再配站姿和表情。',
		!request &&
			'逐场回应审稿交接：decisions 填 lineId、mode、必要的 target；保留文字要填 reason。逐句核对每位说话人和明确登场者：本人在台上、在当前可见插画或群像中，或本场 offscreen 填 lineId 和 characterId 并清场或压暗易被误认的人。多人换人时新来者先独占一句，再恢复对手。只是加入则留住对话对象。关键行动进行中不为省图清空主角或对手；谁出手决定结果，就用可辨认的图交代。不添台词、停顿，不提前揭面。',
		'每次切入事件 CG 或关键姿势，在所属场 aftermath 按切入句填 lineId 和去向 mode：return 切回、event 接下个事件、transition 转场、end 保持到章末。除 end 外列出结果已改变的旧图 retired 或退场人物 absent；确无变化填 unchanged:true。以实际指令安排撤下和接续，核对露出的底图和再下一句，别复原失效状态，也别虚构动作。',
		!request &&
			'运镜另算：仅当已画好的反应值得单独看一拍时，用 performances 的 focus 推近，下一句恢复。不要为推镜添图，不加停顿或冲击。',
		current &&
			`### 编剧留给导演的提示（原文段号，仅供参考，以现稿和创作者要求为准）\n${notes.join('\n')}`,
		await directBrief(project, { workId, volumeId, chapterId }, !request),
	]
		.filter(Boolean)
		.join('\n\n')
}

const directionTools = [
	'art_direct',
	'script_read_chapter',
	'script_read_context',
	'script_search',
	'bible_read',
	'bible_search',
	'assets_read',
	'craft_read',
	'rules_list',
] as const

export const directStepExecutor: StepExecutor = {
	id: 'chapter_direct',

	matches(stepId: string): boolean {
		return stepId === 'chapter_direct'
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
		if (!isStepEnabled(chapterPlan, 'chapter_direct')) {
			return { ran: false }
		}

		const directorAnchorLabel = await anchorDisplayLabel(
			ctx.project,
			workId,
			'chapter',
			chapter.chapterId,
		)
		signal?.throwIfAborted()
		const directorSession = findOrCreateAnchoredSession(ctx.project, {
			workId,
			role: 'director',
			anchorKind: 'chapter',
			anchorId: chapter.chapterId,
			origin: 'pipeline',
			title: defaultSessionTitle('director', 'chapter', directorAnchorLabel),
		})
		const directHash = await computeWorkflowStepHash(ctx, {
			stepId: 'chapter_direct',
			workId,
			volumeId: chapter.volumeId,
			chapterId: chapter.chapterId,
			role: 'director',
			plan: chapterPlan,
		})
		signal?.throwIfAborted()

		const willReuse = canReusePipelineStep(
			ctx.project,
			directorSession,
			directHash,
		)
		if (!willReuse && chapter.status !== 'published') {
			ctx.project.store.updateChapterStatus(
				workId,
				chapter.chapterId,
				'directing',
			)
		}

		ctx.emit({
			type: 'step_started',
			workId,
			stepId: 'chapter_direct',
			role: 'director',
			sessionId: directorSession.sessionId,
			chapterId: chapter.chapterId,
			origin: directorSession.origin,
		})

		const directResult = await ctx.runRoleTurn({
			project: ctx.project,
			runtime: ctx.runtime,
			workId,
			volumeId: chapter.volumeId,
			session: directorSession,
			stepId: 'chapter_direct',
			allowedTools: directionTools,
			prompt: {
				text: await directPrompt(ctx.project, chapter),
				displaySummary: `编排${chapterHeading(chapter)}舞台分镜与图清单`,
			},
			chapterId: chapter.chapterId,
			inputHash: directHash,
			signal,
		})
		signal?.throwIfAborted()

		await savePictureForecast(
			ctx.project,
			workId,
			'direction',
			chapter.chapterId,
			signal,
		)
		signal?.throwIfAborted()
		emitStepResult(
			ctx,
			workId,
			'chapter_direct',
			'director',
			directorSession.sessionId,
			chapter.chapterId,
			directResult.reused,
		)

		if (signal?.aborted) {
			return {
				haltOutcome: { status: 'paused', detail: '章节导演调度已中止。' },
				needsAttention: false,
				ran: true,
				session: directorSession,
			}
		}

		chapterPlan = evaluateChapterPlan(ctx.project, workId, chapter)
		const directGate = checkStepGate(
			ctx,
			workId,
			chapterPlan,
			'chapter_direct',
			`chapter_direct:${chapter.chapterId}`,
			chapter,
		)
		return {
			...(directGate ? { haltOutcome: directGate, needsAttention: false } : {}),
			ran: true,
			session: directorSession,
		}
	},
}
