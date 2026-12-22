import { projectFiles } from '@novelive/format/model'
import type { StoryRole } from '../../contract/story'
import type { DomainProject } from '../../domain/project'
import { DomainProjectError } from '../../domain/project'
import { preferences } from '../../domain/settings'
import {
	describeStory,
	hooksPrompt,
	listRuns,
	parseStoryLine,
	readRun,
	readStory,
	removeRun,
	type StorySource,
	saveRun,
	storyMessages,
	turnPrompt,
	viewPrompt,
	vocabularyOf,
} from '../../domain/story'
import { type StoryRequest, tell } from '../services'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'

type Hooks = Map<string, { hook: string; heat: number }>
type Views = Record<string, Record<string, string>>

/** 长篇一次只写这么多章的开局提示，下次打开接着写。 */
const hookChapters = 12

const hooksFile = (workId: string) => `stories/${workId}/hooks.json`
const viewsFile = (workId: string) => `stories/${workId}/views.json`

async function readJson<T>(
	project: DomainProject,
	path: string,
	empty: T,
): Promise<T> {
	return (await project.exists(path))
		? JSON.parse((await project.readFile(path)).toString('utf8'))
		: empty
}

/** 提示词里用的语言名。 */
async function languageOf(
	project: DomainProject,
	{ workId, volumeId }: { workId: string; volumeId: string },
) {
	const work = await project.readOptional(projectFiles.work(volumeId, workId))
	const code = work?.language ?? 'zh-CN'
	return (
		{ 'zh-CN': '简体中文', 'zh-TW': '繁体中文' }[code] ??
		new Intl.DisplayNames(['zh-CN'], { type: 'language' }).of(code) ??
		code
	)
}

/** 改过剧本的场次要重新写提示和视角。 */
const versionOf = (scene: StorySource['world']['scenes'][number]) =>
	`${scene.sceneId}:${scene.lines.length}:${scene.lines.reduce((n, l) => (n * 31 + l.text.length) | 0, 7)}`

