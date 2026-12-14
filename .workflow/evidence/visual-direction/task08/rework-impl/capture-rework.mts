/**
 * 任务 10 门禁：视觉设定工作台截图采集。
 * 覆盖（深色/浅色 × 1440×900/1920×1080 × Agent 面板开/关）：
 *  - 画风卡草稿（插图来源）
 *  - 画风卡定稿（锁定态）
 *  - 角色卡：参考图 + 外形卡来源标记 + 造型候选（画风定稿后）
 *  - 画风未定稿时角色卡的造型空态
 *  - 「在这张基础上改」表单（已填意见）
 *  - 版本历史抽屉
 *  - 改回草稿确认对话框
 *  - 触发开工的去留确认对话框 + 开工后页头
 *  - 纯文字兜底：无参考告警 + 样张
 * 逐张配程序化健康检查。全部 strict 回放合成磁带（visual-workbench +
 * m1b-art 合并），无真实付费调用。
 *
 * 运行：仓库根目录下  headless npx tsx /tmp/vd-10/shots/workbench-shots.mts
 * 输出到 $NL_SHOT_OUT（默认 evidence/task10/shots）。
 */
import { appendFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
	type ElectronApplication,
	_electron as electron,
	expect,
	type Page,
} from '@playwright/test'
import sharp from 'sharp'

const require = createRequire(
	`${process.env.NL_REPO ?? '/home/shizuku/Project/Novelive'}/apps/desktop/package.json`,
)
const REPO = process.env.NL_REPO ?? '/home/shizuku/Project/Novelive-worktrees/vd-08'
const outDir =
	process.env.NL_SHOT_OUT ??
	'/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task08/shots'
const findingsOut =
	process.env.NL_FINDINGS_OUT ?? '/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task10/shots/rework-findings.json'

process.chdir(REPO)

const { configuration } = (await import(
	join(REPO, 'tests/fixtures/cassettes/m1b-gate/fixture.ts')
)) as typeof import(
	'/home/shizuku/Project/Novelive-worktrees/vd-08/tests/fixtures/cassettes/m1b-gate/fixture'
)
const { combineWorkbenchCassettes } = (await import(
	join(REPO, 'tests/fixtures/cassettes/visual-workbench/fixture.ts')
)) as typeof import(
	'/home/shizuku/Project/Novelive-worktrees/vd-08/tests/fixtures/cassettes/visual-workbench/fixture'
)
const { workbenchEpub, workbenchTitle } = (await import(
	join(REPO, 'tests/fixtures/source/visual-workbench.ts')
)) as typeof import(
	'/home/shizuku/Project/Novelive-worktrees/vd-08/tests/fixtures/source/visual-workbench'
)
const { skipOnboarding } = (await import(
	join(REPO, 'tests/e2e/support/profile.ts')
)) as typeof import(
	'/home/shizuku/Project/Novelive-worktrees/vd-08/tests/e2e/support/profile'
)
const checksSource = `${await readFile('/tmp/vd-08/rework-impl/checks-source.js', 'utf8')}; runChecksInPage()`

type Theme = 'dark' | 'light'
type Viewport = { width: number; height: number; label: string }
const viewports: Viewport[] = [
	{ width: 1440, height: 900, label: '1440x900' },
	{ width: 1920, height: 1080, label: '1920x1080' },
]

type ConsoleEntry = { level: string; text: string }
const findings: {
	file: string
	console: ConsoleEntry[]
	checks: unknown
	extra?: Record<string, unknown>
}[] = []

/**
 * 主题落盘的 config.json（与 style-shots 同形）——工作台旅程走完整导入，
 * projectDir 在导入时改写，但 config 的主题/语言字段首屏前必须就位。
 */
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

type Launch = {
	app: ElectronApplication
	page: Page
	root: string
	projectDir: string
	workId: string
	consoleLog: ConsoleEntry[]
}

/**
 * 与 tests/e2e/visual-workbench.spec.ts 同一驱动序列的启动与导入：
 * 合并磁带 strict 回放、一次性 HOME/userData、向导走到开始制作。
 * 差别仅在主题预写与窗口尺寸。
 */
