// Round 6: can generated style samples replace the original references?
// The style library will, by default, draw neutral sample sprites in the
// style and use those instead of the uploaded originals. Here the samples are
// round 4's best sprites (苏遥 / 陆川, drawn from owner-supplied Yuzusoft refs).
// Two new original characters, never drawn before:
//   orig - owner-supplied originals of the same gender (preset-r4/refs)
//   gen  - the two generated samples of the same gender (refs/gen-*)
// Same written style description and finish sentence as round 4. Two samples
// each. Original refs stay local (owner-supplied, not redistributable).
// Run: set -a && source .env.local && set +a && pnpm exec tsx .workflow/evidence/visual-direction/preset-r6/run.ts
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import OpenAI, { toFile } from 'openai'
import sharp from 'sharp'
import {
	compileImagePrompt,
	type Drawing,
} from '../../../../packages/creator/src/pipeline/art/prompt'

const out = import.meta.dirname
const origDir = join(out, '../preset-r4/refs')
const genDir = join(out, 'refs')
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
	linxia: {
		name: '林夏',
		orig: ['wakana.png', 'meguru.png', 'nene.png', 'nanao.png'].map((f) => join(origDir, f)),
		gen: ['gen-fin-suyao-1.png', 'gen-fin-suyao-2.png'].map((f) => join(genDir, f)),
		costume: '白色短袖运动 T 恤，藏青色运动短裤，手腕上戴着橙色护腕',
		anchors: [
			'黑色长发扎成高马尾，额前有几缕碎发',
			'天蓝色眼睛，眉毛浓而上扬，身材修长结实',
		],
		colors: { hair: '黑色', eyes: '天蓝色', clothing: '白色 T 恤、藏青短裤、橙色护腕' },
		slots: {
			subject: '林夏穿着白色短袖运动 T 恤和藏青色运动短裤，手腕上戴着橙色护腕。',
			pose: '站得笔直，一只手叉腰，另一只手在脸旁比出 V 字，眼睛睁大看向观者，咧嘴笑露出牙齿。',
			lighting: '白天柔和的自然光从左前方照来。',
			mood: '活泼、元气满满。',
		},
	},
	gaoyan: {
		name: '高岩',
		orig: ['taichi.png', 'hideaki.png'].map((f) => join(origDir, f)),
		gen: ['gen-fin-luchuan-1.png', 'gen-fin-luchuan-2.png'].map((f) => join(genDir, f)),
		costume: '黑色皮夹克敞开着，里面是白色 T 恤，蓝色牛仔裤',
		anchors: [
			'金色短发全部向后梳，鬓角剃短',
			'红色眼睛，眉骨高、下颌方正，身材高大魁梧',
		],
		colors: { hair: '金色', eyes: '红色', clothing: '黑色皮夹克、白色 T 恤、蓝色牛仔裤' },
		slots: {
			subject: '高岩穿着敞开的黑色皮夹克、白色 T 恤和蓝色牛仔裤。',
			pose: '站姿放松，双手抱在胸前，下巴微微抬起，眼睛半眯着看向观者，嘴角一边斜着上扬。',
			lighting: '白天柔和的自然光从左前方照来。',
			mood: '自信、有点挑衅。',
		},
	},
} as const
type Key = keyof typeof people

const yuzuStyle =
	'柚子社（ゆずソフト）美少女游戏立绘画风。线条细而均匀，颜色是偏暖的深棕色而不是黑色，外轮廓略粗，衣服和身体内部的线条很少、很淡。上色明亮通透、低对比、偏粉彩：在底色上用大面积柔和的喷枪渐变表现体积，阴影浅而半透明，只有一到两层，没有厚重的暗部；皮肤白皙，阴影是淡淡的粉橙色，脸颊有浅红晕。眼睛大，虹膜从上到下有多层颜色渐变，瞳孔下方有柔和的反光，上睫毛是一条较粗的深色线，下睫毛只点几笔。头发分成许多细长、发梢尖细的发束，前发自然垂到眼睛上，发丝末端颜色变浅、略透明；头发高光是一条柔和的带状渐变，不是硬边的白色块。衣服褶皱少而简洁，用柔和渐变表现。整体干净、柔和、精致，没有纹理、没有颗粒、没有厚涂笔触、没有强烈的轮廓光。'

function compile(key: Key, refs: readonly string[]) {
	const c = people[key]
	const drawing: Drawing = {
		kind: 'character',
		description: `${c.name}：${c.costume}`,
		style: yuzuStyle,
		references: refs.map((path, i) => ({
			role: 'style',
			path,
			label: `style reference ${i + 1}`,
		})),
		characters: [
			{
				id: key,
				name: c.name,
				appearance: {
					description: '',
					anchorFeatures: [...c.anchors],
					keyColors: { ...c.colors },
				},
			} as unknown as Drawing['characters'][number],
		],
		keep: [],
	}
	return compileImagePrompt(drawing, { ...c.slots, camera: 'fixed' })
}

type Job = { id: string; prompt: string; refs: readonly string[] }
const jobs: Job[] = []
for (const key of Object.keys(people) as Key[])
	for (const variant of ['orig', 'gen'] as const)
		for (const sample of [1, 2])
			jobs.push({
				id: `${variant}-${key}-${sample}`,
				prompt: compile(key, people[key][variant]),
				refs: people[key][variant],
			})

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
						toFile(await sharp(await readFile(ref)).png().toBuffer(), `ref-${i + 1}.png`, {
							type: 'image/png',
						}),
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
