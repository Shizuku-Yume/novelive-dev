import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { formatVersion, projectFiles } from '@novelive/format/model'
import { expect, it, onTestFinished } from 'vitest'
import { createArtDirectTool } from '../../../packages/creator/src/crew/tools/art/direct'
import { screenDraft } from '../../../packages/creator/src/crew/tools/art/screening'
import { DirectDelivery } from '../../../packages/creator/src/crew/workflow/plan/dispatch'
import { directPrompt } from '../../../packages/creator/src/crew/workflow/steps/direct'
import {
	type Narration,
	readVisiblePlan,
	type VisibleChange,
	visibleLineKeys,
} from '../../../packages/creator/src/domain/screening'
import { makeProject } from '../../fixtures/crew-decisions'
import { chapterId, ref, sceneId, volumeId, workId } from '../../fixtures/v8-k6'

const next = '87654321'
const hall = 'hall/day'
const ada = 'ada/coat/neutral'
const ben = 'ben/coat/neutral'
const eve = 'eve/coat/neutral'
const bg = { op: 'bg', asset: hall, atLineId: '' } as const
const show = { op: 'show', asset: ada, slot: 'left', atLineId: '' } as const
const guest = {
	id: eve,
	kind: 'character',
	name: '来客',
	description: '灰色外衣',
} as const

async function fixture(
	bodies: Record<string, string>,
	facts: VisibleChange[] = [],
	narration: Narration[] = [],
) {
	const root = await mkdtemp(join(tmpdir(), 'nl-direct-visible-'))
	const project = await makeProject(join(root, 'project'), workId, 1)
	onTestFinished(async () => {
		project.close()
		await rm(root, { recursive: true, force: true })
	})
	const ids = Object.keys(bodies)
	const chapter = await project.read(projectFiles.chapter(ref))
	await project.write(projectFiles.chapter(ref), { ...chapter, sceneIds: ids })
	const keys = new Map<string, Record<string, string>>()
	for (const [id, body] of Object.entries(bodies)) {
		const source = `scene 门外\nsource p0001-p0001\n\n${body}\n`
		await project.writeFile(projectFiles.scene(ref, id), source)
		keys.set(id, visibleLineKeys(source))
	}
	await project.write(
		projectFiles.assetRegistry({ level: 'work', volumeId, workId }),
		{
			formatVersion,
			entries: [hall, ada, ben].map((id) => ({
				id,
				type: id === hall ? ('location' as const) : ('character' as const),
				status: 'drawn' as const,
				path: `media/${id}.png`,
				aliases: [],
			})),
		},
	)
	const session = (role: 'director' | 'reviewer') =>
		project.store.createSession({
			workId,
			role,
			anchorKind: 'chapter',
			anchorId: chapterId,
			origin: 'pipeline',
			title: role,
		}).sessionId
	if (facts.length || narration.length)
		project.store.appendSessionEntry({
			sessionId: session('reviewer'),
			kind: 'tool',
			actor: 'reviewer',
			content: {
				message: {
					role: 'toolResult',
					toolName: 'review_submit',
					details: {
						chapterId,
						ok: true,
						record: {
							chapterId,
							narration: narration.map((fact) => ({
								...fact,
								lineKey: keys.get(fact.sceneId)?.[fact.lineId],
							})),
							visibleChanges: facts.map((fact) => ({
								...fact,
								lineKey: keys.get(fact.sceneId)?.[fact.lineId],
							})),
						},
					},
				},
			},
		})
	const sessionId = session('director')
	const direction = new DirectDelivery(chapterId, ids, true)
	const tool = createArtDirectTool({
		project,
		workId,
		volumeId,
		role: 'director',
		sessionId,
		direction,
	})
	const source = async (id = sceneId) =>
		(await project.readFile(projectFiles.scene(ref, id))).toString()
	return {
		project,
		direction,
		source,
		resume() {
			const resumed = new DirectDelivery(chapterId, ids, true)
			resumed.restore(
				project.store
					.listSessionEntries(sessionId)
					.map((e) => e.content.message),
			)
			return resumed
		},
		prompt: () => directPrompt(project, project.store.listChapters(workId)[0]),
		async submit(...scenes: Parameters<typeof tool.execute>[1]['scenes']) {
			const result = await tool.execute('direct', {
				chapterId,
				summary: '随剧情调度。',
				scenes,
			})
			project.store.appendSessionEntry({
				sessionId,
				kind: 'tool',
				actor: 'director',
				content: {
					message: { role: 'toolResult', toolName: 'art_direct', ...result },
				},
			})
			return result
		},
		async plan() {
			return readVisiblePlan(
				project,
				workId,
				chapterId,
				await Promise.all(
					ids.map(async (sceneId) => ({ sceneId, nvs: await source(sceneId) })),
				),
			)
		},
	}
}

