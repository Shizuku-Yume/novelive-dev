import { randomUUID } from 'node:crypto'
import { validateReplacementRegex } from '../../contract/config-replacements'
import {
	type WriterCatalog,
	type WriterPreset,
	writerPreset,
} from '../../contract/writer'
import { preferences, writePreferences } from '../../domain/settings'
import { sampleWorkId } from '../../domain/usage'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'

function invalid(message: string): never {
	throw { code: 'invalid_config', message }
}
function validate(preset: WriterPreset) {
	if (!preset.name.trim() || !preset.id.trim())
		invalid('预设名称与标识不能为空。')
	const seen = new Set<string>()
	for (const [index, b] of preset.blocks.entries()) {
		if (seen.has(b.id)) invalid(`第 ${index + 1} 个提示块的标识重复。`)
		seen.add(b.id)
		if (b.position === 'system_start' && b.role !== 'system')
			invalid(`第 ${index + 1} 个提示块的系统首段必须使用系统角色。`)
		if (b.position === 'message_depth' && b.depth === undefined)
			invalid(`第 ${index + 1} 个提示块缺少深度。`)
	}
	for (const [index, r] of preset.writerSettings.replacements.entries()) {
		const issue = validateReplacementRegex(r.find, r.flags)
		if (issue) invalid(`第 ${index + 1} 条正则无效：${issue}`)
	}
	return {
		...preset,
		blocks: preset.blocks.map((b) =>
			b.source === 'custom' ? b : { ...b, content: '' },
		),
	}
}
function lookup(c: WriterCatalog, id: string) {
	return c.presets.find((p) => p.id === id) ?? invalid('找不到指定编剧预设。')
}
export const writerHandlerModule: CapabilityHandlerModule<CrewHandlerContext> =
	{
		capability: 'writer',
		register(registry, ctx) {
			const store = () =>
				ctx.deps.writerCatalog ?? invalid('当前运行时未连接编剧预设存储。')
			const save = async (input: WriterPreset) => {
				const preset = validate(input)
				await store().updateWriterCatalog((c) => ({
					...c,
					presets: c.presets.some((p) => p.id === preset.id)
						? c.presets.map((p) => (p.id === preset.id ? preset : p))
						: [...c.presets, preset],
				}))
				return preset
			}
			registry.register('writer.presets.list', async ({ workId }) => {
				const c = await store().readWriterCatalog()
				const id = workId
					? preferences(await ctx.openProjectForWork(workId), workId)
							.writerPresetId
					: undefined
				const overrideId = c.presets.find((p) => p.id === id)?.id ?? null
				return { ...c, overrideId, selectedId: overrideId ?? c.defaultId }
			})
			registry.register('writer.presets.save', ({ preset }) => save(preset))
			registry.register('writer.presets.copy', async ({ id, name }) => {
				const preset = lookup(await store().readWriterCatalog(), id)
				return save({
					...preset,
					id: randomUUID(),
					name,
					blocks: preset.blocks.map((b) => ({ ...b, id: randomUUID() })),
				})
			})
			registry.register('writer.presets.delete', ({ id }) =>
				store().updateWriterCatalog((c) => {
					lookup(c, id)
					return {
						presets: c.presets.filter((p) => p.id !== id),
						defaultId: c.defaultId === id ? null : c.defaultId,
					}
				}),
			)
			registry.register('writer.presets.default', ({ id }) =>
				store().updateWriterCatalog((c) => {
					if (id) lookup(c, id)
					return { ...c, defaultId: id }
				}),
			)
			registry.register('writer.presets.select', async ({ id, workId }) => {
				if (id) lookup(await store().readWriterCatalog(), id)
				const project = await ctx.openProjectForWork(workId)
				if (!project.store.getWork(workId)) invalid('找不到指定作品。')
				writePreferences(project, workId, { writerPresetId: id ?? undefined })
				return { id }
			})
			registry.register('writer.presets.import', async ({ json }) => {
				let value: unknown
				try {
					value = JSON.parse(json.replace(/^\uFEFF/, ''))
				} catch (error) {
					if (!(error instanceof SyntaxError)) throw error
					invalid('预设文件 JSON 无效：' + error.message)
				}
				if (!writerPreset.check(value))
					invalid('文件须包含单份预设的标识、名称、编剧设置和提示块。')
				return save(value)
			})
			registry.register('writer.presets.export', async ({ id }) => {
				const preset = lookup(await store().readWriterCatalog(), id)
				return {
					fileName: preset.name.replace(/[\\/:*?"<>|]/g, '_') + '.json',
					json: JSON.stringify(preset, null, 2) + '\n',
				}
			})
			registry.register('writer.presets.test', async (input, signal) =>
				ctx.runWrapped(async () => {
					const { chapterId, sceneId, sampleText } = input
					const preset = validate(input.preset)
					if (!input.workId && !sampleText)
						invalid('请选择作品章节或输入试写片段。')
					if (sceneId && (!chapterId || sampleText))
						invalid('选场试写需要指定章节，不能混入其他片段。')
					const workId = input.workId ?? sampleWorkId
					const project = await ctx.openProjectForWork(workId)
					const chapter = chapterId
						? project.store.getChapter(workId, chapterId)
						: project.store.listChapters(workId)[0]
					if (!chapter) invalid('找不到试写章节。')
					return ctx
						.ensureScheduler(workId, project)
						.previewWriting(chapter, { preset, sceneId, sampleText, signal })
				}),
			)
		},
	}
