import { formatVersion } from '@novelive/format/model'
import { expect, it } from 'vitest'
import {
	type ScreeningDraft,
	screeningTimeline,
} from '../../../packages/creator/src/domain/screening'
import {
	checkPresence,
	screeningDepicted,
	visibleCast,
} from '../../../packages/creator/src/domain/screening/presence'

function draft(scenes: Record<string, string>): ScreeningDraft {
	const speakerNames = {
		general: '魔礼寿',
		ma: '马成龙',
		guest: '酒客',
		kong: '孔乙己',
		man: '真名',
		mother: '母亲',
		father: '父亲',
	}
	const paragraphIds = Object.keys(scenes).map((_, i) => `p000${i + 1}`)
	return {
		workId: 'work',
		chapterId: 'ch0001',
		customMarks: [],
		speakerNames,
		paragraphIds,
		scenes: Object.entries(scenes).map(([sceneId, body], i) => ({
			sceneId,
			nvs: `scene 场次\nsource ${paragraphIds[i]}-${paragraphIds[i]}\n\n${body}\n`,
		})),
		registry: {
			formatVersion,
			entries: [
				...Object.keys(speakerNames).map((id) => ({
					id: `${id}/coat/neutral`,
					type: 'character' as const,
					path: `${id}.webp`,
					status: 'drawn' as const,
					aliases: id === 'ma' ? ['reinforcement/coat/neutral'] : [],
				})),
				...Object.entries({
					'cg-bar': ['guest/coat', 'kong'],
					'cg-army': ['general', 'ma'],
					'cg-empty': [],
					'cg-old': undefined,
				}).map(([id, characters]) => ({
					id,
					type: 'cg' as const,
					path: `${id}.webp`,
					status: 'drawn' as const,
					aliases: [],
					...(characters ? { depicts: { characters } } : {}),
				})),
			],
		},
	}
}

function screen(
	input: ScreeningDraft,
	plan: Pick<Parameters<typeof checkPresence>[1], 'changes' | 'offscreen'> = {},
) {
	return checkPresence(screeningTimeline(input).timeline, {
		...plan,
		speakerNames: input.speakerNames,
		depicted: screeningDepicted(undefined, input),
	})
}

it('checks the actual shout, not a mention or the portrait registered for a later beat', () => {
	const input = draft({
		'16d2e720': `@show general/coat/neutral center
: 马成龙的名字响了起来。 #0001
ma: 休走！ #85a5
@show reinforcement/coat/neutral center
ma as 援将: 来了！ #0003`,
	})
	expect(screen(input)).toMatchObject([
		{
			sceneId: '16d2e720',
			lineId: '85a5',
			kind: 'misattributed',
			subject: '马成龙',
			visibleNames: ['魔礼寿'],
		},
	])
	input.scenes[0].nvs = input.scenes[0].nvs.replace(
		'ma: 休走！',
		'@hide general\nma: 休走！',
	)
	expect(screen(input)).toMatchObject([
		{ lineId: '85a5', kind: 'away', visibleNames: [] },
	])
})

it('checks a narrated arrival and the next line independently, even when a different person speaks on arrival', () => {
	const input = draft({
		'184af8af': `@show kong/coat/neutral left
: 有人凑了过来。 #0938
guest: 你又来了。 #9185`,
	})
	const plan = {
		changes: [{ sceneId: '184af8af', lineId: '0938', entrants: ['guest'] }],
	}
	expect(screen(input, plan)).toMatchObject([
		{ lineId: '0938', entrant: true, subject: '酒客' },
		{ lineId: '9185', entrant: false, subject: '酒客' },
	])
	input.scenes[0].nvs = input.scenes[0].nvs.replace(': 有人', 'ma: 有人')
	expect(
		screen(input, {
			...plan,
			offscreen: [{ sceneId: '184af8af', lineId: '0938', characterId: 'ma' }],
		}),
	).toMatchObject([
		{ lineId: '0938', characterId: 'guest' },
		{ lineId: '9185', characterId: 'guest' },
	])
})

