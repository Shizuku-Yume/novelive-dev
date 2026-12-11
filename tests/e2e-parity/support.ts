import { appendFile, mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import type {
	Command,
	CommandInput,
	CommandOutput,
	CrewOverviewDto,
	ProviderModel,
} from '@novelive/creator/contract'
import {
	type ElectronApplication,
	_electron as electron,
	expect,
	type Page,
} from '@playwright/test'
import sharp from 'sharp'
import { DomainProject } from '../../packages/creator/src/domain'
import { skipOnboarding } from '../e2e/support/profile'

const require = createRequire(
	new URL('../../apps/desktop/package.json', import.meta.url),
)

/**
 * 0.2.0 并排截图基建的共享帮手：真实 Electron + 真实 creator utility 进程，
 * 由 W4 离线模型服务器驱动真实制作流水线（不接管 creator IPC，只替换系
 * 统文件对话框与 HTTP 模型端点）。截图规格 1400×900、亮/暗双主题，写入
 * $NL_SHOTS_DIR 并向 index.md 追加对照行。
 */

export const SHOTS_DIR = process.env.NL_SHOTS_DIR ?? ''
export const BASELINE_DIR =
	'/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0'

/** 与 W4 离线模型服务器台词完全对齐的原创两章样例（同 W4 spec 内联文本）。 */
export const PARITY_SAMPLE_NOVEL = `第一章 雨夜初遇

【作者注】这是一条不应进入剧本正文的章节附注，应剥离到 .notes.txt。

夜色沉沉，细雨敲打着旧校舍的玻璃窗。爱丽丝站在走廊尽头，手里提着一盏微弱的铜框提灯。

“你终于来了。”爱丽丝轻声说道。

第二章 晨光启程

清晨的阳光洒满庭院，风吹过古老的钟楼。

爱丽丝收起地图，与伙伴一同踏上旅途。
`

export async function callCreator<K extends Command>(
	page: Page,
	command: K,
	input: CommandInput<K>,
): Promise<CommandOutput<K>> {
	return page.evaluate(
		({ cmd, payload }) => {
			const bridge: unknown = Reflect.get(window, 'novelive')
			if (
				typeof bridge !== 'object' ||
				bridge === null ||
				!('call' in bridge) ||
				typeof bridge.call !== 'function'
			) {
				throw new Error('window.novelive.call is unavailable')
			}
			const res: unknown = (
				bridge.call as (
					c: Command,
					p: unknown,
				) => { promise: Promise<CommandOutput<K>> }
			)(cmd, payload)
			if (typeof res !== 'object' || res === null || !('promise' in res)) {
				throw new Error('window.novelive.call did not return a promise handle')
			}
			return res.promise as Promise<CommandOutput<K>>
		},
		{ cmd: command, payload: input },
	) as Promise<CommandOutput<K>>
}

export async function goHash(page: Page, path: string): Promise<void> {
	await page.evaluate((next) => {
		window.location.hash = next.startsWith('/') ? `#${next}` : next
	}, path)
}

export async function expectHash(
	page: Page,
	expected: string | RegExp,
): Promise<void> {
	if (expected instanceof RegExp) {
		await expect
			.poll(() => page.evaluate(() => window.location.hash))
			.toMatch(expected)
	} else {
		await expect
			.poll(() => page.evaluate(() => window.location.hash))
			.toContain(expected)
	}
}

export async function launchParityElectron(
	profileDir: string,
	homeDir: string,
): Promise<{ app: ElectronApplication; page: Page }> {
	skipOnboarding(profileDir)
	const xdgConfig = join(homeDir, '.config')
	const xdgData = join(homeDir, '.local', 'share')
	const documents = join(homeDir, 'Documents')
	await mkdir(xdgConfig, { recursive: true })
	await mkdir(xdgData, { recursive: true })
	await mkdir(documents, { recursive: true })
	await writeFile(
		join(xdgConfig, 'user-dirs.dirs'),
		`XDG_DOCUMENTS_DIR="${documents}"\n`,
	)

	const app = await electron.launch({
		executablePath: require('electron'),
		args: ['apps/desktop', '--no-sandbox', `--user-data-dir=${profileDir}`],
		env: {
			...process.env,
			ELECTRON_RENDERER_URL: '',
			NL_REPLAY: '',
			HOME: homeDir,
			XDG_CONFIG_HOME: xdgConfig,
			XDG_DATA_HOME: xdgData,
		},
	})
	const page = await app.firstWindow()
	await app.evaluate(({ BrowserWindow }) => {
		BrowserWindow.getAllWindows()[0].setContentSize(1400, 900)
	})
	await expect(
		page.getByRole('status').filter({ hasText: /^创作端已就绪$/ }),
	).toHaveText('创作端已就绪', { timeout: 25_000 })
	return { app, page }
}

/**
 * 只替换系统级文件对话框（导入原文、选工程目录必须走原生对话框，headless
 * 无法操作）；creator 的 IPC 完全保持真实。
 */
export async function installDialogHooks(
	app: ElectronApplication,
	dialogs: { sourceFiles: string[]; folderPath: string },
): Promise<void> {
	await app.evaluate(({ dialog }, cfg) => {
		dialog.showOpenDialog = async (arg1: unknown, arg2?: unknown) => {
			const rawOpts =
				typeof arg1 === 'object' &&
				arg1 !== null &&
				('filters' in arg1 || 'properties' in arg1 || 'title' in arg1)
					? arg1
					: arg2
			const properties =
				typeof rawOpts === 'object' &&
				rawOpts !== null &&
				'properties' in rawOpts &&
				Array.isArray(rawOpts.properties)
					? rawOpts.properties
					: []
			if (properties.includes('openDirectory')) {
				return { canceled: false, filePaths: [cfg.folderPath] }
			}
			return { canceled: false, filePaths: cfg.sourceFiles }
		}
	}, dialogs)
}

/** 通过真实 config.update 把 W4 离线模型服务器配置进设置（ HTTP 层离线）。 */
export async function configureOfflineModels(
	page: Page,
	projectsDir: string,
	baseUrl: string,
): Promise<void> {
	const providerModels: ProviderModel[] = [
		{
			id: 'w4-text-model',
			name: 'w4-text-model',
			kind: 'text',
			vision: true,
			contextWindow: 128_000,
			maxOutputTokens: 4096,
		},
		{
			id: 'w4-image-model',
			name: 'w4-image-model',
			kind: 'image',
			quality: 'high',
			nativeMaxEdge: 1536,
			family: 'openai',
		},
	]
	await callCreator(page, 'config.update', {
		projectDir: projectsDir,
		providers: [
			{
				id: 'w4-offline-provider',
				name: 'W4 离线测试服务',
				format: 'openai-completions',
				compat: 'openai',
				baseUrl: `${baseUrl}/v1`,
				apiKey: 'w4-offline-key',
				models: providerModels,
			},
		],
		assignments: {
			fast: { providerId: 'w4-offline-provider', modelId: 'w4-text-model' },
			main: { providerId: 'w4-offline-provider', modelId: 'w4-text-model' },
			writing: { providerId: 'w4-offline-provider', modelId: 'w4-text-model' },
			visual: { providerId: 'w4-offline-provider', modelId: 'w4-text-model' },
			image: { providerId: 'w4-offline-provider', modelId: 'w4-image-model' },
		},
	})
}

async function overviewStatus(
	page: Page,
	workId: string,
): Promise<CrewOverviewDto> {
	return callCreator(page, 'crew.overview', { workId })
}

/**
 * 从导入页走真实流水线到「第一章已发布、等待首章试玩确认」：
 * import → 开始制作 → 目录/插图门禁确认 → 首章视觉定稿门禁确认 → 口头定稿 →
 * 全角色跑到 ch0001 发布。全程 UI 操作与真实 crew 调度，模型走离线服务器。
 */
export async function drivePipelineToFirstChapter(page: Page): Promise<string> {
	await goHash(page, '/import')
	await expect(page.getByTestId('import-model-guard')).toHaveCount(0)
	await page.getByRole('button', { name: '选择原文' }).click()
	await expect(page.getByTestId('import-create-btn')).toBeEnabled()
	await page.getByTestId('import-create-btn').click()

	await expectHash(page, /^#\/work\/[^/]+\/crew/)
	await expect(page.getByTestId('crew-top-bar')).toBeVisible({
		timeout: 20_000,
	})
	await expect(page.getByTestId('crew-timeline')).toBeVisible()
	const hash = await page.evaluate(() => window.location.hash)
	const workId = /^#\/work\/([^/?#]+)\/crew/.exec(hash)?.[1] ?? ''
	if (!workId) throw new Error(`无法从 hash 解析 workId: ${hash}`)

	// 开始制作 → 资料员整理目录与设定集，停在目录门禁
	await expect(page.getByTestId('crew-stop-resume-btn')).toContainText(
		'开始制作',
	)
	await page.getByTestId('crew-stop-resume-btn').click()
	await expect
		.poll(async () => (await overviewStatus(page, workId)).status, {
			timeout: 90_000,
		})
		.toBe('waiting_confirm')

	// 目录确认
	await page.getByTestId('crew-quick-canvas-outline').click()
	const drawer = page.getByTestId('crew-canvas-drawer')
	await expect(drawer).toHaveAttribute('data-canvas-kind', 'outline')
	await expect(page.getByTestId('shared-dossier-outline')).toBeVisible()
	await page.getByTestId('crew-canvas-confirm').click()
	await expect(drawer).toContainText('已确认')
	await page.getByTestId('crew-canvas-close').click()
	await expect(drawer).toBeHidden()

	// 插图筛选确认
	await page.getByTestId('crew-quick-canvas-illustrations').click()
	await expect(drawer).toHaveAttribute('data-canvas-kind', 'illustrations')
	await expect(page.getByTestId('shared-dossier-illustrations')).toBeVisible()
	await page.getByTestId('crew-canvas-confirm').click()
	await expect(drawer).toContainText('已确认')
	await page.getByTestId('crew-canvas-close').click()
	await expect(drawer).toBeHidden()

	// 继续制作 → 首章视觉定稿门禁。两段式轮询避免把上一段残留的
	// waiting_confirm 误判成新门禁：先等状态离开 waiting_confirm，
	// 再等它回到 waiting_confirm（此时停在视觉定稿门禁）。
	await page.getByTestId('crew-stop-resume-btn').click()
	await expect
		.poll(async () => (await overviewStatus(page, workId)).status, {
			timeout: 20_000,
		})
		.not.toBe('waiting_confirm')
	await expect
		.poll(async () => (await overviewStatus(page, workId)).status, {
			timeout: 90_000,
		})
		.toBe('waiting_confirm')

	// 视觉定稿画布确认（此时画风/角色候选都在，截图 spec 复跑同一画布）
	await page.getByTestId('crew-quick-canvas-visual_finalize').click()
	await expect(drawer).toHaveAttribute('data-canvas-kind', 'visual_finalize')
	await expect(page.getByTestId('shared-dossier-style')).toBeVisible()
	await expect(page.getByTestId('shared-dossier-character')).toContainText(
		'爱丽丝',
	)
	await page.getByTestId('crew-canvas-confirm').click()
	await expect(drawer).toContainText('已确认')
	await page.getByTestId('crew-canvas-close').click()
	await expect(drawer).toBeHidden()

	// 制片会话里的口头定稿确认
	await page
		.getByTestId('crew-composer-input')
		.fill('第 1 张画风和主角立绘确认定稿，继续制作第一章。')
	await page.getByTestId('crew-composer-send').click()
	await expect(page.getByTestId('crew-timeline')).toContainText('定稿已锁定', {
		timeout: 20_000,
	})

	// 继续制作 → 全角色流水线跑到第一章发布，停在首章试玩门禁
	await page.getByTestId('crew-stop-resume-btn').click()
	await expect
		.poll(
			async () => {
				const overview = await overviewStatus(page, workId)
				const ch1 = overview.chapters.find((c) => c.chapterId === 'ch0001')
				return {
					status: overview.status,
					ch1Published: ch1?.published ?? false,
				}
			},
			{ timeout: 150_000 },
		)
		.toEqual({ status: 'waiting_confirm', ch1Published: true })

	return workId
}

async function makeIllustrationPng(
	width: number,
	height: number,
	base: { r: number; g: number; b: number },
	accent: { r: number; g: number; b: number },
): Promise<Buffer> {
	const raw = Buffer.alloc(width * height * 3)
	for (let i = 0; i < width * height; i += 1) {
		const offset = i * 3
		raw[offset] = base.r
		raw[offset + 1] = base.g
		raw[offset + 2] = base.b
	}
	const x0 = Math.floor(width * 0.2)
	const x1 = Math.floor(width * 0.8)
	const y0 = Math.floor(height * 0.25)
	const y1 = Math.floor(height * 0.75)
	for (let y = y0; y < y1; y += 1) {
		for (let x = x0; x < x1; x += 1) {
			const offset = (y * width + x) * 3
			raw[offset] = accent.r
			raw[offset + 1] = accent.g
			raw[offset + 2] = accent.b
		}
	}
	return sharp(raw, { raw: { width, height, channels: 3 } })
		.png()
		.toBuffer()
}

/**
 * TXT 原文不含插图，流水线跑完后插图筛选画布是空的（已选 0/0）。界面
 * 对照需要「有候选」的状态：按播种助手往 project.db 直写两条
 * kind=illustration 资产与对应图片文件（与 seedCrewProject 同一种播种
 * 方式，不碰 IPC）。库是 WAL + busy_timeout，且播种时 creator 停在
 * 首章试玩门禁空转，没有并发写冲突。
 */
export async function seedIllustrationAssets(
	projectDir: string,
	workId: string,
): Promise<void> {
	const seeds = [
		{
			assetId: 'ill-ch0001-rain',
			label: '第一章插图 · 雨夜初遇',
			width: 1280,
			height: 720,
			base: { r: 36, g: 52, b: 88 },
			accent: { r: 196, g: 164, b: 92 },
		},
		{
			assetId: 'ill-ch0002-dawn',
			label: '第二章插图 · 晨光启程',
			width: 1280,
			height: 720,
			base: { r: 224, g: 178, b: 132 },
			accent: { r: 88, g: 132, b: 180 },
		},
	]
	const domain = await DomainProject.open(projectDir)
	try {
		for (const seed of seeds) {
			const filePath = `source/references/${seed.assetId}.png`
			await domain.writeFile(
				filePath,
				await makeIllustrationPng(
					seed.width,
					seed.height,
					seed.base,
					seed.accent,
				),
			)
			domain.store.upsertAsset({
				workId,
				assetId: seed.assetId,
				kind: 'illustration',
				scopeLevel: 'work',
				scopeId: workId,
				filePath,
				status: 'drawn',
				revision: 1,
				metadata: { label: seed.label, selected: true },
			})
		}
	} finally {
		domain.close()
	}
}

/** 为角色定稿对照补齐两张候选，保留流水线真实采用的版本。 */
export async function seedCharacterCandidates(
	projectDir: string,
	workId: string,
): Promise<string> {
	const domain = await DomainProject.open(projectDir)
	try {
		const asset = domain.store
			.listAssets(workId, { kind: 'character' })
			.find((entry) => entry.activeVersionId)
		if (!asset) throw new Error('没有可用于角色定稿对照的已定稿立绘')
		const variants = [
			{ base: { r: 239, g: 231, b: 223 }, accent: { r: 142, g: 100, b: 148 } },
			{ base: { r: 227, g: 235, b: 230 }, accent: { r: 105, g: 134, b: 104 } },
		]
		for (const [index, variant] of variants.entries()) {
			const filePath = `assets/parity-character-${index + 2}.png`
			await domain.writeFile(
				filePath,
				await makeIllustrationPng(360, 480, variant.base, variant.accent),
			)
			domain.store.insertAssetVersion({
				workId,
				assetId: asset.assetId,
				origin: 'painter',
				filePath,
				status: 'candidate',
			})
		}
		return asset.assetId
	} finally {
		domain.close()
	}
}

/** 侧边栏主题按钮真实切换；播放器页在 AppShell 之外，先回书库再切。 */
export async function setTheme(
	page: Page,
	theme: 'light' | 'dark',
): Promise<void> {
	const label = theme === 'light' ? '亮色' : '暗色'
	const themeGroup = page.getByRole('group', { name: '主题' })
	if ((await themeGroup.count()) === 0) {
		await goHash(page, '/')
		await expect(
			page.getByRole('heading', { name: '书库', exact: true }),
		).toBeVisible()
	}
	await page
		.getByRole('group', { name: '主题' })
		.getByRole('button', { name: label })
		.click()
	await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
}

/** 等所有可见 <img> 真正加载完成（novelive://cache 异步解码），再稳定一拍。 */
export async function settleImages(page: Page): Promise<void> {
	await expect
		.poll(
			async () =>
				page.evaluate(() => {
					const imgs = [...document.querySelectorAll('img')].filter(
						(img) => img.getClientRects().length > 0,
					)
					return imgs.every((img) => img.complete && img.naturalWidth > 0)
				}),
			{ timeout: 15_000 },
		)
		.toBe(true)
	await page.waitForTimeout(300)
}

/**
 * 挥发字段遮罩：离线模型服务器 listen(0) 的随机端口 URL、mkdtemp 运行目录
 * 路径、会话时间线的墙钟时间戳、按随机 workId 哈希取色的渐变封面
 * （GradientCover 的 data-palette 钩子；真实主视觉 <img> 没有该属性，
 * 不会被误伤）、以及 OverlayScrollbar 的滑块轨道（滚动停止 750ms 才退场，
 * 截图落在退场窗口内会拍到半透明中间态；安定态本来就不可见，隐藏无保真
 * 损失。选择器用 aria-hidden 区分进度条的 track）在逐轮运行间必然不同，
 * 直接拍进 PNG 会让两轮截图字节级不一致。截图时一次性注入 stylesheet
 * 隐藏这些元素（visibility 保留布局；style 选项只在截图瞬间生效，不影响
 * 页面交互）。时间戳/封面/滑块有稳定的结构特征，纯 CSS 即可命中；输入框
 * 值与路径文本没有纯 CSS 选择器，截图前由 tagVolatileElements 按运行期
 * 已知的挥发串打 data-nl-volatile 标记。
 */
const VOLATILE_MASK_STYLE = `
[class*="senderLine"] span.tabular-nums,
[data-palette],
[class*="track"][aria-hidden="true"],
[data-nl-volatile] {
	visibility: hidden !important;
}
`

let volatileNeedles = { baseUrl: '', runRoot: '' }

/** 登记本轮运行的挥发串（离线服务器 baseUrl 与 mkdtemp 运行目录）。 */
export function setVolatileNeedles(needles: {
	baseUrl: string
	runRoot: string
}): void {
	volatileNeedles = needles
}

/**
 * 给含挥发串的元素打标：输入框/文本域按 value 匹配（设置页的接口地址
 * 输入框），文本节点按内容匹配（家目录折叠失效时原样显示临时路径的
 * 保险——折叠正常工作时此遍历零命中）。标记直接留在 DOM 上无副作用，
 * 只在截图注入的 stylesheet 下才隐藏。
 */
async function tagVolatileElements(page: Page): Promise<void> {
	const { baseUrl, runRoot } = volatileNeedles
	if (!baseUrl && !runRoot) return
	await page.evaluate(
		({ urlNeedle, pathNeedle }) => {
			const tag = (el: Element | null) => {
				el?.setAttribute('data-nl-volatile', '')
			}
			for (const input of document.querySelectorAll('input, textarea')) {
				const value = (input as HTMLInputElement).value
				if (
					(urlNeedle && value.includes(urlNeedle)) ||
					(pathNeedle && value.includes(pathNeedle))
				) {
					tag(input)
				}
			}
			if (pathNeedle) {
				const walker = document.createTreeWalker(
					document.body,
					NodeFilter.SHOW_TEXT,
				)
				for (let node = walker.nextNode(); node; node = walker.nextNode()) {
					if (node.textContent?.includes(pathNeedle)) {
						tag(node.parentElement)
					}
				}
			}
		},
		{ urlNeedle: baseUrl, pathNeedle: runRoot },
	)
}

export async function shootSurface(
	page: Page,
	fileName: string,
	expectedSize: [number, number] = [1400, 900],
): Promise<void> {
	if (!SHOTS_DIR) throw new Error('NL_SHOTS_DIR 未设置')
	const size = await page.evaluate(() => [
		window.innerWidth,
		window.innerHeight,
	])
	expect(size).toEqual(expectedSize)
	await tagVolatileElements(page)
	await page.screenshot({
		path: join(SHOTS_DIR, `${fileName}.png`),
		animations: 'disabled',
		caret: 'hide',
		style: VOLATILE_MASK_STYLE,
	})
}

export interface SurfaceBaseline {
	/** baseline-0.2.0 里的公共前缀（不含 -light/-dark 后缀）；null 表示无基准。 */
	prefixes: string[] | null
	note: string
}

export async function appendIndexRow(
	surface: string,
	theme: 'light' | 'dark',
	baseline: SurfaceBaseline,
): Promise<void> {
	if (!SHOTS_DIR) throw new Error('NL_SHOTS_DIR 未设置')
	const newPath = join(SHOTS_DIR, `${surface}-${theme}.png`)
	const baselineCell = baseline.prefixes
		? baseline.prefixes
				.map((prefix) => `\`${join(BASELINE_DIR, `${prefix}-${theme}.png`)}\``)
				.join('<br>')
		: '无基准，按 DESIGN.md'
	await appendFile(
		join(SHOTS_DIR, 'index.md'),
		`| \`${newPath}\` | ${baselineCell} | ${baseline.note} |\n`,
	)
}

/**
 * 一个界面名的完整拍摄流程：亮/暗各一次。每轮先回书库重置 SPA 状态
 * （抽屉、会话 rail、画布抽屉都是组件内 state，hash 参数不变时不重挂载），
 * 再交给 surface 回调导航与等待就绪。AppShell 级 overlay（作品设置抽屉）
 * 不随 hash 导航卸载，其 scrim 会拦截下一轮主题按钮点击——拍完必须经
 * cleanup 关掉，不能留给下一轮。
 */
export async function captureSurface(
	page: Page,
	surface: string,
	baseline: SurfaceBaseline,
	prepare: () => Promise<void>,
	cleanup?: () => Promise<void>,
): Promise<void> {
	for (const theme of ['light', 'dark'] as const) {
		await setTheme(page, theme)
		await goHash(page, '/')
		await expect(
			page.getByRole('heading', { name: '书库', exact: true }),
		).toBeVisible()
		await prepare()
		// 瞬时 toast（自动 2.4s 退场）不属于界面本体：等提示栈清空再拍，
		// 否则流水线驱动残留的「已继续制作」等提示会污染截图。
		await expect(page.locator('div[aria-live="polite"] > *')).toHaveCount(0, {
			timeout: 8_000,
		})
		await settleImages(page)
		await shootSurface(page, `${surface}-${theme}`)
		if (cleanup) await cleanup()
		await appendIndexRow(surface, theme, baseline)
	}
}
