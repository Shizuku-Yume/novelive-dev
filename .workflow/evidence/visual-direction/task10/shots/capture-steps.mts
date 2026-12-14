/**
 * 任务 10 门禁：画风库截图采集（深色/浅色 × 1440×900/1920×1080）。
 * 覆盖：列表页、新建对话框、详情页四步（分析中样本步 running / review 待确认
 * 含试画并排 / ready 已入库 / needs_attention 失败态），逐张配程序化健康检查。
 *
 * 全部 strict 回放合成磁带（tests/fixtures/cassettes/style-library），
 * 无真实付费调用。运行方式：仓库根目录下
 *   headless npx tsx /tmp/vd-10/shots/style-shots.mts
 * 输出到 $NL_SHOT_OUT（默认 evidence/task10/shots）。
 */
import {
	appendFile,
	copyFile,
	mkdir,
	mkdtemp,
	readFile,
	rm,
	writeFile,
} from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { CommandInput } from '@novelive/creator/contract'
import {
	type ElectronApplication,
	_electron as electron,
	expect,
	type Page,
} from '@playwright/test'
const require = createRequire(
	`${process.env.NL_REPO ?? '/home/shizuku/Project/Novelive'}/apps/desktop/package.json`,
)
const REPO = process.env.NL_REPO ?? '/home/shizuku/Project/Novelive'
const cassetteSource = join(
	REPO,
	'tests/fixtures/cassettes/style-library/cassette.jsonl',
)
const outDir =
	process.env.NL_SHOT_OUT ??
	'/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task10/shots'
const findingsOut =
	process.env.NL_FINDINGS_OUT ??
	'/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task10/shots/style-findings.json'

process.chdir(REPO)

// 动态 import 仓库内的 TS 模块（tsx 直接执行仓库代码，磁带 fixture 与 images
// 帮助函数保持单一来源，不复制实现）。
const fixtureModule = (await import(
	join(REPO, 'tests/fixtures/cassettes/style-library/fixture.ts')
)) as typeof import(
	'/home/shizuku/Project/Novelive-worktrees/vd-10/tests/fixtures/cassettes/style-library/fixture'
)
const { e2eUserDescription, imageModel, runnerReferenceKeys } = fixtureModule
const { referencePng } = (await import(
	join(REPO, 'tests/fixtures/cassettes/style-library/images.ts')
)) as typeof import(
	'/home/shizuku/Project/Novelive-worktrees/vd-10/tests/fixtures/cassettes/style-library/images'
)
const { skipOnboarding } = (await import(
	join(REPO, 'tests/e2e/support/profile.ts')
)) as typeof import(
	'/home/shizuku/Project/Novelive-worktrees/vd-10/tests/e2e/support/profile'
)
const checksSource = `${await readFile('/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task10/shots/checks-source.js', 'utf8')}; runChecksInPage()`

type Theme = 'dark' | 'light'
type Viewport = { width: number; height: number; label: string }

const viewports: Viewport[] = [
	{ width: 1440, height: 900, label: '1440x900' },
	{ width: 1920, height: 1080, label: '1920x1080' },
]

const findings: {
	file: string
	console: { level: string; text: string }[]
	checks: unknown
}[] = []

function blankConfigFile(theme: Theme, projectDir: string): string {
	const blank = {
		format: 'openai-completions' as const,
		compat: 'auto' as const,
		baseUrl: 'https://api.openai.com/v1',
		model: '',
		contextWindow: null,
		apiKey: '',
	}
	return JSON.stringify({
		theme,
		language: 'zh-CN',
		projectDir,
		models: {
			fast: { ...blank },
			main: { ...blank, inheritFast: true },
			writing: { ...blank, inheritFast: true },
			visual: { ...blank, inheritFast: true },
			image: {
				baseUrl: 'https://api.openai.com/v1',
				model: '',
				apiKey: '',
				concurrency: 8,
				retries: 3,
				quality: 'high',
				nativeMaxEdge: 1536,
				postProcess: 'single',
				upscaleTier: 'anime',
			},
		},
	})
}

