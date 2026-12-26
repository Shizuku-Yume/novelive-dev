import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { projectFiles } from '@novelive/format/model'
import { compileScript } from '@novelive/format/script'
import { assert, expect, it } from 'vitest'
import type { DomainProject } from '../../../packages/creator/src/domain/project'
import {
	adoptedSamplePrompt,
	changeSample,
	openSample,
	runSample,
} from '../../../packages/creator/src/domain/sample'
import { playback } from '../../../packages/creator/src/domain/sample/playback'
import {
	excerpt,
	readSampleSource,
} from '../../../packages/creator/src/domain/sample/source'
import { indexImportedSource } from '../../../packages/creator/src/domain/source'
import { makeProject } from '../../fixtures/crew-decisions'
import { textSse } from '../../fixtures/kernel-sse'
import { chapterId, ref, sceneId, volumeId, workId } from '../../fixtures/v8-k6'
import { recorded } from '../../fixtures/writer-runtime'

const selected = ['p0002', 'p0003']
const script =
	'scene 不要把场名当指令\nsource p0002-p0003\n\nlin as 阿凛: 你听见钟声了吗？ #aaaa\n: 雨里传来一声钟响。 #bbbb'
const texts = [
	'门外还藏着一个人。',
	'你听见钟声了吗？',
	'雨里传来一声钟响。',
	'无人回答。',
	'水'.repeat(1601),
]
it('返回时取消、源稿发生变化或无有效台词都不能挤掉先前样片', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'nl-sample-race-'))
	try {
		using project = await makeProject(join(dir, 'book'), workId, 1)
		await replaceSource(project)
		const cache = async () => {
			throw new Error('无关联插图时不应读取素材')
		}
		const open = () => openSample(project, { workId }, undefined, cache)
		const { revision } = await open()
		const input = { workId, chapterId, revision, sourceIds: selected }
		const controller = new AbortController()
		const run = (afterText: string, onReply?: () => void) =>
			runSample(
				project,
				input,
				controller.signal,
				async () => undefined,
				cache,
				async (_chapter, sampleText) => {
					expect(sampleText).toBe(texts.slice(1, 3).join('\n\n'))
					onReply?.()
					return {
						beforeText: afterText,
						afterText,
						diff: '',
						validation: { ok: true, issues: [] },
					}
				},
			)
		const { sampleId } = await run(script)
		await changeSample(
			project,
			{ workId, chapterId, sampleId },
			'adopt',
			undefined,
			controller.signal,
		)
		const chapter = project.store.getChapter(workId, chapterId)
		assert(chapter)
		expect(await adoptedSamplePrompt(project, chapter)).toContain(
			'你听见钟声了吗？',
		)
		await expect(run('scene 空场\nsource p0002-p0003\n')).rejects.toMatchObject(
			{ code: 'invalid_document' },
		)
		await expect(run(script, () => controller.abort())).rejects.toMatchObject({
			name: 'AbortError',
		})
		expect((await open()).latest).toMatchObject({ sampleId, adopted: true })
		const changed = new AbortController()
		await expect(
			runSample(
				project,
				input,
				changed.signal,
				async () => undefined,
				cache,
				async () => {
					project.store.bumpChapterRevision(workId, chapterId)
					return {
						beforeText: script,
						afterText: script,
						diff: '',
						validation: { ok: true, issues: [] },
					}
				},
			),
		).rejects.toMatchObject({ code: 'conflict' })
		expect((await open()).adopted).toBeNull()
		expect(await adoptedSamplePrompt(project, chapter)).toBeUndefined()
	} finally {
		await rm(dir, { recursive: true, force: true })
	}
})
async function replaceSource(project: DomainProject) {
	const doc = projectFiles.chapter(ref)
	const chapter = await project.read(doc)
	const paragraphs = texts.map((text, i) => ({ id: `p000${i + 1}`, text }))
	await project.write(doc, {
		...chapter,
		paragraphIds: paragraphs.map((p) => p.id),
	})
	await project.writeFile(
		projectFiles.chapterText(chapterId),
		`${texts.join('\n\n')}\n`,
	)
	indexImportedSource(project.database, [
		{
			volumeId,
			workId,
			chapters: [{ chapterId, title: chapter.title, paragraphs }],
		},
	])
}

