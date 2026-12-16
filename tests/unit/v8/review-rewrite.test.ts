import { join } from 'node:path'
import { projectFiles } from '@novelive/format/model'
import { expect, it } from 'vitest'
import { computeWorkflowStepHash } from '../../../packages/creator/src/crew/workflow/steps'
import { readChapterScripts } from '../../../packages/creator/src/domain/script'
import {
	evaluateWorkflowPlan,
	writePreferences,
} from '../../../packages/creator/src/domain/settings'
import { indexImportedSource } from '../../../packages/creator/src/domain/source'
import {
	bindDecision,
	crewHarness,
	makeProject,
	noChapterModel,
	prepareVisualResult,
	volumeId,
} from '../../fixtures/crew-decisions'
import {
	kernelRequestText,
	kernelSse,
	kernelSseTurn,
	textSse,
} from '../../fixtures/kernel-sse'
import { tempdir } from '../../fixtures/tempdir'
import { workA as workId } from '../../fixtures/work-packages/series'
import type { RequestBody } from '../../fixtures/writer-runtime'

const chapterId = 'ch-3'
const ref = { workId, volumeId, chapterId }
const initial =
	'scene 潮声\nsource p0001-p0002\n\n: 风穿过旧灯塔。 #ac01\n\nscene 归航\nsource p0003-p0027\n\n: 末班船入港。 #ac02'
const shifted = initial
	.replace('p0001-p0002', 'p0001-p0003')
	.replace('p0003-p0027', 'p0004-p0027')
const equivalent = initial
	.replace('#ac01', '#bb01')
	.replace('#ac02', '#bb02')
	.replace('\n\n:', '\n\n\n:')
const fix1 = '把第三段归入首场，次场从第四段开始。'
const fix2 = '将首场改名为潮声初起，保留台词。'

const cases = [
	{
		name: '仅改场名，须重新审稿后才发布',
		revisions: [initial.replace('scene 潮声', 'scene 潮声初起')],
		fixes: [fix2],
		changed: true,
		repair: false,
	},
	{
		name: '仅改出处再仅改场名，第二次退回经校正后再审',
		revisions: [shifted, shifted.replace('scene 潮声', 'scene 潮声初起')],
		fixes: [fix1, fix2],
		changed: true,
		repair: true,
	},
	{
		name: '等价重交只改行号和排版，仍停机且不再请求审稿',
		revisions: [equivalent],
		fixes: [fix1],
		changed: false,
		repair: true,
	},
	{
		name: '首轮修正可复审，第二轮校正后原稿重交不发第三轮',
		revisions: [shifted, shifted],
		fixes: [fix1, fix2],
		changed: false,
		repair: true,
	},
]
type Scenario = (typeof cases)[number]

function offline({ revisions, fixes, repair }: Scenario) {
	let notes = 0
	let writes = 0
	let reviews = 0
	const drafts = [initial, ...revisions]
	if (repair)
		drafts.splice(
			-1,
			0,
			'scene 需要校正\nsource p0001-p0002\n\n: 不完整的稿件。',
		)
	return (_n: number, raw: string) => {
		const { messages, tools } = JSON.parse(raw) as RequestBody
		const system = JSON.stringify(messages[0])
		if (system.includes('Writer notes')) {
			if (++notes === 1) return kernelSse('script_read_chapter', { chapterId })
			return textSse('笔记 p0003：潮涨时风穿过灯塔。')
		}
		if (tools?.some((t) => t.function.name === 'review_submit')) {
			const phase = reviews++ % 3
			if (!phase)
				return kernelSseTurn('对照原文与现稿。', [
					{ name: 'source_read', args: { chapterId, limit: 27 } },
					{ name: 'script_read_chapter', args: { chapterId } },
				])
			if (phase === 2) return textSse('已提交本轮审稿。')
			const guidance = fixes[Math.floor(reviews / 3)]
			if (guidance)
				return kernelSseTurn('退回修改。', [
					{
						name: 'review_return_to_writer',
						args: {
							chapterId,
							summary: '请校正开场。',
							requiredFixes: [
								{
									sceneId: '12345678',
									lineId: 'ac01',
									sourceParagraphId: 'p0003',
									issue: '开场有误',
									guidance,
								},
							],
						},
					},
					{
						name: 'review_submit',
						args: {
							chapterId,
							verdict: 'revise',
							summary: '开场需要返修。',
							issues: [],
						},
					},
				])
			return kernelSse('review_submit', {
				chapterId,
				verdict: 'pass',
				summary: '已按要求修正。',
				issues: [],
			})
		}
		if (system.includes('Writer）')) {
			const draft = drafts[writes++]
			if (!draft) throw new Error('多发了编剧请求')
			return textSse(draft)
		}
		if (system.includes('Archivist')) return textSse('目录已核对。')
		throw new Error(`意外请求：${system.slice(0, 40)}`)
	}
}

