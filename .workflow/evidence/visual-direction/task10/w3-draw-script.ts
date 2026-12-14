/**
 * W3 对比材料：用生产线代码路径（pipeline/art/draw.ts 的 drawRegistered →
 * paint → imageRenderer）给第 9 轮测试角色林夏/高岩出立绘。画风来自
 * /tmp/vd-10/shared-style/styles/（w2run 用画风库真实跑出来的画风库条目），
 * 经 bindLibraryStyle 绑定进临时工程——与正式出图完全同一条代码通道。
 * 本脚本断点续跑：已画成的资产重跑时 drawRegistered 走存在性检查直接复用，
 * 不重复付费（生产同一语义）。
 * 请求证据：包一层 fetch 记录 images/edit 与 chat/completions 的请求条目
 * （参考图数量/字段名/视觉图片数——绝不记图片字节）。
 * 运行方式（仓库根，.env.local 已 source 进环境）：
 *   HOME=/tmp/vd-10/w3/home pnpm exec tsx /tmp/vd-10/w3/script/w3-draw.ts <mode>
 */
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { formatVersion, projectFiles } from '@novelive/format/model'
import { drawRegistered } from '/home/shizuku/Project/Novelive-worktrees/vd-10/packages/creator/src/pipeline/art/draw'
import { bindLibraryStyle } from '/home/shizuku/Project/Novelive-worktrees/vd-10/packages/creator/src/pipeline/art/style-binding'
import {
	createArtContext,
	writeRegistry,
} from '/home/shizuku/Project/Novelive-worktrees/vd-10/packages/creator/src/pipeline/art/production'
import { createStyleLibraryStore } from '/home/shizuku/Project/Novelive-worktrees/vd-10/packages/creator/src/style-library/store'
import { Project } from '/home/shizuku/Project/Novelive-worktrees/vd-10/packages/creator/src/project'
import { persistOwnedEntries } from '/home/shizuku/Project/Novelive-worktrees/vd-10/packages/creator/src/project/series/ownership'

const mode = process.argv[2] === 'originals' ? 'originals' : 'samples'
const sharedDir = '/tmp/vd-10/shared-style'
const evidence = '/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task10'
const scratch = `/tmp/vd-10/w3/${mode}`

process.env.NL_REPLAY = ''
delete process.env.NL_CASSETTE_DIR

const baseUrl = process.env.NL_IMAGE_BASE_URL
const apiKey = process.env.NL_IMAGE_API_KEY
if (!baseUrl || !apiKey)
	throw new Error('NL_IMAGE_BASE_URL/NL_IMAGE_API_KEY missing — source .env.local first')
const openaiBase = baseUrl.endsWith('/v1') ? baseUrl : `${baseUrl.replace(/\/$/, '')}/v1`

async function copyDir(from: string, to: string) {
	await mkdir(to, { recursive: true })
	for (const entry of await readdir(from, { withFileTypes: true })) {
		if (entry.isDirectory()) await copyDir(join(from, entry.name), join(to, entry.name))
		else await copyFile(join(from, entry.name), join(to, entry.name))
	}
}