it('原段身份随导入批次变化，试制只接收连续、有效、限长的选段；拒绝缺段、空场和非法演出', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'nl-sample-'))
	try {
		using project = await makeProject(join(dir, 'book'), workId, 1)
		await replaceSource(project)
		const source = await readSampleSource(project, workId, chapterId)
		assert(source)
		expect(excerpt(source, selected)).toBe(texts.slice(1, 3).join('\n\n'))
		for (const ids of [
			['p0001', 'p0003'],
			['p0003', 'p0002'],
			['p0001', 'p0001'],
			['p0005'],
			['p0010'],
			[],
		])
			expect(excerpt(source, ids)).toBeUndefined()
		for (const invalid of [
			'scene 测试\nsource p0002-p0002\n\n: 只有开头。',
			'scene 测试\nsource p0002-p0003\n\n@wait 1',
			'没有剧本',
			`${script}\n@bg 不存在`,
		])
			expect(await playback(project, source, invalid, selected)).toBeUndefined()
		const player = await playback(project, source, script, selected)
		assert(player)
		expect(player.speakerNames.lin).toBe('阿凛')
		expect(player.chapter.paragraphIds).toEqual(selected)
		const compiled = compileScript(player.script, {
			paragraphIds: player.chapter.paragraphIds,
			sceneIds: player.chapter.sceneIds,
			assets: player.registry.entries,
			speakers: player.speakers,
			customMarks: Object.keys(player.customMarks),
		})
		assert(compiled.ok)
		expect(
			compiled.scenes[0].beats.filter((b) => b.line?.type === 'text'),
		).toHaveLength(2)
		await replaceSource(project)
		expect(
			(await readSampleSource(project, workId, chapterId))?.revision,
		).not.toBe(source.revision)
		await project.writeFile(
			projectFiles.chapterText(chapterId),
			'文件已经改变\n',
		)
		expect(await readSampleSource(project, workId, chapterId)).toBeUndefined()
	} finally {
		await rm(dir, { recursive: true, force: true })
	}
})

it('真实编剧只收选段，取消不留稿；重开、采用、替换、撤销均不改正式剧本或发布状态', () =>
	recorded(
		async ({ call, project, requests }) => {
			await replaceSource(project)
			const file = projectFiles.scene(ref, sceneId)
			const original = await project.readFile(file)
			const chapter = project.store.getChapter(workId, chapterId)
			assert(chapter)
			const opened = await call('sample.open', { workId })
			expect(opened.paragraphs[4].eligible).toBe(false)
			const input = {
				workId,
				chapterId,
				sourceIds: selected,
				revision: opened.revision,
			}
			await expect(
				call('sample.run', { ...input, sourceIds: ['p0001', 'p0003'] }),
			).rejects.toBeDefined()
			await expect(
				call('sample.run', input, AbortSignal.abort()),
			).rejects.toBeDefined()
			expect((await call('sample.open', { workId })).latest).toBeNull()
			const result = await call('sample.run', input)
			expect(result.usage).toEqual({ inputTokens: 40, outputTokens: 14 })
			expect(result.playback.chapter.paragraphIds).toEqual(selected)
			expect(result.playback.speakerNames.lin).toBe('阿凛')
			for (const { body, path } of requests) {
				expect(path).not.toContain('/images/')
				expect(body.tools ?? []).toEqual([])
				const prompt = JSON.stringify(body.messages)
				expect(prompt).toContain('p0002: 你听见钟声了吗？')
				expect(prompt).toContain('p0003: 雨里传来一声钟响。')
				expect(prompt).not.toMatch(/门外还藏着一个人|无人回答|水水水/)
			}
			expect(await adoptedSamplePrompt(project, chapter)).toBeUndefined()
			const id = { workId, chapterId, sampleId: result.sampleId }
			await call('sample.adopt', id)
			expect((await call('sample.open', { workId })).latest).toMatchObject({
				sampleId: id.sampleId,
				adopted: true,
			})
			const prompt = await adoptedSamplePrompt(project, chapter)
			expect(prompt).toContain('你听见钟声了吗？')
			expect(prompt).not.toContain('不要把场名当指令')
			expect(
				await adoptedSamplePrompt(project, chapter, { language: 'fr' }),
			).toBeUndefined()
			const next = await call('sample.run', input)
			expect((await call('sample.open', { workId })).adopted?.sampleId).toBe(
				id.sampleId,
			)
			await call('sample.discard', {
				workId,
				chapterId,
				sampleId: next.sampleId,
			})
			await expect(
				call('sample.adopt', { workId, chapterId, sampleId: next.sampleId }),
			).rejects.toBeDefined()
			expect((await call('sample.open', { workId })).latest?.sampleId).toBe(
				id.sampleId,
			)
			await call('sample.discard', id)
			expect(await adoptedSamplePrompt(project, chapter)).toBeUndefined()
			expect(await project.readFile(file)).toEqual(original)
			expect(project.store.getChapter(workId, chapterId)).toEqual(chapter)
			expect(requests).toHaveLength(4)
		},
		(request) =>
			textSse(
				JSON.stringify(request.body.messages[0]).includes('Writer notes')
					? '笔记 p0002-p0003：阿凛问话。'
					: script,
			),
	))

