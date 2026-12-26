import { formatVersion } from '@novelive/format/model'
import { expect, it } from 'vitest'
import type { CommandInput } from '../../../packages/creator/src/contract'
import { screenDraft } from '../../../packages/creator/src/crew/tools/art/screening'
import { replayScenario } from '../../fixtures/crew-decisions'
import { textSse } from '../../fixtures/kernel-sse'
import { chapterId, picture, workId } from '../../fixtures/v8-k6'

it('checks locally without a vision model, never reporting an unseen frame as reviewed', async () => {
	await replayScenario(async (h) => {
		const checked = await h.call('screening.check', {
			...draft(first),
			workId,
			chapterId,
		})
		expect(checked.model).toBeNull()
		expect(checked.checked).toBe(1)
		expect(h.requests).toEqual([])
	})
})

it('rejects model changes before sending selected images and rejects invented frame numbers', async () => {
	const png = `data:image/png;base64,${(await picture('blue')).toString('base64')}`
	await replayScenario(
		async (h) => {
			const { model } = await h.call('screening.check', {
				...draft(first),
				workId,
				chapterId,
			})
			if (!model) throw new Error('missing model')
			const ask = (binding: string, dialogue: string) =>
				h.call('screening.review', {
					workId,
					chapterId,
					binding,
					language: 'zh-CN',
					frames: [{ phase: '本句完成', dialogue, png }],
				})
			await expect(ask('different', '请勿发送')).rejects.toMatchObject({
				code: 'stale_revision',
			})
			expect(h.requests).toEqual([])
			await expect(ask(model.binding, '只看本句')).rejects.toMatchObject({
				code: 'invalid_state',
			})
			await expect(ask(model.binding, '转身')).resolves.toEqual({ issues: [] })
			expect(h.requests).toHaveLength(2)
			expect(h.requests[0]).toContain('只看本句')
			expect(h.requests[0]).toContain(png)
			expect(h.requests[0]).not.toContain('等天亮')
		},
		() => ({
			imageEngine: {
				async renderImage() {
					throw new Error('review must not paint')
				},
			},
			offlineTurn: (n) =>
				textSse({
					issues:
						n === 1
							? [
									{
										frame: 2,
										seen: '错误帧',
										reason: '越界',
										suggestion: '不采用',
									},
								]
							: [],
				}),
		}),
	)
})
function draft(...bodies: string[]): CommandInput<'screening.check'> {
	const ids = bodies.map((_, i) => `p000${i + 1}`)
	return {
		workId: 'work',
		chapterId: 'ch0001',
		speakerNames: { ada: '阿妲' },
		customMarks: [],
		paragraphIds: ids,
		registry: {
			formatVersion,
			entries: [
				'hall/day',
				'hall/night',
				'port/day',
				'ada/coat/neutral',
				'ada/dress/neutral',
				'ada/coat/cry',
				'cg-waves',
			].map((id) => ({
				id,
				path: `${id}.webp`,
				status: id.endsWith('/cry') ? 'placeholder' : 'drawn',
				aliases: [],
				type: id.startsWith('cg-')
					? 'cg'
					: id.startsWith('ada/')
						? id.endsWith('/cry')
							? 'expression'
							: 'character'
						: 'location',
			})),
		},
		scenes: bodies.map((body, i) => ({
			sceneId: `0000000${i + 1}`,
			nvs: `scene 场次\nsource ${ids[i]}-${ids[i]}\n\n${body}\n`,
		})),
	}
}
const first = `@bg hall/day none
@show ada/coat/neutral center
ada: 等天亮。 #0011`
it('checks the selected scene with inherited cast, grouping a voice-over after the implicit location clear', () => {
	const input = draft(
		first,
		`@bg port/day fade 1
ada: 看灯。 #0011
ada: 快看！ #0012
@face ada/cry
ada: 船来了。 #0013`,
	)
	input.sceneId = '00000002'
	const result = screenDraft(input)
	const away = result.findings.filter((f) => f.kind === 'away')
	expect(away).toMatchObject([
		{ from: '0011', through: '0012', count: 2, sceneId: '00000002' },
	])
	expect(away[0].context.map((e) => e.text)).toEqual([
		'等天亮。',
		'看灯。',
		'快看！',
	])
	expect(away[0].context[1].changes).toEqual(['bg', 'hide'])
	expect(result.findings).toContainEqual(
		expect.objectContaining({
			kind: 'placeholder',
			subject: 'ada/coat/cry',
			from: '0013',
		}),
	)
	expect(result.findings.some((f) => f.kind === 'transition')).toBe(true)
	input.scenes[1].nvs = input.scenes[1].nvs.replace('port/day', 'hall/night')
	expect(screenDraft(input).findings.some((f) => f.kind === 'away')).toBe(false)
})
it('distinguishes stale CG from compiler-cleared CG and detects reverted looks even with duplicate scene titles', () => {
	const opening = `${first}
@show ada/dress/neutral center
@cg cg-waves
ada: 再等。 #0012`
	const next = '@show ada/coat/neutral center\nada: 早安。 #0001'
	const issues = (body: string) =>
		screenDraft(draft(opening, body)).findings.map((f) => f.kind)
	expect(issues(next)).not.toContain('covered')
	expect(issues(`${next}\n@cg none\n: 天亮。 #0002`)).toEqual(
		expect.arrayContaining(['covered', 'reverted']),
	)
})
it('keeps intentional pauses and black cuts as clues and samples otherwise clean reactions', () => {
	const { findings } = screenDraft(
		draft(`@wait 3 #0001
: 黎明前。 #0002
${first}
: 她转过身。 #0012`),
	)
	expect(findings.map((f) => f.kind)).toEqual(
		expect.arrayContaining(['dark', 'pause', 'sample']),
	)
})
it('projects a long intentional voice-over without changing its dismissal key', () => {
	const lines = Array.from(
		{ length: 8 },
		(_, index) => `ada: 第${index + 1}句。 #000${index + 1}`,
	)
	const input = draft(`@bg hall/day fade 1\n${lines.join('\n')}`)
	const initial = screenDraft(input)
	expect(initial.findings.some((f) => f.kind === 'transition')).toBe(false)
	const original = initial.findings.find((f) => f.kind === 'away')
	expect(original).toMatchObject({ from: '0001', through: '0008', count: 8 })
	input.range = { sceneId: '00000001', from: '0004', through: '0004' }
	const local = screenDraft(input)
	expect(local.checked).toBe(3)
	expect(local.findings.find((f) => f.kind === 'away')).toMatchObject({
		key: original?.key,
		from: '0003',
		through: '0005',
		count: 3,
	})
	input.scenes[0].nvs = input.scenes[0].nvs.replace('第8句', '第八句')
	expect(
		screenDraft(input).findings.find((f) => f.kind === 'away')?.key,
	).not.toBe(original?.key)
})