export const storyHandlerModule: CapabilityHandlerModule<CrewHandlerContext> = {
	capability: 'story',
	register(registry, ctx) {
		const open = async (workId: string) => {
			const project = await ctx.openProjectForWork(workId)
			const work = project.store.getWork(workId)
			if (!work) throw new DomainProjectError('not_found', '找不到作品', workId)
			return { project, ref: { workId, volumeId: work.volumeId } }
		}
		const target = async (
			project: DomainProject,
			workId: string,
			sessionId: string,
		) => {
			if (!ctx.deps.resolveModel)
				throw new DomainProjectError('not_found', '还没有配置语言模型。')
			const current = preferences(project, workId)
			// 和写剧本用同一个模型：文风一致，也不用另外配置。
			return ctx.deps.resolveModel('writer', {
				workId,
				sessionId,
				workOverrides: current.memberModelOverrides,
				workFastOverrides: current.memberFastModelOverrides,
			})
		}
		const ask = async (
			{ project, ref }: Awaited<ReturnType<typeof open>>,
			streamId: string,
			request: Pick<
				StoryRequest,
				'systemPrompt' | 'messages' | 'onLine' | 'signal'
			>,
		) =>
			tell({
				project,
				workId: ref.workId,
				target: await target(project, ref.workId, streamId),
				streamFn: ctx.deps.streamFn,
				fetch: ctx.deps.fetch,
				...request,
			})
		const storedHooks = async (
			project: DomainProject,
			workId: string,
			source: StorySource,
		) => {
			const stored = new Map(
				Object.entries(
					await readJson<Record<string, { hook: string; heat: number }>>(
						project,
						hooksFile(workId),
						{},
					),
				),
			)
			const hooks: Hooks = new Map()
			for (const scene of source.world.scenes) {
				const known = stored.get(versionOf(scene))
				if (known) hooks.set(scene.sceneId, known)
			}
			return hooks
		}

		registry.register('story.world', ({ workId }) =>
			ctx.runWrapped(async () => {
				const { project, ref } = await open(workId)
				const source = await readStory(project, ref)
				const hooks = await storedHooks(project, workId, source)
				const assets = await Promise.all(
					source.assets.map(async ({ filePath, description: _, ...asset }) => {
						const path = await ctx.copyProjectImageToCache(project, filePath)
						return path ? [{ ...asset, path }] : []
					}),
				)
				return {
					...describeStory(
						source,
						(id) => project.store.getChapter(workId, id)?.title ?? '',
						hooks,
					),
					assets: assets.flat(),
				}
			}),
		)

		registry.register('story.hooks', ({ workId }, signal) =>
			ctx.runWrapped(async () => {
				const opened = await open(workId)
				const { project, ref } = opened
				const source = await readStory(project, ref)
				const hooks = await storedHooks(project, workId, source)
				const missing = Map.groupBy(
					source.world.scenes.filter((s) => !hooks.has(s.sceneId)),
					(s) => s.chapterId,
				)
				const language = await languageOf(project, ref)
				const written = await Promise.allSettled(
					[...missing.values()].slice(0, hookChapters).map(async (scenes) => {
						let reply = ''
						await ask(opened, `story-hooks:${workId}`, {
							systemPrompt: '你为互动小说挑选开局。只输出要求的 JSON。',
							messages: [
								{
									role: 'user',
									content: hooksPrompt(source.world, scenes, language),
								},
							],
							onLine: (line) => {
								reply += `${line}\n`
							},
							signal,
						})
						const known = new Set(scenes.map((s) => s.sceneId))
						for (const row of JSON.parse(
							reply.slice(reply.indexOf('['), reply.lastIndexOf(']') + 1),
						) as { scene: string; hook: string; heat: number }[])
							if (known.has(row.scene) && row.hook)
								hooks.set(row.scene, {
									hook: String(row.hook),
									heat: Math.max(
										1,
										Math.min(5, Math.round(Number(row.heat)) || 3),
									),
								})
					}),
				)
				signal?.throwIfAborted()
				if (missing.size)
					await project.writeFile(
						hooksFile(workId),
						JSON.stringify(
							Object.fromEntries(
								source.world.scenes.flatMap((s) => {
									const hook = hooks.get(s.sceneId)
									return hook ? [[versionOf(s), hook]] : []
								}),
							),
						),
						signal,
					)
				// 写好的先留下；哪章没写成，再报出来。
				const failed = written.find((r) => r.status === 'rejected')
				if (failed && !hooks.size) throw failed.reason
				return {
					hooks: [...hooks].map(([sceneId, hook]) => ({ sceneId, ...hook })),
				}
			}),
		)

		registry.register(
			'story.view',
			({ workId, streamId, role, sceneId }, signal) =>
				ctx.runWrapped(async () => {
					const opened = await open(workId)
					const { project, ref } = opened
					const { world } = await readStory(project, ref)
					const scene = world.scenes.find((s) => s.sceneId === sceneId)
					if (!scene)
						throw new DomainProjectError('not_found', '找不到这一场。', sceneId)
					const key = `${versionOf(scene)}:${identity(role)}`
					const stored = await readJson<Views>(project, viewsFile(workId), {})
					if (stored[key]) return { lines: stored[key] }
					const narration = new Set(
						scene.lines.filter((l) => l.narration).map((l) => l.id),
					)
					const lines: Record<string, string> = {}
					if (narration.size)
						await ask(opened, streamId, {
							systemPrompt: '你改写视觉小说的叙述视角，只输出要求的行。',
							messages: [
								{
									role: 'user',
									content: viewPrompt(
										world,
										scene,
										role,
										await languageOf(project, ref),
									),
								},
							],
							onLine(line) {
								const [, lineId, text] =
									/^\s*([0-9a-f]{4})[|｜](?:旁白[|｜])?(.+)$/.exec(line) ?? []
								if (!lineId || !narration.has(lineId)) return
								lines[lineId] = text.trim()
								ctx.publishWorkEvent(workId, {
									type: 'story.view',
									payload: { streamId, lineId, text: lines[lineId] },
								})
							},
							signal,
						})
					await project.writeFile(
						viewsFile(workId),
						JSON.stringify({
							...(await readJson<Views>(project, viewsFile(workId), {})),
							[key]: lines,
						}),
						signal,
					)
					return { lines }
				}),
		)

		registry.register(
			'story.turn',
			(
				{ workId, streamId, role, anchor, chapterId, beats, now, opening },
				signal,
			) =>
				ctx.runWrapped(async () => {
					const opened = await open(workId)
					const { project, ref } = opened
					const source = await readStory(project, ref)
					const vocabulary = vocabularyOf(source, role, anchor)
					const messages = storyMessages(role, beats, now, opening)
					let steps = 0
					await ask(opened, streamId, {
						systemPrompt: turnPrompt({
							world: source.world,
							hooks: await storedHooks(project, workId, source),
							vocabulary,
							cgs: new Map(
								source.assets
									.filter((a) => a.kind === 'cg')
									.map((a) => [a.id, a.description.slice(0, 70)]),
							),
							role,
							anchor,
							chapterId,
							recent: messages
								.slice(-5)
								.map((m) => m.content)
								.join('\n'),
							language: await languageOf(project, ref),
						}),
						messages,
						onLine(line) {
							for (const step of parseStoryLine(line, vocabulary)) {
								steps++
								ctx.publishWorkEvent(workId, {
									type: 'story.step',
									payload: { streamId, step },
								})
							}
						},
						signal,
					})
					return { steps }
				}),
		)

		registry.register('story.runs', ({ workId }) =>
			ctx.runWrapped(async () => {
				const { project } = await open(workId)
				return { runs: await listRuns(project, workId) }
			}),
		)
		registry.register('story.load', ({ workId, runId }) =>
			ctx.runWrapped(async () => {
				const { project } = await open(workId)
				return readRun(project, workId, runId)
			}),
		)
		registry.register('story.save', ({ workId, run }) =>
			ctx.runWrapped(async () => {
				const { project } = await open(workId)
				await saveRun(project, workId, run)
				return {}
			}),
		)
		registry.register('story.remove', ({ workId, runId }) =>
			ctx.runWrapped(async () => {
				const { project } = await open(workId)
				await removeRun(project, workId, runId)
				return {}
			}),
		)
	},
}

const identity = (role: StoryRole) =>
	role.characterId ?? `${role.name}:${role.about ?? ''}`
