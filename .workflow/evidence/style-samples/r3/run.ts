// Style samples round 3 (2026-12-07): round 2 fixes. Conversion drops the
// furniture a seated character uses (round 2 kept the chair of source 5);
// the review fails non-standing results and is told a lower-resolution
// softness is not a style change; fill-up subjects state gender and age
// (round 2's adult male came out as a long-haired woman). Reuses round 2's
// classification, description and designs. Re-reviews round 2's conversions.
// Original round 2 header follows.
// Style samples round 2 (2026-12-07): five single-character illustrations by
// one artist (owner-supplied, ~/下载). Painterly rendering, seated / kneeling /
// leaning poses, window and back light.
// 1. classify-v2: the existing one-call-per-image classification extended with
//    `cleanSprite` and the list of convertible characters (no extra calls).
// 2. Every character converted into a standing sprite, 2 draws each.
// 3. Vision review of each conversion against its source (pass/fail + issues),
//    calibrated on round 1's failed (Beatrice) and passed (Emilia) conversions.
// 4. Two-field description from the five originals; three male fill-up
//    characters (the library has only female originals) drawn with it.
// Run: set -a && source .env.local && set +a && pnpm exec tsx .workflow/evidence/style-samples/r3/run.ts
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import OpenAI, { toFile } from 'openai'
import sharp from 'sharp'
import {
	spriteLighting,
	spriteMargins,
} from '../../../../packages/creator/src/pipeline/art/prompt'
import {
	compileStylePrompt,
	sampleCharacter,
} from '../../../../packages/creator/src/style-library/analysis/steps'

const out = import.meta.dirname
const r1 = join(out, '../r1')
const r1Style = join(homedir(), '.config/@novelive/desktop/styles/7bc343a401d9')
const sources = [
	'121371326_p12024-08-10.jpg',
	'80481794_p02020-03-31.jpg',
	'80013255_p02020-03-09.jpg',
	'79807929_p02020-02-29.jpg',
	'79766553_p02020-02-27.jpg',
].map((name) => join(homedir(), '下载', name))
const baseUrl = process.env.NL_IMAGE_BASE_URL
const apiKey = process.env.NL_IMAGE_API_KEY
if (!baseUrl || !apiKey) throw new Error('source .env.local first')
const client = new OpenAI({
	baseURL: new URL('/v1', baseUrl).href,
	apiKey,
	maxRetries: 1,
	timeout: 600_000,
})
const imageModel = 'gpt-image-2.6-sunburst'
const visionModel = 'devin-swe-2-1'

// Uploads cap the long edge at 2048: the largest source is 3657×5941.
const png = (path: string) =>
	sharp(path)
		.resize({ width: 2048, height: 2048, fit: 'inside', withoutEnlargement: true })
		.png()
		.toBuffer()

type Part =
	| { type: 'text'; text: string }
	| { type: 'image_url'; image_url: { url: string } }
async function vision(system: string, parts: (string | { image: string })[]) {
	const content: Part[] = []
	for (const part of parts)
		content.push(
			typeof part === 'string'
				? { type: 'text', text: part }
				: {
						type: 'image_url',
						image_url: {
							url: `data:image/png;base64,${(await sharp(await png(part.image)).flatten({ background: '#ffffff' }).png().toBuffer()).toString('base64')}`,
						},
					},
		)
	const response = await client.chat.completions.create({
		model: visionModel,
		messages: [
			{ role: 'system', content: system },
			{ role: 'user', content },
		],
	})
	const raw = response.choices[0]?.message?.content ?? ''
	return JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1))
}

async function cached<T>(name: string, make: () => Promise<T>): Promise<T> {
	const path = join(out, name)
	if (existsSync(path)) return JSON.parse(await readFile(path, 'utf8'))
	const value = await make()
	await writeFile(path, JSON.stringify(value, null, 2))
	return value
}

// 1. classify-v2, one call per image like the production step.
type Classified = {
	assetType: 'sprite' | 'scene' | 'cg'
	colorMode: 'color' | 'mono'
	cleanSprite: boolean
	characters: { locator: string; gender: 'male' | 'female'; age: string }[]
	reason: string
}
const classifySystem = await readFile(join(out, 'classify-v2.md'), 'utf8')
const classified = await cached<Classified[]>('classify-v2.json', () =>
	Promise.all(
		sources.map((image) =>
			vision(classifySystem, [
				'判定这张参考图。只输出一个 JSON 对象：{"assetType":"sprite|scene|cg","colorMode":"color|mono","cleanSprite":true|false,"characters":[{"locator":"...","gender":"male|female","age":"child|teen|adult|elder"}],"reason":"..."}',
				{ image },
			]),
		),
	),
)

// 2. Conversion jobs.
const convertPrompt = (locator: string) =>
	`Image 1 is the source illustration. Redraw ${locator} from Image 1 as a standing character sprite of the same character. Keep the character exactly as in Image 1: face, hairstyle, hair and eye color, outfit, accessories and every design detail, including small ornaments, lace, trims and patterns; draw any part of the outfit that Image 1 hides so it matches the visible parts. Keep the drawing exactly as in Image 1: line weight and line color, coloring, shading, highlights, the way eyes and hair are rendered, color saturation and level of detail. Do not simplify, restyle or redesign anything. The character stands on their own feet in a natural standing pose facing the viewer: remove the chair, furniture, wall or anything else the character sits on, kneels on or leans against, every object the character holds, and the whole scene around the character. ${spriteLighting} Center the character from the top of the head to above the knees, with the legs cut by the bottom edge above the knees. ${spriteMargins} Use a transparent background without a floor or shadow. Match semitransparent edges to adjacent clothing or skin.`

