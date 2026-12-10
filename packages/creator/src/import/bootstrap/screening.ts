import { projectFiles } from '@novelive/format/model'
import { ImportFailureError } from '../../contract/errors'
import { decodeScreeningImages, extractEpub } from '../../infra/import'
import type { TextConnection } from '../../models'
import type { ModelOptions } from '../../pipeline/art/models'
import type { Project } from '../../project'
import { SpendBudgetError } from '../../usage'
import {
	classifyIllustrations,
	journaledScreeningVerdicts,
} from '../epub/illustrations'
import {
	cropIllustrationCharacters,
	decodeCropInput,
	type IllustrationCropIndex,
	type IllustrationCropInput,
} from '../wizard/illustration-crops'
import { workIds } from './state'
import type { WizardReport } from './types'
import { visualIdeaReferences } from './visual-idea'

export async function screenImportedIllustrations(
	project: Project,
	bible: string,
	connection: () => Promise<TextConnection>,
	options: ModelOptions & {
		concurrency?: number
		/** Live preparation progress: totals once the extraction is decoded,
		 * then one call per settled image. */
		onImageStart?: (total: number) => void
		onImageDone?: (failed: boolean) => void
		/** Verify-only mode for the zero-cost gate rebuild after a restart:
		 * verdicts come exclusively from journaled runs and a single miss
		 * returns undefined — the caller treats the screening as not freely
		 * restorable. No model connection is ever resolved, so reopening a
		 * project parked at the visual gate consumes nothing (docs/ux.md:
		 * preparation only starts by explicit action). */
		journaledOnly?: boolean
	},
	characterIds: readonly string[] = [],
) {
	const report = (await project.read(projectFiles.importReport)) as WizardReport
	const candidates =
		report.format === 'epub' ? (report.illustrations ?? []) : []
	if (!candidates.length) return undefined
	const choices = candidates.map(({ id, cachePath }) => ({ id, cachePath }))
	const fallback = (error?: string) => ({
		fallback: true,
		...(error ? { error } : {}),
		candidates: choices.map((choice) => ({
			...choice,
			recommended: false,
			characterId: undefined,
		})),
	})
	try {
		const bytes = await project.readFile(projectFiles.original('epub'))
		const model = await connection()
		options.signal?.throwIfAborted()
		const extraction = await extractEpub(bytes)
		const ids = new Set(candidates.map(({ id }) => id))
		const illustrations = extraction.book.illustrations.filter((_, index) =>
			ids.has(`illustration-${index + 1}`),
		)
		if (illustrations.length !== candidates.length)
			throw new ImportFailureError(
				'illustration_mismatch',
				'EPUB illustration list does not match import',
			)
		const images = await decodeScreeningImages({
			...extraction,
			book: { ...extraction.book, illustrations },
		})
		options.onImageStart?.(images.length)
		const screeningWorkId = (await workIds(project))[0]
		const journaled = options.journaledOnly
			? (() => {
					const verdicts = journaledScreeningVerdicts(
						images,
						bible,
						model,
						project.database,
						screeningWorkId,
						characterIds,
					)
					return verdicts
						? { candidates: verdicts, failures: [] as never[] }
						: undefined
				})()
			: undefined
		if (options.journaledOnly && !journaled) return undefined
		const { candidates: results, failures } =
			journaled ??
			(await classifyIllustrations(
				images,
				bible,
				model,
				{
					replay: options.replay,
					signal: options.signal,
					concurrency: options.concurrency,
					db: project.database,
					workId: screeningWorkId,
					...(options.onImageDone
						? {
								onImageDone: (_archivePath: string, failed: boolean) => {
									options.onImageDone?.(failed)
								},
							}
						: {}),
				},
				characterIds,
			))
		options.signal?.throwIfAborted()
		const detail = failures.length
			? `插图筛选部分失败（${failures.length}/${images.length} 张）：${failures[0].archivePath}：${failures[0].message}`
			: undefined
		if (!results.length) return fallback(detail ?? '插图筛选没有可用结果')
		const byPath = new Map(
			results.map((result) => [result.location.archivePath, result]),
		)
		return {
			fallback: false,
			...(detail ? { error: detail } : {}),
			candidates: choices.map((choice, position) => {
				const result = byPath.get(illustrations[position].archivePath)
				const recommended =
					result !== undefined && result.label !== 'irrelevant'
				return {
					...choice,
					recommended,
					...(recommended && result.characterId
						? { characterId: result.characterId }
						: {}),
				}
			}),
		}
	} catch (error) {
		if (error instanceof SpendBudgetError) throw error
		options.signal?.throwIfAborted()
		return fallback(error instanceof Error ? error.message : String(error))
	}
}

/**
 * 插图人物参考的框选 + 裁切（规格「插图裁切」）：筛选之后对每张入选插图
 * 跑一次视觉模型框选，`sharp` 按框裁进 `source/imports/illustrations/crops/`，
 * 结果索引（含每张插图的彩色 / 黑白标记）持久化在 crops/index.json。
 */
export async function cropSelectedIllustrations(
	project: Project,
	bible: string,
	roster: string,
	connection: () => Promise<TextConnection>,
	options: ModelOptions & {
		concurrency?: number
		/** 每张插图裁切落定（含失败）时回调一次——准备进度按它推进。 */
		onProgress?: () => void
	},
	characterIds: readonly string[] = [],
): Promise<IllustrationCropIndex | undefined> {
	const report = (await project.read(projectFiles.importReport)) as WizardReport
	const stored = report.illustrations ?? []
	const selected = new Set(report.selectedIllustrations ?? [])
	const chosen = stored.filter(({ id }) => selected.has(id))
	const uploads = visualIdeaReferences(report)
	if (!chosen.length && !uploads.length) return undefined
	const images: IllustrationCropInput[] = []
	for (const illustration of chosen) {
		const png = await project.readFile(illustration.cachePath)
		images.push(
			await decodeCropInput(illustration.id, illustration.cachePath, png),
		)
	}
	for (const path of uploads) {
		try {
			const bytes = await project.readFile(path)
			images.push(await decodeCropInput(path, path, bytes))
		} catch (error) {
			options.signal?.throwIfAborted()
			console.error(`参考图解码失败，跳过裁切：${path}`, error)
		}
	}
	if (!images.length) return undefined
	const model = await connection()
	options.signal?.throwIfAborted()
	const workId = (await workIds(project))[0]
	return await cropIllustrationCharacters(
		project,
		images,
		model,
		bible,
		roster,
		characterIds,
		{
			...(options.replay ? { replay: options.replay } : {}),
			...(options.signal ? { signal: options.signal } : {}),
			...(options.concurrency !== undefined
				? { concurrency: options.concurrency }
				: {}),
			...(options.onProgress ? { onProgress: options.onProgress } : {}),
			db: project.database,
			workId,
		},
	)
}
