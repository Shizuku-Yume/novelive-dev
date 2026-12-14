import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, extname, join } from 'node:path'
import { normalizeContext } from '@earendil-works/pi-ai/utils/transcript'
import { projectFiles } from '@novelive/format/model'
import { parseScript } from '@novelive/format/script'
import sharp from 'sharp'
import type { ConfigStore } from '../../config'
import type { EventEnvelope } from '../../contract'
import { isFsError } from '../../fs-error'
import {
	buildTextModel,
	createTextStream,
	imageRenderer,
	postprocess,
} from '../../models'
import { Project } from '../../project'
import { SourceIndex } from '../../source-index'
import type { CrewAppRuntime } from '../runtime'
import type {
	CapabilityHandlerModule,
	EditorSessionManager,
	HostHandlerContext,
	ResolveProjectRegistryFn,
} from './types'

// Lazy module loaders preserve original startup deferred loading of editor submodules.
const loadEditorHistory = () => import('../../editor/history')
const loadEditorRevisions = () => import('../../editor/revisions')
const loadEditorRules = () => import('../../editor/rules')
const loadEditorSettings = () => import('../../editor/rules/settings')

interface EditorSessionImpl {
	editorWork(workId: string): Promise<{
		project: Project
		volumeId: string
		editor: InstanceType<
			Awaited<ReturnType<typeof loadEditorHistory>>['ProjectEditor']
		>
	}>
	revisionsFor(
		workId: string,
	): Promise<
		InstanceType<
			Awaited<ReturnType<typeof loadEditorRevisions>>['CreativeRevisions']
		>
	>
	flushChapterSync(workId: string, chapterId: string): Promise<void>
	flushAssetSync(workId: string, assetId: string): Promise<void>
}

const sessionImplByHandle = new WeakMap<
	EditorSessionManager,
	EditorSessionImpl
>()