type Job = { id: string; prompt: string; refs: string[] }
const jobs: Job[] = []
const conversions: { id: string; source: string }[] = []
for (const [index, item] of classified.entries()) {
	// Round 3 redraws only source 5 (the seated one).
	if (item.cleanSprite || index !== 4) continue
	for (const [ci, character] of item.characters.entries())
		for (const draw of [1, 2]) {
			const id = `convert-${index + 1}-${ci + 1}-${draw}`
			jobs.push({ id, prompt: convertPrompt(character.locator), refs: [sources[index]] })
			conversions.push({ id, source: sources[index] })
		}
}

// 4. Two-field description and male fill-ups.
const describe = await cached('describe-v2.json', () =>
	readFile(join(r1, 'describe-v2.md'), 'utf8').then((system) =>
		vision(system, [
			`参考图共 ${sources.length} 张，按编号附在后面。\n\n创作者没有写画风描述。\n\n只输出一个 JSON 对象：{"painting": "...", "avoid": ["...", "..."]}`,
			...sources.flatMap((image, i) => [`参考图 ${i + 1}：`, { image }]),
		]),
	),
)
const description = `画法：${describe.painting}\n不要：${describe.avoid.join('；')}。`
type Design = {
	name: string
	age: string
	hair: string
	eyes: string
	build: string
	costume: string
	colors: { hair: string; eyes: string; clothing: string }
}
const designs = await cached<{ characters: Design[] }>('fill-designs.json', () =>
	vision(
		'你是视觉小说美术设定师。参考图是同一位画师画的角色插画。请设计新角色，用来补足画风参考样本：新角色要像是这位画师会画的、同一类作品里的其他角色——服装的繁简程度、装饰习惯、发型轮廓、配色方式都沿用参考图里的设计习惯，但不能是参考图里任何一个角色。只写看得见的外形，用中文。',
		[
			'设计 3 个男性角色，年龄段依次是 teen、teen、adult，彼此发色与服装要有明显区别。只输出一个 JSON 对象：{"characters":[{"name":"两三个字的名字","age":"teen|adult","hair":"发型与发色，一句","eyes":"眼睛颜色与眉眼、脸型，一句","build":"身材，一短句","costume":"服装与饰品，一两句，写清款式、颜色和主要装饰，不以「穿」字开头","colors":{"hair":"发色","eyes":"瞳色","clothing":"服装主要颜色，逗号分隔"}}]}',
			...sources.flatMap((image, i) => [`参考图 ${i + 1}：`, { image }]),
		],
	),
)
for (const [index, c] of designs.characters.entries())
	jobs.push({
		id: `fill-male-${index + 1}`,
		prompt: compileStylePrompt({
			kind: 'character',
			description: `${c.name}的立绘。`,
			style: description,
			referenceCount: sources.length - 1,
			characters: [sampleCharacter(c.name, [c.hair, c.eyes, c.build], c.colors)],
			slots: {
				subject: `${c.name}，一名${c.age === 'adult' ? '成年' : '少年'}男性，穿着${c.costume}`,
				pose: '自然站立，面向观者，表情平静。',
				camera: '',
				lighting: '',
				mood: '平静。',
			},
		}),
		// At most four style references, as in production.
		refs: sources.slice(0, 4),
	})

await mkdir(join(out, 'images'), { recursive: true })
await writeFile(join(out, 'prompts.json'), JSON.stringify(jobs, null, 2))
if (process.env.DRY) process.exit(0)
await Promise.all(
	jobs.map(async ({ id, prompt, refs }) => {
		const target = join(out, 'images', `${id}.png`)
		if (existsSync(target)) return
		try {
			const response = await client.images.edit({
				model: imageModel,
				prompt,
				n: 1,
				size: '1024x1536',
				quality: 'high',
				background: 'transparent',
				output_format: 'png',
				image: await Promise.all(
					refs.map(async (file, i) =>
						toFile(await png(file), `ref-${i + 1}.png`, { type: 'image/png' }),
					),
				),
			})
			const b64 = response.data?.[0]?.b64_json
			if (!b64) throw new Error('empty image')
			await sharp(Buffer.from(b64, 'base64')).png().toFile(target)
			console.log('done', id)
		} catch (error) {
			console.log('fail', id, error instanceof Error ? error.message : error)
		}
	}),
)

// 3. Review every conversion, plus the round 1 calibration pair.
const reviewSystem = await readFile(join(out, 'review-convert.md'), 'utf8')
const reviewTargets = [
	...conversions.map(({ id, source }) => ({
		id,
		source,
		result: join(out, 'images', `${id}.png`),
	})),
	...[1, 2, 3, 4, 5].flatMap((n) =>
		[1, 2].map((draw) => ({
			id: `r2-convert-${n}-1-${draw}`,
			source: sources[n - 1],
			result: join(out, '../r2/images', `convert-${n}-1-${draw}.png`),
		})),
	),
	{
		id: 'r1-beatrice',
		source: join(r1Style, 'originals/1d17d0b3248c.webp'),
		result: join(r1, 'images/convert-1d17d0b3248c.png'),
	},
	{
		id: 'r1-emilia',
		source: join(r1Style, 'originals/7c1ad5cb564d.webp'),
		result: join(r1, 'images/convert-7c1ad5cb564d.png'),
	},
].filter(({ result }) => existsSync(result))
const reviews = await cached('reviews.json', async () =>
	Object.fromEntries(
		await Promise.all(
			reviewTargets.map(async ({ id, source, result }) => [
				id,
				await vision(reviewSystem, [
					'图 A 是原图，图 B 是转换结果。只输出一个 JSON 对象：{"pass":true|false,"issues":["..."]}',
					'图 A：',
					{ image: source },
					'图 B：',
					{ image: result },
				]),
			]),
		),
	),
)
console.log(JSON.stringify(reviews, null, 1))
