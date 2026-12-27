import type { AssetRegistry } from '@novelive/format/model'
import { type StageState, slotX } from '@novelive/format/playback'
import type { CompiledAction, TextLine } from '@novelive/format/script'

type Row = {
	state: StageState
	line: TextLine
	used: AssetRegistry['entries']
	actions: CompiledAction[]
	waits: { seconds?: number }[]
	dark: boolean
}

function visible(row: Row) {
	return !row.state.cg && !row.dark
}

function drawn(row: Row, id: string) {
	return row.used.find(
		(a) =>
			a.id === id &&
			a.status === 'drawn' &&
			!a.path.startsWith('editor/unavailable/'),
	)
}

// An illustration replaces the entire stage. Never infer its cast from
// speakers, the underlying sprites, or the illustration's name.
function cast(row: Row) {
	const { cg, sprites } = row.state
	if (cg)
		return (
			drawn(row, cg)?.depicts?.characters.map((id) => id.split('/')[0]) ?? []
		)
	return Object.values(sprites).flatMap((s) =>
		!s.shadow && drawn(row, s.assetId) ? [s.assetId.split('/')[0]] : [],
	)
}

/** Adjacent settled frames only. For legacy drafts without pose metadata,
 * sample a narrated look reset on entrance or taking the floor. */
export function compareCut(
	before: Row,
	after: Row,
	isPose: (id: string) => boolean,
) {
	if (
		before.dark ||
		after.dark ||
		before.state.background?.assetId !== after.state.background?.assetId ||
		after.actions.some((a) => a.name === 'bg') ||
		after.waits.some((w) => w.seconds !== 0)
	)
		return
	if (before.state.cg !== after.state.cg) {
		const next = new Set(cast(after))
		const actors = [...new Set(cast(before).filter((id) => next.has(id)))]
		if (actors.length) return { source: 'cg', actors } as const
		return
	}
	if (after.state.cg || !after.actions.some((a) => a.name === 'face')) return
	const actors: string[] = []
	for (const sprite of Object.values(before.state.sprites)) {
		const next = after.state.sprites[sprite.position]
		if (
			!next ||
			sprite.shadow ||
			next.shadow ||
			next.assetId === sprite.assetId
		)
			continue
		const [person, costume] = sprite.assetId.split('/')
		if (
			!next.assetId.startsWith(`${person}/${costume}/`) ||
			!drawn(before, sprite.assetId) ||
			!drawn(after, next.assetId)
		)
			continue
		if (
			isPose(sprite.assetId) ||
			isPose(next.assetId) ||
			(next.assetId === `${person}/${costume}/neutral` &&
				before.line.kind === 'narration' &&
				(after.actions.some((a) => a.name === 'show') ||
					after.line.speaker === person))
		)
			actors.push(person)
	}
	if (actors.length) return { source: 'pose', actors } as const
}

/** Only propose moving an existing, visible face cue. A wait, a cut or a
 * second direction may make the delayed reaction intentional. */
export function reactionAsset(before: Row, after: Row) {
	if (
		before.line.kind !== 'narration' ||
		after.line.kind !== 'dialogue' ||
		!visible(before) ||
		!visible(after) ||
		after.waits.some((wait) => wait.seconds !== 0) ||
		after.actions.length !== 1 ||
		after.actions[0].name !== 'face'
	)
		return
	const [face] = after.actions[0].assets
	if (!face || after.actions[0].assets.length !== 1) return
	const [person, costume, expression] = face.id.split('/')
	if (after.line.speaker !== person || !expression || expression === 'neutral')
		return
	const sprite = Object.values(after.state.sprites).find(
		(s) => s.assetId === face.id,
	)
	if (
		sprite &&
		!sprite.shadow &&
		before.state.sprites[sprite.position]?.assetId ===
			`${person}/${costume}/neutral` &&
		drawn(after, face.id)
	)
		return face.id
}

/** Look for a silent tail ending at a real exit, replacement, or scene end.
 * Only inspect a slot after its occupant speaks; a new turn ends this scan. */
export function* silentTails(timeline: Row[], rows: number[]) {
	const end = rows[rows.length - 1]
	for (const i of rows) {
		const row = timeline[i]
		const person = row.line.speaker
		if (!person || row.line.kind !== 'dialogue' || !visible(row)) continue
		const sprite = Object.values(row.state.sprites).find(
			(s) => s.assetId.split('/')[0] === person,
		)
		if (!sprite) continue
		let anchor: number | undefined
		let exchange = false
		let j = i + 1
		for (; j <= end; j++) {
			const next = timeline[j]
			const occupant = next.state.sprites[sprite.position]
			if (!occupant || occupant.assetId.split('/')[0] !== person) {
				if (
					Object.values(next.state.sprites).some(
						(s) => s.assetId.split('/')[0] === person,
					)
				)
					anchor = undefined
				break
			}
			if (
				!visible(next) ||
				next.line.speaker === person ||
				occupant.assetId !== sprite.assetId ||
				occupant.shadow !== sprite.shadow ||
				next.actions.some(
					({ args, assets, name }) =>
						(name === 'move' && args.slot === sprite.position) ||
						assets.some((asset) => asset.id === sprite.assetId),
				)
			) {
				anchor = undefined
				break
			}
			if (next.line.kind === 'dialogue') exchange = true
			if (anchor === undefined && next.line.kind === 'narration') anchor = j
		}
		// Leave short listening pauses alone. The edit covers the handoff,
		// not the rest of the conversation that supplies the evidence.
		if (anchor !== undefined && exchange && j - anchor - 1 >= 4) {
			// @move changes the screen position, not the slot used by @hide.
			const { x } = sprite.transform
			const slot =
				x === slotX.left ? 'left' : x === slotX.right ? 'right' : 'center'
			yield { anchor, end: j - 1, person, slot } as const
		}
	}
}

/** A reaction lasting just one sentence, or leading directly into an
 * illustration, is a useful place to inspect what the sprites cannot show. */
export function actionCut(row: Row, next: Row) {
	if (row.line.kind !== 'narration' || !visible(row)) return false
	if (
		row.actions.some((a) => a.name === 'bg') &&
		row.actions.some((a) => a.name === 'hide') &&
		Object.keys(row.state.sprites).length
	)
		return true
	return row.actions.some(
		({ name, assets }) =>
			name === 'face' &&
			assets.some(({ id }) => {
				const sprite = Object.values(row.state.sprites).find(
					(s) => s.assetId === id,
				)
				if (!sprite) return false
				const after = next.state.sprites[sprite.position]
				return (
					!!next.state.cg ||
					(!!after &&
						after.assetId !== id &&
						after.assetId.split('/')[0] === id.split('/')[0])
				)
			}),
	)
}