function offlineModelConfiguration(): CommandInput<'config.update'> {
	const text = {
		baseUrl: 'https://relay.invalid/v1',
		apiKey: 'offline-placeholder',
		format: 'openai-completions' as const,
		compat: 'auto' as const,
		contextWindow: 100_000,
	}
	return {
		models: {
			fast: { ...text, model: 'offline-style-visual-e2e' },
			main: { ...text, model: 'offline-style-visual-e2e', inheritFast: false },
			writing: {
				...text,
				model: 'offline-style-visual-e2e',
				inheritFast: false,
			},
			visual: {
				...text,
				model: 'offline-style-visual-e2e',
				inheritFast: false,
			},
			image: {
				baseUrl: text.baseUrl,
				apiKey: text.apiKey,
				model: imageModel,
				nativeMaxEdge: 1536,
				concurrency: 1,
				retries: 0,
				quality: 'medium',
				postProcess: 'off',
				upscaleTier: 'anime',
				family: 'seedream',
			},
		},
	}
}

type Launch = {
	app: ElectronApplication
	page: Page
	root: string
	consoleLog: { level: string; text: string }[]
}

async function launchApp(theme: Theme, delayMs: number): Promise<Launch> {
	const root = await mkdtemp(join(tmpdir(), 'vd10-style-shot-'))
	const cassette = join(root, 'cassette')
	await mkdir(cassette, { recursive: true })
	await copyFile(cassetteSource, join(cassette, 'cassette.jsonl'))
	const profile = join(root, 'profile')
	skipOnboarding(profile)
	const projectDir = join(root, 'project')
	await mkdir(projectDir, { recursive: true })
	await writeFile(
		join(profile, 'config.json'),
		blankConfigFile(theme, projectDir),
	)
	const app = await electron.launch({
		executablePath: require('electron'),
		args: ['apps/desktop', `--user-data-dir=${profile}`],
		env: {
			...process.env,
			ELECTRON_RENDERER_URL: '',
			NL_REPLAY: 'strict',
			NL_CASSETTE_DIR: cassette,
			NL_REPLAY_DELAY_MS: String(delayMs),
		},
	})
	const page = await app.firstWindow()
	const consoleLog: { level: string; text: string }[] = []
	page.on('console', (msg) => {
		if (msg.type() === 'error' || msg.type() === 'warning')
			consoleLog.push({ level: msg.type(), text: msg.text().slice(0, 400) })
	})
	page.on('pageerror', (error) => {
		consoleLog.push({ level: 'pageerror', text: String(error).slice(0, 400) })
	})
	await expect(page.getByText('创作端已就绪')).toBeAttached()
	await page.waitForFunction(
		(expected) => document.documentElement.dataset.theme === expected,
		theme,
		{ timeout: 15_000 },
	)
	await page.evaluate(
		(patch) => window.novelive.call('config.update', patch).promise,
		offlineModelConfiguration(),
	)
	return { app, page, root, consoleLog }
}

async function referenceFiles(root: string): Promise<string[]> {
	const dir = join(root, 'references')
	await mkdir(dir, { recursive: true })
	const paths: string[] = []
	for (const key of runnerReferenceKeys) {
		const file = join(dir, `${key}.png`)
		await writeFile(file, await referencePng(key, { mono: key === 'ink' }))
		paths.push(file)
	}
	return paths
}

async function seedStyle(
	page: Page,
	root: string,
	name: string,
): Promise<string> {
	const created: unknown = await page.evaluate(
		(payload) =>
			window.novelive.call('styleLibrary.create', {
				name: payload.name,
				userDescription: payload.userDescription,
			}).promise,
		{ name, userDescription: e2eUserDescription },
	)
	if (
		!created ||
		typeof created !== 'object' ||
		!('id' in created) ||
		typeof created.id !== 'string'
	)
		throw new Error('styleLibrary.create 没有返回画风 id')
	const styleId = created.id
	const paths = await referenceFiles(root)
	for (const path of paths) {
		const bytes = await readFile(path)
		await page.evaluate(
			(payload) =>
				window.novelive.call('styleLibrary.uploadReference', {
					styleId: payload.styleId,
					fileName: payload.fileName,
					bytesBase64: payload.bytesBase64,
				}).promise,
			{
				styleId,
				fileName: path.split('/').pop() ?? 'ref.png',
				bytesBase64: bytes.toString('base64'),
			},
		)
	}
	await page.evaluate(
		(id) =>
			window.novelive.call('styleLibrary.startAnalysis', { styleId: id })
				.promise,
		styleId,
	)
	return styleId
}

