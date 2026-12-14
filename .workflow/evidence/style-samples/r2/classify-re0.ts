// classify-v2 on the six Re0 sprite originals: every one should come back
// cleanSprite=true (pass-through, no conversion).
// Run: set -a && source .env.local && set +a && pnpm exec tsx .workflow/evidence/style-samples/r2/classify-re0.ts
import { readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import OpenAI from 'openai'
import sharp from 'sharp'

const out = import.meta.dirname
const styleDir = join(homedir(), '.config/@novelive/desktop/styles/7bc343a401d9')
const client = new OpenAI({
	baseURL: new URL('/v1', process.env.NL_IMAGE_BASE_URL).href,
	apiKey: process.env.NL_IMAGE_API_KEY,
})
const system = await readFile(join(out, 'classify-v2.md'), 'utf8')
const style = JSON.parse(await readFile(join(styleDir, 'style.json'), 'utf8'))
const results = await Promise.all(
	style.references
		.filter((r: { origin: string }) => r.origin === 'original')
		.map(async (r: { id: string; file: string }) => {
			const data = (await sharp(join(styleDir, r.file)).png().toBuffer()).toString('base64')
			const response = await client.chat.completions.create({
				model: 'devin-swe-2-1',
				messages: [
					{ role: 'system', content: system },
					{
						role: 'user',
						content: [
							{
								type: 'text',
								text: '判定这张参考图。只输出一个 JSON 对象：{"assetType":"sprite|scene|cg","colorMode":"color|mono","cleanSprite":true|false,"characters":[{"locator":"...","gender":"male|female","age":"child|teen|adult|elder"}],"reason":"..."}',
							},
							{ type: 'image_url', image_url: { url: `data:image/png;base64,${data}` } },
						],
					},
				],
			})
			const raw = response.choices[0]?.message?.content ?? ''
			return { id: r.id, ...JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) }
		}),
)
await writeFile(join(out, 'classify-re0.json'), JSON.stringify(results, null, 2))
for (const r of results) console.log(r.id, r.assetType, r.cleanSprite, r.characters.length, r.reason)
