import type { StoryBeat, StoryNow, StoryOccurrence } from '../../contract/story'
import { publicText, type StoryVocabulary } from './parse'

/** No model sees the journal. Materialize only evidence accessible to every speaker
 * in this request. The actor's own plans never go into narration or suggestions. */
export function perspective(
	v: StoryVocabulary,
	beats: readonly StoryBeat[],
	now: StoryNow,
	actors: readonly string[],
	solo = false,
	prefixLength = 0,
) {
	const viewers = solo ? actors : ['me', ...actors]
	const shared = (audience: readonly string[] | undefined) =>
		viewers.every((id) => audience?.includes(id))
	const person = (id: string) => v.cast.find((c) => c.id === id)
	const token = (id: string) =>
		id === 'me' ? 'me' : (person(id)?.handle ?? '某人')
	const scope = new Set(actors)
	const events = (now.events ?? []).filter(
		(e) =>
			e.kind !== 'chapter' &&
			(!e.private || actors.length > 0) &&
			shared(e.witnesses) &&
			(actors.length ||
				['ending', 'resolved', 'where', 'time'].includes(e.kind)),
	)
	const known = new Set(events.map((e) => e.id))
	const notes = events.map((e) => {
		const speaker = token(e.actor)
		return `${e.id} ${e.kind} ${speaker}${e.source ? ` ← ${token(e.source)}` : ''}${e.replaces && known.has(e.replaces) ? ` 取代 ${e.replaces}` : ''}：${publicText(v, e.text)}`
	})
	// 旧档没有听众：只把当轮输入和已演出的前缀当作本场亲历，不倒推过去谁在场。
	const boundary = beats.length - prefixLength - 1
	const lines = beats
		.filter((b, i) => {
			if (!b.audience)
				return !solo && !b.private && (i > boundary || (i === boundary && b.me))
			if (!actors.length && b.private) return false
			return shared(b.audience)
		})
		.map((b) => ({
			me: b.me,
			characterId: b.characterId,
			private: b.private,
			name: b.name && publicText(v, b.name),
			text: publicText(v, b.text),
		}))
	const cast = now.cast
		.filter((c) => scope.has(c.id))
		.map((c) => ({
			id: token(c.id),
			name: person(c.id)?.alias ?? publicText(v, c.name),
		}))
	const state: StoryNow = { cast, called: [], facts: [], items: [], people: [] }
	if (!solo) {
		const journal = now.events ?? []
		const place = journal.findLast((e) => e.kind === 'where')
		if (!place?.private || (actors.length && shared(place.witnesses)))
			state.where = now.where && publicText(v, now.where)
		state.background = Array.from(v.handles ?? []).find(
			([, id]) => id === now.background,
		)?.[0]
		if (!actors.length) {
			if (!journal.findLast((e) => e.kind === 'self')?.private)
				state.self = now.self && publicText(v, now.self)
			if (!journal.findLast((e) => e.kind === 'goal')?.private)
				state.goal = now.goal && publicText(v, now.goal)
			state.items = now.items
				.filter(
					(item) =>
						!journal.findLast(
							(e) => e.text === item && ['gain', 'transfer'].includes(e.kind),
						)?.private,
				)
				.map((item) => publicText(v, item))
		}
	}
	if (actors.length === 1)
		state.people = now.people
			.filter((p) => p.id === actors[0])
			.map((p) => ({
				name: person(actors[0])?.alias ?? '对方',
				relation: publicText(v, p.relation),
				view: publicText(v, p.view),
			}))
	const restricted =
		lines.some((b) => b.private) ||
		events.some(
			(e) =>
				e.private ||
				[
					'rumor',
					'denial',
					'inference',
					'promise',
					'plan',
					'attitude',
				].includes(e.kind),
		) ||
		state.people.length > 0
	return { beats: lines, now: state, notes, restricted }
}

/** Work off stage only when there is a live commitment and a time/action edge. */
export function dueActors(now: StoryNow, action: boolean) {
	if (!action) return []
	const events = now.events ?? []
	const present = new Set(now.cast.map((c) => c.id))
	const done = new Set(events.flatMap((e) => (e.replaces ? [e.replaces] : [])))
	const due = new Map<string, StoryOccurrence[]>()
	for (const e of events) {
		if (
			e.actor === 'me' ||
			present.has(e.actor) ||
			done.has(e.id) ||
			!['plan', 'promise'].includes(e.kind)
		)
			continue
		const list = due.get(e.actor) ?? []
		list.push(e)
		due.set(e.actor, list)
	}
	return [...due]
}

/** Only actual repeated speech consumes a resume prefix; stage directions are
 * buffered with their line so replay cannot award an item or a score twice. */
export function replayPrefix(prefix: readonly StoryBeat[]) {
	let remaining = prefix
	return (beat: StoryBeat) => {
		const index = remaining.findIndex(
			(b) =>
				b.text === beat.text &&
				(b.characterId && beat.characterId
					? b.characterId === beat.characterId
					: b.name === beat.name),
		)
		if (index < 0) {
			remaining = []
			return false
		}
		remaining = remaining.slice(index + 1)
		return true
	}
}