type StyleListEntry = {
	id: string
	status: string
	steps: Record<string, { state: string }>
}

function listStyles(list: unknown): StyleListEntry[] {
	if (!list || typeof list !== 'object' || !('styles' in list)) return []
	const { styles } = list
	if (!Array.isArray(styles)) return []
	return styles.filter(
		(entry): entry is StyleListEntry =>
			!!entry && typeof entry === 'object' && 'id' in entry,
	)
}

async function setViewport(
	app: ElectronApplication,
	page: Page,
	vp: Viewport,
) {
	await app.evaluate(
		({ BrowserWindow }, size) => {
			BrowserWindow.getAllWindows()[0].setContentSize(size.width, size.height)
		},
		{ width: vp.width, height: vp.height },
	)
	// 布局跟随后再截：等视口宽度与内容列同步。
	await page.waitForFunction(
		(width) => Math.abs(window.innerWidth - width) <= 2,
		vp.width,
		{ timeout: 10_000 },
	)
}

async function shot(
	app: ElectronApplication,
	page: Page,
	launch: Launch,
	name: string,
) {
	await mkdir(outDir, { recursive: true })
	// 截前跑一次程序化检查（检查结果反映这一帧的 DOM）。
	const checks = await page.evaluate(checksSource)
	await page.screenshot({
		path: join(outDir, `${name}.png`),
		animations: 'disabled',
	})
	// 本张截图的 console 快照（增量区间之外的累积记录同样保留——按张归因
	// 用「截至本张」的累积记录，评审时对照时间线）。
	const entry = {
		file: `${name}.png`,
		console: [...launch.consoleLog],
		checks,
	}
	findings.push(entry)
	await appendFile(
		findingsOut + '.jsonl',
		JSON.stringify(entry) + '\n',
	).catch(() => {})
	console.log(
		`[shot] ${name}.png checks: overflow=${(checks as { overflow: unknown[] }).overflow.length} native=${(checks as { nativeScrollbars: unknown[] }).nativeScrollbars.length} clipped=${(checks as { clippedText: unknown[] }).clippedText.length} i18n=${(checks as { missingI18n: unknown[] }).missingI18n.length} overlap=${(checks as { overlaps: unknown[] }).overlaps.length}`,
	)
}

/**
 * 详情页整页截图：内容在 ScrollArea 里纵向滚动，900/1080 视口只看得见参考图
 * 区——画风描述、样本待确认、参考资产、试画对比全在折叠下。先把窗口内容
 * 高度撑到内容真实高度再整页截（task07 截图 spec 同一手法），随后恢复。
 * 原视口版已由 shot() 截好，这里补 `-full` 全高版。
 */
async function shotDetailFull(
	app: ElectronApplication,
	page: Page,
	launch: Launch,
	name: string,
	vp: Viewport,
) {
	const contentHeight = await page.evaluate(() => {
		const detail = document.querySelector('[data-testid="style-detail"]')
		if (!detail) return 900
		let scroller = detail.parentElement
		while (
			scroller &&
			scroller.scrollHeight <= scroller.clientHeight + 1 &&
			scroller !== document.body
		)
			scroller = scroller.parentElement
		const scrollHeight =
			scroller && scroller !== document.body
				? scroller.scrollHeight
				: (detail as HTMLElement).scrollHeight
		const topOffset = scroller
			? scroller.getBoundingClientRect().top
			: detail.getBoundingClientRect().top
		return Math.ceil(scrollHeight + Math.max(topOffset, 0)) + 24
	})
	const height = Math.min(Math.max(contentHeight, vp.height), 5000)
	await app.evaluate(
		({ BrowserWindow }, size) => {
			BrowserWindow.getAllWindows()[0].setContentSize(size.width, size.height)
		},
		{ width: vp.width, height },
	)
	await page.waitForFunction(
		() => {
			const detail = document.querySelector('[data-testid="style-detail"]')
			if (!detail) return false
			const rect = detail.getBoundingClientRect()
			return rect.bottom <= window.innerHeight + 2
		},
		undefined,
		{ timeout: 10_000 },
	)
	await shot(app, page, launch, `${name}-full`)
	// 恢复旅程视口。
	await setViewport(app, page, vp)
}