it('前场补交改变继承的亮度，只重开失效场；热续交和中断恢复使用同一回执', async () => {
	const third = 'fedcba98'
	const h = await fixture(
		{
			[sceneId]: ': 灯亮着。 #aaaa',
			[next]: ': 天色暗下。 #bbbb',
			[third]: ': 重新亮了。 #cccc',
		},
		[
			{ sceneId: next, lineId: 'bbbb', change: '天暗下来' },
			{ sceneId: third, lineId: 'cccc', change: '灯光恢复' },
		],
	)
	const light = (value: number) => ({
		op: 'filter' as const,
		atLineId: '',
		value,
	})
	const decisions = [{ lineId: 'bbbb', mode: 'light' as const }]
	await h.submit(
		{ sceneId, directives: [{ op: 'hide', atLineId: '' }] },
		{ sceneId: next, directives: [bg, light(0.4)], decisions },
		{
			sceneId: third,
			directives: [light(1)],
			decisions: [{ lineId: 'cccc', mode: 'light' }],
		},
	)
	expect(h.direction.remaining).toEqual(new Set([sceneId]))
	const oldB = await h.source(next)
	const oldC = await h.source(third)
	const retry = await h.submit({ sceneId, directives: [bg, light(0.4)] })
	expect(retry.content[0]).toMatchObject({
		text: expect.stringContaining('#bbbb'),
	})
	for (const delivery of [h.direction, h.resume()]) {
		expect(delivery.remaining).toEqual(new Set([next]))
		expect(delivery.reminder).toContain('#bbbb')
		expect(() => delivery.verify()).toThrow(next)
	}
	expect((await h.plan()).decisions.map((d) => d.sceneId)).toEqual([third])
	expect(await h.source(next)).toBe(oldB)
	const repair = await h.submit({
		sceneId: next,
		replaceScene: true,
		directives: [bg, light(0.8)],
		decisions,
	})
	expect(repair.isError, JSON.stringify(repair.content)).not.toBeTruthy()
	expect(await h.source(next)).toContain('@filter brightness value 0.8')
	expect(await h.source(next)).not.toContain('0.4')
	expect(await h.source(third)).toBe(oldC)
	expect(h.resume().remaining.size).toBe(0)
	expect((await h.plan()).decisions.map((d) => d.sceneId)).toEqual([
		next,
		third,
	])
})

it('替换空调度能够消除旧亮度和恢复指令，不删手写运镜及模糊', async () => {
	const h = await fixture({
		[sceneId]:
			'@camera sway\n@filter brightness value 0.4\n: 变暗了。 #aaaa\n@filter none\n: 门开了。 #bbbb\n@filter blur value 0.5\n: 看不见。 #cccc\n@filter none\n: 恢复清晰。 #dddd',
	})
	h.direction.revising = true
	const result = await h.submit({ sceneId, replaceScene: true, directives: [] })
	expect(result.isError).not.toBeTruthy()
	const source = await h.source()
	expect(source).not.toContain('@filter brightness')
	expect(source).not.toContain('@filter none\n: 门开了。')
	expect(source).toContain('@filter blur value 0.5')
	expect(source).toContain('@filter none\n: 恢复清晰。')
	expect(source).toContain('@camera sway')
})

it('补交清退已交场次依赖的说话人时只重开那场，不改后场文件', async () => {
	const h = await fixture({
		[sceneId]: '@bg hall/day\n@show ada/coat/neutral left\n: 暮色。 #aaaa',
		[next]: 'ada: 你还在吗？ #bbbb',
	})
	await h.submit({ sceneId: next, directives: [] })
	const old = await h.source(next)
	await h.submit({
		sceneId,
		directives: [{ op: 'hide', target: 'ada', atLineId: 'aaaa' }],
	})
	expect(h.resume().remaining).toEqual(new Set([next]))
	expect(h.direction.reminder).toContain('#bbbb')
	expect(await h.source(next)).toBe(old)
})