async function book(root: string) {
	const p = await makeProject(root, workId, 3)
	const doc = projectFiles.chapter(ref)
	const paragraphs = Array.from({ length: 27 }, (_, i) => ({
		id: `p${String(i + 1).padStart(4, '0')}`,
		text: `海岸日记第${i + 1}段。`,
	}))
	await p.write(doc, {
		...(await p.read(doc)),
		paragraphIds: paragraphs.map(({ id }) => id),
		sceneIds: ['12345678', '87654321'],
	})
	await p.writeFile(
		projectFiles.scene(ref, '12345678'),
		'scene 准备时旧稿\nsource p0001-p0002\n\n: 旧潮。 #dc01\n',
	)
	await p.writeFile(
		projectFiles.scene(ref, '87654321'),
		'scene 老码头\nsource p0003-p0027\n\n: 旧船。 #dc02\n',
	)
	indexImportedSource(p.database, [
		{
			workId,
			volumeId,
			chapters: p.store
				.listChapters(workId)
				.map(({ chapterId: id, title }) => ({
					chapterId: id,
					title,
					paragraphs:
						id === chapterId
							? paragraphs
							: [{ id: 'p0001', text: '前置说明。' }],
				})),
		},
	])
	// 模型历史里没有落盘时的替换结果；另有一次旧的 script_read_chapter 工具读数。
	writePreferences(p, workId, {
		writerOverride: {
			style: '',
			constraints: '',
			replacements: [{ find: '旧灯塔', replace: '白灯塔' }],
		},
	})
	await prepareVisualResult({ project: p, workId, volumeId })
	return p
}

function latest(req: RequestBody) {
	return kernelRequestText({ messages: req.messages.slice(-1) })
}

