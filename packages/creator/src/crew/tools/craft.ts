import { obj, oneOf } from '@earendil-works/pi-schema'
import { defineCrewTool } from '../../agent-runtime'

const topics = [
	'foreshadowing',
	'viewpoint',
	'adaptation',
	'continuity',
	'combat',
	'emotion',
	'classics',
	'composition',
	'expressions',
] as const
const schema = obj({ topic: oneOf(topics) })

export interface CraftReadDetails {
	title: string
	method: string
	example: string
	check: string
}

const methods: Record<(typeof topics)[number], CraftReadDetails> = {
	foreshadowing: {
		title: '推理伏笔',
		method:
			'从揭晓处倒推必需的证据。先让读者看见细节，给它一个日常解释，再用第二条独立线索排除这个解释。揭晓时回扣原来的措辞。',
		example:
			'失窃当晚，掌柜说「我听见塔钟敲了十下」。先让人以为他只是在报时。再翻到白天的修缮单：钟锤已拆，次日才装回。追问他当晚到底在哪儿，不急着指认窃贼。',
		check:
			'删去揭晓段，读者能否找到两条线索？证据只能推翻证词，还是也足以确认凶手？',
	},
	viewpoint: {
		title: '多视角',
		method:
			'每场选一个观察者，分清亲见、听说和猜测。换场时用同一个声响或动作对齐时间，只补前一人看不到的因果。',
		example:
			'门内，阿澈听到三声轻响，以为姐姐回来了。切到门外，第三颗松果从空枝上落下，滚过姐姐留在阶前的鞋。',
		check:
			'把每句内心话归到具体的人。拿掉姓名后，能否从所在位置和感官辨认是谁？有没有人提前知道另一场的秘密？',
	},
	adaptation: {
		title: '转述与点击节奏',
		method:
			'先理清事件、因果和视角。转述中的引语仍由讲述者说，只有原作切回过去才换场。长段按意思分行，让反应接住上一句；相邻回答或已有画面能传达的意思不重复解释，演不出的动作和线索留在文字里。',
		example:
			'船娘说「他们都说桥断了」。客人答「我刚从桥上过来」。让玩家点过传闻再听到反驳，不另写桥塌的旁白，也不让传话的人上台。',
		check:
			'暂时关掉画面，关键动作和因果还清楚吗？谁亲历、谁转述、谁猜测？有没有让读者在同一拍既点一下又强制等待？',
	},
	continuity: {
		title: '长篇一致性',
		method:
			'按当前章往前核对原作、设定和已交付剧本，找出最近一次明确变化，记下章、场和变化前后状态。有冲突先标明各自出处，不自行补过渡。',
		example:
			'第二章写铜钥匙挂在腰间，第四章渡口交给了船娘。第五章开锁前先查是否归还；没有交还记录，就别沿用第二章的动作。',
		check:
			'逐场追踪物件归属、伤势、称呼和知情范围。每次变化都能指到当时已发生的事件吗？',
	},
	combat: {
		title: '战斗',
		method:
			'先摆清双方、目标和退路。每一拍写意图、阻力、结果，让结果改变下一拍可选的动作；易位时重给一个固定参照物。',
		example:
			'守桥人要拖到孩子过桥。他举盾堵住桥头，撞击却把他推到第三块木板。身后传来上岸的口哨，他才侧身让开。',
		check:
			'遮住招式名，能否画出双方移动路线？最后一拍解决了开场目标吗？受伤或丢失的装备有没有影响后续动作？',
	},
	emotion: {
		title: '情感节奏',
		method:
			'先确定人物想说却没说出口的话。用一个具体动作建立常态，在触发点打断它，留出一拍让对方反应，最后用改变后的动作收束。',
		example:
			'她照例摆了两副筷子。听到「末班船已经走了」，手停在第二只碗边。父亲没劝，只把汤挪近。她把那副筷子收回抽屉。',
		check:
			'删去情绪形容词后，变化还看得见吗？对白、旁白和表情是否连续解释了同一件事？',
	},
	classics: {
		title: '古典改编',
		method:
			'先按语境补出省略的主语、动作和因果，核实称谓、礼制与典故。保留影响关系的敬辞和意象，把难懂的动作交给演出，不让人物朗读注释。',
		example:
			'拟句「客至，主人避席，虚东座」可拆成：主人起身让出坐席，抬手相请。「先生，请上座。」若原文没说客人落座，就停在邀请。',
		check:
			'逐句对回原文：谁向谁行礼、谁在说话、哪些只是推断？现代措辞有没有抹掉身份差别或擅定歧义？',
	},
	composition: {
		title: '构图',
		method:
			'先定这一屏必须看清的动作，按实际画幅标出对白框与立绘遮挡区。用明暗和视线把目光引到动作上，再安排次要景物。',
		example:
			'要看清递信，把信封放在两人之间的亮窗前，让两只手从暗处伸入。窗棂避开手指，下方桌面留给对白框。',
		check:
			'缩成缩略图还能第一眼找到信封吗？再叠上对白框和立绘，检查脸、手与关键道具是否被裁切或遮住。',
	},
	expressions: {
		title: '表情差分',
		method:
			'以已确认的基础立绘对齐脸部、肩线和光源。先核对现有表情能否复用，再按台词转折挑出最少的眉、眼、嘴变化，保持其余部分不动。',
		example:
			'听见「我没告诉别人」时，从礼貌微笑切到起疑：嘴角收平，一侧眉梢微抬，视线转向说话人。发梢、衣领和投影沿用原图。',
		check:
			'原位快速切换时，头身、发际和轮廓有跳动吗？缩到演出尺寸，不看表情名也能分清两种反应吗？',
	},
}

const label = '查阅创作方法'
const invalid = '请从可用的创作方法中选择一项，每次只查一种。'

export const craftRead = defineCrewTool<
	typeof schema,
	CraftReadDetails | undefined
>({
	name: 'craft_read',
	label,
	description: `需要写作或画面技巧时，按需查一种方法、示例和自检：${topics.map((key) => methods[key].title).join('、')}。示例不是作品事实。`,
	parameters: schema,
	executionMode: 'parallel',
	replay: 'safe',
	async execute(_id, { topic }) {
		if (typeof topic !== 'string' || !Object.hasOwn(methods, topic))
			return {
				isError: true,
				content: [{ type: 'text', text: invalid }],
				details: undefined,
			}
		const details = methods[topic]
		const { title, method, example, check } = details
		return {
			content: [
				{
					type: 'text',
					text: `${title}｜方法：${method}\n示例（虚构）：${example}\n自检：${check}`,
				},
			],
			details,
		}
	},
	present(_args, result, { status }) {
		const d = result?.details
		return {
			kind: 'tool_result',
			status,
			title: d ? `${label} · ${d.title}` : label,
			summary:
				status === 'error' ? invalid : (d?.method ?? '正在查阅创作方法。'),
		}
	},
})
