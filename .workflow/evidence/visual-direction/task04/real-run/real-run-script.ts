/**
 * 画风库真实运行（任务 04 验收）：所有者的柚子社立绘（已复制到
 * /tmp/vd-04/sprites/，只进 /tmp 不进仓库）在临时 userData 下建一个画风，
 * 用真实视觉/图片模型跑完四步分析。产物与用量记账写到
 * /home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task04/。
 *
 * 运行方式（仓库根，.env.local 已 source 进环境）：
 *   HOME=/tmp/vd-04/home-throwaway pnpm exec tsx /tmp/vd-04/vd04-tests-d/real-run.ts
 *
 * NL_REPLAY 必须不在环境里（脚本里也强制清掉）：createReplayFetch 无模式时
 * 直通真实 fetch。用量由脚本逐行记账（画风库没有工程上下文，usage 模块的
 * 应用级落库在没有工程时是 no-op——模型调用本身不受影响）。
 *
 * 静态 import 按仓库源码路径直引：tsx 按 specifier 原样解析 ts 文件，
 * 仓库内文件互相的 .js 后缀引用由 tsx 的 ts 解析兼容。
 */
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { imageRenderer } from '/home/shizuku/Project/Novelive-worktrees/vd-04/packages/creator/src/pipeline/art/models'
import {
	resumeAnalysis,
	startAnalysis,
	stopAnalysis,
	type RunnerDeps,
} from '/home/shizuku/Project/Novelive-worktrees/vd-04/packages/creator/src/style-library/analysis/runner'
import {
	createStyleLibraryStore,
	exportStyleForWork,
} from '/home/shizuku/Project/Novelive-worktrees/vd-04/packages/creator/src/style-library/store'

void resumeAnalysis
void stopAnalysis

