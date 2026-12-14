// Round 7: the "foggy" look. Measured on rounds 3-6: with refs + the round 3
// style text, female skin saturation drops to 0.11-0.14 (refs 0.20-0.23,
// no-ref baseline 0.19) and the darkest values lift to 0.23-0.30 (refs
// 0.12-0.22). Suspects: the style text ("低对比、偏粉彩、阴影半透明、皮肤白皙"),
// the finish tail ("low visual frequency ... suppress micro-contrast"), and
// the transparent-background mode. Control = round 6 orig-* images.
//   text  - rewritten style text (clean, saturated, clear contrast)
//   trim  - rewritten text + finish without the "low frequency" tail
//   opaque- rewritten text, opaque white background instead of transparent
// Two samples each, owner-supplied original refs (preset-r4/refs, local only).
// Run: set -a && source .env.local && set +a && pnpm exec tsx .workflow/evidence/visual-direction/preset-r7/run.ts
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import OpenAI, { toFile } from 'openai'
import sharp from 'sharp'
import {
	compileImagePrompt,
	type Drawing,
} from '../../../../packages/creator/src/pipeline/art/prompt'

const out = import.meta.dirname
const refDir = join(out, '../preset-r4/refs')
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
		refs: ['wakana.png', 'meguru.png', 'nene.png', 'nanao.png'],
		costume: '白色短袖运动 T 恤，藏青色运动短裤，手腕上戴着橙色护腕',
		anchors: ['黑色长发扎成高马尾，额前有几缕碎发', '天蓝色眼睛，眉毛浓而上扬，身材修长结实'],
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
		refs: ['taichi.png', 'hideaki.png'],
		costume: '黑色皮夹克敞开着，里面是白色 T 恤，蓝色牛仔裤',
		anchors: ['金色短发全部向后梳，鬓角剃短', '红色眼睛，眉骨高、下颌方正，身材高大魁梧'],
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

// Rewritten from the refs: their colours are clean and fairly saturated, dark
// clothing is genuinely dark, skin is a warm peach, not pale grey-white.
const style =
	'柚子社（ゆずソフト）美少女游戏立绘画风。线条细而清晰，颜色是很深的暖棕色，外轮廓略粗，衣服内部的线条少。上色干净、颜色饱满：每块颜色是纯净的底色加柔和的喷枪渐变，阴影边缘柔和但颜色明确，暗部画得够深；深色的衣服和头发就是深色，黑色接近黑，藏青就是浓的藏青。皮肤是健康温暖的淡桃色，阴影是清楚的粉橙色，脸颊有红晕。眼睛大，虹膜从上到下有鲜明的颜色渐变，瞳孔下方有亮的反光，上睫毛是一条粗的深色线。头发分成许多细长、发梢尖细的发束，前发自然垂到眼睛上；头发高光是柔和的带状渐变。衣服褶皱少而简洁。整体明快、清爽、对比清楚，没有灰雾感、没有褪色感、没有整体发白或蒙一层白纱。'

function compile(key: Key, trim: boolean) {
	const c = people[key]
	const drawing: Drawing = {
		kind: 'character',
		description: `${c.name}：${c.costume}`,
		style,
		references: c.refs.map((path, i) => ({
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
	const lines = compileImagePrompt(drawing, { ...c.slots, camera: 'fixed' }).split('\n')
	const tail = ' large simple color masses'
	if (!lines[2]?.includes(tail)) throw new Error('finish line moved')
	if (trim) lines[2] = lines[2].split(tail)[0] as string
	return lines.join('\n')
}

type Job = { id: string; prompt: string; refs: readonly string[]; opaque: boolean }
const jobs: Job[] = []
for (const key of Object.keys(people) as Key[])
	for (const [variant, trim, opaque] of [
		['text', false, false],
		['trim', true, false],
		['opaque', false, true],
	] as const)
		for (const sample of [1, 2])
			jobs.push({
				id: `${variant}-${key}-${sample}`,
				prompt: compile(key, trim),
				refs: people[key].refs,
				opaque,
			})

await mkdir(join(out, 'images'), { recursive: true })
await writeFile(join(out, 'prompts.json'), JSON.stringify(jobs, null, 2))
if (process.env.DRY) process.exit(0)
await Promise.all(
	jobs.map(async ({ id, prompt, refs, opaque }) => {
		try {
			const response = await client.images.edit({
				model,
				prompt: opaque
					? prompt.replace(
							'Use a transparent background without a floor or shadow.',
							'Use a plain white background without a floor or shadow.',
						)
					: prompt,
				n: 1,
				size: '1024x1536',
				quality: 'high',
				...(opaque
					? { background: 'opaque' as const }
					: { background: 'transparent' as const }),
				output_format: 'png',
				image: await Promise.all(
					refs.map(async (ref, i) =>
						toFile(
							await sharp(await readFile(join(refDir, ref))).png().toBuffer(),
							`ref-${i + 1}.png`,
							{ type: 'image/png' },
						),
					),
				),
			})
			const b64 = response.data?.[0]?.b64_json
			if (!b64) throw new Error('empty image')
			await sharp(Buffer.from(b64, 'base64'))
				.png()
				.toFile(join(out, 'images', `${id}.png`))
			console.log('done', id)
		} catch (error) {
			console.log('fail', id, error instanceof Error ? error.message : error)
		}
	}),
)
