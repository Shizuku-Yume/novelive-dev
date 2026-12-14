import { CHAPTER_PIPELINE_STEP_IDS, evaluateChapterPlan } from '../../crew'
import {
	type ChapterRecord,
	createDisplayTextResolver,
	type DomainProject,
} from '../../domain'
import { chaptersPage, stepRows } from '../../domain/board'
import { CREW_TOOL_DISPLAY_OPTIONS } from './dto'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'

export function readProjectedSteps(
	project: DomainProject,
	chapter: ChapterRecord,
	resolve = createDisplayTextResolver(
		project,
		chapter.workId,
		CREW_TOOL_DISPLAY_OPTIONS,
	),
) {
	const { workId } = chapter
	const plan = evaluateChapterPlan(project, workId, chapter)
	const first = project.database
		.prepare(
			'SELECT chapter_id FROM chapter WHERE work_id=? AND participates_in_adaptation=1 ORDER BY seq,chapter_id LIMIT 1',
		)
		.get(workId)
	const ids = [
		...CHAPTER_PIPELINE_STEP_IDS,
		'chapter_publish',
		...(first?.chapter_id === chapter.chapterId ? ['ch1_playtest'] : []),
	]
	return stepRows(
		project,
		chapter,
		ids.map((stepId) => {
			const step = plan.stepMap[stepId]
			return {
				stepId,
				role: step?.role ?? 'producer',
				status: step?.enabled === false ? 'disabled' : 'pending',
			}
		}),
		resolve,
	)
}
export const boardHandlerModule: CapabilityHandlerModule<CrewHandlerContext> = {
	capability: 'board',
	register(registry, ctx) {
		registry.register('crew.chapters', async (input) =>
			ctx.runWrapped(async () => {
				const project = await ctx.openProjectForWork(input.workId)
				const page = chaptersPage(project, input)
				const resolve = createDisplayTextResolver(
					project,
					input.workId,
					CREW_TOOL_DISPLAY_OPTIONS,
				)
				const rows = await Promise.all(
					page.rows.map(async ({ chapter, values, pictures }) => {
						const steps = readProjectedSteps(project, chapter, resolve)
						const thumbnails = []
						for (const picture of pictures) {
							const cachePath = await ctx.copyProjectImageToCache(
								project,
								picture.path,
							)
							if (cachePath)
								thumbnails.push({ assetId: picture.assetId, cachePath })
						}
						return { ...values, steps, thumbnails }
					}),
				)
				return { ...page, rows }
			}),
		)
	},
}