it.each(cases)(
	'87：首个参与改编的是第三章（27段），$name',
	async (scenario) => {
		const { changed, revisions, fixes, repair } = scenario
		const root = await tempdir('rewrite-')
		for (const mode of ['record', 'strict'] as const) {
			const p = await book(join(root, mode))
			const h = crewHarness(root, mode, new Map([[workId, p]]), {
				offlineTurn: offline(scenario),
			})
			try {
				await h.call('workflow.applyPreset', { workId, preset: 'full_auto' })
				await h.call('workflow.update', {
					workId,
					scopeKind: 'work',
					steps: [
						...noChapterModel.map((s) => ({
							...s,
							enabled:
								s.stepId === 'chapter_write' || s.stepId === 'chapter_review',
						})),
						{
							stepId: 'outline',
							role: 'archivist',
							enabled: true,
							gate: 'manual',
						},
						{
							stepId: 'first_chapter_visual',
							role: 'painter',
							enabled: true,
							gate: 'auto',
						},
						{
							stepId: 'chapter_inspect',
							role: 'art_supervisor',
							enabled: false,
							gate: 'auto',
						},
						{
							stepId: 'ch1_playtest',
							role: 'producer',
							enabled: true,
							gate: 'auto',
						},
					],
				})
				await h.call('crew.start', { workId })
				await h.idle()
				const { decisionRef } = await h.item(workId)
				expect(decisionRef.decisionKind).toBe('outline')
				const layout = await h.call('workflow.outline.get', { workId })
				await h.call(
					'session.proposal.resolve',
					bindDecision(decisionRef, {
						baseRevisions: layout.baseRevisions,
						participation: layout.chapters.slice(0, 2).map((c) => ({
							workId,
							chapterId: c.chapterId,
							participatesInAdaptation: false,
						})),
					}),
				)
				await h.idle()
				expect(
					(await h.call('workflow.outline.get', { workId })).playerChapterIds,
				).toEqual([chapterId])
				const queue = await h.call('crew.queue', {})
				const requests = h.requests.map((raw) => JSON.parse(raw) as RequestBody)

				const saved = await readChapterScripts(p, ref)

				expect(queue.entries[0], queue.entries[0].reason).toMatchObject(
					changed
						? { state: 'done' }
						: {
								state: 'needs_attention',
								reason: '本章审稿重复要求返修，但剧本没有变化。',
							},
				)
				const reviewers = requests.filter((r) =>
					r.tools?.some((t) => t.function.name === 'review_submit'),
				)
				const reviewed = [
					initial,
					...(changed ? revisions : revisions.slice(0, -1)),
				]
				expect(reviewers).toHaveLength(reviewed.length * 3)
				for (const [i, current] of reviewed.entries()) {
					expect(latest(reviewers[i * 3])).toContain(`ch-3，第 ${i + 1} 轮审校`)
					for (const scene of current.split('\n\nscene '))
						expect(latest(reviewers[i * 3 + 1])).toContain(
							scene.replace('旧灯塔', '白灯塔'),
						)
					expect(latest(reviewers[i * 3 + 2])).toContain(
						i < fixes.length ? '需修改' : '通过',
					)
					if (fixes[i])
						expect(
							kernelRequestText({
								messages: reviewers[i * 3 + 2].messages.slice(-2),
							}),
						).toContain(`修改要求：${fixes[i]}`)
				}
				expect(saved.chapterRecord?.published).toBe(changed)
				expect(saved.scenes[0].parsed[0].title).toBe(
					changed ? '潮声初起' : '潮声',
				)
				expect(saved.scenes[0].parsed[0].source.to).toBe(
					revisions.length === 2 ? 'p0003' : 'p0002',
				)
				expect(saved.scenes.map((s) => s.source.trimEnd()).join('\n\n')).toBe(
					revisions.at(-1)?.replace('旧灯塔', '白灯塔'),
				)
				const writers = requests.filter((r) =>
					JSON.stringify(r.messages[0]).includes('Writer）'),
				)
				expect(writers).toHaveLength(1 + fixes.length + Number(repair))
				const prep = requests.filter((r) =>
					JSON.stringify(r.messages[0]).includes('Writer notes'),
				)
				expect(prep).toHaveLength(2 + fixes.length)
				expect(latest(prep[1])).toContain('准备时旧稿')
				expect(latest(writers[0])).not.toContain('准备时旧稿')
				expect(kernelRequestText(writers[0])).not.toContain(
					'本轮返修的完整现稿',
				)
				expect(latest(writers[0])).toContain('编写完整 .nvs 剧本初稿')
				expect(kernelRequestText(writers[0])).not.toContain('writer:standard')
				for (const [i, fix] of fixes.entries()) {
					const now = reviewed[i]
					for (const req of [prep[2 + i], writers[1 + i]]) {
						const last = kernelRequestText({ messages: req.messages.slice(-2) })
						expect(last).toContain(fix)
						expect(last).toContain('场景 12345678 / 句 #ac01 / 原文 p0003')
						expect(
							kernelRequestText(req).match(/本轮返修的完整现稿/g),
						).toHaveLength(1)
						expect(last).toContain('p0027: 海岸日记第27段。')
						for (const scene of now.split('\n\nscene '))
							expect(last).toContain(scene.replace('旧灯塔', '白灯塔'))
					}
					expect(latest(prep[2 + i])).not.toContain('直接输出修正后的完整')
				}
				for (const writer of writers.slice(1)) {
					expect(writer.tools).toBeUndefined()
					expect(String(writer.messages[0].content)).not.toMatch(
						/edit_scene|crew_sync_report|crew_propose_downstream/,
					)
					expect(String(writer.messages[0].content)).toContain('本轮不开放工具')
					expect(String(writer.messages[0].content)).toContain(
						'NVS 剧本完整语法规范',
					)
				}
				if (repair) {
					const final = writers[writers.length - 1]
					expect(latest(final)).toContain('章末：原文没有按顺序完整覆盖')
					expect(kernelRequestText(final)).toContain('不完整的稿件')
					expect(kernelRequestText(final)).toContain(fixes.at(-1))
					expect(kernelRequestText(final)).toContain('风穿过白灯塔。 #ac01')
					expect(kernelRequestText(final)).toContain(
						revisions.length === 2
							? 'source p0004-p0027'
							: 'source p0003-p0027',
					)
				}
			} finally {
				await h.shutdown()
				p.close()
			}
		}
	},
)

