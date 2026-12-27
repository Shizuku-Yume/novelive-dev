import type { ArtToolsContext } from './types'
import type { ScenePlan } from './visible'

export interface SceneDetails extends ScenePlan {
	chapterId: string
	sceneId: string
	directivesApplied: number
	sceneUpdated: boolean
	plannedAssetIds: string[]
	mergedExpressions: Record<string, string>
	errorMessage?: string
	warning?: string
}

export interface ArtDirectDetails
	extends Omit<SceneDetails, 'sceneId' | keyof ScenePlan> {
	summary: string
	chapterRevision?: number
	revising?: boolean
	scenes: Pick<
		SceneDetails,
		| 'sceneId'
		| 'directivesApplied'
		| 'sceneUpdated'
		| 'errorMessage'
		| 'warning'
		| keyof ScenePlan
	>[]
}

export interface SceneResult {
	content: { type: 'text'; text: string }[]
	details: SceneDetails
	isError?: boolean
}

export function feedback(result: SceneResult) {
	const text = result.content.map((c) => c.text).join('')
	return result.isError
		? `场景 ${result.details.sceneId} 没有写入：${text}`
		: text
}

/** 正常交付与中断恢复共用同一份逐场回执。 */
export function directReceipt(
	ctx: ArtToolsContext,
	toolCallId: string,
	chapterId: string,
	summary: string,
	scenes: readonly { sceneId: string }[],
) {
	const { direction } = ctx
	const results: SceneResult[] = []
	const entryId =
		direction &&
		ctx.project.database
			.prepare(
				`SELECT tail_entry_id FROM task_execution WHERE session_id=? AND status='running' AND task_kind IS NULL ORDER BY rowid DESC LIMIT 1`,
			)
			.get(ctx.sessionId)?.tail_entry_id
	const batch = (
		done: SceneDetails[],
		chapterRevision?: number,
	): ArtDirectDetails => ({
		chapterId,
		summary,
		chapterRevision,
		revising: direction?.revising,
		directivesApplied: done.reduce((n, d) => n + d.directivesApplied, 0),
		sceneUpdated: done.some((d) => d.sceneUpdated),
		plannedAssetIds: [...new Set(done.flatMap((d) => d.plannedAssetIds))],
		mergedExpressions: Object.assign(
			{},
			...done.map((d) => d.mergedExpressions),
		),
		scenes: done.map(
			(
				{
					sceneId,
					directivesApplied,
					sceneUpdated,
					warning,
					errorMessage,
					lineKeys,
					aftermath,
					landings,
					reopen,
					decisions,
					offscreen,
				},
				i,
			) => ({
				sceneId,
				directivesApplied,
				sceneUpdated,
				warning,
				lineKeys,
				aftermath,
				landings,
				reopen,
				decisions,
				offscreen,
				...(results[i]?.isError
					? { errorMessage: errorMessage ?? '这一场没有写入。' }
					: {}),
			}),
		),
	})
	const checkpoint = entryId
		? (scene: SceneDetails, revision?: number) => {
				const details = batch(
					[...results.map((r) => r.details), scene],
					revision,
				)
				const unfinished = scenes
					.slice(results.length + 1)
					.map((s) => s.sceneId)
				ctx.project.store.updateSessionStatus(ctx.sessionId, 'running', {
					progress: {
						partialTool: {
							entryId,
							toolCallId,
							text: [
								`中断前已交付：${details.scenes
									.filter((s) => !s.errorMessage)
									.map((s) => s.sceneId)
									.join('、')}。`,
								...results.filter((r) => r.isError).map(feedback),
							].join('\n'),
							details: { ...details, unfinished },
						},
					},
				})
			}
		: undefined

	return { results, batch, checkpoint }
}
