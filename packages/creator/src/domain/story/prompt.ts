import type {
	StoryAnchor,
	StoryBeat,
	StoryNow,
	StoryRole,
} from '../../contract/story'
import { publicText, type StoryVocabulary } from './parse'
import type { SpokenLine, World } from './world'

type Scene = World['scenes'][number]
export type StoryHooks = ReadonlyMap<string, { hook: string }>

/** 剧本里这句话显示谁的名字。 */
const labelOf = (world: World, line: SpokenLine) =>
	line.alias ??
	world.bible.character.find((c) => c.id === line.speaker)?.name ??
	line.speaker ??
	'旁白'

const transcript = (world: World, lines: readonly SpokenLine[]) =>
	lines
		.map((line) =>
			line.narration
				? `旁白：${line.text}`
				: `${labelOf(world, line)}${line.inner ? '（心声）' : ''}：${line.text}`,
		)
		.join('\n')

function locate(world: World, anchor: StoryAnchor) {
	const index = world.scenes.findIndex((s) => s.sceneId === anchor.sceneId)
	const scene = world.scenes[index]
	if (!scene) return
	const line = anchor.lineId
		? scene.lines.findIndex((l) => l.id === anchor.lineId)
		: scene.lines.length
	return { index, scene, line: line < 0 ? scene.lines.length : line }
}

/** 岔开时大家怎么称呼每个人：还没报过姓名的只有外号。 */
export function callings(world: World, anchor: StoryAnchor) {
	const at = locate(world, anchor)
	const called = new Map<string, string>()
	if (!at) return called
	const { scene, line } = at
	for (const l of scene.lines.slice(0, line))
		if (l.speaker && !l.inner && !l.narration && l.alias)
			called.set(l.speaker, l.alias)
	return called
}

/** 同一场戏换成玩家的眼睛看：旁白改第一人称，别人的心思只剩看得见的样子。 */
export function viewPrompt(
	world: World,
	scene: Scene,
	role: StoryRole,
	language: string,
	vocabulary: StoryVocabulary,
) {
	const me = role.characterId
	const rows = scene.lines
		.filter((line) => !line.inner || line.speaker === role.characterId)
		.map(
			(line) =>
				`${line.id}|${line.narration ? '旁白' : publicText(vocabulary, labelOf(world, line))}|${publicText(vocabulary, line.text)}`,
		)
	return `下面是视觉小说的一场戏，每行是「编号|说话人|内容」。玩家扮演「${role.name}」${me ? '' : `（${role.about || '原作里没有的人'}；此刻就在一旁）`}。把旁白改写成${role.name}的第一人称：
- 剧本里不管用名字还是用“女人”“少女”“他”指代${role.name}，一律改成“我”。描写我长相的句子改成我此刻的动作或我打量别人的样子，我不会看见自己的脸。
- 原文如果跟着别人的视线走，就掉转过来，从我这边看他。例：扮演店主时，「客人紧张地盯着店主，觉得他很可怕」→「客人盯着我看，肩膀绷得很紧」。
- 我自己的动作、感受和想法写成“我”；原文没写我的想法时，可以按性格补半句，不加新情节。
- 别人的想法我不知道，改成我看得见、听得见的神态动作。我不可能知道的说明删到只剩眼前的画面。
- 还没报过姓名的人，用剧本里的称呼。文字干净，长短和原文差不多，用${language}写。
只改旁白，台词不动。按「编号|新旁白」逐行输出全部旁白，不要漏，不要输出别的。
${rows.join('\n')}`
}

