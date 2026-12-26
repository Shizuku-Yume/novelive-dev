import type { StoryStep, StoryWorld } from '@novelive/creator/contract'
import { afterEach, assert, describe, expect, it, vi } from 'vitest'
import { api } from '../../../packages/ui/src/features/story/api'
import { Play } from '../../../packages/ui/src/features/story/play'
import {
	newRun,
	type Run,
	record,
} from '../../../packages/ui/src/features/story/run'

const start = { chapterId: 'one', sceneId: 'pier' }
const world: StoryWorld = {
	title: '港口',
	assets: [],
	places: [],
	roles: [
		{ characterId: 'guard', name: '林舟', lineCount: 3 },
		{ characterId: 'visitor', name: '叶雨', lineCount: 1 },
	],
	chapters: [
		{
			chapterId: 'one',
			title: '夜雨',
			scenes: [
				{ sceneId: 'pier', title: '渡口', cast: { guard: 3 }, sprites: [] },
			],
		},
		{ chapterId: 'two', title: '天亮', scenes: [] },
	],
}

function setup() {
	const run = newRun({ name: '旅客' }, start)
	run.state.memo.present = ['guard', 'visitor']
	record(run.state, {
		characterId: 'guard',
		name: '守夜人',
		text: '你来做什么？',
	})
	const saves = new Map<string, Run>()
	vi.spyOn(api, 'save').mockImplementation(async (_, snapshot) => {
		saves.set(
			snapshot.runId,
			structuredClone({
				runId: snapshot.runId,
				role: snapshot.role,
				state: snapshot.state as Run['state'],
			}),
		)
		return {}
	})
	const chapter = vi.spyOn(api, 'chapter').mockResolvedValue([])
	const streams: {
		input: Parameters<typeof api.turn>[0]
		emit: (step: StoryStep) => void
		fail: () => void
		finish: () => void
	}[] = []
	vi.spyOn(api, 'turn').mockImplementation((input, emit) => {
		const { promise, resolve, reject } = Promise.withResolvers<{
			steps: number
		}>()
		streams.push({
			input,
			emit,
			fail: () => reject(new Error('断线')),
			finish: () => resolve({ steps: 1 }),
		})
		return { promise, cancel: vi.fn() }
	})
	const create = (current: Run) =>
		new Play({
			run: current,
			work: { workId: 'book' },
			world,
			changed: vi.fn(),
			show: vi.fn(),
			picture: vi.fn(),
			note: vi.fn(),
			failed: vi.fn(),
		})
	return { play: create(run), saves, streams, create, chapter }
}

afterEach(() => vi.restoreAllMocks())

