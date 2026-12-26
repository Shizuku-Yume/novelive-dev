import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { StoryStep, StoryWorld } from '@novelive/creator/contract'
import { afterEach, assert, describe, expect, it, vi } from 'vitest'
import {
	listRuns,
	readRun,
	removeRun,
	saveRun,
} from '../../../packages/creator/src/domain/story/runs'
import { StoryShelf } from '../../../packages/creator/src/domain/story/shelf'
import { performTurn } from '../../../packages/creator/src/domain/story/turn'
import { api } from '../../../packages/ui/src/features/story/api'
import {
	recap,
	routeTree,
} from '../../../packages/ui/src/features/story/history'
import { Play } from '../../../packages/ui/src/features/story/play'
import {
	newRun,
	type Run,
	record,
	rewind,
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
	it('真实落盘后仅列公开预览，删除父线仍可打开分支，旧结局保持原样', async () => {
		const root = await mkdtemp(join(tmpdir(), 'story-routes-'))
		try {
			const shelf = new StoryShelf(root, 'port')
			const { play } = setup()
			const run = play.run
			record(run.state, { me: true, text: '告诉大家' })
			record(run.state, { text: '只有你知道', private: true })
			run.state.routeFinished = true
			const legacy = {
				...run,
				title: '渡口',
				last: '只有你知道',
				diverged: true,
				updatedAt: 1,
			}
			await saveRun(shelf, legacy)
			const child = rewind(run, 2)
			await saveRun(shelf, { ...legacy, ...child, updatedAt: 2 })
			const heads = await listRuns(shelf)
			expect(heads[0]).toMatchObject({
				from: { runId: run.runId, beats: 3 },
				last: '告诉大家',
			})
			expect(heads[1]).toMatchObject({ finished: true, last: '告诉大家' })
			expect(JSON.stringify(heads)).not.toContain('只有你知道')
			expect(await readRun(shelf, run.runId)).toEqual(legacy)
			const childLabel = routeTree(heads)[1].label
			await removeRun(shelf, run.runId)
			const reopened = new StoryShelf(root, 'port')
			expect((await readRun(reopened, child.runId)).state).toEqual(child.state)
			expect(routeTree(await listRuns(reopened))).toEqual([
				{ run: heads[0], label: childLabel, depth: 0, parent: undefined },
			])
		} finally {
			await rm(root, { recursive: true, force: true })
		}
	})
	it('首句改口也保存分叉点，重开和再分叉都不自动续写', async () => {
		const { play, saves, create, streams, chapter } = setup()
		const base = play.run
		base.state.beats[0].me = true
		play.back(0)
		await play.save()
		const saved = saves.get(play.run.runId)
		assert(saved)
		expect(saved.state.from).toEqual({ runId: base.runId, beats: 0 })
		const reopened = create(structuredClone(saved))
		await reopened.start()
		expect(reopened.turn).toBe(true)
		expect(reopened.run.state.beats).toEqual([])
		record(reopened.run.state, { text: '指向对岸。' })
		reopened.back(0)
		await reopened.save()
		expect(reopened.run.state.from).toEqual({ runId: saved.runId, beats: 1 })
		expect(reopened.run.runId).not.toBe(saved.runId)
		expect(base.state.beats[0].text).toBe('你来做什么？')
		expect(streams).toEqual([])
		expect(chapter).not.toHaveBeenCalled()
	})
	it('旧存档同开局同文本也独立列出，删掉中间路线不会改认祖先', () => {
		const { play } = setup()
		const root = { ...play.run, runId: 'aaa00000-0000-4000-8000-000000000000' }
		const child = {
			...rewind(root, 0),
			runId: 'bbb00000-0000-4000-8000-000000000000',
		}
		const leaf = {
			...rewind(child, 0),
			runId: 'ccc00000-0000-4000-8000-000000000000',
		}
		const other = { ...root, runId: 'ddd00000-0000-4000-8000-000000000000' }
		const [a, b, c, d] = [root, child, leaf, other].map((run) => ({
			runId: run.runId,
			role: run.role,
			title: '渡口',
			last: '你来做什么？',
			diverged: false,
			updatedAt: 0,
			from: run.state.from,
		}))
		const [original, branch, nested] = routeTree([c, b, a])
		expect(branch.parent).toBe(original.label)
		expect(nested.parent).toBe(branch.label)
		const sibling = { ...b, runId: 'eee00000-0000-4000-8000-000000000000' }
		const expanded = routeTree([sibling, c, d, b, a])
		expect(expanded.map((row) => row.run)).toEqual([d, a, sibling, b, c])
		expect(expanded.map((row) => row.depth)).toEqual([0, 0, 1, 1, 2])
		expect(expanded[0].parent).toBeUndefined()
		expect(expanded[2].parent).toBe(original.label)
		expect(expanded[2].label).not.toBe(branch.label)
		expect(expanded.slice(3)).toEqual([branch, nested])
		expect(routeTree([c, a])).toEqual([
			{ ...nested, depth: 0, parent: undefined },
			original,
		])
	})
	it('不从旧记事、私语、心声、人物推测或场外结果推断公开后果', () => {
		const { play } = setup()
		const { state } = play.run
		state.memo.facts.push('旧记事里的秘密')
		expect(recap(play.run, world.roles)).toEqual([])
		state.divergedAt = 1
		record(state, { me: true, text: '我会赴约。' })
		record(state, {
			me: true,
			text: '悄悄告诉你',
			private: true,
			name: '林舟',
			characterId: 'guard',
		})
		record(state, { me: true, inner: true, text: '我该走了' })
		record(state, { text: '夜色渐深。' })
		const event = {
			chapterId: 'one',
			actor: 'guard',
			witnesses: ['me'],
			beat: 4,
			text: '秘密',
		}
		state.events = [
			{ ...event, beat: 1, id: 'p', kind: 'promise', text: '明日再会' },
			{ ...event, beat: 2, id: 'a', kind: 'gain' },
			{ ...event, beat: 3, id: 'b', kind: 'witness' },
			{ ...event, id: 'c', kind: 'attitude' },
			{ ...event, id: 'd', kind: 'inference' },
			{ ...event, id: 'e', kind: 'kept', replaces: 'p', witnesses: ['guard'] },
			{ ...event, id: 'f', kind: 'ending', private: true },
			{ ...event, id: 'g', kind: 'rumor', text: '林舟到了' },
		]
		const moments = recap(play.run, world.roles).flat()
		expect(moments.map((item) => item.text)).toEqual([
			'听说：守夜人到了',
			'我会赴约。',
			'明日再会',
		])
		expect(moments.at(-1)?.pending).toBe(true)
		expect(moments.map((item) => item.beat)).toEqual([4, 1, 1])
		state.events[5].witnesses = ['me', 'guard']
		expect(recap(play.run, world.roles).flat().at(-1)?.pending).toBe(false)
	})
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
	it.each([
		['#事 r|resolved|me|me|-|missing|事件结束', undefined],
		['#事 r|resolved|P1|P1|-|-|私下解决\n#可以 等', undefined],
		['#事 r|resolved|me|me|-|-|事件结束', '事件结束'],
		['#事 r|resolved|me|me|-|-|事件结束\n#完 平安回家', '平安回家'],
		['#事 r|resolved|me|me|-|missing|事件结束\n#完 另有结局', '另有结局'],
	] as const)(
		'终章只认亲历且有效的解决事件，明写的结局优先：%s',
		async (reply, ending) => {
			const { play, streams } = setup()
			play.run.state.chapterId = 'two'
			play.say('船呢？')
			await vi.waitFor(() => expect(streams).toHaveLength(1))
			const { input, emit, finish } = streams[0]
			await performTurn({
				...input,
				vocabulary: {
					me: input.role,
					cast: [
						{
							id: 'guard',
							handle: 'P1',
							name: '林舟',
							alias: '守夜人',
							faces: [],
							portrait: true,
						},
					],
					backgrounds: new Set(),
					cgs: new Set(),
				},
				language: '中文',
				replace: (text) => text,
				emit,
				async ask(_system, _messages, onLine) {
					onLine('P1：船已靠岸。')
					for (const line of reply.split('\n')) onLine(line)
				},
			})
			finish()
			await vi.waitFor(() => expect(play.busy).toBe(false))
			await play.advance()
			expect(play.run.state.ending).toBe(ending)
			expect(
				play.run.state.events?.filter((e) => e.kind === 'ending'),
			).toHaveLength(ending ? 1 : 0)
			expect(play.canFinishRoute).toBe(!!ending)
			play.finishRoute()
			expect(!!play.run.state.routeFinished).toBe(!!ending)
		},
	)
	it('私语和答复只留在回放中，回退后也不拿独白当预览', async () => {
		const { play, streams } = setup()
		record(play.run.state, { text: '我不能告诉他们。', inner: true, me: true })
		play.say('暗号是蓝船。', 'guard')
		await vi.waitFor(() => expect(streams).toHaveLength(1))
		streams[0].emit({
			type: 'say',
			characterId: 'guard',
			audience: ['me', 'guard'],
			text: '我记住暗号了。',
		})
		streams[0].finish()
		await vi.waitFor(() => expect(play.busy).toBe(false))
		play.back(play.run.state.beats.length - 1)
		await play.pause()
		const snapshot = vi.mocked(api.save).mock.calls.at(-1)?.[1]
		expect(snapshot?.last).toBe('你来做什么？')
		expect(snapshot?.runId).toBe(play.run.runId)
		expect(play.run.state.beats.slice(-2)).toMatchObject([
			{ text: '暗号是蓝船。', private: true },
			{ text: '我记住暗号了。', private: true },
		])
	})
	it('只有终章亲历的结局能收束这条线；保留未履行的约定，重开只能从回看另走', async () => {
		const { play, streams, saves, create } = setup()
		play.say('等我回来。')
		await vi.waitFor(() => expect(streams).toHaveLength(1))
		streams[0].emit({ type: 'say', text: '我一定回来。' })
		streams[0].emit({
			type: 'event',
			id: 'return',
			kind: 'promise',
			actor: 'me',
			witnesses: ['me', 'guard'],
			text: '回渡口',
		})
		streams[0].emit({ type: 'ending', text: '船离岸了' })
		streams[0].finish()
		await vi.waitFor(() => expect(play.busy).toBe(false))
		await play.advance()
		play.finishRoute()
		expect(play.run.state.routeFinished).toBeUndefined()
		play.enterNextChapter()
		await vi.waitFor(() => expect(streams).toHaveLength(2))
		expect(play.run.state.ending).toBeUndefined()
		streams[1].emit({ type: 'say', text: '天亮了。' })
		streams[1].emit({ type: 'ending', text: '远方的灯熄灭了' })
		streams[1].finish()
		await vi.waitFor(() => expect(play.busy).toBe(false))
		expect(play.canFinishRoute).toBe(false)
		await play.advance()
		expect(play.canFinishRoute).toBe(true)
		const { runId, state } = play.run
		const before = structuredClone(state)
		expect(before.events).toContainEqual(
			expect.objectContaining({ id: 'return' }),
		)
		play.finishRoute()
		await play.save()
		const saved = saves.get(runId)
		assert(saved)
		expect(saved.state).toEqual({ ...before, routeFinished: true })
		const reopened = create(saved)
		await reopened.start()
		const moments = recap(reopened.run, world.roles).flat()
		expect(moments[0]).toMatchObject({ label: '结局', text: '远方的灯熄灭了' })
		expect(moments.find((item) => item.id === 'return')?.pending).toBe(true)
		await reopened.advance()
		reopened.say('再等一下。')
		await reopened.save()
		expect(reopened.turn).toBe(false)
		expect(reopened.run.state.pending).toBeUndefined()
		expect(streams).toHaveLength(2)
		reopened.back(before.beats.length - 2)
		expect(reopened.run.runId).not.toBe(runId)
		expect(reopened.run.state.routeFinished).toBeUndefined()
		expect(reopened.run.state.chapterId).toBe('one')
		reopened.say('我留下来。')
		await vi.waitFor(() => expect(streams).toHaveLength(3))
		expect(streams[2].input.now.events).toContainEqual(
			expect.objectContaining({ id: 'return' }),
		)
		expect(streams[2].input.now.events).not.toContainEqual(
			expect.objectContaining({ chapterId: 'two' }),
		)
		expect(saves.get(runId)?.state).toEqual({ ...before, routeFinished: true })
	})
	it('终章可以继续，旧结局、未亲见的结局和暂停的回合都不能收束', async () => {
		const { play, streams, saves, create } = setup()
		play.enterNextChapter()
		await vi.waitFor(() => expect(streams).toHaveLength(1))
		streams[0].emit({ type: 'say', text: '天亮了。' })
		streams[0].emit({ type: 'ending', text: '船靠岸了' })
		streams[0].finish()
		await vi.waitFor(() => expect(play.busy).toBe(false))
		await play.advance()
		await play.pause()
		const saved = saves.get(play.run.runId)
		assert(saved)
		const hidden = structuredClone(saved)
		const ending = hidden.state.events?.at(-1)
		assert(ending)
		ending.witnesses = ['guard']
		const unseen = create(hidden)
		await unseen.start()
		expect(unseen.canFinishRoute).toBe(false)
		const continued = create(saved)
		await continued.start()
		expect(continued.canFinishRoute).toBe(true)
		continued.say('')
		await vi.waitFor(() => expect(streams).toHaveLength(2))
		await continued.pause()
		continued.finishRoute()
		expect(continued.run.state.routeFinished).toBeUndefined()
		expect(continued.interrupted).toBe(true)
		continued.retry()
		await vi.waitFor(() => expect(streams).toHaveLength(3))
		streams[2].emit({ type: 'say', text: '码头上又传来脚步声。' })
		streams[2].finish()
		await vi.waitFor(() => expect(continued.turn).toBe(true))
		expect(continued.canFinishRoute).toBe(false)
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