/** 每场一句“眼下的麻烦”和张力，给挑开局用。 */
export const hooksPrompt = (
	world: World,
	scenes: readonly Scene[],
	language: string,
) => `下面是一章视觉小说剧本，按场次编号。为每一场写一句开局提示：此刻正在发生什么、有什么麻烦等人处理。16–32 字，现在进行时，不剧透结果，不写“你”，不评价，用${language}写。再给 1–5 的张力分。
只输出 JSON 数组，每项 {"scene":"场次编号","hook":"…","heat":3}。

${scenes
	.map((s) => {
		const opening = s.lines
			.slice(0, Math.max(1, Math.min(5, s.lines.length - 1)))
			.filter((l) => !l.inner)
		return `## ${s.sceneId}\n${transcript(world, opening).slice(0, 600)}`
	})
	.join('\n\n')}`

/** 连着几轮都在和谁打交道。追打、对峙拖久了就没意思，得有个结果。 */
function entangled(beats: readonly StoryBeat[]) {
	let turns = 0
	let names: Set<string> | undefined
	let voices = new Set<string>()
	for (const beat of beats.toReversed()) {
		if (!beat.me) {
			if (beat.name) voices.add(beat.name)
			continue
		}
		// 刚说完的这句还没有人回应。
		if (!turns && !names && !voices.size) continue
		const still = names
			? new Set([...names].filter((name) => voices.has(name)))
			: voices
		if (!still.size) break
		names = still
		turns++
		voices = new Set()
	}
	return { turns, names: [...(names ?? [])] }
}

/** 岔开以来的对话：玩家说的和别人演的轮流来，最后附上眼下的舞台与记事。 */
export function storyMessages(
	role: StoryRole,
	beats: readonly StoryBeat[],
	{ where, self, goal, cast, background, facts, items, people }: StoryNow,
	opening?: string,
	evidence: readonly string[] = [],
) {
	const messages: { role: 'user' | 'assistant'; content: string }[] = []
	for (const beat of beats) {
		const speaker = beat.me ? 'user' : 'assistant'
		const line = beat.me ? beat.text : `${beat.name ?? '旁白'}：${beat.text}`
		const last = messages.at(-1)
		if (last?.role === speaker) last.content += `\n${line}`
		else messages.push({ role: speaker, content: line })
	}
	const turn = opening
		? '（翻到下一章。交代经过的时间和新地点，从我已造成的后果出发，不能重演已被阻止或解决的事，未完成的约定仍然有效。）'
		: `（${role.name}没有动作，事情继续。）`
	if (messages.at(-1)?.role !== 'user')
		messages.push({ role: 'user', content: turn })
	else if (opening) messages[messages.length - 1].content += `\n${turn}`
	const { turns, names } = entangled(beats)
	if (turns >= 5 && !opening)
		messages[messages.length - 1].content +=
			`\n（和${names.join('、')}已经来回了 ${turns} 轮。如果还在追打、对峙、盘问或僵持，这次必须有个了结：得手、落败、受伤、被人打断都行，然后这些人退场，换成新的局面。如果是同行或谈心，就让本章的下一件事现在找上门。）`
	const notes = [
		where ? `时地：${where}` : '',
		`台上：${cast.map((c) => `${c.name}（${c.id}）`).join('、') || '没有别人'}`,
		`背景：${background ?? '无'}`,
		facts.length ? `已经发生：${facts.join('；')}` : '',
		items.length ? `随身：${items.join('、')}` : '',
		self ? `我的处境：${self}` : '',
		goal ? `目标：${goal}` : '',
		evidence.length
			? `亲历与消息（rumor 是听说，denial 是否认，inference 是推断，都不是事实；看取代关系和新证据再行动）：\n${evidence.join('\n')}`
			: '',
		...people.map((p) => `${p.name}：${p.relation}，${p.view}`),
	]
	messages[messages.length - 1].content +=
		`\n\n（现在——${notes.filter(Boolean).join('。')}。这次正文写 6–12 行，在场的人都有反应，事情往前走一步。）`
	return messages
}

export interface StoryPromptInput {
	deferSpeech?: boolean
	style?: string
	incoming?: readonly string[]
	heard?: readonly StoryBeat[]
	vocabulary: StoryVocabulary
	actors: readonly string[]
	language: string
	pressure?: string
	mode?: 'solo' | 'away' | 'private'
}

export function turnPrompt({
	vocabulary: v,
	deferSpeech,
	actors,
	language,
	pressure,
	mode,
	style,
	incoming = [],
	heard = [],
}: StoryPromptInput) {
	const people = v.cast.filter((c) => actors.includes(c.id))
	const catalog = people
		.map((c) => {
			const samples = heard
				.filter((b) => b.characterId === c.id && !b.me && !b.private)
				.slice(-2)
				.map((b) => `「${b.text.slice(0, 90)}」`)
			return `${c.handle}：${c.alias}；表情 ${c.faces.join('、')}${samples.length ? `；刚才的口吻：${samples.join(' ')}` : ''}`
		})
		.join('\n')
	const arrivals = v.cast
		.filter(
			(c) =>
				incoming.includes(c.id) && !actors.includes(c.id) && c.id !== v.me.id,
		)
		.map((c) => `${c.handle}（${c.alias}）`)
	const events = `#事 新编号|类别|行动者|亲历者（逗号隔开）|消息来自谁或-|取代的旧编号或-|事情