async function main() {
	const ready = (await readFile(join(sharedDir, 'READY'), 'utf8')).trim()
	const [, styleId] = /^(\S+)\s+(.+)$/.exec(ready) ?? []
	if (!styleId) throw new Error(`bad READY file: ${ready}`)
	let stylesDir = join(sharedDir, 'styles')
	let store = createStyleLibraryStore(stylesDir)
	const record = await store.get(styleId)
	console.log(`style ${record.id} "${record.name}" mode=${record.referenceMode} version=${record.version} status=${record.status}`)

	// originals 二跑：复制库到私目录再切模式，不动 w2run 的共享库。
	if (mode !== record.referenceMode) {
		const privateStyles = join(scratch, 'styles')
		try {
			await mkdir(join(privateStyles), { recursive: true })
			await copyDir(join(stylesDir, record.id), join(privateStyles, record.id))
		} catch { /* already copied */ }
		stylesDir = privateStyles
		store = createStyleLibraryStore(stylesDir)
		await store.update(record.id, (style) => {
			style.referenceMode = mode
		})
		console.log(`referenceMode overridden to ${mode} on private copy`)
	}

	// --- 临时工程（断点：已存在直接打开） ---
	const projectRoot = join(scratch, 'project')
	await mkdir(scratch, { recursive: true })
	let project: Project
	try {
		project = await Project.open(projectRoot)
		console.log('reopened existing project')
	} catch {
		project = await Project.create(projectRoot, {
			formatVersion,
			seriesId: 'w3-compare',
			title: 'W3 compare',
			volumeIds: ['v1'],
		} as unknown as Parameters<typeof Project.create>[1])
	}
	const perMode = join(scratch, 'out')
	await mkdir(perMode, { recursive: true })

	const text = {
		baseUrl: openaiBase,
		apiKey,
		contextWindow: 1_000_000,
		maxOutputTokens: 8192,
		format: 'openai-completions',
		compat: 'auto',
	} as const
	const main = { ...text, model: 'gemini-3.5-flash-lite' }
	const visual = { ...text, model: 'gemini-3.5-flash-lite', vision: true as const }
	const imageConfig = {
		baseUrl: openaiBase,
		apiKey,
		model: 'gpt-image-2.6-sunburst',
		nativeMaxEdge: 1536,
		concurrency: 2,
		retries: 1,
		quality: 'high' as const,
		postProcess: 'off' as const,
		upscaleTier: 'anime' as const,
	}

	// --- 请求证据：fetch 包装（只读元数据，不改行为） ---
	const requestLog: unknown[] = []
	const tape = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
		if (url.includes('/images/')) {
			if (init?.body instanceof FormData) {
				const form = init.body
				const imageParts = [...form.getAll('image[]'), ...form.getAll('image')]
				requestLog.push({
					kind: 'image',
					at: new Date().toISOString(),
					endpoint: url.replace(openaiBase, ''),
					model: form.get('model'),
					size: form.get('size'),
					background: form.get('background'),
					quality: form.get('quality'),
					imageFieldCount: imageParts.length,
					imageFieldNames: imageParts.map((f) => (f instanceof File ? f.name : '?')),
					imageBytes: imageParts.map((f) => (f instanceof File ? f.size : 0)),
					promptSha256: createHash('sha256').update(String(form.get('prompt') ?? '')).digest('hex').slice(0, 16),
					promptLength: String(form.get('prompt') ?? '').length,
				})
			} else if (typeof init?.body === 'string') {
				try {
					const body = JSON.parse(init.body)
					requestLog.push({
						kind: 'image',
						at: new Date().toISOString(),
						endpoint: url.replace(openaiBase, ''),
						model: body.model,
						size: body.size,
						background: body.background,
						quality: body.quality,
						imageFieldCount: Array.isArray(body.image) ? body.image.length : body.image ? 1 : 0,
						promptSha256: createHash('sha256').update(String(body.prompt ?? '')).digest('hex').slice(0, 16),
						promptLength: String(body.prompt ?? '').length,
					})
				} catch {
					requestLog.push({
						kind: 'image',
						at: new Date().toISOString(),
						endpoint: url.replace(openaiBase, ''),
						note: 'opaque body',
						bodyLength: init.body.length,
					})
				}
			}
		} else if (url.includes('/chat/completions') && typeof init?.body === 'string') {
			try {
				const body = JSON.parse(init.body)
				const imageParts = Array.isArray(body.messages)
					? body.messages.flatMap((m: { content?: unknown }) =>
							Array.isArray(m.content)
								? m.content.filter((p: { type?: string }) => p?.type === 'image_url')
								: [],
						).length
					: 0
				requestLog.push({
					kind: 'text',
					at: new Date().toISOString(),
					endpoint: url.replace(openaiBase, ''),
					model: body.model,
					messages: Array.isArray(body.messages) ? body.messages.length : undefined,
					imageParts,
					tools: Array.isArray(body.tools)
						? body.tools.map((t: { function?: { name?: string } }) => t.function?.name)
						: undefined,
					bodySha256: createHash('sha256').update(init.body).digest('hex').slice(0, 16),
				})
			} catch { /* opaque body */ }
		}
		return globalThis.fetch(input as never, init)
	}) as typeof globalThis.fetch

	const options = {
		main,
		portrait: main,
		fast: main,
		visual,
		image: imageConfig,
		replay: { fetch: tape },
	}
	const ctx = createArtContext(project, options as never)

	// --- 绑定画风库画风进工程（幂等：条目已存在时重写 references 相同内容） ---
	const style = await bindLibraryStyle(ctx, store, stylesDir, styleId)
	console.log(`bound style: ${style.references?.length ?? 0} references`)
	const boundRefs = (style.references ?? []).map((r) => ({
		path: r.path,
		libraryReferenceId: (r as { libraryReferenceId?: string }).libraryReferenceId,
		assetType: r.assetType,
		tags: r.tags,
		origin: r.origin,
	}))
	console.log('bound refs:', JSON.stringify(boundRefs))

	const bible = {
		style,
		characters: [
			{
				id: 'linxia',
				name: '林夏',
				aliases: [],
				status: 'confirmed',
				firstSeenChapter: 'c1',
				major: true,
				costumes: [
					{
						id: 'sport',
						description: '白色短袖运动 T 恤，藏青色运动短裤，手腕上戴着橙色护腕',
					},
				],
				figure: { gender: 'female', age: 'teen' },
				appearance: {
					description: '',
					anchorFeatures: ['黑色长发扎成高马尾，额前有几缕碎发', '天蓝色眼睛，眉毛浓而上扬，身材修长结实'],
					keyColors: { hair: '黑色', eyes: '天蓝色', clothing: '白色 T 恤、藏青短裤、橙色护腕' },
				},
			},
			{
				id: 'gaoyan',
				name: '高岩',
				aliases: [],
				status: 'confirmed',
				firstSeenChapter: 'c1',
				major: true,
				costumes: [
					{
						id: 'jacket',
						description: '黑色皮夹克敞开着，里面是白色 T 恤，蓝色牛仔裤',
					},
				],
				figure: { gender: 'male', age: 'adult' },
				appearance: {
					description: '',
					anchorFeatures: ['金色短发全部向后梳，鬓角剃短', '红色眼睛，眉骨高、下颌方正，身材高大魁梧'],
					keyColors: { hair: '金色', eyes: '红色', clothing: '黑色皮夹克、白色 T 恤、蓝色牛仔裤' },
				},
			},
		],
		locations: [],
	}

	const registryEntries = []
	for (const character of bible.characters) {
		for (const costume of character.costumes) {
			registryEntries.push({
				id: `${character.id}/${costume.id}`,
				type: 'character' as const,
				path: `assets/characters/${character.id}/${costume.id}.webp`,
				status: 'pending' as const,
				depicts: { characters: [character.id] },
				aliases: [],
			})
		}
	}
	await writeRegistry(ctx, () =>
		persistOwnedEntries(
			ctx.project,
			ctx.options.readScope ?? ctx.scope,
			ctx.scope,
			projectFiles.assetRegistry,
			registryEntries,
		),
	)

	// --- 逐角色出基准立绘；单角色失败不阻断另一角色 ---
	const started = Date.now()
	const results: Record<string, unknown> = {}
	let failures = 0
	for (const character of bible.characters) {
		const costume = character.costumes[0]
		const job = {
			assetId: `${character.id}/${costume.id}`,
			kind: 'character' as const,
			description: `${character.name}：${costume.description}`,
		}
		console.log(`--- drawRegistered ${job.assetId} ---`)
		try {
			const result = await drawRegistered(ctx, job, bible as never, undefined, undefined, false, undefined, 1)
			console.log(`result: ${JSON.stringify({ status: result.status, issue: 'issue' in result ? result.issue : undefined } as never)}`)
			results[character.id] = { job, status: result.status, ...('issue' in result ? { issue: result.issue } : {}) }
			if (result.status !== 'drawn') failures++
		} catch (error) {
			failures++
			results[character.id] = { job, status: 'error', issue: error instanceof Error ? error.message : String(error) }
			console.error(`error drawing ${job.assetId}:`, error instanceof Error ? error.message : error)
		}
		// 每个角色后立即落一份部分证据，崩溃也留痕。
		await writeFile(join(perMode, 'results.json'), `${JSON.stringify(results, null, 2)}\n`)
		await writeFile(join(perMode, 'request-log.json'), `${JSON.stringify(requestLog, null, 2)}\n`)
	}
	console.log(`--- draw loop finished in ${((Date.now() - started) / 1000).toFixed(1)}s, failures=${failures} ---`)

	// --- 产物收集 ---
	const suffix = mode === 'samples' ? '' : '-orig'
	for (const character of bible.characters) {
		const costume = character.costumes[0]
		const path = `assets/characters/${character.id}/${costume.id}.webp`
		try {
			const webp = await project.readFile(path)
			const png = await sharp(webp).png().toBuffer()
			await writeFile(join(perMode, `w3-new-${character.name}.png`), png)
			await writeFile(join(evidence, `w3-new${suffix}-${character.name}.png`), png)
			console.log(`sprite saved for ${character.name}`)
		} catch {
			console.log(`no sprite file for ${character.name}`)
		}
	}
	await writeFile(join(perMode, 'refs-bound.json'), `${JSON.stringify(boundRefs, null, 2)}\n`)
	await writeFile(join(evidence, `w3-request-log${suffix}.json`), `${JSON.stringify(requestLog, null, 2)}\n`)
	await writeFile(join(evidence, `w3-refs-bound${suffix}.json`), `${JSON.stringify(boundRefs, null, 2)}\n`)
	project.close()
	console.log(`mode ${mode} done, failures=${failures}`)
	if (failures === bible.characters.length) process.exit(1)
}

main().catch((error) => {
	console.error(error)
	process.exit(1)
})