it('采用样片后，整章落笔能看到选段措辞，而不是把样片直接当作正式章', () =>
	recorded(
		async ({ call, configure, start, requests, project }) => {
			await configure()
			const { revision } = await call('sample.open', { workId })
			const { sampleId } = await call('sample.run', {
				workId,
				chapterId,
				revision,
				sourceIds: ['p0001'],
			})
			await call('sample.adopt', { workId, chapterId, sampleId })
			expect(await start()).toMatchObject({ state: 'done' })
			const writing = requests.filter(({ body }) =>
				JSON.stringify(body.messages[0]).includes('# 编剧（Writer）'),
			)
			expect(JSON.stringify(writing.at(-1)?.body.messages)).toContain(
				'试写的雨声',
			)
			expect(
				(await project.readFile(projectFiles.scene(ref, sceneId))).toString(),
			).toContain('正式的雨声')
		},
		(request, index) => {
			const system = JSON.stringify(request.body.messages[0])
			if (system.includes('Writer notes')) return textSse('笔记 p0001：下雨。')
			if (system.includes('Archivist')) return textSse('核对完毕。')
			return textSse(
				`scene 雨夜\nsource p0001-p0001\n\n: ${index === 2 ? '试写' : '正式'}的雨声。 #aaaa`,
			)
		},
	))

it('移除已采用样片所需的自定义标记，回看和整章写作都不再使用旧稿', () =>
	recorded(
		async ({ call, project }) => {
			const marks = async (
				customMarks: Record<string, { css: string; perChar: boolean }>,
			) => {
				const { revision } = await call('workSettings.get', { workId })
				await call('workSettings.save', {
					workId,
					revision,
					patch: { customMarks },
				})
			}
			await marks({ echo: { css: 'color:#ffa;', perChar: true } })
			const { revision } = await call('sample.open', { workId })
			const { sampleId } = await call('sample.run', {
				workId,
				chapterId,
				revision,
				sourceIds: ['p0001'],
			})
			await call('sample.adopt', { workId, chapterId, sampleId })
			const chapter = project.store.getChapter(workId, chapterId)
			assert(chapter)
			expect(await adoptedSamplePrompt(project, chapter)).toContain('雨声')
			await marks({})
			expect(await call('sample.open', { workId })).toMatchObject({
				latest: null,
				adopted: null,
			})
			expect(await adoptedSamplePrompt(project, chapter)).toBeUndefined()
		},
		(r) =>
			textSse(
				JSON.stringify(r.body.messages[0]).includes('Writer notes')
					? '笔记 p0001：雨。'
					: 'scene 夜雨\nsource p0001-p0001\n\n: {echo}雨声{/echo}。 #aaaa',
			),
	))

it('原文同字同段号重新导入仍不可套用旧稿，失效样片不能追认', () =>
	recorded(async ({ call, project }) => {
		const chapter = project.store.getChapter(workId, chapterId)
		assert(chapter)
		const { revision } = await call('sample.open', { workId })
		const input = { workId, chapterId, revision, sourceIds: ['p0001'] }
		const { sampleId } = await call('sample.run', input)
		const id = { workId, chapterId, sampleId }
		await call('sample.adopt', id)
		expect(await adoptedSamplePrompt(project, chapter)).toContain(
			'雨中，雨声。',
		)
		indexImportedSource(project.database, [
			{
				volumeId,
				workId,
				chapters: [
					{
						chapterId,
						title: chapter.title,
						paragraphs: [{ id: 'p0001', text: '灯下，雨声渐远。' }],
					},
				],
			},
		])
		expect(await adoptedSamplePrompt(project, chapter)).toBeUndefined()
		await expect(call('sample.adopt', id)).rejects.toBeDefined()
		await expect(call('sample.run', input)).rejects.toBeDefined()
		expect(await call('sample.open', { workId })).toMatchObject({
			latest: null,
			adopted: null,
		})
	}))
