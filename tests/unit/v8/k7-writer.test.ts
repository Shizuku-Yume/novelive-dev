import { projectFiles } from '@novelive/format/model'
import { expect, it } from 'vitest'
import { parseImportedRegexRules } from '../../../packages/creator/src/config'
import type {
	WriterBlock,
	WriterPreset,
} from '../../../packages/creator/src/contract/writer'
import { startW4OfflineModelServer } from '../../e2e/support/agent-crew-w4-mock-server'
import { kernelSse, textSse } from '../../fixtures/kernel-sse'
import { chapterId, ref, sceneId, workId } from '../../fixtures/v8-k6'
import {
	draft,
	notes,
	recorded,
	writerReply,
} from '../../fixtures/writer-runtime'

const block = (
	id: string,
	position: WriterBlock['position'],
	source: WriterBlock['source'] = 'custom',
	depth?: number,
): WriterBlock => ({
	id,
	name: '不按名称取值' + id,
	role: position === 'system_start' ? 'system' : 'user',
	enabled: true,
	position,
	source,
	content: source === 'custom' ? id : '',
	...(depth !== undefined ? { depth } : {}),
})
const preset: WriterPreset = {
	id: 'rain',
	name: '雨的预设',
	writerSettings: {
		style: '创作者专属文风',
		constraints: '限制句长',
		sampling: { temperature: 0.47, topP: 0.73, maxOutputTokens: 777 },
		replacements: [
			{ name: '正文', find: '雨', replace: '雨声' },
			{ find: '雨声', replace: '雨音', flags: 'g', scope: 'body' },
			{ find: '雨', replace: '关闭', enabled: false },
			{ find: 'scene 雨夜', replace: 'scene 月夜', scope: 'full_script' },
		],
	},
	blocks: [
		block('创作者首段', 'system_start'),
		block('第二块', 'system_start'),
		block('风格', 'before_body', 'style'),
		block('要求', 'before_body', 'constraints'),
		block('深一甲', 'message_depth', 'custom', 1),
		block('深一乙', 'message_depth', 'custom', 1),
		{ ...block('深一系统', 'message_depth', 'custom', 1), role: 'system' },
		block('深二', 'message_depth', 'custom', 2),
		block('来源', 'message_depth', 'source', 2),
		block('设定', 'before_body', 'bible'),
		block('笔记', 'end', 'notes'),
		block('末尾', 'end'),
		{ ...block('不注入', 'end'), enabled: false },
	],
}
const transformed = 'scene 月夜\nsource p0001-p0001\n\n: 雨音中，雨音声。 #aaaa'