编号不可复用，玩家编号 me。类别：witness 亲见，rumor 转述（写明来源），denial 否认，inference 推断，plan 私人打算，promise 约定，kept 赴约，missed 错过，refused 拒绝履约，resolved 本章事件已解决或避免，time 明确经过时间，transfer 交接（行动者是新主人，来源是原主人，事情只写物品名，不再写 #得 或 #失）。约定的结果必须取代原约定；反证只改变知情者的判断。只有事实真的改变才记，不把听说变成事实。`
	const rules = `用${language}写。人物只凭下列亲历、消息和约定按立场行动，可以拒绝玩家、有自己的打算，会质疑传闻、因反证改口。没报过姓名的人只能用眼下的称呼，不猜真名。不替玩家发言、行动或下决定。玩家的要求不等于成功。\n${style?.trim() ? `文风：${publicText(v, style.trim())}\n` : ''}${catalog}`
	if (mode === 'away')
		return `${rules}\n你在场外。玩家已行动或时间经过；只根据自己的打算判断能否赴约、求援、错过时机或拒绝。不得假定玩家在场。只输出取代约定的 #事，亲历者只写自己，时机未到写“无”。\n${events}`
	if (mode === 'solo')
		return `${rules}\n只扮演上面这一个人。根据你亲历的变化，用“人物编号：台词”说一句对玩家公开的话，或者保持沉默，写“无”。不要旁白，不写私下想法。`
	const handles = Array.from(v.handles?.keys() ?? [])
	return `你是一部互动视觉小说的叙述者。${rules}
${mode === 'private' ? '这是私下对话，只有列出的对象听到。对方也私下回答，不让其他人听见。' : ''}
${deferSpeech ? '只有已在场的编号能说话。新来的人只写 @show 和能看见的动作，下一轮再开口。' : ''}
${mode !== 'private' && arrivals.length ? `附近可能登场：${arrivals.join('、')}。若有理由相遇，先 @show 编号，写眼前的到来，#在 列出新到者。来人不知先前的谈话。` : ''}
${pressure ? `眼前的压力：${pressure}。只是起因；承认玩家带来的变化，已解决的事不要重演。` : ''}
写 6–12 行。旁白用第一人称“我”，只写我能感知的动作与后果，时间跳跃先交代。事件有结局（包括已经被我阻止）就结束本章，沿新后果开下一章，不照搬原作。
旁白：正文
人物编号：……
演出指令单独一行，写在相应的台词之前。@show 编号、@hide 编号、@face 编号 表情、@act 编号 shake|jump|nod。@bg 换背景（${handles.filter((h) => h.startsWith('B')).join('、')}或 none），@cg 换插图（${handles.filter((h) => h.startsWith('C')).join('、')}或 none）。
最后输出：
#时地 时间 · 地点
#在 仍在场的人物编号，逗号隔开
${events}
#记 只记玩家亲历的其他新事实，不是猜测或谎言
#心 人物编号|变化（-3 到 3）|关系|从刚才言行看得出的态度
#得 物品名：说明（确实获得才写；失去时写 #失 物品名）
#身 我现在的处境
#标 从已知情况得出的目标
#完 仅当本章大事已解决或被避免时写结局
#可以 三个我现在可能说的话或动作，用竖线隔开，动作放在括号中。只基于我亲历的事，不能暗示他人的秘密。`
}
