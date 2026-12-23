import { parseScript } from '@novelive/format/script'
import { expect, it } from 'vitest'
import { applyDirectivesToScene } from '../../../packages/creator/src/crew/tools/art/directives'

it('指令写在所填那一句之前：说这句时已经是新表情', () => {
	const { scenes } = parseScript(
		'scene 晚饭\nsource p0001-p0002\n\nyi: 仍旧只有乌鸦。 #aaaa\nchang: 哼！ #bbbb\n: 她走了出去。 #cccc\n',
	)
	const { scene, misplaced } = applyDirectivesToScene(
		scenes[0],
		[
			{ atLineId: '', op: 'bg', asset: 'hall/evening' },
			{ atLineId: '#bbbb', op: 'face', asset: 'chang/daily/angry' },
			{ atLineId: 'cccc', op: 'hide', target: 'chang' },
		],
		false,
	)
	expect(misplaced).toBe(0)
	expect(
		scene.lines.map((line) => (line.type === 'action' ? line.name : line.id)),
	).toEqual(['bg', 'aaaa', 'face', 'bbbb', 'hide', 'cccc'])
})
