import {
	type StoryBeat,
	type StoryStep,
	storyEventKinds,
} from '../../contract/story'

/** 台上能用的人：编号、正式名、眼下的称呼、可用表情。 */
export interface StoryCast {
	id: string
	name: string
	alias?: string
	/** 设定里记过的其他叫法。 */
	aliases?: readonly string[]
	faces: readonly string[]
	portrait: boolean
	handle?: string
}

export interface StoryVocabulary {
	me: { id?: string; name: string }
	cast: readonly StoryCast[]
	backgrounds: ReadonlySet<string>
	cgs: ReadonlySet<string>
	handles?: ReadonlyMap<string, string>
}

const after = (line: string, tag: string) => line.slice(tag.length).trim()
const none = /^(无|没有|none)[。.]?$/i
const motions = new Set(['shake', 'jump', 'nod'] as const)
type Motion = 'shake' | 'jump' | 'nod'

/** 认得正式名、眼下的称呼和编号；都不是就当作没有立绘的路人。 */
function find({ cast }: StoryVocabulary, label: string) {
	const name = label.trim()
	return (
		cast.find(
			(c) =>
				c.handle === name ||
				c.id === name ||
				c.name === name ||
				c.alias === name,
		) ?? cast.find((c) => c.aliases?.includes(name))
	)
}

/** 之前就叫得出的名字：提到它的台词早已不在这次发来的记录里，也不能退回初见的叫法。 */
export function recall(v: StoryVocabulary, names: readonly string[]) {
	for (const name of names) {
		const known = find(v, name)
		if (known?.alias) known.alias = name
	}
}

/** 名牌不能仅因旁白、玩家猜测或无关台词提过某个名字就改变。 */
export function introduce(v: StoryVocabulary, beat: StoryBeat) {
	if (!beat.name || beat.me) return
	const speaker = beat.characterId ?? find(v, beat.name)?.id
	for (const c of v.cast) {
		if (!c.alias || c.alias === c.name) continue
		const disclosed = disclosure(c, speaker, beat.text)
		if (disclosed) c.alias = disclosed
	}
}

function disclosure(c: StoryCast, speaker: string | undefined, text: string) {
	if (speaker === c.id) {
		const match =
			/(?:我叫|我是|我的名字是|叫我|名字是|my name is|call me)[…\s·:：]*/i.exec(
				text,
			)
		if (match)
			return [c.name, ...(c.aliases ?? [])].find((name) =>
				text.slice(match.index + match[0].length).startsWith(name),
			)
	} else if (
		text.startsWith(c.name) &&
		/^[，,！!、]/.test(text.slice(c.name.length))
	)
		return c.name
}

/** 禁止从旁白、建议、素材编号和关系描述提前泄露名字。 */
export function publicText(v: StoryVocabulary, text: string, speaker?: string) {
	for (const c of v.cast) {
		if (c.id === v.me.id || !c.alias || c.alias === c.name) continue
		const revealed = speaker === c.id && disclosure(c, speaker, text)
		for (const name of [c.name, ...(c.aliases ?? []), c.id]) {
			if (
				name &&
				name !== c.alias &&
				name !== revealed &&
				name.length > 1 &&
				!c.alias.includes(name)
			)
				text = text.replaceAll(name, c.alias)
		}
	}
	return text
}

function direction(line: string, v: StoryVocabulary): StoryStep[] {
	const [op, token = '', value = ''] = line.slice(1).split(/\s+/)
	const target = v.handles?.get(token) ?? token
	if (op === 'bg' && target) {
		// 时段没画过就用同一地点的另一张；地点没画过就收起旧背景，别让人还站在原处。
		const place = target.split('/')[0]
		const assetId = v.backgrounds.has(target)
			? target
			: ([...v.backgrounds].find((id) => id.split('/')[0] === place) ?? null)
		return [{ type: 'bg', assetId }]
	}
	if (op === 'cg')
		return target === 'none' || v.cgs.has(target)
			? [{ type: 'cg', assetId: target === 'none' ? null : target }]
			: []
	const person = find(v, target.split('/')[0])
	if (!person?.portrait) return []
	const characterId = person.id
	const face = value.split('/').at(-1) ?? ''
	if (op === 'show')
		return [
			{ type: 'show', characterId },
			...(person.faces.includes(face)
				? [{ type: 'face' as const, characterId, face }]
				: []),
		]
	if (op === 'hide') return [{ type: 'hide', characterId }]
	if (op === 'face')
		return person.faces.includes(face)
			? [{ type: 'face', characterId, face }]
			: []
	if (op === 'act' && motions.has(value as Motion))
		return [{ type: 'act', characterId, motion: value as Motion }]
	return []
}