export function createEditorSessionManager(deps: {
	config: ConfigStore
	crewApp: CrewAppRuntime
	sweepDone: Promise<void>
	readBindingDir(workId: string): Promise<string | undefined>
	publish(envelope: EventEnvelope): void
	publishBibleChanged: HostHandlerContext['publishBibleChanged']
	publishChapterChanged: HostHandlerContext['publishChapterChanged']
	resolveProjectRegistry: ResolveProjectRegistryFn
}): EditorSessionManager {
	const {
		config,
		crewApp,
		sweepDone,
		readBindingDir,
		publish,
		publishBibleChanged,
		publishChapterChanged,
		resolveProjectRegistry,
	} = deps
	const editorWorks = new Map<string, ReturnType<typeof openEditorWork>>()
	const pendingChapterSyncs = new Map<string, Promise<void>>()
	const pendingAssetSyncs = new Map<string, Promise<void>>()

	function queueChapterSync(key: string, run: () => Promise<void>) {
		const prev = pendingChapterSyncs.get(key) ?? Promise.resolve()
		const next = prev.catch(() => {}).then(run)
		pendingChapterSyncs.set(key, next)
		void next.finally(() => {
			if (pendingChapterSyncs.get(key) === next) {
				pendingChapterSyncs.delete(key)
			}
		})
	}

	async function flushChapterSync(workId: string, chapterId: string) {
		const pending = pendingChapterSyncs.get(`${workId}:${chapterId}`)
		if (pending) await pending
	}

	function queueAssetSync(key: string, run: () => Promise<void>) {
		const prev = pendingAssetSyncs.get(key) ?? Promise.resolve()
		const next = prev.catch(() => {}).then(run)
		pendingAssetSyncs.set(key, next)
		void next.finally(() => {
			if (pendingAssetSyncs.get(key) === next) {
				pendingAssetSyncs.delete(key)
			}
		})
	}

	async function flushAssetSync(workId: string, assetId: string) {
		const pending = pendingAssetSyncs.get(`${workId}:${assetId}`)
		if (pending) await pending
	}

	async function openEditorWork(workId: string) {
		// Session opens wait for the startup sweep: an asset copied into the
		// cache below must never be one the sweep is about to delete, and one
		// the sweep already deleted must be re-copied here rather than served
		// as a broken reference.
		await sweepDone
		const { ProjectEditor } = await loadEditorHistory()
		const directory = await readBindingDir(workId)
		if (!directory) {
			throw { code: 'not_found', message: '工程中找不到这部作品' }
		}
		const project = await Project.open(directory)
		try {
			const series = await project.read(projectFiles.series)
			for (const volumeId of series.volumeIds) {
				const volume = await project.read(projectFiles.volume(volumeId))
				if (!volume.workIds.includes(workId)) continue
				const work = await project.read(projectFiles.work(volumeId, workId))
				if (
					!project.database
						.prepare('SELECT 1 FROM work WHERE work_id = ?')
						.get(workId)
				)
					project.registerWork({ workId, title: work.title })
				return {
					project,
					volumeId,
					editor: new ProjectEditor(
						project,
						volumeId,
						workId,
						(chapterId, revision, reason) => {
							if (
								reason === 'edit' ||
								reason === 'undo' ||
								reason === 'rewrite' ||
								reason === 'history'
							) {
								queueChapterSync(`${workId}:${chapterId}`, async () => {
									const syncResult = await crewApp.recordManualChapterSave({
										workId,
										chapterId,
										reason,
									})
									publishChapterChanged({
										workId,
										chapterId,
										revision,
										...(syncResult.chapterRevision !== undefined
											? { chapterRevision: syncResult.chapterRevision }
											: {}),
										reason,
									})
								})
							} else {
								publishChapterChanged({
									workId,
									chapterId,
									revision,
									reason,
								})
							}
						},
					),
				}
			}
			throw { code: 'not_found', message: '工程中找不到这部作品' }
		} catch (error) {
			project.close()
			throw error
		}
	}

	function editorWork(workId: string) {
		let session = editorWorks.get(workId)
		if (!session) {
			session = openEditorWork(workId).catch((error) => {
				editorWorks.delete(workId)
				throw error
			})
			editorWorks.set(workId, session)
		}
		return session
	}

	async function revisionsFor(workId: string) {
		const session = await editorWork(workId)
		const { CreativeRevisions } = await loadEditorRevisions()
		const { project, volumeId } = session
		return new CreativeRevisions(
			project,
			workId,
			session.editor,
			{
				rewriteScene: async (chapterId, scene, signal, events) => {
					const connection = await config.resolveRoleModel('writer')
					const work = await project.read(projectFiles.work(volumeId, workId))
					const sourceIndex = new SourceIndex(project.database)
					const sourceRows = sourceIndex.paragraphs(workId, [chapterId])
					const byId = new Map(
						sourceRows.map((row) => [row.paragraphId, row.text]),
					)
					const sourceText = scene.sourceIds
						.map((id) => `${id}: ${byId.get(id) ?? ''}`)
						.join('\n')
					const prompt = [
						`Rewrite the following NVS visual-novel scene in ${work.language}.`,
						`Instruction: ${scene.instruction}`,
						'',
						'Source paragraphs:',
						sourceText,
						'',
						'Current NVS scene:',
						scene.nvs,
						'',
						'Output ONLY the rewritten NVS scene starting with `scene <title>` and `source <range>`.',
					].join('\n')
					const model = buildTextModel(connection)
					const stream = createTextStream()(
						model,
						normalizeContext({
							systemPrompt:
								'You rewrite a single NVS visual novel scene according to instructions. Output valid NVS only.',
							messages: [
								{ role: 'user', content: prompt, timestamp: Date.now() },
							],
						}),
						{ signal, apiKey: connection.apiKey },
					)
					let text = ''
					let finalMessage:
						| { usage?: { input?: number; output?: number } }
						| undefined
					for await (const ev of stream) {
						if (ev.type === 'text_delta') text += ev.delta
						if (ev.type === 'done') {
							finalMessage = ev.message
						}
					}
					events?.({
						kind: 'request',
						turn: 1,
						input: finalMessage?.usage?.input ?? 0,
						output: finalMessage?.usage?.output ?? 0,
					})
					signal.throwIfAborted()
					const parsed = parseScript(text.trim())
					if (!parsed.scenes.length) {
						throw {
							code: 'invalid_config',
							message: '重写未返回有效场景。',
						}
					}
					return parsed.scenes[0]
				},
				redraw: async (assetId, target, signal) => {
					const imageModel = await config.resolveImageModel()
					const cfg = await config.get()
					if ('configError' in cfg) {
						throw { code: 'invalid_config', message: '配置无法读取' }
					}
					const work = await project.read(projectFiles.work(volumeId, workId))
					const registry = await resolveProjectRegistry(project, {
						level: 'work',
						volumeId,
						workId,
					})
					const entry = registry.entries.find((item) => item.id === assetId)
					if (!entry) {
						throw { code: 'not_found', message: '找不到目标素材。' }
					}
					const kind = entry.type
					const portrait = kind === 'character' || kind === 'expression'
					const targetSize =
						work.settings.outputResolution === '4K'
							? portrait
								? { width: 2048, height: 2880 }
								: { width: 3840, height: 2160 }
							: portrait
								? { width: 1024, height: 1440 }
								: { width: 1920, height: 1080 }
					const render = imageRenderer(imageModel, { signal })
					const basePrompt =
						entry.depicts?.characters?.join(', ') ||
						entry.depicts?.location ||
						entry.id
					const rendered = await render(
						target.instruction
							? `${basePrompt} (${target.instruction})`
							: basePrompt,
						[],
						targetSize,
						portrait,
					)
					if ('error' in rendered) {
						throw rendered.error
					}
					const processed = await postprocess(
						rendered.bytes,
						{
							mode: 'off',
							tier: 'anime',
							target: targetSize,
							fit: 'cover',
						},
						{ signal },
					)
					const webp = await sharp(processed).webp({ quality: 92 }).toBuffer()
					await project.writeFile(target.path, webp)
					return { status: 'drawn' as const, path: target.path }
				},
				adoptImage: async (assetId, source, commit) => {
					const registry = await resolveProjectRegistry(project, {
						level: 'work',
						volumeId,
						workId,
					})
					const entry = registry.entries.find((item) => item.id === assetId)
					if (!entry) {
						throw { code: 'not_found', message: '找不到目标素材。' }
					}
					const bytes = await project.readFile(source)
					await commit(new Map([[entry.path, bytes]]))
					return entry.path
				},
				redo: async (chapterId) =>
					crewApp
						.getHandlers()
						['workflow.chapter.retry'](
							{ workId, chapterId, startProduction: true },
							new AbortController().signal,
						),
				imageConcurrency: async () => {
					const cfg = await config.get()
					return 'configError' in cfg
						? 8
						: (cfg.production.textConcurrency ?? 8)
				},
			},
			{
				progress: (update) =>
					publish({
						scope: 'work',
						scopeId: workId,
						seq: 0,
						at: new Date().toISOString(),
						event: {
							type: 'action.progress',
							payload: { workId, ...update },
						},
					}),
				assetReplaced: (assetId) => {
					queueAssetSync(`${workId}:${assetId}`, async () => {
						await crewApp.recordExternalAssetReplaced(workId, assetId)
						publishBibleChanged({
							workId,
							volumeId: session.volumeId,
							reason: 'asset',
						})
					})
				},
			},
		)
	}

	async function releaseWorkSessions(workId: string) {
		const editorSession = editorWorks.get(workId)
		if (editorSession) {
			editorWorks.delete(workId)
			try {
				const { project } = await editorSession
				const { drainResourceLocks } = await loadEditorHistory()
				await drainResourceLocks(project)
				project.close()
			} catch (error) {
				console.error(
					'novelive: unable to close released editor session',
					error,
				)
			}
		}
	}

	async function shutdown() {
		await Promise.allSettled(
			[...editorWorks.values()].map(async (session) => {
				const { project } = await session
				const { drainResourceLocks } = await loadEditorHistory()
				await drainResourceLocks(project)
				project.close()
			}),
		)
		await Promise.allSettled([
			...pendingChapterSyncs.values(),
			...pendingAssetSyncs.values(),
		])
		editorWorks.clear()
	}

	const handle: EditorSessionManager = {
		editorWork,
		releaseWorkSessions,
		shutdown,
	}
	sessionImplByHandle.set(handle, {
		editorWork,
		revisionsFor,
		flushChapterSync,
		flushAssetSync,
	})
	return handle
}