it('87：审稿区分显示名、续接、字幕和停顿；场号、行号、排版及导演动作不构成返修', async () => {
	const project = await makeProject(
		join(await tempdir('review-hash-'), 'book'),
		workId,
		1,
	)
	try {
		const chapter = { workId, volumeId, chapterId: 'ch-1' }
		const options = {
			project,
			resolveModel() {
				throw new Error('比较审稿输入不应请求模型。')
			},
		}
		const plan = evaluateWorkflowPlan(project, chapter)
		const hash = (
			stepId: 'chapter_review' | 'chapter_direct' = 'chapter_review',
		) =>
			computeWorkflowStepHash(
				{ project, options },
				{
					...chapter,
					stepId,
					role: stepId === 'chapter_review' ? 'reviewer' : 'director',
					plan,
				},
			)
		const file = projectFiles.scene(chapter, '12345678')
		const original =
			'scene 归航\nsource p0001\n\nrin as 船长: 归帆。 #ac01\n@caption 码头 #ac02\n@wait 0.5 #ac03\n'
		await project.writeFile(file, original)
		const review = await hash()
		const direct = await hash('chapter_direct')
		for (const [from, to] of [
			['船长', '旅人'],
			['归帆。', '归帆。 cont'],
			['码头', '码头 wait'],
			['0.5', '1.5'],
			['归帆。', '{em}归帆。{/em}'],
			['rin as', 'aki as'],
		]) {
			await project.writeFile(file, original.replace(from, to))
			expect(
				(await readChapterScripts(project, chapter)).scenes[0].diagnostics,
			).toEqual([])
			expect(await hash(), to).not.toBe(review)
		}
		const directed = original.replace('rin as', '@bg room/dusk\nrin as')
		await project.writeFile(file, directed)
		expect(await hash()).toBe(review)
		expect(await hash('chapter_direct')).toBe(direct)
		const doc = projectFiles.chapter(chapter)
		await project.write(doc, {
			...(await project.read(doc)),
			sceneIds: ['80ca65ab'],
		})
		await expect(hash()).rejects.toMatchObject({ code: 'scene_not_found' })
		await project.writeFile(
			projectFiles.scene(chapter, '80ca65ab'),
			original
				.replace('#ac01', '#0a20')
				.replace('source p0001\n', 'source p0001-p0001\n\n'),
		)
		expect(await hash()).toBe(review)
	} finally {
		project.close()
	}
})
