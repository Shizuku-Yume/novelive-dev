import { expect, it } from 'vitest'
import {
	alignDraftSources,
	mergeDraftScenes,
} from '../../../packages/creator/src/crew/roles/writer-flow'

const ids = Array.from(
	{ length: 100 },
	(_, i) => `p${String(i + 1).padStart(4, '0')}`,
)
const scene = (from: number, to: number, text = '正文') =>
	`scene ${text}\nsource ${ids[from - 1]}-${ids[to - 1]}\n\n: ${text}\n`
const sources = (scenes: readonly string[]) =>
	scenes.map((s) => s.split('\n')[1])

it('相邻场次的段号重叠或差几段时直接对齐，不让编剧重写整章', () => {
	const aligned = alignDraftSources(
		[scene(3, 40), scene(31, 60), scene(64, 97)],
		ids,
	)
	expect(aligned?.missing).toEqual([])
	expect(sources(aligned?.scenes ?? [])).toEqual([
		'source p0001-p0030',
		'source p0031-p0063',
		'source p0064-p0100',
	])
})

it('成片漏写时只补漏掉的范围，补回后与已写的场次接上', () => {
	const first = alignDraftSources([scene(1, 30), scene(61, 100)], ids)
	expect(first?.missing).toEqual(['p0031-p0060'])
	const merged = mergeDraftScenes(first?.scenes ?? [], [scene(31, 60)], ids)
	const again = alignDraftSources(merged, ids)
	expect(again?.missing).toEqual([])
	expect(again?.scenes).toHaveLength(3)
	expect(alignDraftSources([scene(50, 60), scene(1, 49)], ids)).toBeUndefined()
})
