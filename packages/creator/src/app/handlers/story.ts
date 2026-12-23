import { randomUUID } from 'node:crypto'
import { projectFiles } from '@novelive/format/model'
import sharp from 'sharp'
import { applyReplacements } from '../../config'
import type { StoryRole } from '../../contract/story'
import { alike, letterPairs } from '../../crew'
import { compileArtPrompt } from '../../crew/tools'
import type { DomainProject } from '../../domain/project'
import { DomainProjectError } from '../../domain/project'
import { preferences } from '../../domain/settings'
import {
	describeStory,
	hooksPrompt,
	introduce,
	listRuns,
	parsePicture,
	parseStoryLine,
	picturePrompt,
	placePrompt,
	readRun,
	readStory,
	removeRun,
	StoryShelf,
	type StorySource,
	saveRun,
	storyMessages,
	turnPrompt,
	viewPrompt,
	vocabularyOf,
} from '../../domain/story'
import { type StoryRequest, tell } from '../services'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'
import { writerSettingsOf } from './writer'

type Hooks = Map<string, { hook: string; heat: number }>
type Views = Record<string, Record<string, string>>

/** 长篇一次只写这么多章的开局提示，下次打开接着写。 */
const hookChapters = 12

const hooksFile = 'hooks.json'
const viewsFile = 'views.json'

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
		const open = async ({
			workId,
			version,
		}: {
			workId: string
			version?: number
		}) => {
			const installed =
				version === undefined
					? undefined
					: await ctx.deps.openInstalled?.(workId, version)
			const project =
				installed?.project ??
				(version === undefined
					? await ctx.openProjectForWork(workId)
					: undefined)
			const work = project?.store.getWork(workId)
			if (!project || !work) {
				installed?.project.close()
				throw new DomainProjectError('not_found', '找不到作品', workId)
			}
			return {
				project,
				ref: { workId, volumeId: work.volumeId },
				shelf: new StoryShelf(installed?.dataDir ?? project.root, workId),
				// 工程由应用一直开着；作品包用完就关，免得更新和卸载时被占用。
				[Symbol.dispose]: () => installed?.project.close(),
			}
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
		const storedHooks = async (shelf: StoryShelf, source: StorySource) => {
			const stored = new Map(
				Object.entries(
					(await shelf.read<Record<string, { hook: string; heat: number }>>(
						hooksFile,
					)) ?? {},
				),
			)
			const hooks: Hooks = new Map()
			for (const scene of source.world.scenes) {
				const known = stored.get(versionOf(scene))
				if (known) hooks.set(scene.sceneId, known)
			}
			return hooks
		}

		registry.register('story.world', (input) =>
			ctx.runWrapped(async () => {
				using opened = await open(input)
				const { project, ref, shelf } = opened
				const source = await readStory(project, ref)
				const hooks = await storedHooks(shelf, source)
				const assets = await Promise.all(
					source.assets.map(async ({ filePath, description: _, ...asset }) => {
						const path = await ctx.copyProjectImageToCache(project, filePath)
						return path ? [{ ...asset, path }] : []
					}),
				)
				const pictures = await Promise.all([
					...(await shelf.pictures()).map((id) => pictureOf(shelf, id)),
					...Object.keys(await shelf.places()).map((id) =>
						pictureOf(shelf, id, 'location'),
					),
				])
				return {
					...describeStory(
						source,
						(id) => project.store.getChapter(ref.workId, id)?.title ?? '',
						hooks,
					),
					assets: [...assets.flat(), ...pictures.flat()],
				}
			}),
		)

		registry.register('story.hooks', (input, signal) =>
			ctx.runWrapped(async () => {
				using opened = await open(input)
				const { project, ref, shelf } = opened
				const source = await readStory(project, ref)
				const hooks = await storedHooks(shelf, source)
				const missing = Map.groupBy(
					source.world.scenes.filter((s) => !hooks.has(s.sceneId)),
					(s) => s.chapterId,
				)
				const language = await languageOf(project, ref)
				const written = await Promise.allSettled(
					[...missing.values()].slice(0, hookChapters).map(async (scenes) => {
						let reply = ''
						await ask(opened, `story-hooks:${ref.workId}`, {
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
									hook: String(row.hook).replace(/[。.]$/, ''),
									heat: Math.max(
										1,
										Math.min(5, Math.round(Number(row.heat)) || 3),
									),
								})
					}),
				)
				signal?.throwIfAborted()
				if (missing.size)
					await shelf.write(
						hooksFile,
						Object.fromEntries(
							source.world.scenes.flatMap((s) => {
								const hook = hooks.get(s.sceneId)
								return hook ? [[versionOf(s), hook]] : []
							}),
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
			({ workId, version, streamId, role, sceneId }, signal) =>
				ctx.runWrapped(async () => {
					using opened = await open({ workId, version })
					const { project, ref, shelf } = opened
					const { world } = await readStory(project, ref)
					const scene = world.scenes.find((s) => s.sceneId === sceneId)
					if (!scene)
						throw new DomainProjectError('not_found', '找不到这一场。', sceneId)
					const key = `${versionOf(scene)}:${identity(role)}`
					const stored = (await shelf.read<Views>(viewsFile)) ?? {}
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
					await shelf.write(
						viewsFile,
						{ ...(await shelf.read<Views>(viewsFile)), [key]: lines },
						signal,
					)
					return { lines }
				}),
		)

		registry.register(
			'story.turn',
			(
				{
					workId,
					version,
					streamId,
					role,
					anchor,
					chapterId,
					beats,
					now,
					opening,
				},
				signal,
			) =>
				ctx.runWrapped(async () => {
					using opened = await open({ workId, version })
					const { project, ref, shelf } = opened
					const source = await readStory(project, ref)
					const places = await shelf.places()
					const known = vocabularyOf(source, role, anchor)
					const vocabulary = {
						...known,
						backgrounds: new Set([
							...known.backgrounds,
							...Object.keys(places),
						]),
					}
					for (const beat of beats) introduce(vocabulary, beat)
					const messages = storyMessages(role, beats, now, opening)
					const writer = await writerSettingsOf(ctx.deps, project, workId)
					let steps = 0
					let closed = false
					let reply = ''
					const said: ReturnType<typeof letterPairs>[] = []
					// 续写时：正文已经够了就只收记录行，不够才接着收正文。
					let resumed: 'records' | 'more' | undefined
					const request = {
						systemPrompt: turnPrompt({
							world: source.world,
							earlier: source.earlier,
							hooks: await storedHooks(shelf, source),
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
							style: writer.style,
							places,
						}),
						onLine(line: string) {
							if (resumed === 'records' && !line.trim().startsWith('#')) return
							reply += `${line}\n`
							for (const step of parseStoryLine(line, vocabulary)) {
								if (step.type === 'say') {
									step.text =
										applyReplacements(step.text, writer.replacements) ||
										step.text
									const pairs = letterPairs(step.text)
									// 模型续写时常从头复述，说过的不再说。
									if (
										resumed &&
										pairs.size > 3 &&
										said.some((old) => alike(old, pairs))
									)
										continue
									said.push(pairs)
								}
								steps++
								if (step.type === 'say') introduce(vocabulary, step)
								closed ||= step.type === 'choices' || step.type === 'ending'
								ctx.publishWorkEvent(workId, {
									type: 'story.step',
									payload: { streamId, step },
								})
							}
						},
						signal,
					}
					await ask(opened, streamId, { ...request, messages })
					// 有时只写一两句就停：接着写完，别让玩家对着空场。
					if (!closed && reply.trim()) {
						resumed = said.length > 4 ? 'records' : 'more'
						await ask(opened, streamId, {
							...request,
							messages: [
								...messages,
								{ role: 'assistant', content: reply },
								{
									role: 'user',
									content:
										resumed === 'records'
											? '（剧情写到这里就好。只补写最后几行 # 记录，#在 和 #可以 一定要有。）'
											: '（还没写完。不要重复上面的，接着往下写：把我刚才的话回应了，再写最后几行 # 记录，#可以 一定要有。）',
								},
							],
						})
					}
					return { steps }
				}),
		)

		const pictureOf = async (
			shelf: StoryShelf,
			id: string,
			kind: 'cg' | 'location' = 'cg',
		) => {
			const path = await ctx.copyProjectImageToCache(
				shelf,
				shelf.pictureFile(id),
			)
			return path ? [{ id, kind, path }] : []
		}
		registry.register(
			'story.paint',
			({ role, beats, now, looks, place, ...input }, signal) =>
				ctx.runWrapped(async () => {
					if (!ctx.deps.drawPicture)
						throw new DomainProjectError('not_found', '还没有配置图片模型。')
					using opened = await open(input)
					const { project, ref, shelf } = opened
					const { world, assets } = await readStory(project, ref)
					const byId = new Map(assets.map((a) => [a.id, a]))
					const cast = world.bible.character.flatMap((c) => {
						const look = looks.find((id) => id.split('/')[0] === c.id)
						return look ? [{ id: c.id, name: c.name, look, card: c }] : []
					})
					const scenery = byId.get(now.background ?? '')
					let reply = ''
					await ask(opened, `story-paint:${ref.workId}`, {
						systemPrompt: '你为视觉小说构思插图，只输出要求的几行。',
						messages: [
							{
								role: 'user',
								content: place
									? placePrompt(role, beats, now)
									: picturePrompt(
											role,
											beats,
											now,
											scenery?.description ?? now.where ?? '',
											cast,
										),
							},
						],
						onLine: (line) => {
							reply += `${line}\n`
						},
						signal,
					})
					const { people, ...slots } = parsePicture(reply)
					if (!slots.subject)
						throw new DomainProjectError(
							'conflict',
							'没想好这一幕怎么画，请再试一次。',
						)
					const drawn = place
						? []
						: cast.filter((c) => people.includes(c.id)).slice(0, 3)
					// 现成的插画最能说明这部作品怎么画；没有就看眼前的场景。画地方时看别处的背景。
					const sample =
						assets.find((a) => a.kind === (place ? 'location' : 'cg')) ??
						assets.find((a) => a.kind === (place ? 'variant' : 'cg')) ??
						scenery
					const wanted = [
						{ asset: sample, role: 'style', label: 'style reference' },
						{
							asset: scenery === sample ? undefined : scenery,
							role: 'location',
							label: 'place where this happens',
						},
						...drawn.map((c) => ({
							asset: byId.get(c.look),
							role: 'identity' as const,
							label: `design of ${c.name}`,
						})),
					] as const
					// 玩家补画过的地方不在作品素材里，从这部作品的故事里取。
					const visited = !place && !scenery && now.background
					const references = await Promise.all([
						...(visited && (await shelf.places())[visited]
							? [
									shelf.readFile(shelf.pictureFile(visited)).then((bytes) => ({
										path: visited,
										role: 'location' as const,
										label: 'place where this happens',
										bytes,
									})),
								]
							: []),
						...wanted.flatMap(({ asset, role, label }) =>
							asset
								? [
										project.readFile(asset.filePath).then((bytes) => ({
											path: asset.filePath,
											role,
											label,
											bytes,
										})),
									]
								: [],
						),
					])
					const bytes = await ctx.deps.drawPicture(project, ref.workId, {
						prompt: compileArtPrompt({
							kind: place ? 'location' : 'cg',
							description: slots.subject,
							style: world.bible.style.map((x) => x.description).join('\n'),
							slots,
							references,
							characters: drawn.map((c) => c.card),
						}),
						references: references.map((r) => r.bytes),
						signal: signal ?? new AbortController().signal,
					})
					const id = place
						? `place-${randomUUID().slice(0, 8)}`
						: `story-${randomUUID()}`
					await shelf.savePicture(
						id,
						await sharp(bytes).webp({ quality: 90 }).toBuffer(),
					)
					if (place) await shelf.addPlace(id, now.where ?? slots.subject)
					const [picture] = await pictureOf(
						shelf,
						id,
						place ? 'location' : 'cg',
					)
					return picture
				}),
		)

		registry.register('story.runs', (input) =>
			ctx.runWrapped(async () => {
				using opened = await open(input)
				return { runs: await listRuns(opened.shelf) }
			}),
		)
		registry.register('story.load', ({ runId, ...input }) =>
			ctx.runWrapped(async () => {
				using opened = await open(input)
				return readRun(opened.shelf, runId)
			}),
		)
		registry.register('story.save', ({ run, ...input }) =>
			ctx.runWrapped(async () => {
				using opened = await open(input)
				await saveRun(opened.shelf, run)
				return {}
			}),
		)
		registry.register('story.remove', ({ runId, ...input }) =>
			ctx.runWrapped(async () => {
				using opened = await open(input)
				await removeRun(opened.shelf, runId)
				return {}
			}),
		)
	},
}

const identity = (role: StoryRole) =>
	role.characterId ?? `${role.name}:${role.about ?? ''}`