async function waitImagesLoaded(page: Page, testId: string) {
	await expect
		.poll(
			() =>
				page
					.getByTestId(testId)
					.locator('img')
					.evaluateAll((images) =>
						images.every(
							(image) =>
								image instanceof HTMLImageElement &&
								image.complete &&
								image.naturalWidth > 0,
						),
					),
			{ timeout: 60_000 },
		)
		.toBe(true)
}

/**
 * 一次旅程覆盖一个主题的两个视口。delayMs=100 与 e2e 截图 spec 相同——
 * 分析各步撑到十秒级，running 窗口足够宽。
 */
async function journey(theme: Theme) {
	console.log(`\n=== 画风库旅程 theme=${theme} ===`)
	const launch = await launchApp(theme, 100)
	const { app, page, root } = launch
	try {
		await setViewport(app, page, viewports[0])

		// 第一个画风跑完分析到 review（样本待确认）。
		const reviewId = await seedStyle(page, root, '柚子社')
		await expect
			.poll(
				async () => {
					const list = await page.evaluate(
						() => window.novelive.call('styleLibrary.list', {}).promise,
					)
					const style = listStyles(list).find((entry) => entry.id === reviewId)
					return style
						? Object.values(style.steps).every((step) => step.state === 'done')
						: false
				},
				{ timeout: 120_000, intervals: [500] },
			)
			.toBe(true)

		// 第二个停在分析中（样本步 running 窗口内截详情）。
		const analyzingId = await seedStyle(page, root, '新海诚动画')
		await page.evaluate((hash) => {
			location.hash = hash
		}, '#/styles')
		await expect
			.poll(
				async () => {
					const list = await page.evaluate(
						() => window.novelive.call('styleLibrary.list', {}).promise,
					)
					return listStyles(list).find((entry) => entry.id === analyzingId)
						?.status
				},
				{ timeout: 30_000, intervals: [300] },
			)
			.toBe('analyzing')

		// ---- 详情：分析中（样本步 running）----
		await page.evaluate((hash) => {
			location.hash = hash
		}, `#/styles/${analyzingId}`)
		await expect(page.getByTestId('style-detail')).toBeVisible()
		await expect
			.poll(
				async () =>
					page
						.locator('[data-testid^="style-step-"][data-state="running"]')
						.count(),
				{ timeout: 60_000, intervals: [200] },
			)
			.toBeGreaterThan(0)
		for (const vp of viewports) {
			await setViewport(app, page, vp)
			const base = `style-detail-analysis-${theme}-${vp.label}-agentclosed`
			await shot(app, page, launch, base)
			await shotDetailFull(app, page, launch, base, vp)
		}

		// ---- 列表：review + analyzing 两状态同框 ----
		await page.evaluate((hash) => {
			location.hash = hash
		}, '#/styles')
		await expect(page.getByTestId(`style-row-${reviewId}`)).toBeVisible()
		await expect(page.getByTestId(`style-row-${analyzingId}`)).toBeVisible()
		for (const vp of viewports) {
			await setViewport(app, page, vp)
			await shot(app, page, launch, `style-list-${theme}-${vp.label}-agentclosed`)
		}

		// ---- 新建对话框（1440 即可，两视口都留） ----
		for (const vp of viewports) {
			await setViewport(app, page, vp)
			await page.getByTestId('style-create-open').click()
			await expect(page.getByTestId('style-create-dialog')).toBeVisible()
			await shot(app, page, launch, `style-create-${theme}-${vp.label}-agentclosed`)
			await page.keyboard.press('Escape')
			await expect(page.getByTestId('style-create-dialog')).toHaveCount(0)
		}

		// ---- 详情：review（样本待确认 + 试画并排）----
		await page.evaluate((hash) => {
			location.hash = hash
		}, `#/styles/${reviewId}`)
		await expect(page.getByTestId('style-detail')).toBeVisible()
		await expect(page.getByTestId('style-sample-confirm')).toBeVisible({
			timeout: 60_000,
		})
		await expect(page.getByTestId('style-trial-male')).toBeVisible()
		await expect(page.getByTestId('style-trial-female')).toBeVisible()
		await waitImagesLoaded(page, 'style-detail')
		for (const vp of viewports) {
			await setViewport(app, page, vp)
			const base = `style-detail-review-${theme}-${vp.label}-agentclosed`
			await shot(app, page, launch, base)
			await shotDetailFull(app, page, launch, base, vp)
		}

		// ---- 确认样本 → 确认入库 → ready ----
		await setViewport(app, page, viewports[0])
		await page.getByTestId('style-sample-confirm').click()
		await expect(page.getByTestId('style-confirm-library')).toBeVisible({
			timeout: 15_000,
		})
		await page.getByTestId('style-confirm-library').click()
		await expect(page.getByTestId('style-status')).toHaveAttribute(
			'data-status',
			'ready',
			{ timeout: 15_000 },
		)
		for (const vp of viewports) {
			await setViewport(app, page, vp)
			const base = `style-detail-ready-${theme}-${vp.label}-agentclosed`
			await shot(app, page, launch, base)
			await shotDetailFull(app, page, launch, base, vp)
		}
	} finally {
		await app.close().catch(() => {})
		await rm(root, { recursive: true, force: true }).catch(() => {})
	}
}