it('C33 C34 C35 C36 C37 S21 S22 S23 · JSON 交换、选择、真实备料与试写；按最终上下文定位，真实采样，不改稿', () =>
	recorded(async ({ call, project, requests }) => {
		const scene = projectFiles.scene(ref, sceneId)
		const before = await project.readFile(scene)
		expect(await call('writer.presets.save', { preset })).toEqual(preset)
		const file = await call('writer.presets.export', { id: preset.id })
		expect(file.fileName).toBe('雨的预设.json')
		expect(JSON.parse(Buffer.from(file.json).toString('utf8'))).toEqual(preset)
		await call('writer.presets.delete', { id: preset.id })
		expect(await call('writer.presets.import', { json: file.json })).toEqual(
			preset,
		)
		const copy = await call('writer.presets.copy', {
			id: preset.id,
			name: '副本',
		})
		expect(copy.id).not.toBe(preset.id)
		expect(copy.blocks[0].id).not.toBe(preset.blocks[0].id)
		await call('writer.presets.default', { id: copy.id })
		await call('writer.presets.select', { id: preset.id, workId })
		expect(await call('writer.presets.list', { workId })).toMatchObject({
			defaultId: copy.id,
			selectedId: preset.id,
			presets: [preset, copy],
		})
		await expect(
			call('writer.presets.import', { json: '[]' }),
		).rejects.toBeDefined()
		await expect(
			call('writer.presets.save', {
				preset: {
					...preset,
					writerSettings: {
						...preset.writerSettings,
						replacements: [
							preset.writerSettings.replacements[0],
							{ find: '[', replace: '' },
						],
					},
				},
			}),
		).rejects.toMatchObject({ message: expect.stringContaining('第 2 条正则') })
		await expect(
			call('writer.presets.import', {
				json: JSON.stringify({
					...preset,
					blocks: [preset.blocks[0], preset.blocks[0]],
				}),
			}),
		).rejects.toMatchObject({
			message: expect.stringContaining('第 2 个提示块'),
		})
		expect(
			parseImportedRegexRules('[{"find":"a","replace":"b"}]'),
		).toMatchObject({ ok: true, rules: [{ find: 'a', replace: 'b' }] })
		await call('crew.rules.add', {
			workId,
			role: 'writer',
			text: '首章修改学习：沿用石桥。',
		})
		const preview = await call('writer.presets.test', {
			workId,
			chapterId,
			preset,
		})
		expect(preview).toMatchObject({
			beforeText: draft,
			afterText: transformed,
			validation: { ok: true, issues: [] },
		})
		expect(preview.diff).toContain('雨音中')
		expect(requests).toHaveLength(2)
		const [prep, pen] = requests.map((r) => r.body)
		const tools = prep.tools?.map((t) => t.function.name) ?? []
		expect(tools).toContain('source_read')
		expect(tools).toContain('rules_list')
		expect(
			tools.every((name) =>
				[
					'source_read',
					'source_search',
					'bible_read',
					'bible_search',
					'script_read_chapter',
					'script_read_context',
					'rules_list',
					'writer_config_read',
				].includes(name),
			),
		).toBe(true)
		expect(prep.temperature).not.toBe(0.47)
		expect(pen).not.toHaveProperty('tools')
		expect(pen.temperature).toBe(0.47)
		expect(pen.top_p).toBe(0.73)
		expect(pen.max_tokens ?? pen.max_completion_tokens).toBe(777)
		const messages = pen.messages.map((m) =>
			typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
		)
		expect(messages[0].startsWith('创作者首段\n\n第二块')).toBe(true)
		expect(messages[0]).toContain('# 编剧（Writer）')
		const line = messages.join('\n')
		expect(line).not.toContain('不注入')
		expect(line).toContain('首章修改学习：沿用石桥。')
		expect(line).toContain('### 已揭示设定集摘要')
		expect(line).toContain('灯下，雨声渐远。')
		expect(messages.indexOf('深二')).toBeGreaterThan(0)
		expect(messages.indexOf('深二')).toBeLessThan(messages.indexOf(notes))
		expect(messages.indexOf(notes)).toBeLessThan(messages.indexOf('深一甲'))
		expect(messages.indexOf('深一甲') + 1).toBe(messages.indexOf('深一乙'))
		expect(messages.indexOf('创作者专属文风') + 1).toBe(
			messages.indexOf('限制句长'),
		)
		expect(messages.indexOf('深一乙') + 1).toBe(messages.indexOf('深一系统'))
		expect(pen.messages[messages.indexOf('深一系统')].role).toBe('system')
		expect(messages.slice(-2)).toEqual([notes, '末尾'])
		expect(messages[0]).toContain('创作者专属文风')
		expect(messages[0]).toContain('限制句长')
		expect(await project.readFile(scene)).toEqual(before)
		expect((await call('usage.list', { workId })).totals.requestCount).toBe(2)
		expect(
			project.store
				.listSessions(workId, { role: 'writer' })
				.every((s) => !s.inputHash && !s.progress?.validatedOutputRef),
		).toBe(true)
		expect((await call('crew.queue', {})).entries).toEqual([])
	}))

it('S22 · 多次不同的校验错误持续修正；整章交付后才记录复用凭据，同一任务与会话始终无工具落笔', () =>
	recorded(
		async ({ project, requests, call, configure, start }) => {
			await call('writer.presets.save', { preset })
			await call('writer.presets.select', { workId, id: preset.id })
			await configure()
			const result = await start()
			expect(result, JSON.stringify(result)).toMatchObject({ state: 'done' })
			const writer = project.store.findSessionByAnchor(
				workId,
				'writer',
				'chapter',
				chapterId,
			)!
			expect(writer.progress).toMatchObject({
				phase: 'validated',
				notesRef: expect.any(String),
				validatedOutputRef: { chapterId, sceneIds: [sceneId] },
			})
			expect(writer.inputHash).toBeTruthy()
			expect(
				(await project.readFile(projectFiles.scene(ref, sceneId)))
					.toString()
					.trim(),
			).toBe(transformed)
			expect(requests).toHaveLength(8)
			expect(JSON.stringify(requests[0].body.messages)).toContain('Archivist')
			expect(JSON.stringify(requests[1].body.messages)).toContain(
				'Writer notes',
			)
			for (const { body } of requests.slice(2))
				expect(body).not.toHaveProperty('tools')
			const records = (await call('usage.list', { workId })).records.filter(
				(r) => r.usage.role === 'writer',
			)
			expect(new Set(records.map((r) => r.usage.sessionId))).toEqual(
				new Set([writer.sessionId]),
			)
			expect(new Set(records.map((r) => r.usage.taskId)).size).toBe(1)
			expect(records).toHaveLength(7)
		},
		(r, n) =>
			n <= 2
				? writerReply(r)
				: textSse(n <= 7 ? '未交付，正在修正 ' + n : draft),
	))

