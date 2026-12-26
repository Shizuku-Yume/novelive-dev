import type {
	StoryBeat,
	StoryNow,
	StoryRole,
	StoryStep,
} from '../../contract/story'
import {
	introduce,
	parseStoryLine,
	publicText,
	recall,
	type StoryVocabulary,
} from './parse'
import { dueActors, perspective, replayPrefix } from './perspective'
import { storyMessages, turnPrompt } from './prompt'

interface Turn {
	role: StoryRole
	vocabulary: StoryVocabulary
	beats: StoryBeat[]
	prefix?: StoryBeat[]
	action?: { input: string; recipient?: string }
	now: StoryNow
	opening?: string
	language: string
	pressure?: string
	style?: string
	incoming?: readonly string[]
	replace: (text: string) => string
	emit: (step: StoryStep) => void
	ask: (
		systemPrompt: string,
		messages: { role: 'user' | 'assistant'; content: string }[],
		onLine: (line: string) => void,
	) => Promise<unknown>
}

/** Keep model contexts separate even when an actor walks back into the room. */
export async function performTurn({
	role,
	vocabulary: v,
	beats,
	prefix = [],
	action,
	now,
	opening,
	language,
	pressure,
	style,
	incoming,
	replace,
	emit,
	ask,
}: Turn) {
	const cast = now.cast.flatMap((c) =>
		c.id === role.characterId ? [] : [c.id],
	)
	const previous = beats.at(-1 - prefix.length)
	// 旧存档的显式发言才有听众；等待和翻章不是上一句的续篇。
	const input = action
		? action.input
		: !opening && previous?.me
			? previous.text
			: ''
	const recipient = action
		? action.recipient
		: input && previous?.private
			? previous.audience?.find((id) => id !== 'me')
			: undefined
	const whisper = Boolean(recipient)
	const actors = cast.filter((id) => !recipient || id === recipient)
	// A name learned behind closed doors is not an introduction to everyone.
	recall(
		v,
		now.called.filter((name) =>
			beats.some(
				(b) =>
					b.name === name &&
					(!b.private || whisper) &&
					actors.every((id) => b.audience?.includes(id)),
			),
		),
	)
	const history = now.events ?? []
	const staged: StoryStep[] = []
	const said: StoryBeat[] = []
	const records = new Set<string>()
	const pending: StoryStep[] = []
	const offstage: StoryStep[] = []
	const repeated = replayPrefix(prefix)
	function publish(step: StoryStep) {
		if (step.type === 'say') {
			// The first accepted line is the save boundary. A later disconnect
			// resumes after that line, not after a second roll of a companion's action.
			if (!said.length) for (const outcome of offstage) emit(outcome)
			introduce(v, step)
			said.push(step)
		} else if (step.type === 'event' && history.some((e) => e.id === step.id))
			return
		emit(step)
	}
	const advances = !prefix.length && Boolean(opening || input)
	for (const [id, due] of dueActors(now, advances)) {
		const scope = perspective(v, beats, now, [id], true)
		await ask(
			turnPrompt({
				vocabulary: v,
				actors: [id],
				language,
				style,
				mode: 'away',
			}),
			[{ role: 'user', content: scope.notes.join('\n') }],
			(line) => {
				for (const step of parseStoryLine(line, v))
					if (
						step.type === 'event' &&
						step.actor === id &&
						['kept', 'missed', 'refused'].includes(step.kind) &&
						due.some((e) => e.id === step.replaces)
					)
						offstage.push({ ...step, witnesses: [id] })
			},
		)
	}
	// Actors with additional evidence can act on it, but their private prompt
	// must never be reused to generate another person's speech or player choices.
	const solos = new Set<string>()
	if (!prefix.length)
		for (const id of actors) {
			const arrival = beats.findLastIndex((b) => !b.audience?.includes(id))
			const returned =
				arrival >= 0 && !beats.slice(arrival + 1, -1).some((b) => b.me)
			const addressed =
				input &&
				(whisper ||
					(actors.length === 1 &&
						input.includes(now.cast.find((c) => c.id === id)?.name ?? id)))
			if (!returned && !addressed) continue
			const hidden = history.some(
				(e) =>
					e.actor === id &&
					!e.witnesses.includes('me') &&
					(['kept', 'missed', 'refused'].includes(e.kind) ||
						(addressed &&
							e.kind === 'plan' &&
							!history.some((other) => other.replaces === e.id))),
			)
			if (!hidden) continue
			const scope = perspective(v, beats, now, [id], true)
			const messages = storyMessages(
				{ name: '我' },
				scope.beats,
				scope.now,
				undefined,
				scope.notes,
			)
			await ask(
				turnPrompt({
					vocabulary: v,
					actors: [id],
					language,
					style,
					heard: scope.beats,
					mode: 'solo',
				}),
				messages,
				(line) => {
					for (const step of parseStoryLine(line, v))
						if (
							step.type === 'say' &&
							step.characterId === id &&
							!solos.has(id)
						) {
							solos.add(id)
							step.text = publicText(v, replace(step.text) || step.text, id)
							if (whisper) step.audience = ['me', id]
							publish(step)
						}
				},
			)
		}
	const scope = perspective(v, beats, now, actors, false, prefix.length)
	const restricted = whisper || scope.restricted
	let finalCast: Extract<StoryStep, { type: 'present' }> | undefined
	const allowed = new Set(actors)
	let arrival: string | undefined
	const messages = storyMessages(
		{ name: '我' },
		scope.beats,
		scope.now,
		opening,
		scope.notes,
	)
	if (prefix.length)
		messages[messages.length - 1].content +=
			'\n前面的正文玩家已经看过。从下一句继续，不重复执行动作或重述台词。'
	const system = turnPrompt({
		vocabulary: v,
		actors,
		language,
		mode: whisper ? 'private' : undefined,
		style,
		heard: scope.beats,
		incoming,
		deferSpeech: restricted,
		pressure: pressure ? publicText(v, pressure) : undefined,
	})
	let reply = ''
	function onLine(line: string) {
		reply += `${line}\n`
		for (const step of parseStoryLine(line, v)) {
			if (step.type === 'say') {
				step.text = publicText(
					v,
					replace(step.text) || step.text,
					step.characterId,
				)
				if (
					restricted &&
					step.name &&
					(!step.characterId || !allowed.has(step.characterId))
				) {
					if (!whisper && step.characterId) arrival ??= step.characterId
					continue
				}
				if (
					repeated(step) ||
					(step.characterId && solos.has(step.characterId))
				) {
					staged.length = 0
					continue
				}
				if (whisper) step.audience = ['me', ...actors]
				for (const direction of staged) publish(direction)
				staged.length = 0
				publish(step)
			} else if (
				['bg', 'cg', 'show', 'hide', 'face', 'act'].includes(step.type)
			) {
				if (
					!whisper ||
					('characterId' in step && actors.includes(step.characterId))
				)
					staged.push(step)
			} else {
				if (step.type === 'present') {
					finalCast = whisper
						? {
								type: 'present',
								characterIds: cast.filter(
									(id) => id !== recipient || step.characterIds.includes(id),
								),
							}
						: step
					continue
				}
				if (
					step.type === 'attitude' &&
					!actors.includes(step.characterId) &&
					!said.some((b) => b.characterId === step.characterId)
				)
					continue
				if (step.type === 'event') {
					if (
						step.actor !== 'me' &&
						!actors.includes(step.actor) &&
						!said.some((b) => b.characterId === step.actor)
					)
						continue
					if (history.some((e) => e.id === step.id)) continue
					if (
						step.kind === 'resolved' &&
						step.witnesses.includes('me') &&
						!pending.some((s) => s.type === 'ending')
					)
						pending.push({ type: 'ending', text: step.text })
				}
				if (step.type === 'ending' && pending.some((s) => s.type === 'ending'))
					continue
				const key =
					step.type === 'attitude'
						? `attitude:${step.characterId}`
						: step.type === 'event'
							? `event:${step.id}`
							: JSON.stringify(step)
				if (!records.has(key)) {
					records.add(key)
					pending.push(step)
				}
			}
		}
	}
	await ask(system, messages, onLine)
	if (
		reply.trim() &&
		!pending.some((s) => s.type === 'choices' || s.type === 'ending')
	) {
		await ask(
			system,
			[
				...messages,
				{ role: 'assistant', content: reply },
				{
					role: 'user',
					content: '只补齐尚未写出的 # 记录，包含 #可以。不要重复正文。',
				},
			],
			(line) => {
				if (line.trim().startsWith('#')) onLine(line)
			},
		)
	}
	// 来人不能从刚才的请求说话。若只有他的台词，用自己的亲历重演；其余时候先登场，下一轮再说。
	if (arrival && !said.length && !prefix.length) {
		const id = arrival
		const own = perspective(v, beats, now, [id], true)
		await ask(
			turnPrompt({
				vocabulary: v,
				actors: [id],
				language,
				style,
				mode: 'solo',
				heard: own.beats,
			}),
			storyMessages({ name: '我' }, own.beats, own.now, undefined, own.notes),
			(line) => {
				for (const step of parseStoryLine(line, v))
					if (!said.length && step.type === 'say' && step.characterId === id) {
						for (const direction of staged) publish(direction)
						staged.length = 0
						step.text = publicText(v, replace(step.text) || step.text, id)
						publish(step)
					}
			},
		)
	}
	if (!said.length && !prefix.length) throw new Error('没有收到可演出的正文。')
	for (const step of pending) publish(step)
	for (const step of staged) publish(step)
	if (finalCast) publish(finalCast)
}
