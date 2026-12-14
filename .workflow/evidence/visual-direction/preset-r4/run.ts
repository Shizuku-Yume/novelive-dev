// Round 4: owner-supplied Yuzusoft sprites as style references + written
// style description (round 3's best setup). Two questions:
//   1. Do male characters keep their identity with male refs (太一, 秀明)?
//   2. Does the fixed finish sentence pull the image back to the GPT look?
// Variants: fin = production prompt; nofin = same prompt with the finish line
// removed. Two samples each to see run-to-run variance.
// refs/ stays local (owner-supplied, not redistributable).
// Run: set -a && source .env.local && set +a && pnpm exec tsx .workflow/evidence/visual-direction/preset-r4/run.ts
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import OpenAI, { toFile } from 'openai'
import sharp from 'sharp'
import {
	compileImagePrompt,
	type Drawing,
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

const female = ['wakana.png', 'meguru.png', 'nene.png', 'nanao.png']
const male = ['taichi.png', 'hideaki.png']

const people = {
	suyao: {
		name: '苏遥',
		refs: female,
		costume: '深绿色针织开衫，里面是白衬衫，下身是及膝的深红色格子裙',
		anchors: [
			'栗色齐肩短发，发尾微微内卷，左侧别着一枚细长的红色发夹',
			'琥珀色眼睛，鼻梁两侧有淡淡的雀斑，身材娇小',
		],
		colors: { hair: '栗色', eyes: '琥珀色', clothing: '深绿色开衫、白衬衫、深红格子裙' },
		slots: {
			subject: '苏遥穿着深绿色针织开衫、白衬衫和深红色格子裙。',
			pose: '放松站立，双手在身前抱着一本合上的书，头微微歪向一侧，眼睛看向观者，嘴角带着一点害羞的笑。',
			lighting: '白天柔和的自然光从左前方照来。',
			mood: '安静、有点害羞。',
		},
	},
	subaru: {
		name: '菜月昴',
		refs: male,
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
	// Original male character: no IP memory to lean on.
	luchuan: {
		name: '陆川',
		refs: male,
		costume: '白衬衫外面套着藏青色毛衣背心，深灰色西裤',
		anchors: [
			'深蓝色短发，有些凌乱，戴细银框眼镜',
			'灰绿色眼睛，眼神有点冷淡，身材高瘦',
		],
		colors: { hair: '深蓝色', eyes: '灰绿色', clothing: '白衬衫、藏青毛衣背心、深灰西裤' },
		slots: {
			subject: '陆川穿着白衬衫、藏青色毛衣背心和深灰色西裤。',
			pose: '放松站立，一只手用指尖推了推眼镜，另一只手垂在身侧拿着手机，脸朝向观者，眉头微皱，嘴角平直。',
			lighting: '白天柔和的自然光从左前方照来。',
			mood: '冷静、有点不耐烦。',
		},
	},
} as const
type Key = keyof typeof people

function character(key: Key) {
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

const yuzuStyle =
	'柚子社（ゆずソフト）美少女游戏立绘画风。线条细而均匀，颜色是偏暖的深棕色而不是黑色，外轮廓略粗，衣服和身体内部的线条很少、很淡。上色明亮通透、低对比、偏粉彩：在底色上用大面积柔和的喷枪渐变表现体积，阴影浅而半透明，只有一到两层，没有厚重的暗部；皮肤白皙，阴影是淡淡的粉橙色，脸颊有浅红晕。眼睛大，虹膜从上到下有多层颜色渐变，瞳孔下方有柔和的反光，上睫毛是一条较粗的深色线，下睫毛只点几笔。头发分成许多细长、发梢尖细的发束，前发自然垂到眼睛上，发丝末端颜色变浅、略透明；头发高光是一条柔和的带状渐变，不是硬边的白色块。衣服褶皱少而简洁，用柔和渐变表现。整体干净、柔和、精致，没有纹理、没有颗粒、没有厚涂笔触、没有强烈的轮廓光。'

type Job = { id: string; prompt: string; refs: readonly string[] }
const jobs: Job[] = []
for (const key of Object.keys(people) as Key[]) {
	const c = people[key]
	const drawing: Drawing = {
		kind: 'character',
		description: `${c.name}：${c.costume}`,
		style: yuzuStyle,
		references: c.refs.map((path, i) => ({
			role: 'style',
			path,
			label: `style reference ${i + 1}`,
		})),
		characters: [character(key)],
		keep: [],
	}
	const prompt = compileImagePrompt(drawing, { ...c.slots, camera: 'fixed' })
	const lines = prompt.split('\n')
	if (!lines.at(-1)?.startsWith('Finish this')) throw new Error('finish line moved')
	for (const sample of [1, 2]) {
		jobs.push({ id: `fin-${key}-${sample}`, prompt, refs: c.refs })
		jobs.push({
			id: `nofin-${key}-${sample}`,
			prompt: lines.slice(0, -1).join('\n'),
			refs: c.refs,
		})
	}
}

await mkdir(join(out, 'images'), { recursive: true })
await writeFile(join(out, 'prompts.json'), JSON.stringify(jobs, null, 2))
if (process.env.DRY) process.exit(0)
const ledger = join(out, 'usage.csv')
await writeFile(
	ledger,
	'time,model,job,status,input_tokens,output_tokens,total_tokens,images\n',
)
await Promise.all(
	jobs.map(async ({ id, prompt, refs }) => {
		try {
			const response = await client.images.edit({
				model,
				prompt,
				n: 1,
				size: '1024x1536',
				quality: 'high',
				background: 'transparent',
				output_format: 'png',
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