function record(line: string, v: StoryVocabulary): StoryStep[] {
	const tag = line.slice(0, 3)
	const body = after(
		line,
		line.startsWith('#时地') ? '#时地' : line.slice(0, 2),
	)
	switch (tag.slice(0, 2)) {
		case '#事': {
			const [id, action, who, to, from, replaces, text] = body
				.split(/[|｜]/)
				.map((x) => x.trim())
			const kind = storyEventKinds.find((k) => k === action)
			const person = (name: string) =>
				name === 'me' || name === '我' ? 'me' : find(v, name)?.id
			const actor = person(who)
			const source = from !== '-' ? person(from) : undefined
			if (
				!id ||
				!kind ||
				!actor ||
				!text ||
				(from !== '-' && !source) ||
				(kind === 'rumor' && !source)
			)
				return []
			const witnesses = to
				.split(/[，,、\s]+/)
				.flatMap((name) => person(name) ?? [])
			return [
				{
					type: 'event',
					id,
					kind,
					actor,
					witnesses,
					...(source ? { source } : {}),
					...(replaces !== '-' ? { replaces } : {}),
					text: publicText(v, text),
				},
			]
		}
		case '#时':
			return body ? [{ type: 'where', text: body }] : []
		case '#在':
			return [
				{
					type: 'present',
					characterIds: body
						.split(/[，,、\s]+/)
						.flatMap((name) => find(v, name)?.id ?? []),
				},
			]
		case '#记':
			return body
				.split(/[；;|｜]/)
				.map((x) => x.trim().replace(/。$/, ''))
				.filter((x) => x && !none.test(x))
				.map((text) => ({ type: 'fact', text }))
		case '#心': {
			const [name = '', change = '', relation = '', view = ''] = body
				.split(/[|｜]/)
				.map((x) => x.trim())
			const person = find(v, name)
			if (!person || !view || person.id === v.me.id) return []
			const shift = Number.parseInt(change.replace('＋', '+'), 10) || 0
			return [
				{
					type: 'attitude',
					characterId: person.id,
					// 正在动手的人不会“多了几分好感”。
					change: Math.max(
						-3,
						Math.min(/[敌仇]/.test(relation) ? 0 : 3, shift),
					),
					relation,
					view,
				},
			]
		}
		case '#得': {
			const [name = '', ...note] = body.split(/[：:]/)
			return name.trim() && !none.test(name)
				? [{ type: 'gain', name: name.trim(), note: note.join('：').trim() }]
				: []
		}
		case '#失':
			return body && !none.test(body) ? [{ type: 'lose', name: body }] : []
		case '#身':
			return body && !none.test(body) ? [{ type: 'self', text: body }] : []
		case '#标':
			return body ? [{ type: 'goal', text: body }] : []
		case '#完':
			return body && !none.test(body) ? [{ type: 'ending', text: body }] : []
		case '#可': {
			const choices = after(line, '#可以')
				.split(/[|｜；;]/)
				.map((x) => x.replaceAll('（）', '').trim())
				.filter(Boolean)
				.slice(0, 3)
			return choices.length ? [{ type: 'choices', choices }] : []
		}
	}
	return []
}

/** 旁白是玩家的眼睛：模型偶尔写成“你”，引号里别人的话不动。 */
const asMe = (text: string) =>
	text.replace(/“[^”]*”|「[^」]*」|你/g, (part) =>
		part === '你' ? '我' : part,
	)

// 模型偶尔忘了换行，把记录粘在台词后面。
const glued = /(?=#(?:时地|可以|[事在记心得失身标完]) )/

/** 模型写的一行 → 界面能直接执行的步骤；认不出的编号丢掉，不拖住演出。 */
export function parseStoryLine(raw: string, v: StoryVocabulary): StoryStep[] {
	const steps = raw.split(glued).flatMap((line) => parseLine(line, v))
	for (const step of steps) {
		if ('text' in step)
			step.text = publicText(
				v,
				step.text,
				step.type === 'say' ? step.characterId : undefined,
			)
		if (step.type === 'choices')
			step.choices = step.choices.map((choice) => publicText(v, choice))
		if (step.type === 'attitude') {
			step.view = publicText(v, step.view)
			step.relation = publicText(v, step.relation)
		}
		if (step.type === 'gain' || step.type === 'lose')
			step.name = publicText(v, step.name)
		if (step.type === 'gain') step.note = publicText(v, step.note)
	}
	return steps
}

function parseLine(raw: string, v: StoryVocabulary): StoryStep[] {
	const line = raw.trim().replace(/^[-*]\s+/, '')
	if (!line) return []
	if (line[0] === '@') return direction(line, v)
	if (line[0] === '#') return record(line, v)
	const spoken = /^([^：:]{1,20})[：:]\s*(.+)$/.exec(line)
	const label = spoken?.[1].replace(/[（(].*$/, '').trim()
	if (!spoken || !label || label === '旁白')
		return [{ type: 'say', text: asMe(spoken?.[2] ?? line) }]
	// 玩家的话只能由玩家说。
	if (label === v.me.name || label === '我') return []
	const person = find(v, label)
	if (person && person.id === v.me.id) return []
	return [
		{
			type: 'say',
			...(person ? { characterId: person.id } : {}),
			name: person ? (person.alias ?? person.name) : publicText(v, label),
			text: spoken[2].trim().replace(/^「([^」]*)」$/, '$1'),
		},
	]
}
