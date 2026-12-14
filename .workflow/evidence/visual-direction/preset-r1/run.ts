// Preset wording comparison, round 1. Text-only character sprites (no
// references) for Emilia and Subaru; only the style text varies. Baseline is
// the current fallback style sentence plus the no-reference finish sentence;
// presets replace both.
// Run: set -a && source .env.local && set +a && pnpm exec tsx .workflow/evidence/visual-direction/preset-r1/run.ts
import { appendFile, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import OpenAI from 'openai'
import sharp from 'sharp'
import {
	compileImagePrompt,
	type Drawing,
	type PainterSlots,
} from '../../../../packages/creator/src/pipeline/art/prompt'

const out = join(import.meta.dirname)
const baseUrl = process.env.NL_IMAGE_BASE_URL
const apiKey = process.env.NL_IMAGE_API_KEY
if (!baseUrl || !apiKey) throw new Error('source .env.local first')
const model = 'gpt-image-2.6-sunburst'
const client = new OpenAI({
	baseURL: new URL('/v1', baseUrl).href,
	apiKey,
	maxRetries: 1,
	timeout: 300_000,
})

const characters = {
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

const variants: Record<string, string> = {
	baseline: '克制的叙事插画，自然光，线条干净',
	'ln-a':
		'Japanese light novel color illustration, hand-drawn digital anime art as printed on a light novel color insert page. Crisp, confident line art in dark warm brown, thicker on outer contours and thin inside. Cel shading: each surface has its base color and one hard-edged shadow shape, plus a small second shadow only in deep folds. Clean, natural palette with the described colors clearly recognizable. Eyes are large with a dark upper lash line, a two-tone iris and one white catchlight; the nose is a single small stroke. Hair is drawn as grouped locks with one sharp highlight band.',
	'ln-b':
		'Japanese light novel color illustration, hand-drawn digital anime art as printed on a light novel color insert page. Crisp, confident line art in dark warm brown, thicker on outer contours and thin inside. Cel shading: each surface has its base color and one hard-edged shadow shape, plus a small second shadow only in deep folds. Clean, natural palette with the described colors clearly recognizable. Eyes are large with a dark upper lash line, a two-tone iris and one white catchlight; the nose is a single small stroke. Hair is drawn as grouped locks with one sharp highlight band. Surfaces read as flat painted shapes with a matte finish, without glow, bloom, rim light or glossy plastic sheen; skin stays matte with a single soft blush. Detail is moderate and even, like an illustrator’s finished cover art, with the hand-made character of the lines visible.',
	'gal-a':
		'Japanese visual novel character sprite art, the polished standing-portrait style of a modern bishoujo PC game. Precise, even-weight line art tinted per material: warm brown on skin, a darker shade of the hair color on hair. Anime coloring with two-step cel shading: a hard-edged first shadow and a smaller, darker second shadow; a soft warm gradient only inside skin shadows. Eyes are detailed and glossy with layered iris colors and two or three crisp highlights. Hair has bright angular highlight stripes. Bright, clean, slightly pastel palette with the described colors clearly recognizable.',
	'gal-b':
		'Japanese visual novel character sprite art, the polished standing-portrait style of a modern bishoujo PC game. Precise, even-weight line art tinted per material: warm brown on skin, a darker shade of the hair color on hair. Anime coloring with two-step cel shading: a hard-edged first shadow and a smaller, darker second shadow; a soft warm gradient only inside skin shadows. Eyes are detailed and glossy with layered iris colors and two or three crisp highlights. Hair has bright angular highlight stripes. Bright, clean, slightly pastel palette with the described colors clearly recognizable. Clothing shows its construction: seams, trims and folds drawn as lines and shaded with hard-edged shapes. Every surface is cleanly finished and matte, with sharp-edged color shapes, without painterly texture, glow, bloom or rim light.',
	'imp-a':
		'Thick-paint (atsunuri) digital anime illustration. Forms are modeled with opaque, visible brushstrokes and planes of color and value rather than outlines; outlines are sparse, soft and colored, and disappear where light meets shadow. Rich, slightly muted palette with warm lights and cool shadows; the described colors stay recognizable. Faces keep anime proportions with painted rather than outlined features. Brushwork is confident and economical: larger strokes on clothing, finer strokes on the face and hair.',
	'imp-b':
		'Thick-paint (atsunuri) digital anime illustration. Forms are modeled with opaque, visible brushstrokes and planes of color and value rather than outlines; outlines are sparse, soft and colored, and disappear where light meets shadow. Rich, slightly muted palette with warm lights and cool shadows; the described colors stay recognizable. Faces keep anime proportions with painted rather than outlined features. Brushwork is confident and economical: larger strokes on clothing, finer strokes on the face and hair. Edges vary between sharp and soft as on a hand-painted canvas, and surfaces keep a subtle brush texture. Light comes from one clear direction with strong value contrast. Matte finish throughout, without airbrush gradients, glow or digital sheen.',
}

function prompt(key: keyof typeof characters, variant: string) {
	const c = characters[key]
	const drawing: Drawing = {
		kind: 'character',
		description: `${c.name}：${c.costume}`,
		style: variants[variant],
		references: [],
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
	const slots: PainterSlots = { ...c.slots, camera: 'fixed' }
	const compiled = compileImagePrompt(drawing, slots)
	// Presets replace the no-reference finish sentence (last line).
	return variant === 'baseline'
		? compiled
		: compiled.split('\n').slice(0, -1).join('\n')
}

await mkdir(join(out, 'images'), { recursive: true })
const jobs = Object.keys(variants).flatMap((variant) =>
	(Object.keys(characters) as (keyof typeof characters)[]).map((key) => ({
		key,
		variant,
		prompt: prompt(key, variant),
	})),
)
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
		.filter(({ key, variant }) => !only.length || only.includes(`${variant}-${key}`))
		.map(async ({ key, variant, prompt }) => {
			const id = `${variant}-${key}`
			try {
				const response = await client.images.generate({
					model,
					prompt,
					n: 1,
					size: '1024x1536',
					quality: 'high',
					background: 'transparent',
					output_format: 'png',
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
				await appendFile(
					ledger,
					`${new Date().toISOString()},${model},${id},error,,,,0\n`,
				)
				console.log('fail', id, error instanceof Error ? error.message : error)
			}
		}),
)