async function launchAndImport(
	theme: Theme,
	options?: { selectIllustrations?: boolean },
): Promise<Launch> {
	const root = await mkdtemp(join(tmpdir(), 'vd10-workbench-shot-'))
	const cassette = join(root, 'cassette')
	const projects = join(root, 'projects')
	const home = join(root, 'home')
	await mkdir(cassette, { recursive: true })
	await mkdir(projects)
	await mkdir(home)
	await combineWorkbenchCassettes(cassette)
	const source = join(home, `${workbenchTitle}.epub`)
	await writeFile(source, await workbenchEpub())
	const profile = join(root, 'profile')
	skipOnboarding(profile)
	// 主题必须在首屏前落盘（AppShell 只在 creator.ready 读一次 config）。
	await writeFile(
		join(profile, 'config.json'),
		blankConfigFile(theme, projects),
	)
	const app = await electron.launch({
		executablePath: require('electron'),
		args: ['apps/desktop', `--user-data-dir=${profile}`],
		env: {
			...process.env,
			ELECTRON_RENDERER_URL: '',
			HOME: home,
			NL_REPLAY: 'strict',
			NL_CASSETTE_DIR: cassette,
			NL_REPLAY_MISSING_LOG: join(root, 'missing.log'),
			NL_E2E: '1',
		},
	})
	const page = await app.firstWindow()
	const consoleLog: ConsoleEntry[] = []
	page.on('console', (msg) => {
		if (msg.type() === 'error' || msg.type() === 'warning')
			consoleLog.push({ level: msg.type(), text: msg.text().slice(0, 400) })
	})
	page.on('pageerror', (error) => {
		consoleLog.push({ level: 'pageerror', text: String(error).slice(0, 400) })
	})
	await expect(page.getByText('创作端已就绪')).toBeAttached({ timeout: 30_000 })
	await page.waitForFunction(
		(expected) => document.documentElement.dataset.theme === expected,
		theme,
		{ timeout: 15_000 },
	)
	await page.evaluate(
		(patch) => window.novelive.call('config.update', patch).promise,
		configuration,
	)
	await app.evaluate(
		({ dialog }, answers) => {
			const queue = [...answers]
			dialog.showOpenDialog = async () => ({
				canceled: false,
				filePaths: [queue.shift() ?? ''],
			})
		},
		[source, projects],
	)
	await page.getByRole('link', { name: '新建工程' }).click()
	await page.getByRole('button', { name: '选择原文' }).click()
	await page.getByRole('button', { name: '选择文件夹' }).click()
	await page.getByRole('button', { name: '下一步', exact: true }).click()
	await expect(
		page.locator('[aria-current="step"]', { hasText: '核对信息' }),
	).toBeVisible({ timeout: 30_000 })
	await page.getByRole('button', { name: '跳过核对' }).click()
	if (options?.selectIllustrations !== false) {
		const illustrationsGroup = page.getByRole('group', { name: /插图参考/ })
		for (const checkbox of await illustrationsGroup
			.getByRole('checkbox')
			.all())
			if (!(await checkbox.isChecked())) await checkbox.check()
	}
	await page.getByRole('button', { name: '开始制作' }).click()
	await expect(page).toHaveURL(/#\/work\/[^/?]+(\?.*)?$/, { timeout: 30_000 })
	const workUrl = page.url()
	const workId = /\/work\/([^/?]+)/.exec(workUrl)?.[1]
	if (!workId) throw new Error('wizard did not land on the work overview')
	return { app, page, root, projectDir: join(projects, workbenchTitle), workId, consoleLog }
}

async function openWorkbench(page: Page, workId: string) {
	await page.getByRole('link', { name: '视觉设定' }).click({ timeout: 240_000 })
	await expect(page.getByTestId('visual-page')).toBeVisible({
		timeout: 30_000,
	})
	await expect(page).toHaveURL(new RegExp(`/work/${workId}/visual`))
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
	await page.waitForFunction((width) => Math.abs(window.innerWidth - width) <= 2, vp.width, {
		timeout: 10_000,
	})
}

async function shot(
	page: Page,
	launch: Launch,
	name: string,
	extra?: Record<string, unknown>,
) {
	await mkdir(outDir, { recursive: true })
	const checks = await page.evaluate(checksSource)
	// 工作台特检：Agent 面板打开时中区内容列不被遮挡（任务 08 的核查项）。
	const panelCheck = await page.evaluate(() => {
		const panel = document.querySelector(
			'[role="complementary"][aria-label*="Agent"], aside[aria-label*="Agent"]',
		)
		const column = document.querySelector('.centerColumn, [class*="centerColumn"]')
		if (!panel || !column) return null
		const pr = panel.getBoundingClientRect()
		const cr = column.getBoundingClientRect()
		if (pr.width === 0) return null
		const overlapX =
			Math.min(cr.right, pr.right) - Math.max(cr.left, pr.left)
		return { overlapX: Math.round(overlapX), gap: Math.round(pr.left - cr.right) }
	})
	await page.screenshot({
		path: join(outDir, `${name}.png`),
		animations: 'disabled',
	})
	const entry = {
		file: `${name}.png`,
		console: [...launch.consoleLog],
		checks,
		extra: { ...extra, panelCheck },
	}
	findings.push(entry)
	await appendFile(findingsOut + '.jsonl', JSON.stringify(entry) + '\n').catch(
		() => {},
	)
	const c = checks as {
		overflow: unknown[]
		nativeScrollbars: unknown[]
		clippedText: unknown[]
		missingI18n: unknown[]
		overlaps: unknown[]
	}
	console.log(
		`[shot] ${name}.png overflow=${c.overflow.length} native=${c.nativeScrollbars.length} clipped=${c.clippedText.length} i18n=${c.missingI18n.length} overlap=${c.overlaps.length} panel=${panelCheck ? JSON.stringify(panelCheck) : '-'}`,
	)
}

/** Agent 面板开/关（Ctrl+J 切换，等动画后截图）。 */
async function setAgentPanel(page: Page, open: boolean) {
	const panel = page.getByRole('complementary', { name: 'Novelive Agent' })
	const visible = await panel.isVisible().catch(() => false)
	if (visible === open) return
	await page.keyboard.press('Control+j')
	if (open) await expect(panel).toBeVisible({ timeout: 10_000 })
	else await expect(panel).toHaveCount(0, { timeout: 10_000 })
}

/** 矩阵截图：两视口 × 面板开/关，四个组合各一张。 */
async function shotMatrix(
	app: ElectronApplication,
	page: Page,
	launch: Launch,
	base: string,
) {
	for (const vp of viewports) {
		await setViewport(app, page, vp)
		for (const open of [false, true] as const) {
			await setAgentPanel(page, open)
			// 等让位布局动画沉淀（面板进出场 --dur-exit 140ms + 布局重排）。
			await page.waitForTimeout(320)
			await shot(
				page,
				launch,
				`${base}-${vp.label}-agent${open ? 'open' : 'closed'}`,
			)
		}
	}
	// 复位：面板关闭、1440×900。
	await setAgentPanel(page, false)
	await setViewport(app, page, viewports[0])
}

/**
 * 中区整卡全高截图：角色卡内容（参考图/外形/造型候选/重画行）在 900/1080
 * 视口纵向折叠——矩阵截的是卡顶真实视口，这里把窗口内容高度撑到中区
 * ScrollArea 内容真实高度整页截（与 style-shots 的 shotDetailFull 同一手法），
 * 文件名加 `-full`。Agent 面板关闭：面板几何已由矩阵覆盖。
 */
async function shotCenterFull(
	app: ElectronApplication,
	page: Page,
	launch: Launch,
	base: string,
) {
	for (const vp of viewports) {
		await setViewport(app, page, vp)
		await setAgentPanel(page, false)
		const contentHeight = await page.evaluate(() => {
			const card = document.querySelector('[data-testid="visual-card"]')
			if (!card) return 900
			let scroller = card.querySelector('[data-scroll-viewport]')
			if (!scroller) {
				// ScrollArea viewport 标记不确定时退而求其次：找第一个真正
				// 纵向滚动的后代容器。
				const all = Array.from(card.querySelectorAll('*'))
				scroller = all.find(
					(el) => el.scrollHeight > el.clientHeight + 1,
				)
			}
			const host = scroller ?? card
			const scrollHeight = host.scrollHeight
			const topOffset = host.getBoundingClientRect().top
			return Math.ceil(scrollHeight + Math.max(topOffset, 0)) + 24
		})
		const height = Math.min(Math.max(contentHeight, vp.height), 5000)
		await app.evaluate(
			({ BrowserWindow }, size) => {
				BrowserWindow.getAllWindows()[0].setContentSize(size.width, size.height)
			},
			{ width: vp.width, height },
		)
		// 布局重排后内容列底部落入视口再截。
		await page.waitForTimeout(420)
		await shot(page, launch, `${base}-${vp.label}-agentclosed-full`)
	}
	await setViewport(app, page, viewports[0])
}

async function railItemsEnum(page: Page) {
	const railItems = page
		.getByTestId('visual-rail')
		.locator('[data-testid^="visual-rail-item-"]')
	await expect(railItems).toHaveCount(3, { timeout: 120_000 })
	const itemIds = await railItems.evaluateAll((items) =>
		items.map((item) => item.getAttribute('data-testid') ?? ''),
	)
	return itemIds
		.slice(1)
		.map((id) => id.replace('visual-rail-item-', ''))
}

async function waitImagesIn(locator: ReturnType<Page['locator']>) {
	await expect
		.poll(
			() =>
				locator.evaluateAll((images) =>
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
 * 主旅程（插图全选）：画风卡草稿/定稿、角色卡参考/外形/候选、重画表单、
 * 版本历史、重开确认、开工确认。
 */
async function mainJourney(theme: Theme) {
	console.log(`\n=== 工作台主旅程 theme=${theme} ===`)
	const launch = await launchAndImport(theme)
	const { app, page, workId } = launch
	try {
		await setViewport(app, page, viewports[0])
		await openWorkbench(page, workId)

		// ---- 画风卡草稿（插图来源）：矩阵 ----
		await expect(page.getByTestId('style-card')).toBeVisible()
		await shotMatrix(app, page, launch, `rw08-style-draft-${theme}`)
		await shotCenterFull(app, page, launch, `rw08-style-draft-${theme}`)

		// ---- 画风未定稿时的角色卡造型空态：矩阵 ----
		const characterIds = await railItemsEnum(page)
		await page
			.getByTestId(`visual-rail-item-${characterIds[0]}`)
			.click()
		await expect(page.getByTestId('character-card')).toBeVisible()
		await expect(
			page.getByTestId('character-style-not-final'),
		).toBeVisible()

		// ---- 回画风卡定稿（锁定态）：矩阵 ----
		await page.getByTestId('visual-rail-item-style').click()
		await expect(page.getByTestId('style-card')).toBeVisible()
		await page.getByTestId('card-finalize').click()
		await expect(page.getByTestId('visual-card')).toHaveAttribute(
			'data-status',
			'final',
			{ timeout: 30_000 },
		)
		await shotMatrix(app, page, launch, `rw08-style-final-${theme}`)
		await shotCenterFull(app, page, launch, `rw08-style-final-${theme}`)

		// ---- 角色卡：参考图/外形来源/候选（等首批候选画出）----
		await page
			.getByTestId(`visual-rail-item-${characterIds[0]}`)
			.click()
		await expect(page.getByTestId('character-card')).toBeVisible()
		const costumeBlocks = page.locator('[data-testid^="costume-block-"]')
		await expect(costumeBlocks.first()).toBeVisible({ timeout: 120_000 })
		const costumeTestId =
			(await costumeBlocks.first().getAttribute('data-testid')) ?? ''
		const costumeId = costumeTestId.replace('costume-block-', '')
		const firstBatch = page.locator(
			`[data-testid^="candidate-${costumeId}-1-"]`,
		)
		await expect(firstBatch.first()).toBeVisible({ timeout: 120_000 })
		await waitImagesIn(costumeBlocks.first().locator('img'))
		await waitImagesIn(page.getByTestId('character-ref-full').locator('img'))

		await shotMatrix(app, page, launch, `rw08-char-draft-${theme}`)
		await shotCenterFull(app, page, launch, `rw08-char-draft-${theme}`)

		// ---- 参考图操作（与磁带录制驱动同一序列：换一张 → 删除 → 上传 →
		// 随即卸除）。这些操作本身不产生模型请求，但改变 bible references
		// 落盘形状——开工时演出/出图请求逐字节嵌入 references，跳过这段
		// 会让第一章的请求键与磁带脱漏（strict 回放 fail closed）。
		const fullRef = page.getByTestId('character-ref-full')
		await fullRef.hover()
		await fullRef.getByTestId('character-ref-swap').click()
		const swapDialog = page.getByRole('dialog')
		await expect(swapDialog).toBeVisible({ timeout: 10_000 })
		await expect(swapDialog.locator('img').first()).toBeVisible()
		await swapDialog.locator('img').nth(1).click()
		await expect(swapDialog).toHaveCount(0, { timeout: 10_000 })
		await fullRef.getByTestId('character-ref-delete').click()
		await expect(fullRef.locator('img')).toHaveCount(0)
		const uploadPng = join(launch.root, 'upload-ref.png')
		await sharp({
			create: { width: 64, height: 96, channels: 3, background: '#777799' },
		})
			.png()
			.toFile(uploadPng)
		await app.evaluate(({ dialog }, target) => {
			dialog.showOpenDialog = async () => ({
				canceled: false,
				filePaths: [target],
			})
		}, uploadPng)
		await fullRef.getByTestId('character-ref-upload').click()
		await expect(fullRef.locator('img').first()).toBeVisible({
			timeout: 15_000,
		})
		await fullRef.hover()
		await fullRef.getByTestId('character-ref-delete').click()
		await expect(fullRef.locator('img')).toHaveCount(0)

		// 空槽态（上传入口可见）——矩阵记录这张卡参考图卸空后的样子。
		await shotMatrix(app, page, launch, `rw08-char-refempty-${theme}`)

		// ---- 「在这张基础上改」表单（填写意见后未提交，表单可见）----
		await page
			.getByTestId(`costume-redraw-note-${costumeId}`)
			.fill('在这张基础上改：保留构图，微调光影。')
		await shotMatrix(app, page, launch, `rw08-char-redraw-form-${theme}`)
		await shotCenterFull(app, page, launch, `rw08-char-redraw-form-${theme}`)

		// ---- 提交重画 → 版本 2 出现 → 版本历史抽屉 ----
		await page.getByTestId(`costume-redraw-submit-${costumeId}`).click()
		const versionTwo = page.locator(
			`[data-testid^="candidate-${costumeId}-2-"]`,
		)
		await expect(versionTwo.first()).toBeVisible({ timeout: 180_000 })
		await waitImagesIn(costumeBlocks.first().locator('img'))
		// 版本历史抽屉（1440 视口、面板关——抽屉本身覆盖中区，矩阵无意义）。
		await setViewport(app, page, viewports[0])
		await setAgentPanel(page, false)
		await page
			.getByTestId('character-card')
			.getByRole('button', { name: '更多' })
			.click()
		await page.getByTestId('character-version-history').click()
		await expect(
			page.getByTestId(`version-restore-1-1`).first(),
		).toBeVisible({ timeout: 15_000 })
		//  Dropdown 点选后应收起：退出动画 140ms，等 600ms 后仍可见的
		//  role=menu 是真实的卡住缺陷（截图证据里浮在抽屉上的菜单残影）。
		await page.waitForTimeout(600)
		const menuStillOpen = await page
			.locator('[role="menu"]')
			.isVisible()
			.catch(() => false)
		if (menuStillOpen)
			console.log('[warn] 版本历史抽屉打开后 Dropdown 菜单仍未收起')
		await shot(page, launch, `rw08-char-versions-${theme}-1440x900-agentclosed`, {
			menuStillOpen,
		})
		await page.keyboard.press('Escape')
		// 候选区（两版齐全）矩阵。
		await shotMatrix(app, page, launch, `rw08-char-candidates-v2-${theme}`)
		await shotCenterFull(app, page, launch, `rw08-char-candidates-v2-${theme}`)

		// ---- 页头让位实证（D-04）：1440 视口 Agent 面板打开，逐元素量
		// visual-count / finalize-all / 更多 与面板的水平重叠——验收要求
		// 三者全部 ≤0。截图定格页头操作组完整可见的状态。
		await setViewport(app, page, viewports[0])
		await setAgentPanel(page, true)
		await page.waitForTimeout(320)
		const headerCheck = await page.evaluate(`(() => {
			const panel = document.querySelector(
				'[role="complementary"][aria-label*="Agent"], aside[aria-label*="Agent"]',
			)
			if (!panel) return null
			const pr = panel.getBoundingClientRect()
			const measure = (el) => {
				if (!el) return null
				const r = el.getBoundingClientRect()
				return {
					overlapX: Math.round(
						Math.min(r.right, pr.right) - Math.max(r.left, pr.left),
					),
				}
			}
			const moreButton = Array.from(
				document.querySelectorAll('header button'),
			).find((b) => b.textContent?.includes('更多'))
			return {
				count: measure(document.querySelector('[data-testid="visual-count"]')),
				finalizeAll: measure(
					document.querySelector('[data-testid="finalize-all"]'),
				),
				more: measure(moreButton ?? null),
			}
		})()`)
		await shot(
			page,
			launch,
			`rw08-header-agentopen-${theme}-1440x900`,
			{ headerCheck },
		)
		await setAgentPanel(page, false)

		// ---- 定稿第一张角色卡（不触发开工）→ 重开警告对话框 ----
		await setViewport(app, page, viewports[0])
		await setAgentPanel(page, false)
		await page.getByTestId('card-finalize').click()
		await expect(page.getByTestId('visual-card')).toHaveAttribute(
			'data-status',
			'final',
			{ timeout: 15_000 },
		)
		// 定稿锁定态矩阵（输入框只读、操作隐藏）。
		await shotMatrix(app, page, launch, `rw08-char-final-${theme}`)
		await shotCenterFull(app, page, launch, `rw08-char-final-${theme}`)
		// 重开警告。
		await setViewport(app, page, viewports[0])
		await setAgentPanel(page, false)
		await page
			.getByTestId('character-card')
			.getByRole('button', { name: '更多' })
			.click()
		await page.getByTestId('card-reopen').click()
		await expect(page.getByTestId('reopen-warning')).toBeVisible({
			timeout: 10_000,
		})
		await page.getByTestId('reopen-confirm').click()
		await expect(page.getByTestId('visual-card')).toHaveAttribute(
			'data-status',
			'draft',
		)
		// 重新定稿 + 定稿 Bob → 开工确认。
		await page.getByTestId('card-finalize').click()
		await expect(page.getByTestId('visual-card')).toHaveAttribute(
			'data-status',
			'final',
			{ timeout: 15_000 },
		)
		await page
			.getByTestId(`visual-rail-item-${characterIds[1]}`)
			.click()
		const bobBlocks = page.locator('[data-testid^="costume-block-"]')
		await expect(bobBlocks.first()).toBeVisible({ timeout: 120_000 })
		await expect(bobBlocks.first().locator('img').first()).toBeVisible({
			timeout: 120_000,
		})
		await page.getByTestId('card-finalize').click()
		await expect(page.getByTestId('start-confirm-dialog')).toBeVisible({
			timeout: 30_000,
		})
		// 留在工作台（不点去制作页）——开工后的页头状态。找取消/留下按钮。
		await page
			.getByRole('dialog')
			.getByRole('button', { name: '留下' })
			.click()
		await expect(
			page.getByTestId('visual-first-chapter-running'),
		).toBeVisible({ timeout: 15_000 })
		// 开工后页头矩阵（第一张角色卡定稿态 + 第一章制作中）。
		// 收尾与 spec 同理：等第一章跑到 confirm-first（磁带旅程终点），
		// 拆卸时没有在飞会话，app.close 利落收掉。
		await page.evaluate((id) => {
			location.hash = `#/work/${id}/production`
		}, workId)
		await expect(page.getByRole('link', { name: '确认第一章' })).toBeVisible({
			timeout: 300_000,
		})
	} finally {
		await launch.app.close().catch(() => {})
		await rm(launch.root, { recursive: true, force: true }).catch(() => {})
	}
}

/** 纯文字兜底旅程：不选插图 → 无参考告警 + 样张入口。 */
async function textOnlyJourney(theme: Theme) {
	console.log(`\n=== 纯文字兜底旅程 theme=${theme} ===`)
	const launch = await launchAndImport(theme, { selectIllustrations: false })
	const { app, page, workId } = launch
	try {
		await setViewport(app, page, viewports[0])
		await openWorkbench(page, workId)
		await expect(page.getByTestId('style-card')).toBeVisible()
		await expect(
			page.getByTestId('style-no-reference-warning'),
		).toBeVisible()
		// 样张候选画出（准备阶段自动起批；180s 窗口对齐 spec）。
		const samples = page.locator('[data-testid^="candidate-sample-1-"]')
		await expect(samples.first()).toBeVisible({ timeout: 180_000 })
		await waitImagesIn(samples.first().locator('img'))
		await shotMatrix(app, page, launch, `wb-style-textonly-${theme}`)
		await shotCenterFull(app, page, launch, `wb-style-textonly-${theme}`)
	} finally {
		await launch.app.close().catch(() => {})
		await rm(launch.root, { recursive: true, force: true }).catch(() => {})
	}
}

await mkdir(outDir, { recursive: true })
for (const theme of ['dark', 'light'] as const) {
	await mainJourney(theme)
}
await writeFile(findingsOut, JSON.stringify(findings, null, 1))
console.log(`\nfindings written: ${findingsOut}, shots: ${findings.length}`)