it('reopens a held black cut when the duration changes, even between the same two bright lines', () => {
	const check = (duration: string) =>
		screenDraft(
			draft(`${first}
@filter brightness value 0
@wait ${duration} #0012
@filter none
ada: 你来了。 #0013`),
		).findings
	const brief = check('2')
	expect(brief.map((f) => f.kind)).toEqual(
		expect.arrayContaining(['dark', 'pause']),
	)
	for (const kind of ['dark', 'pause']) {
		const before = brief.find((f) => f.kind === kind)
		expect(before?.from).toBe('0013')
		expect(check('20').find((f) => f.kind === kind)?.key).not.toBe(before?.key)
	}
	expect(check('0').some((f) => f.kind === 'dark' || f.kind === 'pause')).toBe(
		false,
	)
})
it('ties dismissed findings to visible assets and nearby evidence, not edits outside that range', () => {
	const input = draft(
		`${first}\n@face ada/cry\nada: 你来了。 #0012\n@face ada/neutral\n: 她笑了。 #0013\n: 夜深了。 #0014`,
	)
	const key = () =>
		screenDraft(input).findings.find((f) => f.kind === 'placeholder')?.key
	const before = key()
	expect(before).toBeTruthy()
	input.scenes[0].nvs = input.scenes[0].nvs.replace('夜深了', '夜浅了')
	expect(key()).toBe(before)
	input.registry.entries[5].path = 'repainted.webp'
	expect(key()).not.toBe(before)
	input.range = { sceneId: '00000001', from: '0014', through: '0014' }
	expect(screenDraft(input).checked).toBe(2)
	expect(key()).toBeUndefined()
	input.range.from = 'ffff'
	expect(() => screenDraft(input)).toThrow()
})