describe('每条走法只记亲历过的变化', () => {
	it('一句也没收到时仍能恢复原来的私语，重复打开回看不会改写存档', async () => {
		const { play, streams, saves, create } = setup()
		play.say('暗号是蓝船。', 'guard')
		await vi.waitFor(() => expect(streams).toHaveLength(1))
		streams[0].emit({ type: 'gain', name: '钥匙', note: '未送达' })
		await play.pause()
		const stored = saves.get(play.run.runId)
		assert(stored)
		const restored = create(stored)
		await restored.start()
		await restored.save()
		expect(api.save).toHaveBeenCalledTimes(1)
		expect(restored.current).toMatchObject({
			text: '暗号是蓝船。',
			audience: ['me', 'guard'],
			private: true,
		})
		restored.retry()
		await vi.waitFor(() => expect(streams).toHaveLength(2))
		expect(streams[1].input.prefix).toBeUndefined()
		expect(streams[1].input.beats.filter((beat) => beat.me)).toMatchObject([
			{ text: '暗号是蓝船。', audience: ['me', 'guard'] },
		])
		expect(streams[1].input.now.items).not.toContain('钥匙')
	})
	it('只保存实际演出的前缀，重开接着写，不再结算玩家输入或带入没演的物品', async () => {
		const { play, streams, saves, create } = setup()
		play.say('我今晚赴约。', 'guard')
		await vi.waitFor(() => expect(streams).toHaveLength(1))
		const first = streams[0]
		expect(first.input.beats.at(-1)?.audience).toEqual(['me', 'guard'])
		first.emit({ type: 'goal', text: '守住渡口' })
		first.emit({ type: 'gain', name: '船票', note: '蓝色' })
		first.emit({
			type: 'say',
			characterId: 'guard',
			name: '守夜人',
			text: '这是船票。',
		})
		first.emit({ type: 'lose', name: '船票' })
		first.emit({ type: 'say', text: '船已驶出。' })
		first.fail()
		await vi.waitFor(() => expect(play.interrupted).toBe(true))
		await play.save()
		const saved = saves.get(play.run.runId)
		assert(saved)
		expect(saved.state.memo.items).toEqual({ 船票: '蓝色' })
		expect(saved.state.pending?.input).toBe('我今晚赴约。')
		expect(saved.state.beats.map((b) => b.text)).toEqual([
			'你来做什么？',
			'我今晚赴约。',
			'这是船票。',
		])
		const reopened = create(saved)
		await reopened.start()
		expect(reopened.interrupted).toBe(true)
		reopened.retry()
		await vi.waitFor(() => expect(streams).toHaveLength(2))
		const retry = streams[1]
		expect(retry.input.prefix).toEqual([
			{ name: '守夜人', characterId: 'guard', text: '这是船票。' },
		])
		expect(retry.input.now.goal).toBe('守住渡口')
		expect(retry.input.beats.filter((b) => b.me)).toHaveLength(1)
		retry.emit({ type: 'say', text: '雨停了。' })
		retry.emit({ type: 'choices', choices: ['去找林舟'] })
		retry.finish()
		await vi.waitFor(() => expect(reopened.busy).toBe(false))
		await reopened.advance()
		await reopened.save()
		expect(reopened.run.state.choices).toEqual(['去找守夜人'])
		expect(
			reopened.run.state.events?.filter((e) => e.kind === 'gain'),
		).toHaveLength(1)
		expect(saves.get(saved.runId)?.state.pending).toBeUndefined()
	})
	it('只在本轮成功后结算台词后面的记录；等下一句时断线不扣物品', async () => {
		const { play, streams } = setup()
		play.say('给我船票。')
		await vi.waitFor(() => expect(streams).toHaveLength(1))
		const first = streams[0]
		first.emit({ type: 'gain', name: '船票', note: '' })
		first.emit({ type: 'say', text: '我接过票。' })
		first.emit({ type: 'lose', name: '船票' })
		await play.advance()
		expect(play.waiting).toBe(true)
		first.fail()
		await vi.waitFor(() => expect(play.interrupted).toBe(true))
		expect(play.run.state.memo.items).toEqual({ 船票: '' })
	})
	it('迟到的答复、开章和重试不能污染回退后的线；旧线可继续', async () => {
		const { play, streams, saves, create } = setup()
		play.say('去赴约。')
		await vi.waitFor(() => expect(streams).toHaveLength(1))
		streams[0].emit({ type: 'say', text: '雨下了一夜。' })
		streams[0].finish()
		await vi.waitFor(() => expect(play.turn).toBe(true))
		play.enterNextChapter()
		await vi.waitFor(() => expect(streams).toHaveLength(2))
		const original = play.run.runId
		play.back(0)
		play.say('我不去。')
		await vi.waitFor(() => expect(streams).toHaveLength(3))
		streams[1].emit({ type: 'say', text: '旧线天亮。' })
		streams[1].finish()
		streams[2].emit({ type: 'say', text: '他独自走了。' })
		streams[2].finish()
		await vi.waitFor(() => expect(play.turn).toBe(true))
		await play.save()
		expect(play.run.state.beats.map((b) => b.text)).toEqual([
			'你来做什么？',
			'我不去。',
			'他独自走了。',
		])
		expect(streams[2].input.opening).toBeUndefined()
		expect(streams[2].input.chapterId).toBe('one')
		const previous = saves.get(original)
		assert(previous)
		const old = create(previous)
		await old.start()
		old.retry()
		await vi.waitFor(() => expect(streams).toHaveLength(4))
		expect(streams[3].input.opening).toBe('天亮')
		expect(
			streams[3].input.now.events?.filter((e) => e.kind === 'chapter'),
		).toHaveLength(1)
		streams[3].emit({ type: 'say', text: '山边泛白。' })
		streams[3].fail()
		await vi.waitFor(() => expect(old.interrupted).toBe(true))
		old.retry()
		await vi.waitFor(() => expect(streams).toHaveLength(5))
		expect(streams[4].input.opening).toBeUndefined()
		expect(streams[4].input.prefix).toEqual([{ text: '山边泛白。' }])
	})
	it('回退到还没报姓名时，名牌、关系与建议都不借用未来的真名', async () => {
		const { play, chapter } = setup()
		play.run.state.memo.people.guard = {
			score: 1,
			relation: '同行',
			view: '林舟相信我。',
		}
		expect(play.nameOf('visitor')).not.toBe('叶雨')
		expect(play.relationOf('guard')?.view).toBe('守夜人相信我。')
		const at = { line: 1, col: 1 }
		chapter.mockResolvedValue([
			{
				scene: {
					...at,
					id: 'pier',
					title: '渡口',
					source: { ...at, from: 'p1', to: 'p1' },
					lines: [],
				},
				beats: [
					{
						actions: [],
						advance: { kind: 'click' },
						line: {
							...at,
							click: true,
							id: '0001',
							type: 'text',
							kind: 'dialogue',
							speaker: 'guard',
							content: [{ type: 'text', text: '我叫林舟。' }],
						},
					},
				],
			},
		])
		await play.advance()
		expect(play.nameOf('guard')).toBe('林舟')
		play.back(0)
		expect(play.publicText('林舟，等等！')).toBe('守夜人，等等！')
	})
	it('锚点还在读取时改口，旧请求不能再启动；退场的人不可私聊', async () => {
		const { play, streams, chapter } = setup()
		const load = Promise.withResolvers<[]>()
		chapter.mockReturnValue(load.promise)
		play.say('第一句')
		play.back(0)
		play.run.state.memo.present = ['visitor']
		play.say('没有人能听到', 'guard')
		play.say('第二句', 'visitor')
		load.resolve([])
		await vi.waitFor(() => expect(streams).toHaveLength(1))
		expect(streams[0].input.beats.filter((b) => b.me)).toMatchObject([
			{ text: '第二句', audience: ['me', 'visitor'] },
		])
	})
})
