import type { StoryBeat, StoryNow, StoryRole } from '../../contract/story'

export interface PictureBrief {
	subject: string
	pose: string
	camera: string
	lighting: string
	mood: string
	people: string[]
}

const fields = {
	主体: 'subject',
	姿态: 'pose',
	构图: 'camera',
	光线: 'lighting',
	气氛: 'mood',
} as const

/** 请模型把故事停住的这一刻写成一张画面。 */
export function picturePrompt(
	role: StoryRole,
	beats: readonly StoryBeat[],
	now: StoryNow,
	place: string,
	people: readonly { id: string; name: string }[],
) {
	return `把下面这段故事停住的这一刻画成一张插图。故事由「${role.name}」的眼睛讲述，旁白里的“我”就是${role.name}。

在场：${people.map((p) => `${p.name}（${p.id}）`).join('、') || '没有别人'}
地点：${place || '见旁白'}
${now.facts.length ? `已经发生：${now.facts.slice(-5).join('；')}\n` : ''}
${beats.map((b) => `${b.me ? role.name : (b.name ?? '旁白')}：${b.text}`).join('\n')}

选最后几句里最值得画的那个瞬间，只写看得见的东西，写人用名字，不写“我”，不写画风和质量词。严格按下面几行输出，每行一两句：
主体：谁在哪里，正在做什么
姿态：每个人的动作、表情、看向哪里
构图：景别和角度，谁在画面哪一侧
光线：光从哪来，什么颜色
气氛：几个词
人物：画面里出现的人物编号，用逗号隔开，最多三个`
}

/** 请模型把眼前的地方写成一张没有人的背景。 */
export const placePrompt = (
	role: StoryRole,
	beats: readonly StoryBeat[],
	{ where }: StoryNow,
) => `故事走到了一个还没有画过的地方，要给它画一张背景。旁白里的“我”是${role.name}。

时间与地点：${where ?? '见旁白'}
${beats.map((b) => `${b.me ? role.name : (b.name ?? '旁白')}：${b.text}`).join('\n')}

按旁白写过的样子描述这个地方，没写到的按故事的世界合理补上。只写建筑、陈设、天气和光线，不写任何人物、动物，也不写正在发生的事、画风和质量词。严格按下面几行输出，每行一两句：
主体：这是什么地方，有哪些看得见的东西
构图：站在哪里看过去，前景和远处各是什么
光线：此刻的时段，光从哪来，什么颜色
气氛：几个词`

export function parsePicture(reply: string): PictureBrief {
	const brief: PictureBrief = {
		subject: '',
		pose: '',
		camera: '',
		lighting: '',
		mood: '',
		people: [],
	}
	for (const line of reply.split('\n')) {
		const [, tag, value] =
			/^\W*([\u4e00-\u9fff]{2})\W*[：:]\s*(.+)$/.exec(line) ?? []
		if (!tag) continue
		if (tag === '人物') brief.people = value.match(/[\w-]+/g) ?? []
		else if (tag in fields) brief[fields[tag as keyof typeof fields]] = value
	}
	return brief
}
