// Round 2: do real galgame images as style references remove the default
// GPT anime look? Yuzusoft official-site images, local evaluation only
// (refs/ stays out of the repo). Prompts come from the production compiler;
// style refs are passed even for text-only sprites, which production
// currently filters out (generationReferenceFilter).
// Run: set -a && source .env.local && set +a && pnpm exec tsx .workflow/evidence/visual-direction/preset-r2/run.ts
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import OpenAI, { toFile } from 'openai'
import sharp from 'sharp'
import {
	compileImagePrompt,
	type Drawing,
	type PainterSlots,
} from '../../../../packages/creator/src/pipeline/art/prompt'

const out = import.meta.dirname
const baseUrl = process.env.NL_IMAGE_BASE_URL
const apiKey = process.env.NL_IMAGE_API_KEY
if (!baseUrl || !apiKey) throw new Error('source .env.local first')
const model = 'gpt-image-2.6-sunburst'
const client = new OpenAI({
	baseURL: new URL('/v1', baseUrl).href,
	apiKey,
	maxRetries: 1,
	timeout: 600_000,
})

const people = {
	emilia: {
		name: '爱蜜莉雅',
		costume: '以白色为基调、造型简单的服装，外披绣着老鹰纹样的白色长袍',
		anchors: ['及腰银色长发做出编发造型', '蓝紫色双瞳，五官兼具艳丽与稚幼'],
		colors: { hair: '银色', eyes: '蓝紫色', clothing: '以白色为基调' },
		slots: {
			subject: '爱蜜莉雅穿着以白色为基调的简单服装，外披绣着老鹰纹样的白色长袍。',
			pose: '放松站立，双手轻轻交叠在身前，身体略微侧向画面左侧，脸朝向观者，眉眼柔和，嘴角微微上扬。',
			lighting: '白天柔和的自然光从左前方照来。',
			mood: '安静、温和。',
		},
	},
	subaru: {
		name: '菜月昴',
		costume: '便宜的灰色运动服：拉链运动外套和运动裤',
		anchors: ['黑色短发，眼角下垂的三角眼', '体格有锻炼、略有肌肉的普通少年'],
		colors: { hair: '黑色', eyes: '黑色', clothing: '灰色运动服' },
		slots: {
			subject: '菜月昴穿着灰色拉链运动外套和运动裤。',
			pose: '放松站立，一只手插在外套口袋里，另一只手抬起竖着拇指，一侧眉毛挑起，咧嘴笑。',
			lighting: '白天柔和的自然光从左前方照来。',
			mood: '轻松、有点得意。',
		},
	},
} as const

function character(key: keyof typeof people) {
	const c = people[key]
	return {
		id: key,
		name: c.name,
		appearance: {
			description: '',
			anchorFeatures: [...c.anchors],
			keyColors: { ...c.colors },
		},
	} as unknown as Drawing['characters'][number]
}

const style = '日系美少女游戏原画'
const refSets = {
	'sprite-1': ['riddle-c01.png'],
	'sprite-3': ['riddle-c01.png', 'senren-c02.png', 'senren-c04.png'],
	cg: ['riddle-c01-pic01.jpg', 'senren-c01-pic01.jpg'],
}

type Job = {
	id: string
	prompt: string
	refs: string[]
	size: '1024x1536' | '1536x1024'
	transparent: boolean
}
const jobs: Job[] = []
for (const [set, sample] of [
	['sprite-1', 1],
	['sprite-3', 1],
	['sprite-3', 2],
] as const)
	for (const key of ['emilia', 'subaru'] as const) {
		const c = people[key]
		const refs = refSets[set]
		const drawing: Drawing = {
			kind: 'character',
			description: `${c.name}：${c.costume}`,
			style,
			references: refs.map((path, i) => ({
				role: 'style',
				path,
				label: `style reference ${i + 1}`,
			})),
			characters: [character(key)],
			keep: [],
		}
		jobs.push({
			id: `${set}-s${sample}-${key}`,
			prompt: compileImagePrompt(drawing, { ...c.slots, camera: 'fixed' }),
			refs,
			size: '1024x1536',
			transparent: true,
		})
	}
const cgSlots: PainterSlots = {
	subject:
		'爱蜜莉雅和菜月昴并肩走在中世纪风格的异世界王都石板街道上，街边是木结构的商铺和水果摊，远处有行人。',
	pose: '爱蜜莉雅侧过脸看向昴，表情有点无奈；昴一手挠着后脑勺，咧嘴笑着说话。',
	camera: '中景，平视，两人位于画面中央，从大腿以上入画。',
	lighting: '午后明亮的阳光，从画面右上方照下，石板路上有清晰的影子。',
	mood: '轻松、热闹。',
}
for (const [set, refs] of [
	['cg-none', []],
	['cg-ref', refSets.cg],
] as const) {
	const drawing: Drawing = {
		kind: 'cg',
		description: '爱蜜莉雅和昴在王都街道并肩而行',
		style: set === 'cg-none' ? '克制的叙事插画，自然光，线条干净' : style,
		references: refs.map((path, i) => ({
			role: 'style',
			path,
			label: `style reference ${i + 1}`,
		})),
		characters: [character('emilia'), character('subaru')],
		keep: [],
	}
	jobs.push({
		id: set,
		prompt: compileImagePrompt(drawing, cgSlots),
		refs: [...refs],
		size: '1536x1024',
		transparent: false,
	})
}

await mkdir(join(out, 'images'), { recursive: true })
await writeFile(join(out, 'prompts.json'), JSON.stringify(jobs, null, 2))
if (process.env.DRY) process.exit(0)
const ledger = join(out, 'usage.csv')
await writeFile(
	ledger,
	'time,model,job,status,input_tokens,output_tokens,total_tokens,images\n',
)
const only = process.argv.slice(2)
await Promise.all(
	jobs
		.filter(({ id }) => !only.length || only.includes(id))
		.map(async ({ id, prompt, refs, size, transparent }) => {
			try {
				const output = transparent
					? { background: 'transparent' as const, output_format: 'png' as const }
					: {}
				const common = { model, prompt, n: 1, size, quality: 'high' as const, ...output }
				const response = refs.length
					? await client.images.edit({
							...common,
							image: await Promise.all(
								refs.map(async (ref, i) =>
									toFile(
										await sharp(await readFile(join(out, 'refs', ref)))
											.png()
											.toBuffer(),
										`ref-${i + 1}.png`,
										{ type: 'image/png' },
									),
								),
							),
						})
					: await client.images.generate(common)
				const usage = response.usage
				await appendFile(
					ledger,
					`${new Date().toISOString()},${model},${id},ok,${usage?.input_tokens ?? ''},${usage?.output_tokens ?? ''},${usage?.total_tokens ?? ''},1\n`,
				)
				const b64 = response.data?.[0]?.b64_json
				if (!b64) throw new Error('empty image')
				await sharp(Buffer.from(b64, 'base64'))
					.png()
					.toFile(join(out, 'images', `${id}.png`))
				console.log('done', id)
			} catch (error) {
				await appendFile(ledger, `${new Date().toISOString()},${model},${id},error,,,,0\n`)
				console.log('fail', id, error instanceof Error ? error.message : error)
			}
		}),
)