function requireEditorImpl(manager: EditorSessionManager): EditorSessionImpl {
	const impl = sessionImplByHandle.get(manager)
	if (!impl) {
		throw { code: 'internal', message: '编辑器会话管理器未初始化' }
	}
	return impl
}

async function copyCandidateToEditorCache(
	project: Project,
	cacheDir: string,
	candidatePath: string,
): Promise<string> {
	const bytes = await project.readFile(candidatePath)
	const cachePath = `editor/${createHash('sha256').update(bytes).digest('hex')}${extname(candidatePath)}`
	const destination = join(cacheDir, cachePath)
	await mkdir(dirname(destination), { recursive: true })
	await writeFile(destination, bytes)
	return cachePath
}

export const editorHostModule: CapabilityHandlerModule<HostHandlerContext> = {
	capability: 'editor',
	register(registry, ctx) {
		const sessions = requireEditorImpl(ctx.editorSessions)

		registry.register('editor.resolveMark', async (input) => {
			const { editor } = await sessions.editorWork(input.workId)
			return editor.resolveMark(input)
		})
		registry.register('editor.rewriteScene', async (input, signal) =>
			(await sessions.revisionsFor(input.workId)).rewriteScene(input, signal),
		)
		registry.register('editor.applyRewrite', async (input) => {
			const snapshot = await (
				await sessions.revisionsFor(input.workId)
			).applyRewrite(input)
			await sessions.flushChapterSync(input.workId, input.chapterId)
			return snapshot
		})
		registry.register('editor.selectImage', async (input) => {
			const result = await (
				await sessions.revisionsFor(input.workId)
			).selectImage(input)
			await sessions.flushAssetSync(input.workId, input.assetId)
			return result
		})
		registry.register('editor.imageRevision', async (input) => ({
			revision: await (await sessions.revisionsFor(input.workId)).imageRevision(
				input.assetId,
			),
		}))
		registry.register('editor.regenerateImage', async (input, signal) => {
			const result = await (
				await sessions.revisionsFor(input.workId)
			).regenerateImage(input, signal)
			if (result.status !== 'candidates') return result
			const { project } = await sessions.editorWork(input.workId)
			return {
				...result,
				candidates: await Promise.all(
					result.candidates.map(async (candidate) => ({
						...candidate,
						cachePath: await copyCandidateToEditorCache(
							project,
							ctx.cacheDir,
							candidate.cachePath,
						),
					})),
				),
			}
		})
		registry.register('editor.pendingResults', async (input) => {
			const { results } = await (
				await sessions.revisionsFor(input.workId)
			).pendingResults(input)
			// Candidate cache paths inside the project tree are not resource URLs:
			// copy each into the content-addressed cache exactly like a fresh
			// regeneration does, so the picker can display re-attached candidates.
			const { project } = await sessions.editorWork(input.workId)
			return {
				results: await Promise.all(
					results.map(async (result) => {
						if (result.kind !== 'candidates') return result
						return {
							...result,
							candidates: await Promise.all(
								result.candidates.map(async (candidate) => ({
									...candidate,
									cachePath: await copyCandidateToEditorCache(
										project,
										ctx.cacheDir,
										candidate.cachePath,
									),
								})),
							),
						}
					}),
				),
			}
		})
		registry.register('editor.discardPending', async (input) =>
			(await sessions.revisionsFor(input.workId)).discardPending(input),
		)

		registry.register('editor.open', async (input) => {
			const { project, editor } = await sessions.editorWork(input.workId)
			const result = await editor.open(input)
			try {
				const entries = await Promise.all(
					result.registry.entries.map(async (entry) => {
						const unavailable = () => ({
							...entry,
							path: `editor/unavailable/${createHash('sha256').update(`${project.root}/${entry.id}`).digest('hex')}${extname(entry.path)}`,
						})
						if (entry.status === 'pending') return unavailable()
						let bytes: Buffer
						try {
							bytes = await project.readFile(entry.path)
						} catch (error) {
							if (isFsError(error, 'ENOENT')) return unavailable()
							throw error
						}
						const path = `editor/${createHash('sha256').update(bytes).digest('hex')}${extname(entry.path)}`
						const destination = join(ctx.cacheDir, path)
						await mkdir(dirname(destination), { recursive: true })
						await writeFile(destination, bytes)
						return { ...entry, path }
					}),
				)
				return { ...result, registry: { ...result.registry, entries } }
			} catch (error) {
				await editor.close({ ...input, editorId: result.editorId })
				throw error
			}
		})
		registry.register('editor.close', async (input) =>
			(await sessions.editorWork(input.workId)).editor.close(input),
		)
		registry.register('editor.editLine', async (input) => {
			const snapshot = await (
				await sessions.editorWork(input.workId)
			).editor.editLine(input)
			await sessions.flushChapterSync(input.workId, input.chapterId)
			return snapshot
		})
		registry.register('editor.editLines', async (input) => {
			const snapshot = await (
				await sessions.editorWork(input.workId)
			).editor.editLines(input)
			await sessions.flushChapterSync(input.workId, input.chapterId)
			return snapshot
		})
		registry.register('editor.undo', async (input) => {
			const result = await (
				await sessions.editorWork(input.workId)
			).editor.undo(input)
			await sessions.flushChapterSync(input.workId, input.chapterId)
			return result
		})
		registry.register('editor.snapshot', async (input) =>
			(await sessions.editorWork(input.workId)).editor.snapshotDetails(input),
		)
		registry.register('editor.history', async (input) => {
			const { project } = await sessions.editorWork(input.workId)
			const { listHistory } = await loadEditorHistory()
			return listHistory(project, input)
		})
		registry.register('editor.resolveHistoryAsset', async (input) => {
			const { project } = await sessions.editorWork(input.workId)
			// 读取面收口在两类 webp：历史归档（history/assets/…，before 缩略图）
			// 与注册表在册的生产素材（assets/…，after 缩略图——换图条目的新图
			// 记录的就是注册表路径）。`..`/反斜杠在词法层被拒，
			// project.readFile 另有 realpath 围堵，符号链接逃逸无路。
			if (
				!/^(?:history\/)?assets\/[a-z0-9][a-z0-9/_-]*\.webp$/.test(input.path)
			)
				return null
			let bytes: Buffer
			try {
				bytes = await project.readFile(input.path)
			} catch (error) {
				if (isFsError(error, 'ENOENT')) return null
				throw error
			}
			const cachePath = `editor/history/${createHash('sha256').update(bytes).digest('hex')}.webp`
			const destination = join(ctx.cacheDir, cachePath)
			await mkdir(dirname(destination), { recursive: true })
			await writeFile(destination, bytes)
			return { cachePath }
		})
		registry.register('editor.saveRules', async (input) => {
			const { project, volumeId } = await sessions.editorWork(input.workId)
			const { saveRules } = await loadEditorRules()
			return saveRules(project, volumeId, input)
		})
		registry.register('work.getSettings', async (input) => {
			const { project, volumeId } = await sessions.editorWork(input.workId)
			const { readSettings } = await loadEditorSettings()
			return readSettings(project, volumeId, input)
		})
		registry.register('work.saveSettings', async (input) => {
			const { project, volumeId } = await sessions.editorWork(input.workId)
			const { saveSettings } = await loadEditorSettings()
			const saved = await saveSettings(project, volumeId, input)
			// 与 config.update 相同：让在跑的制作会话换上新设置，还没开始的
			// 任务按新设置执行（PRD-7，后台刷新，见 refreshProductionSettings）。
			return saved
		})
		registry.register('work.restoreDerivedAccent', async (input) => {
			const { project, volumeId } = await sessions.editorWork(input.workId)
			const { restoreDerivedAccent } = await loadEditorSettings()
			const saved = await restoreDerivedAccent(project, volumeId, input)
			return saved
		})
	},
}