it('uses the local name before a reveal, recognizes a shadow and does not invent an arrival on renaming', () => {
	const input = draft({
		'384421b5': `@show father/coat/neutral right
: 黑影靠近。 #9d20
man as 黑影男人: 你好。 #1382
@show man/coat/neutral left
@shadow man on
man as 黑影男人: 请等一下。 #0003
ma: 哪里？ #0004
@shadow man off
man: 是我。 #0005`,
	})
	expect(
		screen(input, {
			changes: [{ sceneId: '384421b5', lineId: '9d20', entrants: ['man'] }],
		}),
	).toMatchObject([
		{ lineId: '9d20', subject: '黑影男人' },
		{ lineId: '1382', subject: '黑影男人' },
		{ lineId: '0004', visibleNames: ['父亲', '黑影男人'] },
	])
})

it('keeps voices behind a door or upstairs offstage only for the exact scene, line and identity', () => {
	const input = draft({
		'2b84bf6c': `@show guest/coat/neutral left
kong as 耳熟的声音: 温一碗酒。 #57a3
@show kong/coat/neutral center
kong: 再来一碗。 #725f`,
		'561c36e5': `@hide guest
@hide kong
@show father/coat/neutral right
mother: 快！ #57c5
mother: 快点！ #3fe7
kong as 老客: 有人吗？ #57a3`,
	})
	const offscreen = [
		{ sceneId: '2b84bf6c', lineId: '57a3', characterId: 'kong' },
		...['57c5', '3fe7'].map((lineId) => ({
			sceneId: '561c36e5',
			lineId,
			characterId: 'mother',
		})),
	]
	expect(screen(input, { offscreen })).toMatchObject([
		{ sceneId: '561c36e5', lineId: '57a3', subject: '老客' },
	])
	input.scenes[1].nvs = input.scenes[1].nvs.replace('mother: 快！', 'ma: 快！')
	expect(screen(input, { offscreen })).toMatchObject([
		{ lineId: '57c5', subject: '马成龙' },
		{ lineId: '57a3' },
	])
})

it('uses only the top picture’s explicit cast, normalizing outfit IDs and respecting unknown and unavailable covers', () => {
	const input = draft({
		'184af8af': `@show ma/coat/neutral left
@cg cg-bar
guest: 在。 #0001
ma: 在。 #0002
@fg cg-army
ma: 在。 #0003
guest: 在。 #0004
@fg none
@cg cg-empty
ma: 在。 #0005
@cg cg-old
ma: 在。 #0006
@cg none
ma: 在。 #0007`,
	})
	expect(screen(input)).toMatchObject([
		{ lineId: '0002', kind: 'misattributed', visibleNames: ['酒客', '孔乙己'] },
		{
			lineId: '0004',
			kind: 'misattributed',
			visibleNames: ['魔礼寿', '马成龙'],
		},
		{ lineId: '0005', kind: 'away' },
		{ lineId: '0006', kind: 'away' },
	])
	const bar = input.registry.entries.find((e) => e.id === 'cg-bar')
	if (!bar) throw new Error('Missing bar illustration')
	bar.path = 'editor/unavailable/bar.webp'
	expect(screen(input)[0]).toMatchObject({
		lineId: '0001',
		visibleNames: ['马成龙'],
	})
})

it('does not count a hidden, cropped, missing or blacked-out face as competing', () => {
	const input = draft({
		'16d2e720': `@show ma/coat/neutral left
@show general/coat/neutral right
@move left right
ma: 在。 #0001
@move left left
@zoom 2 left
ma: 在。 #0002
@filter brightness value 0
ma: 在。 #0003`,
	})
	const { timeline } = screeningTimeline(input)
	const depicted = screeningDepicted(undefined, input)
	expect(timeline.map((row) => visibleCast(row.state, depicted))).toEqual([
		['general'],
		['ma'],
		[],
	])
	const general = input.registry.entries.find(
		(e) => e.id === 'general/coat/neutral',
	)
	if (!general) throw new Error('Missing portrait')
	general.status = 'pending'
	expect(screen(input)).toMatchObject([{ lineId: '0003', kind: 'away' }])
})

it('advises a solo beat only on direct group replacement, not a two-person entrance or return from a solo', () => {
	const input = draft({
		'184af8af': `@show kong/coat/neutral left
@show father/coat/neutral right
kong: 在。 #0001
@show guest/coat/neutral right
guest: 在。 #0002
@hide kong
@show ma/coat/neutral right
ma: 在。 #0003
@show kong/coat/neutral left
kong: 在。 #0004`,
	})
	expect(screen(input)).toMatchObject([
		{ kind: 'solo', lineId: '0002', characterId: 'guest' },
	])
})
