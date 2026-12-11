import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectFiles } from '@novelive/format/model'
import { parseScript } from '@novelive/format/script'
import type { CommandInput, CommandOutput } from '../contract'
import { isFsError } from '../fs-error'
import { Project } from '../project'
import { parseBinding } from '../project/binding'
import type { UsagePhase } from './context.js'

const ROLE_TO_PHASE: Record<string, UsagePhase> = {
	producer: 'chat',
	archivist: 'synthesize',
	writer: 'write',
	reviewer: 'review',
	director: 'stage',
	painter: 'draw',
	art_supervisor: 'preview',
}
type UsageFilter = CommandInput<'usage.list'>

export async function listUsage(
	dataDir: string,
	filter?: UsageFilter,
): Promise<CommandOutput<'usage.list'>> {
	const result: CommandOutput<'usage.list'> = {
		records: [],
		staleAssets: [],
		unreadableProjects: [],
	}
	let names: string[]
	try {
		names = await readdir(join(dataDir, 'projects'))
	} catch (error) {
		if (isFsError(error, 'ENOENT')) return result
		throw error
	}
	const directories = new Set<string>()
	// 绑定文件第二行是作品名：只有第一行是工程目录；整文件内容当路径
	// 会把标题折进路径，真实工程全被误报 moved。标题行同时是
	// unreadable 行的人话标签（文件夹读不到时创作者仍能认出这是哪部
	// 作品），随行带出。
	for (const name of names) {
		let binding: { directory: string; title?: string } | undefined
		try {
			binding = parseBinding(
				await readFile(join(dataDir, 'projects', name), 'utf8'),
			)
			if (directories.has(binding.directory)) continue
			const history = await projectUsage(binding.directory, filter)
			directories.add(binding.directory)
			result.records.push(...history.records)
			result.staleAssets.push(...history.staleAssets)
		} catch (error) {
			// Real-boundary conversion with narrowing: filesystem failures
			// become typed, UI-visible `unreadableProjects` entries — 'moved'
			// when the binding's directory no longer resolves (ENOENT),
			// 'unreadable' for any other filesystem error. Non-filesystem
			// failures (corrupt documents, unsupported databases, programming
			// errors) propagate. Domain errors like ProjectError also carry a
			// string `code`, so the fs narrowing keys on the `syscall`/`errno`
			// shape only the operating system produces.
			if (
				!(error instanceof Error) ||
				!('syscall' in error) ||
				!('errno' in error)
			)
				throw error
			result.unreadableProjects.push({
				projectId: name,
				reason: isFsError(error, 'ENOENT') ? 'moved' : 'unreadable',
				...(binding?.title ? { title: binding.title } : {}),
				...(binding?.directory ? { directory: binding.directory } : {}),
			})
		}
	}
	result.records.sort((a, b) => b.usage.at - a.usage.at)
	return result
}

async function projectUsage(directory: string, filter?: UsageFilter) {
	const result: Pick<CommandOutput<'usage.list'>, 'records' | 'staleAssets'> = {
		records: [],
		staleAssets: [],
	}
	using project = await Project.open(directory)
	const series = await project.read(projectFiles.series)
	for (const volumeId of series.volumeIds) {
		const volume = await project.read(projectFiles.volume(volumeId))
		for (const workId of volume.workIds) {
			if (filter?.workId && workId !== filter.workId) continue
			const link = { seriesId: series.seriesId, volumeId, workId }
			const rows = project.database
				.prepare(
					`SELECT * FROM usage WHERE work_id = ?${filter?.since !== undefined ? ' AND created_at >= ?' : ''} ORDER BY created_at, usage_id`,
				)
				.all(
					...(filter?.since !== undefined ? [workId, filter.since] : [workId]),
				)
			for (const row of rows) {
				const rawConnection =
					typeof row.connection === 'string' && row.connection.length > 0
						? row.connection
						: undefined
				const separatorIndex = rawConnection?.indexOf(' / ') ?? -1
				const providerName =
					rawConnection && separatorIndex > 0
						? rawConnection.slice(0, separatorIndex)
						: undefined
				const common = {
					link,
					at: Number(row.created_at),
					phase: ROLE_TO_PHASE[String(row.role)] ?? 'chat',
					model: String(row.model),
					costUsd: row.cost_priced ? Number(row.cost_usd) : null,
					...(providerName !== undefined ? { provider: providerName } : {}),
					...(rawConnection !== undefined ? { connection: rawConnection } : {}),
				}
				const imageCount = Number(row.image_count ?? 0)
				result.records.push({
					id: String(row.usage_id),
					usage:
						imageCount > 0
							? {
									...common,
									kind: 'image',
									imageCount,
								}
							: {
									...common,
									kind: 'text',
									inputTokens: Number(row.input_tokens),
									outputTokens: Number(row.output_tokens),
									cacheReadTokens: Number(row.cache_read_tokens),
									cacheWriteTokens: Number(row.cache_write_tokens),
								},
				})
			}
			for (const row of project.database
				.prepare(
					"SELECT asset_id FROM asset WHERE work_id = ? AND status = 'stale' ORDER BY asset_id",
				)
				.all(workId))
				result.staleAssets.push({ workId, assetKey: String(row.asset_id) })
		}
	}
	return result
}

