import { parseScript } from '@novelive/format/script'
import { expect, it } from 'vitest'
import { stagingDoubts } from '../../../packages/creator/src/crew/tools/art/staging'

const scene = (body: string) =>
	parseScript(`scene 殿上\nsource p0001-p0002\n${body}\n`).scenes[0]

it('死人站在台上、说话的人没上台、忘了退场，各有提醒；正常同台不提醒', () => {
	const king = '@show king/robe/neutral center\n'
	const talk = 'elder as 老臣: 头在哪？\nelder as 老臣: 捞吧。\n'
	expect(stagingDoubts(scene(king + talk), new Set(['king']))).toEqual([
		{ doubt: 'mute', id: 'king' },
	])
	expect(
		stagingDoubts(scene(`${king}: 众人散去。`), new Set(['king']), new Set()),
	).toEqual([{ doubt: 'mute', id: 'king' }])
	expect(stagingDoubts(scene(talk + talk), new Set())).toEqual([
		{ doubt: 'unseen', id: 'elder' },
	])
	const pair = `@show elder/gown/worried left\n${talk}`
	expect(stagingDoubts(scene(pair), new Set(['king', 'elder']))).toEqual([
		{ doubt: 'idle', id: 'king' },
	])
	expect(
		stagingDoubts(
			scene(king + pair),
			new Set(['king', 'elder']),
			new Set(['king', 'elder']),
		),
	).toEqual([])
})