/**
 * needs_attention 旅程：用一个小延迟让首个画风跑到样本步后停止，
 * 再重跑失败后呈现 needs_attention。诚实可种的最近路径：NL_REPLAY_DELAY_MS
 * 较大（600ms/行），跑第一个画风到样本步 in-flight 时按「停止」，落盘状态
 * 呈现「继续分析」的停止态；然后再 startAnalysis 但把磁带目录换成空的——
 * 不行，strict 回放脱漏会抛错进「重试」失败。更简单：analyzing 中停止即呈现
 * 中断态（步骤 pending + 继续按钮）。needs_attention 真失败态：把视觉模型
 * 换成磁带没有的模型 id——请求逐字节不符 → strict 脱漏 → 步骤真实 failed。
 * 本函数：先正常种好参考图，然后把 visual 模型换成错误 id 再 startAnalysis，
 * 第一步 classify 就脱漏 failed → 状态 needs_attention。这是真实的失败路径
 * （应用自身把模型错误落成步骤失败），不是 UI 造假。
 */
async function attentionJourney(theme: Theme) {
	console.log(`\n=== needs_attention 旅程 theme=${theme} ===`)
	const launch = await launchApp(theme, 100)
	const { app, page, root } = launch
	try {
		await setViewport(app, page, viewports[0])
		// 先把模型换成磁带脱漏的 id，再开始分析——视觉请求 fail closed，
		// 整理参考图步真实失败。
		const broken = offlineModelConfiguration()
		broken.models.fast = {
			...broken.models.fast,
			model: 'offline-UNCASSETTED-model',
		}
		for (const key of ['main', 'writing', 'visual'] as const) {
			broken.models[key] = {
				...broken.models[key],
				model: 'offline-UNCASSETTED-model',
				inheritFast: false,
			}
		}
		await page.evaluate(
			(patch) => window.novelive.call('config.update', patch).promise,
			broken,
		)
		const styleId = await seedStyle(page, root, '失败画风')
		// 等 needs_attention：第一步脱漏失败后状态翻转。
		await expect
			.poll(
				async () => {
					const list = await page.evaluate(
						() => window.novelive.call('styleLibrary.list', {}).promise,
					)
					return listStyles(list).find((entry) => entry.id === styleId)?.status
				},
				{ timeout: 60_000, intervals: [400] },
			)
			.toBe('needs_attention')
		await page.evaluate((hash) => {
			location.hash = hash
		}, `#/styles/${styleId}`)
		await expect(page.getByTestId('style-detail')).toBeVisible()
		// 失败步图标/横幅可见后再截。
		await expect(
			page.locator('[data-testid^="style-step-"][data-state="failed"]').first(),
		).toBeVisible({ timeout: 15_000 })
		for (const vp of viewports) {
			await setViewport(app, page, vp)
			const base = `style-detail-attention-${theme}-${vp.label}-agentclosed`
			await shot(app, page, launch, base)
			await shotDetailFull(app, page, launch, base, vp)
		}
	} finally {
		await app.close().catch(() => {})
		await rm(root, { recursive: true, force: true }).catch(() => {})
	}
}