/**
 * Reference scan of one asset key across the work's published chapters:
 * every scene whose compiled script mentions the asset in a stage direction
 * counts once per chapter it appears in. Powers the cascade warning of the
 * shared regenerate flow — a redrawn base image is re-rendered everywhere
 * it is referenced, so the creator deserves the blast radius up front.
 */
export async function assetUsage(
	project: Project,
	input: { workId: string; assetId: string },
): Promise<CommandOutput<'usage.assetRefs'>> {
	const series = await project.read(projectFiles.series)
	let scanVolume: string | undefined
	for (const candidate of series.volumeIds) {
		const volume = await project.read(projectFiles.volume(candidate))
		if (volume.workIds.includes(input.workId)) {
			scanVolume = candidate
			break
		}
	}
	if (scanVolume === undefined)
		throw { code: 'not_found', message: '工程中找不到这部作品' }
	const volumeId = scanVolume
	const work = await project.read(projectFiles.work(volumeId, input.workId))
	let sceneCount = 0
	let chapterCount = 0
	let firstChapterIndex: number | undefined
	for (const [index, chapterId] of work.chapterIds.entries()) {
		const ref = { volumeId, workId: input.workId, chapterId }
		const chapter = await project
			.read(projectFiles.chapter(ref))
			.catch(() => undefined)
		if (!chapter) continue
		let scenes = 0
		for (const sceneId of chapter.sceneIds) {
			const source = await project
				.readFile(projectFiles.scene(ref, sceneId))
				.then((buffer) => buffer.toString())
				.catch(() => undefined)
			if (source === undefined) continue
			const hit = parseScript(source).scenes.some((scene) =>
				scene.lines.some(
					(line) => line.type === 'action' && line.args.asset === input.assetId,
				),
			)
			if (hit) scenes += 1
		}
		if (!scenes) continue
		sceneCount += scenes
		chapterCount += 1
		if (firstChapterIndex === undefined) firstChapterIndex = index + 1
	}
	return {
		sceneCount,
		chapterCount,
		...(firstChapterIndex !== undefined ? { firstChapterIndex } : {}),
	}
}

/**
 * Per-work spend totals across all time, grouped by production phase — the
 * small projection the production page reads for its live "已用" line. One
 * aggregate query per work instead of the row scan `usage.list` performs;
 * unpriced rows count into the token/image totals but never into cost.
 */
export async function workSpend(
	dataDir: string,
	workId: string,
): Promise<CommandOutput<'usage.workSpend'>> {
	const empty = {
		inputTokens: 0,
		outputTokens: 0,
		cacheReadTokens: 0,
		cacheWriteTokens: 0,
		imageCount: 0,
		costUsd: null as number | null,
	}
	const result: CommandOutput<'usage.workSpend'> = {
		workId,
		totals: { ...empty },
		byPhase: [],
	}
	const directory = await findProjectDirectory(dataDir, workId)
	if (!directory) return result
	using project = await Project.open(directory)
	const rows = project.database
		.prepare(
			`SELECT role,
				COALESCE(SUM(input_tokens), 0) AS input_tokens,
				COALESCE(SUM(output_tokens), 0) AS output_tokens,
				COALESCE(SUM(cache_read_tokens), 0) AS cache_read,
				COALESCE(SUM(cache_write_tokens), 0) AS cache_write,
				COALESCE(SUM(image_count), 0) AS images,
				SUM(CASE WHEN cost_priced = 1 THEN cost_usd ELSE 0 END) AS priced_cost,
				SUM(cost_priced) AS priced_rows
			FROM usage WHERE work_id = ? GROUP BY role`,
		)
		.all(workId)
	for (const row of rows) {
		const role = String(row.role)
		const bucket = {
			phase: ROLE_TO_PHASE[role] ?? role,
			inputTokens: Number(row.input_tokens),
			outputTokens: Number(row.output_tokens),
			cacheReadTokens: Number(row.cache_read),
			cacheWriteTokens: Number(row.cache_write),
			imageCount: Number(row.images),
			costUsd: Number(row.priced_rows) > 0 ? Number(row.priced_cost) : null,
		}
		result.byPhase.push(bucket)
		result.totals.inputTokens += bucket.inputTokens
		result.totals.outputTokens += bucket.outputTokens
		result.totals.cacheReadTokens += bucket.cacheReadTokens
		result.totals.cacheWriteTokens += bucket.cacheWriteTokens
		result.totals.imageCount += bucket.imageCount
		if (bucket.costUsd !== null)
			result.totals.costUsd = (result.totals.costUsd ?? 0) + bucket.costUsd
	}
	result.byPhase.sort((a, b) => a.phase.localeCompare(b.phase))
	return result
}

/**
 * Resolve the project directory a work lives in from its binding. Returns
 * undefined when the binding is missing or unreadable — a work the library
 * cannot open has no readable spend either, and the caller renders zeros.
 */
async function findProjectDirectory(dataDir: string, workId: string) {
	try {
		// 同 listUsage：绑定第二行是作品名，只有第一行是工程目录。
		return parseBinding(
			await readFile(join(dataDir, 'projects', workId), 'utf8'),
		).directory
	} catch (error) {
		if (isFsError(error, 'ENOENT')) return undefined
		throw error
	}
}
