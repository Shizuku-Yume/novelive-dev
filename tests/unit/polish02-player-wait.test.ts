import type { ReactNode } from 'react'
import type { Root } from 'react-dom/client'
import { afterEach, expect, test, vi } from 'vitest'
// 注入最小 DOM（见 fixtures/mini-dom.ts）；必须在任何 React 求值之前。
import '../fixtures/mini-dom'

const { act, createElement } = await import('react')
const { createRoot } = await import('react-dom/client')
const { useChapterWait } = await import(
	'../../packages/ui/src/pages/player/controls/useChapterWait'
)

const mounted: { unmount(): Promise<void> }[] = []
async function mount(node: ReactNode) {
	const host = document.createElement('div')
	document.body.appendChild(host)
	const root: Root = createRoot(host)
	await act(async () => {
		root.render(node)
	})
	const view = {
		host,
		async unmount() {
			await act(async () => {
				root.unmount()
			})
			host.remove()
		},
	}
	mounted.push(view)
	return view
}
afterEach(async () => {
	while (mounted.length) await mounted.pop()?.unmount()
	document.body.innerHTML = ''
	vi.restoreAllMocks()
})

const workId = '1b4833c0-f854-4ca4-aec8-eea2752f030a'
const nextChapterId = '2b4833c0-f854-4ca4-aec8-eea2752f030a'

function installNovelive(
	responses: {
		chapters: readonly {
			chapterId: string
			title: string
			published: boolean
			progress: string
		}[]
	}[],
) {
	const listeners = new Set<(frame: unknown) => void>()
	const calls: string[] = []
	let idx = 0
	const novelive = {
		call(command: string) {
			calls.push(command)
			const result = responses[Math.min(idx, responses.length - 1)]
			idx += 1
			return { promise: Promise.resolve(result), cancel() {} }
		},
		on(channel: string, listener: (frame: unknown) => void) {
			if (channel === 'event') listeners.add(listener)
			return () => listeners.delete(listener)
		},
		host: {},
	}
	vi.stubGlobal('novelive', novelive)
	// window.novelive 是 mini-dom 全局上的属性读取
	Object.defineProperty(window, 'novelive', {
		value: novelive,
		configurable: true,
		writable: true,
	})
	return {
		calls,
		emit(frame: unknown) {
			for (const listener of listeners) listener(frame)
		},
	}
}

function chapterChanged(targetWorkId = workId) {
	return {
		scope: 'work',
		scopeId: targetWorkId,
		event: {
			type: 'chapter.changed',
			payload: {
				workId: targetWorkId,
				chapterId: nextChapterId,
				revision: 'rev-1',
				reason: 'republish',
			},
		},
	}
}

function harness(props: {
	loadChapter: (...args: unknown[]) => Promise<unknown>
	setChapters: (update: (chapters: never[]) => never[]) => void
	onError: (message: string) => void
}) {
	useChapterWait({
		workId,
		current: { chapterId: 'current', mode: 'main' },
		ended: true,
		nextChapterId,
		nextChapterPublished: false,
		nextChapterRead: false,
		...props,
	})
	return null
}

test('IPC-13: chapter wait loads the next chapter when chapter.changed triggers status refresh', async () => {
	const notYet = {
		chapters: [
			{
				chapterId: nextChapterId,
				title: '',
				published: false,
				progress: '制作中',
			},
		],
	}
	const ready = {
		chapters: [
			{
				chapterId: nextChapterId,
				title: '',
				published: true,
				progress: '已发布',
			},
		],
	}
	const bridge = installNovelive([notYet, ready])
	const loadChapter = vi.fn().mockResolvedValue(undefined)
	const setChapters = vi.fn()
	const onError = vi.fn()
	await mount(
		createElement(harness, {
			loadChapter,
			setChapters: setChapters as never,
			onError,
		}),
	)
	// 初始一次性状态拉取已经发生（覆盖订阅建立前的边界），章节尚未发布。
	await act(async () => {
		await Promise.resolve()
	})
	expect(
		bridge.calls.filter((c) => c === 'production.playerStatus'),
	).toHaveLength(1)
	expect(loadChapter).not.toHaveBeenCalled()
	expect(setChapters).toHaveBeenCalled()

	// chapter.changed 触发一次性 playerStatus 刷新 → 章节已发布 → 自动载入。
	await act(async () => {
		bridge.emit(chapterChanged())
		await Promise.resolve()
	})
	expect(loadChapter).toHaveBeenCalledExactlyOnceWith(
		undefined,
		nextChapterId,
		'main',
		true,
	)
	expect(
		bridge.calls.filter((c) => c === 'production.playerStatus'),
	).toHaveLength(2)
	expect(onError).not.toHaveBeenCalled()
})

test('IPC-13: unrelated events and unpublished statuses do not trigger loads or extra polls', async () => {
	const bridge = installNovelive([
		{
			chapters: [
				{
					chapterId: nextChapterId,
					title: '',
					published: false,
					progress: '制作中',
				},
			],
		},
	])
	const loadChapter = vi.fn().mockResolvedValue(undefined)
	await mount(
		createElement(harness, {
			loadChapter,
			setChapters: vi.fn() as never,
			onError: vi.fn(),
		}),
	)
	await act(async () => {
		// 别的作品事件、非章节/摘要事件 —— 都不触发载入或状态刷新。
		bridge.emit(chapterChanged('other-work'))
		bridge.emit({
			scope: 'work',
			scopeId: workId,
			event: {
				type: 'bible.changed',
				payload: { workId, volumeId: 'v1', reason: 'patch' },
			},
		})
		await Promise.resolve()
	})
	expect(loadChapter).not.toHaveBeenCalled()
	// 无轮询：除了初始一次性拉取，无关事件到达不产生任何 playerStatus 调用。
	expect(
		bridge.calls.filter((c) => c === 'production.playerStatus'),
	).toHaveLength(1)
})