async function main() {
	process.env.NL_REPLAY = ''
	delete process.env.NL_CASSETTE_DIR

	const baseUrl = process.env.NL_IMAGE_BASE_URL
	const apiKey = process.env.NL_IMAGE_API_KEY
	if (!baseUrl || !apiKey)
		throw new Error(
			'NL_IMAGE_BASE_URL/NL_IMAGE_API_KEY missing — source .env.local first',
		)
	const openaiBase = baseUrl.endsWith('/v1')
		? baseUrl
		: `${baseUrl.replace(/\/$/, '')}/v1`

	const evidence =
		'/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task04'
	const userData = '/tmp/vd-04/userdata-real'
	const stylesDir = join(userData, 'styles')
	await mkdir(stylesDir, { recursive: true })
	const outDir = join(evidence, 'real-run')
	await mkdir(outDir, { recursive: true })

	const store = createStyleLibraryStore(stylesDir)
	const usageRows: string[] = []
	const progressLog: unknown[] = []

	// 创建画风 + 上传六张立绘。
	const style = await store.create({
		name: '柚子社实跑',
		userDescription: '',
	})
	const sprites = ['akane', 'meguru', 'nene', 'nanao', 'taichi', 'shuumei']
	for (const key of sprites) {
		const bytes = await readFile(`/tmp/vd-04/sprites/${key}/01.png`)
		await store.addReference(style.id, {
			fileName: `${key}.png`,
			bytes: new Uint8Array(bytes),
		})
	}
	console.log(`style ${style.id}: ${sprites.length} references uploaded`)

	const publish: RunnerDeps['publish'] = (envelope) => {
		progressLog.push({ at: envelope.at, event: envelope.event })
		if (envelope.event.type === 'styleLibrary.progress') {
			const p = envelope.event.payload as {
				step: string
				state: string
				detail?: string
				imagesDone?: number
				imagesTotal?: number
			}
			console.log(
				`[${p.step}] ${p.state}${p.detail ? ` ${p.detail}` : ''}${
					p.imagesTotal !== undefined ? ` ${p.imagesDone}/${p.imagesTotal}` : ''
				}`,
			)
		}
	}

	const recordUsage: RunnerDeps['recordUsage'] = {
		text(model, usage) {
			usageRows.push(
				JSON.stringify({
					kind: 'text',
					model,
					input: usage.input,
					output: usage.output,
					cacheRead: usage.cacheRead,
					cacheWrite: usage.cacheWrite,
					costUsd: usage.cost?.total ?? null,
					at: new Date().toISOString(),
				}),
			)
		},
		image(model, imageCount, costUsd) {
			usageRows.push(
				JSON.stringify({
					kind: 'image',
					model,
					imageCount,
					costUsd: costUsd ?? null,
					at: new Date().toISOString(),
				}),
			)
		},
	}

	const visionConnection = {
		format: 'openai-completions' as const,
		model: 'gemini-3.5-flash-lite',
		contextWindow: 1_000_000,
		baseUrl: openaiBase,
		compat: 'auto' as const,
		apiKey,
		vision: true as const,
	}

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

	const deps: RunnerDeps = {
		store,
		vision: async () => visionConnection,
		render: async () => {
			const render = imageRenderer(imageConfig, {})
			return async (prompt, refs, size, transparent) => {
				const result = await render(prompt, refs, size, transparent)
				if ('bytes' in result)
					recordUsage.image(imageConfig.model, 1, null, imageConfig)
				return result
			}
		},
		publish,
		recordUsage,
	}

	console.log('--- analysis start (real provider calls) ---')
	const started = Date.now()
	await startAnalysis(deps, style.id)
	const elapsed = ((Date.now() - started) / 1000).toFixed(1)
	console.log(`--- analysis finished in ${elapsed}s ---`)

	const final = await store.get(style.id)
	for (const step of ['classify', 'describe', 'samples', 'trial'] as const)
		console.log(`step ${step}: ${final.steps[step].state}`)
	console.log(`status: ${final.status}`)

	// 产物收集：style.json、样本、试画、分类表、描述、用量、进度日志。
	await writeFile(
		join(outDir, 'style.json'),
		`${JSON.stringify(final, null, 2)}\n`,
	)
	await writeFile(
		join(outDir, 'progress-log.json'),
		`${JSON.stringify(progressLog, null, 2)}\n`,
	)
	await writeFile(join(outDir, 'usage.jsonl'), `${usageRows.join('\n')}\n`)

	const classification = final.references
		.filter((r) => r.origin === 'original')
		.map((r) => ({
			file: r.file,
			assetType: r.assetType,
			tags: r.tags,
			color: r.color,
			classified: r.classified === true,
		}))
	await writeFile(
		join(outDir, 'classification.json'),
		`${JSON.stringify(classification, null, 2)}\n`,
	)
	await writeFile(
		join(outDir, 'generated-description.txt'),
		final.generatedDescription,
	)

	const exported = exportStyleForWork(final, stylesDir)
	await writeFile(
		join(outDir, 'export-for-work.json'),
		`${JSON.stringify(
			{
				description: exported.description,
				referenceMode: exported.referenceMode,
				version: exported.version,
				referenceCount: exported.references.length,
				references: exported.references.map((r) => ({
					assetType: r.assetType,
					tags: r.tags,
					color: r.color,
					origin: r.origin,
				})),
			},
			null,
			2,
		)}\n`,
	)

	// 样本与试画图像（webp）复制到证据目录——这些是模型产物不是柚子社图。
	const samplesDir = join(outDir, 'samples')
	const trialsDir = join(outDir, 'trials')
	await mkdir(samplesDir, { recursive: true })
	await mkdir(trialsDir, { recursive: true })
	for (const reference of final.references.filter(
		(r) => r.origin === 'sample',
	))
		await copyFile(
			join(stylesDir, style.id, reference.file),
			join(samplesDir, `${String(reference.slot ?? reference.id)}.webp`),
		)
	for (const trial of final.trials) {
		await copyFile(
			join(stylesDir, style.id, trial.male),
			join(trialsDir, `v${trial.version}-male.webp`),
		)
		await copyFile(
			join(stylesDir, style.id, trial.female),
			join(trialsDir, `v${trial.version}-female.webp`),
		)
	}
	console.log(`evidence written to ${outDir}`)
}

main().catch((error) => {
	console.error(error)
	process.exit(1)
})