await mkdir(outDir, { recursive: true })
for (const theme of ['dark', 'light'] as const) {
	console.log(`\n=== 逐步状态旅程 theme=${theme} ===`)
	// 600ms/行：分类/描述步各撑到十秒级，四个 running 窗口都足够宽。
	const launch = await launchApp(theme, 600)
	const { app, page, root } = launch
	try {
		await setViewport(app, page, viewports[0])
		// 先建画风+传参考图但不开始分析：导航进详情页、订阅进度事件后再
		// startAnalysis——classify 的 running 窗口只有几秒，先开页保证
		// styleLibrary.progress 事件流全程在订阅里。
		const created: unknown = await page.evaluate(
			(payload) =>
				window.novelive.call('styleLibrary.create', {
					name: payload.name,
					userDescription: payload.userDescription,
				}).promise,
			{ name: '逐步观察', userDescription: e2eUserDescription },
		)
		if (
			!created ||
			typeof created !== 'object' ||
			!('id' in created) ||
			typeof created.id !== 'string'
		)
			throw new Error('styleLibrary.create 没有返回画风 id')
		const styleId = created.id
		const paths = await referenceFiles(root)
		for (const path of paths) {
			const bytes = await readFile(path)
			await page.evaluate(
				(payload) =>
					window.novelive.call('styleLibrary.uploadReference', {
						styleId: payload.styleId,
						fileName: payload.fileName,
						bytesBase64: payload.bytesBase64,
					}).promise,
				{
					styleId,
					fileName: path.split('/').pop() ?? 'ref.png',
					bytesBase64: bytes.toString('base64'),
				},
			)
		}
		await page.evaluate((hash) => {
			location.hash = hash
		}, `#/styles/${styleId}`)
		await expect(page.getByTestId('style-detail')).toBeVisible()
		// 详情页已订阅进度事件：此刻开始分析，四步 running 全程可见。
		await page.evaluate(
			(id) =>
				window.novelive.call('styleLibrary.startAnalysis', { styleId: id })
					.promise,
			styleId,
		)
		// 逐步等 running 并截图：classify → describe → samples → trial。
		// samples 的 running 已在主旅程有一张（100ms 延迟），这里仍按序列
		// 补齐——同一张详情页四步各自 running 的完整证据链。
		// 注意（2026-12-07 实跑记录）：classify/describe 的 running 窗口只有
		// 几秒且严格顺序相接——双视口逐张截会让后续步在捕获动作完成前跑完。
		// 因此每步只截 1440×900 一张、不做全高版；仍可能冻结不到 describe/
		// trial 的 running（时序竞争如实记录于 manifest 未捕获一节）。
		for (const step of ['classify', 'describe', 'samples', 'trial'] as const) {
			await expect(
				page.getByTestId(`style-step-${step}`),
			).toHaveAttribute('data-state', 'running', { timeout: 180_000 })
			await shot(
				app,
				page,
				launch,
				`style-detail-step-${step}-${theme}-1440x900-agentclosed`,
			)
		}
	} finally {
		await app.close().catch(() => {})
		await rm(root, { recursive: true, force: true }).catch(() => {})
	}
}
await writeFile(findingsOut, JSON.stringify(findings, null, 1))
console.log(`\nfindings written: ${findingsOut}, shots: ${findings.length}`)