it('C37 · 试写校验问题保留位置，选场改写验证出处和角色，不伪造有效稿', () =>
	recorded(
		async ({ call, project }) => {
			const before = await project.readFile(projectFiles.scene(ref, sceneId))
			const result = await call('writer.presets.test', {
				workId,
				chapterId,
				sceneId,
				preset,
			})
			expect(result.validation.ok).toBe(false)
			expect(result.validation.issues.join(' ')).toMatch(/原文出处/)
			expect(result.validation.issues.join(' ')).toMatch(/第 1 场第 .*未登记/)
			expect(await project.readFile(projectFiles.scene(ref, sceneId))).toEqual(
				before,
			)
		},
		(r, n) =>
			n === 1
				? writerReply(r)
				: textSse('scene 雨夜\nsource p0002-p0003\n\nghost: 雨。'),
	))

it('C37 · 不指定作品的片段试写独立记账，未设采样沿用供应商默认', () =>
	recorded(async ({ call, requests }) => {
		const result = await call('writer.presets.test', {
			preset: {
				...preset,
				writerSettings: { style: '', constraints: '', replacements: [] },
			},
			sampleText: '独立片段',
		})
		expect(result.beforeText).toBe(draft)
		expect(JSON.stringify(requests[1].body.messages)).toContain('独立片段')
		expect(requests[1].body.top_p).toBeUndefined()
		expect((await call('usage.list', {})).totals.requestCount).toBe(2)
		expect((await call('usage.list', { workId })).totals.requestCount).toBe(0)
	}))

it('离线 W4 能区分备料笔记和无工具 .nvs 落笔', async () => {
	const server = await startW4OfflineModelServer()
	try {
		for (const [content, expected] of [
			['# 编剧备料（Writer notes）', '备料笔记'],
			['# 编剧（Writer） .nvs', 'scene 雨夜走廊'],
		]) {
			const response = await fetch(server.baseUrl + '/v1/chat/completions', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					stream: true,
					messages: [{ role: 'system', content }],
				}),
			})
			expect(await response.text()).toContain(expected)
		}
		expect(server.requests.map((r) => r.roleHint)).toEqual([
			'writer_notes',
			'writer',
		])
	} finally {
		await server.close()
	}
})

it('编辑器选场改写走备料和相同预设落笔，生成差异供确认，不能直接覆盖当前场', () =>
	recorded(async ({ call, project, requests }) => {
		await call('writer.presets.save', { preset })
		await call('writer.presets.select', { workId, id: preset.id })
		const before = await project.readFile(projectFiles.scene(ref, sceneId))
		await project.writeFile(
			projectFiles.chapterText(chapterId),
			'灯下，雨声渐远。',
		)
		const { chapter } = await call('editor.snapshot', { workId, chapterId })
		const proposal = await call('editor.rewriteScene', {
			workId,
			chapterId,
			sceneId,
			instruction: '把这场改成夜雨。',
			expectedRevision: chapter.revision,
		})
		expect(proposal.sceneId).toBe(sceneId)
		expect(JSON.stringify(proposal.hunks)).toContain('雨音中')
		expect(requests).toHaveLength(2)
		expect(requests[0].body.tools?.length).toBeGreaterThan(0)
		expect(requests[1].body).not.toHaveProperty('tools')
		expect(requests[1].body.temperature).toBe(0.47)
		expect(JSON.stringify(requests[1].body.messages)).toContain(
			'把这场改成夜雨。',
		)
		expect(await project.readFile(projectFiles.scene(ref, sceneId))).toEqual(
			before,
		)
	}))