it('整章提交只退回缺项场，不重复写入已完成的一拍插画或为画中对手预画整套立绘', async () => {
	const h = await fixture(
		{
			[sceneId]:
				': 两人僵持。 #aaaa\n: 她伸手却抓了个空。 #bbbb\n: 他抽回手。 #cccc',
			[next]: ': 外面很暗。 #bbbb',
		},
		[
			{ sceneId, lineId: 'bbbb', change: '伸手落空' },
			{ sceneId: next, lineId: 'bbbb', change: '院外天黑' },
		],
	)
	const prompt = await h.prompt()
	expect(prompt).toContain(`场景 ${sceneId} #bbbb："伸手落空"`)
	expect(prompt).toContain(`场景 ${next} #bbbb："院外天黑"`)
	const result = await h.submit(
		{
			sceneId,
			directives: [
				bg,
				{ op: 'cg', asset: 'cg-miss', atLineId: 'bbbb' },
				{ op: 'cg', asset: 'none', atLineId: 'cccc' },
			],
			newAssets: [
				guest,
				{
					kind: 'cg',
					id: 'cg-miss',
					name: '落空',
					description: '双方手指错开',
					characters: ['ada', 'eve'],
				},
			],
			decisions: [{ lineId: 'bbbb', mode: 'cg' }],
		},
		{
			sceneId: next,
			directives: [{ op: 'show', atLineId: '', asset: eve }],
			newAssets: [guest],
		},
	)
	expect(result.details?.plannedAssetIds).toEqual(['cg-miss'])
	expect(result.content[0]).toMatchObject({
		text: expect.stringContaining(`#bbbb`),
	})
	expect(h.project.store.getAsset(workId, eve)).toBeFalsy()
	expect(h.direction.remaining).toEqual(new Set([next]))
	const first = await h.source()
	expect(first).toContain('@cg cg-miss\n: 她伸手却抓了个空。 #bbbb\n@cg none')
	const retry = await h.submit(
		{ sceneId, directives: [], replaceScene: true },
		{
			sceneId: next,
			directives: [{ op: 'filter', atLineId: 'bbbb', value: 0.4 }],
			decisions: [{ mode: 'light', lineId: 'bbbb' }],
		},
	)
	expect(retry.isError, JSON.stringify(retry.content)).not.toBeTruthy()
	expect(await h.source()).toBe(first)
	expect(await h.source(next)).toContain('@filter brightness value 0.4')
	expect((await h.plan()).decisions).toEqual([
		{ sceneId, lineId: 'bbbb', mode: 'cg' },
		{ sceneId: next, lineId: 'bbbb', mode: 'light' },
	])
	expect(h.direction.remaining.size).toBe(0)
})

it('一拍的对手在首次实际需要的场次领图，复用已有造型且不为未上台的换装下单', async () => {
	const h = await fixture({
		[sceneId]: 'ada: 你来了。 #aaaa',
		[next]: 'eve: 交出来。 #aaaa\nada: 不。 #bbbb',
	})
	const result = await h.submit(
		{
			sceneId,
			directives: [bg, show],
			newAssets: [
				guest,
				{ ...guest, id: 'eve/gala/neutral', description: '礼服' },
			],
		},
		{
			sceneId: next,
			directives: [
				{ op: 'show', asset: eve, slot: 'right', atLineId: 'aaaa' },
				{ op: 'hide', target: 'eve', atLineId: 'bbbb' },
			],
		},
	)
	expect(result.isError, JSON.stringify(result.content)).not.toBeTruthy()
	expect(result.details?.plannedAssetIds).toEqual([eve])
	expect(h.project.store.getAsset(workId, eve)?.metadata.sceneId).toBe(next)
	expect(h.project.store.getAsset(workId, 'eve/gala/neutral')).toBeFalsy()
	expect(await h.source(next)).toContain(
		'@show eve/coat/neutral right\neve: 交出来。 #aaaa\n@hide eve',
	)
})