it('审校要求返修时使用同一编剧会话和无工具落笔，按新剧本再审，直到有效结论', () =>
	recorded(
		async ({ call, project, configure, start, requests }) => {
			await call('writer.presets.save', { preset })
			await call('writer.presets.select', { workId, id: preset.id })
			await configure({ review: true })
			const result = await start()
			expect(result, JSON.stringify(result)).toMatchObject({ state: 'done' })
			const pens = requests.filter((r) =>
				JSON.stringify(r.body.messages[0]).includes('Writer）'),
			)
			expect(pens).toHaveLength(2)
			expect(JSON.stringify(pens[1].body.messages)).toContain('请补石桥')
			expect(
				pens.every((r) => !('tools' in r.body) && r.body.temperature === 0.47),
			).toBe(true)
			const records = (await call('usage.list', { workId })).records.filter(
				(r) => r.usage.role === 'writer',
			)
			expect(new Set(records.map((r) => r.usage.sessionId)).size).toBe(1)
			expect(records).toHaveLength(4)
			expect(
				(await project.readFile(projectFiles.scene(ref, sceneId))).toString(),
			).toContain('石桥雨音中')
		},
		(r) => {
			const { tools, messages } = r.body
			if (tools?.some((t) => t.function.name === 'review_submit')) {
				const last = messages.at(-1)
				if (last?.role === 'tool') return textSse('已提交审校结论。')
				const redo = JSON.stringify(last).includes('第 1 轮审校')
				return kernelSse('review_submit', {
					chapterId,
					verdict: redo ? 'revise' : 'pass',
					summary: redo ? '请补石桥' : '已与原文核对。',
					issues: [],
				})
			}
			if (!tools && JSON.stringify(messages).includes('请补石桥'))
				return textSse(draft.replace(': 雨中', ': 石桥雨中'))
			return writerReply(r)
		},
	))

it('循环返回相同无效稿触发卡死，不把备料或旧稿当作成功', () =>
	recorded(
		async ({ project, configure, start, requests }) => {
			const before = await project.readFile(projectFiles.scene(ref, sceneId))
			await configure()
			const result = await start()
			expect(result).toMatchObject({
				state: 'needs_attention',
				reason: expect.stringContaining('未交付'),
			})
			const writer = project.store.findSessionByAnchor(
				workId,
				'writer',
				'chapter',
				chapterId,
			)!
			expect(writer.progress).toMatchObject({
				phase: 'writing',
				notesRef: expect.any(String),
			})
			expect(writer.progress?.validatedOutputRef).toBeUndefined()
			expect(writer.progress?.validationIssues).toContainEqual(
				expect.stringContaining('第 1 行'),
			)
			expect(writer.inputHash).toBeNull()
			expect(requests.filter((r) => !r.body.tools)).toHaveLength(2)
			expect(await project.readFile(projectFiles.scene(ref, sceneId))).toEqual(
				before,
			)
		},
		(r) => (r.body.tools ? writerReply(r) : textSse('这是同一个不合格剧本。')),
	))

it('卡死后从写作接续点继续，不重复备料，不把笔记算成交付', () =>
	recorded(
		async ({ call, project, requests, configure, start }) => {
			await configure()
			expect(await start()).toMatchObject({ state: 'needs_attention' })
			const writer = project.store.findSessionByAnchor(
				workId,
				'writer',
				'chapter',
				chapterId,
			)!
			const notesRef = writer.progress?.notesRef
			expect(notesRef).toBeTruthy()
			await call('crew.resume', { workId })
			await expect
				.poll(async () => (await call('crew.queue', {})).activeWorkId, {
					timeout: 10000,
				})
				.toBeNull()
			const fresh = project.store.getSession(writer.sessionId)!
			expect(
				fresh.progress,
				JSON.stringify((await call('crew.queue', {})).entries),
			).toMatchObject({ phase: 'validated', notesRef })
			expect(
				requests.filter((r) =>
					JSON.stringify(r.body.messages[0]).includes('Writer notes'),
				),
			).toHaveLength(1)
			expect(requests.at(-1)?.body).not.toHaveProperty('tools')
		},
		(r, n) => (n === 3 || n === 4 ? textSse('同一不合格剧本') : writerReply(r)),
	))