it('遮住的立绘和错误的群像不能替代新来者，旁白入场和下一句开口分别核对', async () => {
	const h = await fixture(
		{ [sceneId]: ': 门外走来两人。 #aaaa\neve as 黑影: 等一下。 #bbbb' },
		[
			{
				sceneId,
				lineId: 'aaaa',
				change: '两位陌生人走来',
				entrants: ['eve', 'ben'],
			},
		],
	)
	const shot = (characters: string[]) =>
		h.submit({
			sceneId,
			directives: [
				bg,
				{ ...show, asset: eve },
				{ op: 'cg', asset: 'cg-night', atLineId: 'aaaa' },
			],
			newAssets: [
				guest,
				{
					kind: 'cg',
					id: 'cg-night',
					name: '夜色',
					description: '夜色中的人影',
					characters,
				},
			],
			decisions: [{ lineId: 'aaaa', mode: 'cg' }],
		})
	const failed = await shot(['ada'])
	expect(failed.isError).toBe(true)
	expect(failed.content[0]).toMatchObject({
		text: expect.stringMatching(/#aaaa.*#bbbb/),
	})
	expect(await h.source()).not.toContain('@show')
	expect((await shot(['eve'])).isError).toBe(true)
	expect((await shot(['eve', 'ben'])).isError).not.toBeTruthy()
})

it('画外音必须绑定原句本人且画面消歧，压暗旧人不额外画图', async () => {
	const h = await fixture({
		[sceneId]:
			'@bg hall/day\n@show ada/coat/neutral left\neve as 门外的人: 开门。 #aaaa',
	})
	const offscreen = [{ lineId: 'aaaa', characterId: 'eve' }]
	expect((await h.submit({ sceneId, directives: [] })).isError).toBe(true)
	const directives = [
		{
			op: 'shadow' as const,
			mode: 'on' as const,
			target: 'ada',
			atLineId: 'aaaa',
		},
	]
	expect(
		(
			await h.submit({
				sceneId,
				directives,
				offscreen: [{ lineId: 'aaaa', characterId: 'ben' }],
			})
		).isError,
	).toBe(true)
	const result = await h.submit({ sceneId, directives, offscreen })
	expect(result.isError, JSON.stringify(result.content)).not.toBeTruthy()
	expect(result.details?.plannedAssetIds).toEqual([])
	expect((await h.plan()).offscreen).toEqual([{ ...offscreen[0], sceneId }])
	expect(await h.source()).toContain(
		'@show ada/coat/neutral left\n@shadow ada on',
	)
})

it('明确画外时可以留在听者插画上，消歧建议不触发重交', async () => {
	const h = await fixture({ [sceneId]: 'eve as 门外的人: 开门。 #aaaa' })
	const result = await h.submit({
		sceneId,
		directives: [{ op: 'cg', asset: 'cg-listener', atLineId: '' }],
		newAssets: [
			{
				kind: 'cg',
				id: 'cg-listener',
				name: '惊觉',
				description: '门内的人转头',
				characters: ['ada'],
			},
		],
		offscreen: [{ lineId: 'aaaa', characterId: 'eve' }],
	})
	expect(result.isError).not.toBeTruthy()
	expect(result.content[0]).toMatchObject({
		text: expect.stringMatching(/#aaaa.*eve.*ada.*听者/),
	})
	expect(result.details?.scenes[0].warning).toBeUndefined()
	expect(h.direction.remaining.size).toBe(0)
})

it('切回旧人时不强拆一拍', async () => {
	const h = await fixture({
		[sceneId]: 'ada: 你来了。 #aaaa\nben: 谁？ #bbbb\nada: 是我。 #cccc',
	})
	const result = await h.submit({
		sceneId,
		directives: [
			bg,
			show,
			{ ...show, asset: ben, slot: 'right' },
			{ ...show, asset: eve, atLineId: 'bbbb' },
			{ ...show, atLineId: 'cccc' },
		],
		newAssets: [guest],
	})
	expect(result.isError, JSON.stringify(result.content)).not.toBeTruthy()
	expect(result.content[0]).toMatchObject({
		text: expect.stringContaining('#cccc 换到 ada'),
	})
})

it('换人让新来者用原句独占一拍，再恢复对手，不添加停顿', async () => {
	const h = await fixture({
		[sceneId]: 'ada: 谁？ #aaaa\neve: 是我。 #bbbb\nben: 进来。 #cccc',
	})
	const pair = [bg, show, { ...show, asset: ben, slot: 'right' as const }]
	const arrived = { ...show, asset: eve, atLineId: 'bbbb' }
	const wrong = await h.submit({
		sceneId,
		directives: [...pair, arrived],
		newAssets: [guest],
	})
	expect(wrong.isError).toBe(true)
	expect(wrong.content[0]).toMatchObject({
		text: expect.stringContaining('独占'),
	})
	const result = await h.submit({
		sceneId,
		directives: [
			...pair,
			{ op: 'hide', target: 'ben', atLineId: 'bbbb' },
			arrived,
			{ ...show, asset: ben, slot: 'right', atLineId: 'cccc' },
		],
		newAssets: [guest],
	})
	expect(result.isError, JSON.stringify(result.content)).not.toBeTruthy()
	expect(result.details?.plannedAssetIds).toEqual([eve])
	expect(await h.source()).not.toContain('@wait')
})

it('没有真实变化时不接受空泛的演出指令或空理由，保留手动镜头和有意留白', async () => {
	const h = await fixture(
		{
			[sceneId]:
				'@bg hall/day\n@camera sway\n: 风停了。 #aaaa\n: 水面归于平静。 #bbbb',
		},
		[{ sceneId, lineId: 'bbbb', change: '水面静止' }],
	)
	const before = await h.source()
	expect(
		(
			await h.submit({
				sceneId,
				replaceScene: true,
				directives: [],
				decisions: [{ lineId: 'bbbb', mode: 'text', reason: '水面不在画内。' }],
			})
		).isError,
	).toBe(true)
	for (const decision of [
		{ mode: 'background' as const },
		{ mode: 'text' as const, reason: '   ' },
	]) {
		const result = await h.submit({
			sceneId,
			directives: [{ ...bg, atLineId: 'bbbb' }],
			decisions: [{ lineId: 'bbbb', ...decision }],
		})
		expect(result.isError).toBe(true)
	}
	const result = await h.submit({
		sceneId,
		directives: [],
		decisions: [
			{ lineId: 'bbbb', mode: 'text', reason: '镜头朝着门，水面不在画内。' },
		],
	})
	expect(result.isError).not.toBeTruthy()
	expect(await h.source()).toBe(before)
	expect((await h.plan()).decisions[0].reason).toContain('水面不在画内')
})

it('只介绍未到场的人时不让旁人代替，不因缺少素材而要求出图；成片检查使用当前草稿', async () => {
	const narration = ['aaaa', 'bbbb'].map((lineId) => ({
		sceneId,
		lineId,
		subjects: ['eve'],
		unseen: ['eve'],
	}))
	const h = await fixture(
		{ [sceneId]: ': 店主有个徒弟。 #aaaa\n: 她年纪虽轻，手艺却好。 #bbbb' },
		[],
		narration,
	)
	expect(await h.prompt()).toContain(JSON.stringify(narration))
	const original = await h.source()
	const wrong = await h.submit({
		sceneId,
		directives: [bg, show, { ...show, asset: ben, slot: 'right' }],
	})
	expect(wrong.isError).toBe(true)
	expect(wrong.content[0]).toMatchObject({
		text: expect.stringContaining('#bbbb'),
	})
	expect(await h.source()).toBe(original)
	const early = await h.submit({
		sceneId,
		directives: [bg, { ...show, asset: eve }],
		newAssets: [guest],
	})
	expect(early.content[0]).toMatchObject({
		text: expect.stringContaining('尚不能入画'),
	})
	expect(h.project.store.getAsset(workId, eve)).toBeFalsy()
	expect(
		(await h.submit({ sceneId, directives: [bg] })).isError,
	).not.toBeTruthy()
	const registry = await h.project.read(
		projectFiles.assetRegistry({ level: 'work', volumeId, workId }),
	)
	const check = (nvs: string) =>
		screenDraft(
			{
				workId,
				chapterId,
				paragraphIds: ['p0001'],
				customMarks: [],
				speakerNames: { ada: '客人', eve: '客人' },
				registry,
				scenes: [{ sceneId, nvs }],
			},
			h.project,
		).findings.filter((f) => f.kind === 'misattributed')
	const neutral = await h.source()
	expect(check(neutral)).toEqual([])
	const draft = neutral.replace(': 店主', `@show ${ada} center\n: 店主`)
	expect(check(draft)).toMatchObject([
		{ from: 'aaaa', narration: 'other', subject: '' },
		{ from: 'bbbb', narration: 'other', subject: '' },
	])
	expect(check(draft.replace('手艺却好', '才刚入门'))).toMatchObject([
		{ from: 'aaaa' },
	])
})

it('前场补交改变后场继承的画面时，纯旁白场也要重新核对', async () => {
	const h = await fixture(
		{ [sceneId]: ': 门口。 #aaaa', [next]: ': 那位旅人一向独来独往。 #aaaa' },
		[],
		[{ sceneId: next, lineId: 'aaaa', subjects: ['ben'] }],
	)
	await h.submit(
		{ sceneId, directives: [{ op: 'hide', atLineId: '' }] },
		{ sceneId: next, directives: [bg] },
	)
	expect(h.direction.remaining).toEqual(new Set([sceneId]))
	await h.submit({ sceneId, directives: [bg, show] })
	expect(h.resume().remaining).toEqual(new Set([next]))
	const repair = await h.submit({
		sceneId: next,
		directives: [{ ...show, asset: ben, slot: 'right' }],
	})
	expect(repair.isError, JSON.stringify(repair.content)).not.toBeTruthy()
	expect(h.resume().remaining.size).toBe(0)
})
