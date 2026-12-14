import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
	type ElectronApplication,
	expect,
	type Page,
	test,
} from '@playwright/test'
import {
	launchV8Electron,
	resizeV8Window,
	setTheme,
	shootMatrix,
	V8_VIEWPORTS,
} from './support/shoot'

/**
 * /__dev/kit 控件画廊：kit 全量原语的行为断言 + S03（无横向溢出、控件
 * 尺寸）+ S04（字体就绪、键盘操作、四语切换、AA 对比度、无内部字段）
 * + 三档×亮暗截图矩阵。
 */

let app: ElectronApplication
let page: Page
let scratchDir = ''

test.beforeAll(async () => {
	scratchDir = await mkdtemp(join(tmpdir(), 'v8-kit-'))
	const launched = await launchV8Electron(
		join(scratchDir, 'profile'),
		join(scratchDir, 'home'),
	)
	app = launched.app
	page = launched.page
	await page.evaluate(() => {
		window.location.hash = '/__dev/kit'
	})
	await expect(page.getByTestId('kit-gallery')).toBeVisible()
})

test.afterAll(async () => {
	await app?.close()
	if (scratchDir) await rm(scratchDir, { recursive: true, force: true })
})

/** 控件的实测外接矩形；wrapper testid 传 selector 取内部真实控件。 */
async function boxOf(testId: string, selector?: string) {
	const host = page.getByTestId(testId)
	const target = selector ? host.locator(selector).first() : host
	const box = await target.boundingBox()
	expect(box, `${testId} 应该有可量布局`).not.toBeNull()
	return box as { x: number; y: number; width: number; height: number }
}

test.describe.configure({ mode: 'serial' })

test('kit controls: every primitive is interactive', async () => {
	// —— 按钮 ——
	await page.getByTestId('kit-btn-primary').click()
	await expect(page.getByTestId('kit-btn-disabled')).toBeDisabled()
	await expect(page.getByTestId('kit-btn-loading')).toBeVisible()
	await page.getByTestId('kit-ib-md').click()

	// —— 分段选择 ——
	await page.getByTestId('kit-tab-active').click()
	await expect(page.getByTestId('kit-tab-active')).toHaveAttribute(
		'aria-selected',
		'true',
	)
	await expect(page.getByTestId('kit-tab-all')).toHaveAttribute(
		'aria-selected',
		'false',
	)

	// —— 流程轨：已完成阶段可回看 ——
	const rail = page.getByTestId('kit-flowrail')
	await rail.getByRole('button', { name: '插图' }).click()
	await expect(page.getByTestId('kit-flow-state')).toContainText('插图')
	// 当前步标 aria-current
	await expect(rail.locator('[aria-current="step"]')).toContainText('画风')

	// —— 步骤条：点击已走过的步骤回退 ——
	const stepper = page.getByTestId('kit-stepper')
	await stepper.getByRole('button', { name: /整理目录/ }).click()
	await expect(stepper.locator('[aria-current="step"]')).toContainText(
		'整理目录',
	)

	// —— 表单输入 ——
	const title = page.getByTestId('kit-field-title').locator('input')
	await title.fill('雾港来信 · 修订稿')
	await expect(title).toHaveValue('雾港来信 · 修订稿')

	const preset = page.getByTestId('kit-field-preset').locator('select')
	await preset.selectOption('condensed')
	await expect(preset).toHaveValue('condensed')

	const resolution = page.getByTestId('kit-field-resolution').locator('select')
	await resolution.selectOption('4k')
	await expect(resolution).toHaveValue('4k')

	const synopsis = page.getByTestId('kit-field-synopsis').locator('textarea')
	await synopsis.fill('删减旁支回忆段落，主线提前进入第二章。')
	await expect(synopsis).toHaveValue('删减旁支回忆段落，主线提前进入第二章。')

	const concurrency = page.getByTestId('kit-field-concurrency').locator('input')
	await concurrency.fill('5')
	await expect(concurrency).toHaveValue('5')
	// 越界值失焦时按 max=8 钳制
	await concurrency.fill('99')
	await concurrency.press('Tab')
	await expect(concurrency).toHaveValue('8')

	const density = page.getByTestId('kit-field-density').locator('input')
	await density.focus()
	await density.press('ArrowRight')
	await expect(density).toHaveValue('66')

	const accent = page.getByTestId('kit-field-accent').locator('input')
	await accent.evaluate((el) => {
		const input = el as HTMLInputElement
		const setter = Object.getOwnPropertyDescriptor(
			HTMLInputElement.prototype,
			'value',
		)?.set
		setter?.call(input, '#a94432')
		input.dispatchEvent(new Event('input', { bubbles: true }))
	})
	await expect(accent).toHaveValue('#a94432')

	const autoplay = page.getByTestId('kit-toggle-autoplay')
	await expect(autoplay).toHaveAttribute('aria-checked', 'true')
	await autoplay.click()
	await expect(autoplay).toHaveAttribute('aria-checked', 'false')

	const checks = page.getByTestId('kit-field-checks')
	const fidelity = checks.getByRole('checkbox', { name: '忠实度检查' })
	await expect(fidelity).toBeChecked()
	await fidelity.click()
	await expect(fidelity).not.toBeChecked()
	const review = checks.getByRole('checkbox', { name: '文风审稿' })
	await review.click()
	await expect(review).toBeChecked()

	const proofread = page.getByTestId('kit-field-proofread')
	await proofread.getByRole('radio', { name: '摘要浏览' }).click()
	await expect(proofread.getByRole('radio', { name: '摘要浏览' })).toBeChecked()

	const secret = page.getByTestId('kit-field-secret').locator('input')
	await secret.fill('sk-demo-0001')
	await expect(secret).toHaveValue('sk-demo-0001')

	// —— 文件拖入（走隐藏 input[type=file] 的真实选择路径） ——
	const fileInput = page.getByTestId('kit-filedrop').locator('input[type=file]')
	await fileInput.setInputFiles([
		{
			name: '第一卷.txt',
			mimeType: 'text/plain',
			buffer: Buffer.from('第一章'),
		},
		{
			name: '第二卷.txt',
			mimeType: 'text/plain',
			buffer: Buffer.from('第二章'),
		},
	])
	await expect(page.getByTestId('kit-files-state')).toContainText('2')
	await expect(page.getByTestId('kit-files-state')).toContainText('第一卷.txt')

	// —— 跟随全局 / 本作自定（SegmentedTabs，跟随页签名带全局值） ——
	const pace = page.getByTestId('kit-follow-global')
	await pace.getByRole('tab', { name: '本作自定' }).click()
	await expect(pace.locator('select')).toBeVisible()
	await pace.locator('select').selectOption('rush')
	await pace.getByRole('tab', { name: /跟随全局/ }).click()
	await expect(pace.locator('select')).toHaveCount(0)
	// —— Collapse（根节点 aria-hidden/data-open 在 Collapse 容器上，p 是它的孙子） ——
	const collapse = page.getByTestId('kit-collapse-body').locator('xpath=../..')
	await expect(collapse).toHaveAttribute('aria-hidden', 'true')
	await page.getByTestId('kit-collapse-toggle').click()
	await expect(collapse).toHaveAttribute('aria-hidden', 'false')
	await page.getByTestId('kit-collapse-toggle').click()
	await expect(collapse).toHaveAttribute('aria-hidden', 'true')

	// —— ListRow：actions 槽位靠 opacity 显现，量 opacity 而非可见性 ——
	const row = page.getByTestId('kit-row-1')
	// opacity 挂在 .actions 容器上，action 钮是其直接子元素
	const rowActions = row.getByTestId('kit-row-action-1').locator('xpath=..')
	await expect(rowActions).toHaveCSS('opacity', '0')
	await row.hover()
	await expect(rowActions).toHaveCSS('opacity', '1')
	await page.getByTestId('kit-row-2').click()

	// —— Chip ——
	const chips = page.getByTestId('kit-chips')
	const scene = chips.getByRole('button', { name: '场景' })
	await scene.click()
	await expect(scene).toHaveAttribute('aria-pressed', 'true')

	// —— Dropdown ——
	await page.getByTestId('kit-dropdown').click()
	await page.getByTestId('kit-dd-copy').click()
	await expect(page.getByTestId('kit-action-state')).toContainText('复制预设')

	// —— 内容原语存在性 ——
	await expect(page.getByTestId('kit-status-words')).toContainText('已完成')
	await expect(page.getByTestId('kit-status-tags')).toContainText('渲染失败')
	await expect(
		page.getByTestId('kit-progress').getByRole('progressbar'),
	).toHaveCount(3)
	await expect(page.getByTestId('kit-empty')).toContainText('暂无通知')
	await expect(page.getByTestId('kit-spinner')).toBeVisible()
})

test('kit S03: no horizontal overflow & control metrics at 3 viewports', async () => {
	for (const viewport of V8_VIEWPORTS) {
		await resizeV8Window(app, page, viewport.width, viewport.height)
		await page.waitForTimeout(120)

		// 无横向溢出：文档层与内部滚动容器都不得超过视口
		const docOverflow = await page.evaluate(
			() => document.documentElement.scrollWidth > window.innerWidth,
		)
		expect(docOverflow, `${viewport.label} 文档层横向溢出`).toBe(false)
		const scrollOverflow = await page
			.locator('[data-scroll-viewport]')
			.first()
			.evaluate((el) => el.scrollWidth > el.clientWidth)
		expect(scrollOverflow, `${viewport.label} 滚动容器横向溢出`).toBe(false)

		// 控件尺寸（每档视口都复核，尺寸不得随窗口变化）
		expect((await boxOf('kit-btn-primary')).height).toBe(36)
		expect((await boxOf('kit-btn-sm')).height).toBe(30)
		expect((await boxOf('kit-ib-md')).height).toBe(32)
		expect((await boxOf('kit-ib-md')).width).toBe(32)
		expect((await boxOf('kit-ib-header')).height).toBe(36)
		expect((await boxOf('kit-ib-header')).width).toBe(36)
		expect((await boxOf('kit-tabs-demo', '[role="tablist"]')).height).toBe(36)

		// Card 自带 24px 内边距
		const cardPadding = await page
			.getByTestId('kit-card')
			.evaluate((el) => Number.parseFloat(getComputedStyle(el).paddingLeft))
		expect(cardPadding).toBe(24)

		// ListRow ≥ 52
		expect((await boxOf('kit-row-1')).height).toBeGreaterThanOrEqual(52)

		// KvRow ≥ 44，label 列 88（wrapper 的唯一子元素即行根）
		const kv = page
			.getByTestId('kit-kvrow-specimen')
			.locator(':scope > *')
			.first()
		const kvBox = await kv.boundingBox()
		expect(kvBox?.height).toBeGreaterThanOrEqual(44)
		const labelWidth = await kv.evaluate(
			(el) => el.firstElementChild?.getBoundingClientRect().width ?? 0,
		)
		expect(labelWidth).toBe(88)

		// ExpandableSearch：快捷键展开后宽 240，Escape 还原图标钮
		await page.keyboard.press('Control+k')
		const searchInput = page.getByTestId('kit-search-input')
		await expect(searchInput).toBeVisible()
		const searchWidth = await searchInput.evaluate(
			(el) => el.parentElement?.getBoundingClientRect().width ?? 0,
		)
		expect(searchWidth, `${viewport.label} 搜索展开宽度`).toBe(240)
		await page.keyboard.press('Escape')
		await expect(page.getByTestId('kit-search')).toBeFocused()
	}
})

test('kit S04: fonts, keyboard, 4-language switch, AA contrast, copy hygiene', async () => {
	await resizeV8Window(app, page, 1440, 900)

	// 字体就绪
	const fontStatus = await page.evaluate(() => document.fonts.status)
	expect(fontStatus).toBe('loaded')

	// 键盘 Tab 焦点可见：可聚焦元素应出现焦点环（描边或阴影）
	let focusVisible = false
	for (let i = 0; i < 8 && !focusVisible; i++) {
		await page.keyboard.press('Tab')
		focusVisible = await page.evaluate(() => {
			const el = document.activeElement as HTMLElement | null
			if (!el || el === document.body) return false
			const cs = getComputedStyle(el)
			return (
				(cs.outlineStyle !== 'none' &&
					Number.parseFloat(cs.outlineWidth) > 0) ||
				cs.boxShadow !== 'none'
			)
		})
	}
	expect(focusVisible, '键盘焦点环不可见').toBe(true)

	// 真实图片就绪：品牌标完成加载且拿到自然尺寸
	const brandImg = page.getByTestId('kit-brand-img')
	await expect(brandImg).toBeVisible()
	const brandReady = await brandImg.evaluate((el) => ({
		complete: (el as HTMLImageElement).complete,
		naturalWidth: (el as HTMLImageElement).naturalWidth,
	}))
	expect(brandReady.complete).toBe(true)
	expect(brandReady.naturalWidth).toBeGreaterThan(0)

	// Ctrl+F 同样能开搜索；Escape 关闭并还原触发钮
	await page.keyboard.press('Control+f')
	await expect(page.getByTestId('kit-search-input')).toBeVisible()
	await page.keyboard.press('Escape')
	await expect(page.getByTestId('kit-search')).toBeFocused()

	// 四语即时切换：画廊文案、<html lang> 与 kit 原语的真实 i18n 翻译同步更新
	const langChecks = {
		'zh-CN': {
			title: '控件画廊',
			follow: '跟随全局',
			custom: '本作自定',
			search: '搜索',
			close: '关闭搜索',
			published: '已发布',
			producing: '制作中',
			stage: '插图',
			currentStage: '画风',
		},
		'zh-TW': {
			title: '控制項畫廊',
			follow: '跟隨全局',
			custom: '本作自定',
			search: '搜尋',
			close: '關閉搜尋',
			published: '已發布',
			producing: '製作中',
			stage: '插圖',
			currentStage: '畫風',
		},
		en: {
			title: 'Kit Gallery',
			follow: 'Follow global',
			custom: 'Custom for this work',
			search: 'Search',
			close: 'Close search',
			published: 'Published',
			producing: 'Producing',
			stage: 'Illustrations',
			currentStage: 'Style',
		},
		ja: {
			title: 'キットギャラリー',
			follow: 'グローバルに従う',
			custom: 'この作品でカスタム',
			search: '検索',
			close: '検索を閉じる',
			published: '公開済み',
			producing: '制作中',
			stage: '挿絵',
			currentStage: '画風',
		},
	} as const
	for (const [lang, expected] of Object.entries(langChecks)) {
		await page.getByTestId(`kit-lang-${lang}`).click()
		await expect(page.getByTestId('kit-title')).toHaveText(expected.title)
		expect(await page.evaluate(() => document.documentElement.lang)).toBe(lang)

		// kit 原语走真实 i18n：跟随全局分段、搜索钮、章节状态、流程轨
		const pace = page.getByTestId('kit-follow-global')
		await expect(pace.getByRole('tab', { name: expected.follow })).toBeVisible()
		await expect(pace.getByRole('tab', { name: expected.custom })).toBeVisible()
		const searchTrigger = page.getByTestId('kit-search')
		await expect(searchTrigger).toHaveAttribute('aria-label', expected.search)
		await expect(page.getByTestId('kit-row-1')).toContainText(
			expected.published,
		)
		await expect(page.getByTestId('kit-row-2')).toContainText(
			expected.producing,
		)
		const rail = page.getByTestId('kit-flowrail')
		await expect(rail).toContainText(expected.stage)
		await expect(rail.locator('[aria-current="step"]')).toContainText(
			expected.currentStage,
		)

		// 展开态关闭钮同样来自 kit 翻译；Escape 关闭后焦点回到触发钮
		await searchTrigger.click()
		await expect(page.getByTestId('kit-search-close')).toHaveAttribute(
			'aria-label',
			expected.close,
		)
		await page.keyboard.press('Escape')
		await expect(searchTrigger).toBeFocused()
	}
	// 截图矩阵按简体中文基线拍摄
	await page.getByTestId('kit-lang-zh-CN').click()
	await expect(page.getByTestId('kit-title')).toHaveText('控件画廊')
	for (const theme of ['light', 'dark'] as const) {
		await setTheme(page, theme)
		const ratio = await page.evaluate(() => {
			const note = document.querySelector<HTMLElement>(
				'[data-testid="kit-sunken-note"]',
			)
			const panel = note?.parentElement
			if (!note || !panel || !document.createElement('canvas').getContext('2d'))
				return 0
			const ctx = document.createElement('canvas').getContext('2d')
			if (!ctx) return 0
			const toSrgb = (css: string): [number, number, number] => {
				ctx.fillStyle = '#000000'
				ctx.fillStyle = css
				const normalized = ctx.fillStyle
				const hex = normalized.match(
					/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i,
				)
				if (hex) {
					return [
						Number.parseInt(hex[1] ?? '0', 16) / 255,
						Number.parseInt(hex[2] ?? '0', 16) / 255,
						Number.parseInt(hex[3] ?? '0', 16) / 255,
					]
				}
				const parts = normalized
					.match(/rgba?\(([^)]+)\)/)?.[1]
					?.split(',')
					.map((v) => Number.parseFloat(v) / 255)
				return [parts?.[0] ?? 0, parts?.[1] ?? 0, parts?.[2] ?? 0]
			}
			const lum = ([r, g, b]: [number, number, number]) => {
				const lin = (v: number) =>
					v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
				return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
			}
			const fg = lum(toSrgb(getComputedStyle(note).color))
			const bg = lum(toSrgb(getComputedStyle(panel).backgroundColor))
			const [hi, lo] = fg > bg ? [fg, bg] : [bg, fg]
			return (hi + 0.05) / (lo + 0.05)
		})
		expect(ratio, `${theme} 主题下沉表面小字对比度`).toBeGreaterThanOrEqual(4.5)
	}
	await setTheme(page, 'light')
	const text = await page.getByTestId('kit-gallery').textContent()
	expect(text).toBeTruthy()
	for (const ch of ['{', '}', '[', ']', '"']) {
		expect(text).not.toContain(ch)
	}
	expect(text).not.toMatch(/\b(workId|chapterId|errorCode|failedAttemptId)\b/)
	expect(text).not.toMatch(/\bERR_[A-Z_]+\b/)
	expect(text).not.toMatch(/\b(undefined|NaN)\b/)
	expect(text).not.toMatch(/\b[a-z]+[A-Z][a-zA-Z]+\b/)
})

test('kit screenshot matrix (3 viewports × 2 themes)', async () => {
	const viewport = page.locator('[data-scroll-viewport]').first()
	await viewport.evaluate((el) => {
		el.scrollTop = 0
	})
	await shootMatrix(app, page, 'kit')
	await page
		.getByTestId('kit-sec-content')
		.evaluate((el) => el.scrollIntoView({ block: 'start' }))
	await shootMatrix(app, page, 'kit-content')
})

/* ---------- kit/layout + kit/media(Task 06:标准页 / 三列工作台 / 舞台 / 媒体原语) ---------- */

const TILE_FRAME_CHECKS = [
	{ testId: 'kit-tile-expression', width: 120, height: 120 },
	{ testId: 'kit-tile-portrait', width: 180, height: 240 },
	{ testId: 'kit-tile-scene', width: 240, height: 135 },
	{ testId: 'kit-tile-look', width: 90, height: 120 },
	{ testId: 'kit-tile-style', width: 120, height: 90 },
	{ testId: 'kit-tile-redraw', width: 160, height: 120 },
] as const

/** 文档根与指定 ScrollArea 视口都不允许横向溢出。 */
async function expectNoHorizontalOverflow(scrollTestId: string) {
	const { doc, vp } = await page.evaluate((testId) => {
		const el = document.documentElement
		const vpEl = document.querySelector<HTMLElement>(
			`[data-testid="${testId}"]`,
		)
		return {
			doc: el.scrollWidth - el.clientWidth,
			vp: vpEl ? vpEl.scrollWidth - vpEl.clientWidth : null,
		}
	}, scrollTestId)
	expect(doc).toBeLessThanOrEqual(0)
	if (vp !== null) {
		expect(vp).toBeLessThanOrEqual(0)
	}
}

/** TileGrid 第一行实际列数 = 排在一行的图格框数量。 */
async function gridColumns(gridTestId: string): Promise<number> {
	const boxes = await page
		.getByTestId(gridTestId)
		.locator('[data-tile-frame]')
		.evaluateAll((els) =>
			els.map((el) => {
				const r = el.getBoundingClientRect()
				return { y: Math.round(r.top) }
			}),
		)
	const firstRowY = boxes[0]?.y
	return boxes.filter((b) => b.y === firstRowY).length
}

test('kit T1 standard: page metrics, backlink & fixed tile frames', async () => {
	for (const vp of V8_VIEWPORTS) {
		await resizeV8Window(app, page, vp.width, vp.height)
		await page.getByTestId('kit-view-standard').click()

		// 标准页:标题区限宽 1280、居中、无横向溢出
		const header = await boxOf('kit-t1-page', 'header')
		expect(header.width).toBeLessThanOrEqual(1280)
		expect(Math.round(header.width)).toBe(Math.min(1280, vp.width))
		await expectNoHorizontalOverflow('kit-t1-scroll')
		// 标准页左右边距: 视口 ≥ 1400 时页头与正文区均为 48px
		if (vp.width >= 1400) {
			const headerEl = page.getByTestId('kit-t1-page').locator('header')
			const contentEl = page
				.getByTestId('kit-t1-scroll')
				.locator(':scope > div')
				.first()
			await expect(headerEl).toHaveCSS('padding-left', '48px')
			await expect(headerEl).toHaveCSS('padding-right', '48px')
			await expect(contentEl).toHaveCSS('padding-left', '48px')
			await expect(contentEl).toHaveCSS('padding-right', '48px')
		}

		// 标题 32px / 700;BackLink 13px
		const h1 = page.getByTestId('kit-t1-page').locator('h1')
		await expect(h1).toHaveCSS('font-size', '32px')
		await expect(h1).toHaveCSS('font-weight', '700')
		const back = page.getByTestId('kit-t1-backlink')
		await expect(back).toHaveCSS('font-size', '13px')

		// 图格尺寸不随窗口变化
		for (const t of TILE_FRAME_CHECKS) {
			const box = await boxOf(t.testId, '[data-tile-frame]')
			expect(Math.round(box.width)).toBe(t.width)
			expect(Math.round(box.height)).toBe(t.height)
		}
		const strip = await boxOf('kit-tile-strip', '[data-tile-frame]')
		expect(Math.round(strip.height)).toBe(64)
		const cover = await boxOf('kit-tile-cover', '[data-tile-frame]')
		expect(Math.round(cover.width)).toBe(32)
		const coverNotice = await boxOf(
			'kit-tile-cover-notice',
			'[data-tile-frame]',
		)
		expect(Math.round(coverNotice.width)).toBe(28)
		const avatar = await boxOf('kit-tile-avatar', '[data-tile-frame]')
		expect(Math.round(avatar.width)).toBe(32)
		expect(Math.round(avatar.height)).toBe(32)
		const avatarSm = await boxOf('kit-tile-avatar-sm', '[data-tile-frame]')
		expect(Math.round(avatarSm.width)).toBe(24)
		expect(Math.round(avatarSm.height)).toBe(24)
	}

	// BackLink 交互:点击后状态行切换
	const state = page.getByTestId('kit-t1-back-state')
	const idle = await state.textContent()
	await page.getByTestId('kit-t1-backlink').click()
	await expect(state).not.toHaveText(idle ?? '')

	// 可选中图格:点击切换选中态
	const selState = page.getByTestId('kit-tile-selected-state')
	const selIdle = await selState.textContent()
	await page.getByTestId('kit-tile-selectable').click()
	await expect(selState).not.toHaveText(selIdle ?? '')
})

test('kit T2 workbench: chrome metrics, scroll isolation & breakpoints', async () => {
	for (const vp of V8_VIEWPORTS) {
		await resizeV8Window(app, page, vp.width, vp.height)
		await page.getByTestId('kit-view-workbench').click()
		await page.getByTestId('kit-t2-tab-workbench').click()

		// 文档根不滚动:只滚内容列
		const docOverflow = await page.evaluate(
			() => document.documentElement.scrollHeight - window.innerHeight,
		)
		expect(docOverflow).toBeLessThanOrEqual(0)

		// 1600 断点:右侧栏与收起草签条
		const right1600 = page.getByTestId('kit-pane-right-1600')
		const collapsed = page.getByTestId('kit-collapsed-aside-1600')
		if (vp.width >= 1600) {
			await expect(right1600).toBeVisible()
			await expect(collapsed).toBeHidden()
		} else {
			await expect(right1600).toBeHidden()
			await expect(collapsed).toBeVisible()
		}
		// 1920 档核验各列宽变体、ReadingColumn 820px 及宽度 token 解析
		if (vp.width === 1920) {
			const leftPane = page.getByTestId('kit-pane-left')
			const mainPane = page.getByTestId('kit-pane-main')
			await expect(leftPane).toHaveAttribute('data-pane-width', '240')
			expect(
				Math.abs((await boxOf('kit-pane-left')).width - 240),
			).toBeLessThanOrEqual(2)
			await expect(right1600).toHaveAttribute('data-pane-width', '300')
			expect(
				Math.abs((await boxOf('kit-pane-right-1600')).width - 300),
			).toBeLessThanOrEqual(2)
			await expect(mainPane).toHaveAttribute('data-pane-width', 'main')

			const reading820 = page.getByTestId('kit-reading-820')
			await expect(reading820).toHaveAttribute('data-reading-width', '820')
			await expect(reading820).toHaveCSS('max-width', '820px')
			const readingBox = await boxOf('kit-reading-820')
			expect(readingBox.width).toBeLessThanOrEqual(820)
			expect(Math.abs(readingBox.width - 820)).toBeLessThanOrEqual(2)

			const resolvedTokens = await page.evaluate(() => {
				const cs = getComputedStyle(document.documentElement)
				const names = [
					'--pane-w-240',
					'--pane-w-260',
					'--pane-w-280',
					'--pane-w-300',
					'--pane-w-320',
					'--pane-w-340',
					'--pane-w-420',
					'--reading-w-720',
					'--reading-w-760',
					'--reading-w-820',
					'--reading-w-880',
					'--board-w',
				] as const
				return Object.fromEntries(
					names.map((name) => [name, cs.getPropertyValue(name).trim()]),
				)
			})
			expect(resolvedTokens).toEqual({
				'--pane-w-240': '240px',
				'--pane-w-260': '260px',
				'--pane-w-280': '280px',
				'--pane-w-300': '300px',
				'--pane-w-320': '320px',
				'--pane-w-340': '340px',
				'--pane-w-420': '420px',
				'--reading-w-720': '720px',
				'--reading-w-760': '760px',
				'--reading-w-820': '820px',
				'--reading-w-880': '880px',
				'--board-w': '1120px',
			})
		}

		// 素材出错一屏页:1440 断点
		await page.getByTestId('kit-t2-tab-errorfit').click()
		const right1440 = page.getByTestId('kit-pane-right-1440')
		if (vp.width >= 1440) {
			await expect(right1440).toBeVisible()
			await expect(right1440).toHaveAttribute('data-pane-width', '260')
			expect(
				Math.abs((await boxOf('kit-pane-right-1440')).width - 260),
			).toBeLessThanOrEqual(2)
		} else {
			await expect(right1440).toBeHidden()
		}
		await page.getByTestId('kit-t2-tab-workbench').click()
	}

	// 1440×900 细节度量
	await resizeV8Window(app, page, 1440, 900)
	await page.getByTestId('kit-view-workbench').click()
	await page.getByTestId('kit-t2-tab-workbench').click()

	const header = await boxOf('kit-t2-header')
	expect(Math.round(header.height)).toBe(64)
	const h1 = page.getByTestId('kit-t2-header').locator('h1')
	await expect(h1).toHaveCSS('font-size', '20px')
	await expect(h1).toHaveCSS('font-weight', '700')

	const panel = page.getByTestId('kit-t2-panel')
	await expect(panel).toHaveCSS('border-top-left-radius', '20px')
	const panelBox = await panel.boundingBox()
	expect(panelBox).not.toBeNull()
	if (panelBox) {
		const bottomGap = await page.evaluate(() => window.innerHeight)
		expect(Math.round(bottomGap - (panelBox.y + panelBox.height))).toBe(12)
	}

	// 相邻 Pane 之间为 1px 发丝竖线
	await expect(page.getByTestId('kit-pane-main')).toHaveCSS(
		'border-left-width',
		'1px',
	)

	// 滚轮隔离:只滚内容列、滚轮不串区(含底部熔断)
	const leftVp = page.getByTestId('kit-pane-left-vp')
	const mainVp = page.getByTestId('kit-pane-main-vp')
	const leftBox = await leftVp.boundingBox()
	const mainBox = await mainVp.boundingBox()
	expect(leftBox && mainBox).toBeTruthy()
	if (!leftBox || !mainBox) {
		return
	}
	const leftVpTop0 = await leftVp.evaluate((el) => el.scrollTop)
	expect(leftVpTop0).toBe(0)

	await page.mouse.move(leftBox.x + leftBox.width / 2, leftBox.y + 150)
	await page.mouse.wheel(0, 500)
	await expect
		.poll(() => leftVp.evaluate((el) => el.scrollTop))
		.toBeGreaterThan(0)
	expect(await mainVp.evaluate((el) => el.scrollTop)).toBe(0)
	expect(await page.evaluate(() => document.documentElement.scrollTop)).toBe(0)
	await expect(leftVp).toHaveAttribute('data-fade-top', 'true')
	// OverlayScrollbar: 滚动时轨道与滑块激活，拖拽滑块可改变 scrollTop
	const leftTrack = page
		.getByTestId('kit-pane-left')
		.locator('[data-overlay-scrollbar]')
	const leftThumb = leftTrack.locator('[data-overlay-thumb]')
	await expect(leftTrack).toHaveCount(1)
	await expect(leftThumb).toHaveCount(1)
	await expect(leftTrack).toHaveAttribute('data-active', 'true')
	await expect(leftTrack).toHaveCSS('opacity', '1')
	const thumbBox = await leftThumb.boundingBox()
	expect(thumbBox).not.toBeNull()
	expect(thumbBox?.height ?? 0).toBeGreaterThan(0)
	if (thumbBox) {
		const { beforeTop, maxScroll } = await leftVp.evaluate((el) => ({
			beforeTop: el.scrollTop,
			maxScroll: Math.max(0, el.scrollHeight - el.clientHeight),
		}))
		const dragDelta = beforeTop < maxScroll / 2 ? 60 : -60
		const thumbX = thumbBox.x + thumbBox.width / 2
		const thumbY = thumbBox.y + thumbBox.height / 2
		await page.mouse.move(thumbX, thumbY)
		await page.mouse.down()
		await expect(leftTrack).toHaveAttribute('data-dragging', 'true')
		await page.mouse.move(thumbX, thumbY + dragDelta, { steps: 6 })
		await page.mouse.up()
		await expect(leftTrack).toHaveAttribute('data-dragging', 'false')
		const afterTop = await leftVp.evaluate((el) => el.scrollTop)
		if (dragDelta > 0) {
			expect(afterTop).toBeGreaterThan(beforeTop)
		} else {
			expect(afterTop).toBeLessThan(beforeTop)
		}
	}

	// 滚到左列底部后继续滚轮:滚轮不串到主列
	await leftVp.evaluate((el) => {
		el.scrollTop = el.scrollHeight
	})
	await page.mouse.wheel(0, 600)
	await page.evaluate(() => {
		const { promise, resolve } = Promise.withResolvers<void>()
		requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
		return promise
	})
	expect(await mainVp.evaluate((el) => el.scrollTop)).toBe(0)

	// 主列独立滚动,左列不受牵连
	const leftAfter = await leftVp.evaluate((el) => el.scrollTop)
	await page.mouse.move(mainBox.x + mainBox.width / 2, mainBox.y + 300)
	await page.mouse.wheel(0, 400)
	await expect
		.poll(() => mainVp.evaluate((el) => el.scrollTop))
		.toBeGreaterThan(0)
	expect(await leftVp.evaluate((el) => el.scrollTop)).toBe(leftAfter)
})

test('kit T2 error-fit: one-screen asset error layout at 1440', async () => {
	await resizeV8Window(app, page, 1440, 900)
	await page.getByTestId('kit-view-workbench').click()
	await page.getByTestId('kit-t2-tab-errorfit').click()

	// 一屏放得下:文档根不滚,主列无纵向溢出
	const paneMain = page.getByTestId('kit-pane-error-main')
	const paneBox = await paneMain.boundingBox()
	expect(paneBox).not.toBeNull()
	expect(
		await page.evaluate(
			() => document.documentElement.scrollHeight - window.innerHeight,
		),
	).toBeLessThanOrEqual(0)

	// 剩余空间主图:高度 ≤ 100vh - 360,且整图落在主列裁剪盒内
	const img = await boxOf('kit-zoom-remaining', '[data-zoom-img]')
	expect(img.height).toBeLessThanOrEqual(900 - 360)
	expect(img.y + img.height).toBeLessThanOrEqual(900)
	if (paneBox) {
		expect(img.y + img.height).toBeLessThanOrEqual(
			Math.ceil(paneBox.y + paneBox.height),
		)
	}
})

test('kit T3 stage shell: contained preview & fullscreen overlay', async () => {
	await resizeV8Window(app, page, 1440, 900)
	await page.getByTestId('kit-view-workbench').click()
	await page.getByTestId('kit-t2-tab-stage').click()

	const contained = page.getByTestId('kit-stage-contained')
	await expect(contained).toBeVisible()
	await expect(contained).toHaveCSS('position', 'relative')

	await page.getByTestId('kit-stage-open').click()
	const full = page.getByTestId('kit-stage-fullscreen')
	await expect(full).toBeVisible()
	await expect(full).toHaveCSS('position', 'fixed')
	const box = await full.boundingBox()
	expect(box).not.toBeNull()
	if (box) {
		expect(box.x).toBe(0)
		expect(box.y).toBe(0)
		expect(Math.round(box.width)).toBe(1440)
		expect(Math.round(box.height)).toBe(900)
	}

	// Esc 关闭后重新打开,再用关闭按钮退出
	await page.keyboard.press('Escape')
	await expect(full).toBeHidden()
	await page.getByTestId('kit-stage-open').click()
	await expect(full).toBeVisible()
	await page.getByTestId('kit-stage-close').click()
	await expect(full).toBeHidden()
})

test('kit media: tile actions, zoom caps & lightbox, avatars & covers', async () => {
	await resizeV8Window(app, page, 1440, 900)
	await page.getByTestId('kit-view-standard').click()

	// TileActions:默认隐藏、悬停与键盘聚焦时浮现
	const actions = page.getByTestId('kit-tile-actions-demo')
	await expect(actions).toHaveCSS('opacity', '0')
	const tile = page.getByTestId('kit-tile-expression')
	const tileBox = await tile.boundingBox()
	expect(tileBox).not.toBeNull()
	if (tileBox) {
		await page.mouse.move(
			tileBox.x + tileBox.width / 2,
			tileBox.y + tileBox.height / 2,
		)
	}
	await expect(actions).toHaveCSS('opacity', '1')
	await page.mouse.move(5, 5)
	await expect(actions).toHaveCSS('opacity', '0')
	await page.getByTestId('kit-tile-action-replace').focus()
	await expect(actions).toHaveCSS('opacity', '1')
	const actionState = page.getByTestId('kit-tile-action-state')
	const actionIdle = await actionState.textContent()
	await page.getByTestId('kit-tile-action-replace').click()
	await expect(actionState).not.toHaveText(actionIdle ?? '')

	// ZoomImage:contain 适配 + 各 cap 高度上限
	for (const t of [
		{ testId: 'kit-zoom-default', max: Math.min(420, 0.45 * 900) },
		{ testId: 'kit-zoom-location', max: Math.min(360, 0.4 * 900) },
	]) {
		const img = await boxOf(t.testId, '[data-zoom-img]')
		expect(img.height).toBeLessThanOrEqual(t.max)
		await expect(
			page.getByTestId(t.testId).locator('[data-zoom-img]'),
		).toHaveCSS('object-fit', 'contain')
	}

	// zoomable 点击放大:灯箱打开、Esc 关闭
	await page.getByTestId('kit-zoom-default').locator('button').click()
	const dialog = page.getByRole('dialog')
	await expect(dialog).toBeVisible()
	await page.keyboard.press('Escape')
	await expect(dialog).toBeHidden()

	// 全部 J 组职能头像:图片已加载、正圆裁剪
	for (const role of [
		'producer',
		'archivist',
		'writer',
		'reviewer',
		'director',
		'painter',
		'art_supervisor',
	]) {
		const avatar = page.getByTestId(`kit-role-avatar-${role}`)
		const img = avatar.locator('img')
		await expect(img).toHaveJSProperty('complete', true)
		expect(
			await img.evaluate((el) => (el as HTMLImageElement).naturalWidth),
		).toBeGreaterThan(0)
		const box = await img.boundingBox()
		expect(box).not.toBeNull()
		if (box) {
			const radius = await img.evaluate((el) =>
				Number.parseFloat(getComputedStyle(el).borderTopLeftRadius),
			)
			expect(radius).toBeGreaterThanOrEqual(box.width / 2)
		}
	}

	// 作品封面:sm 与 notice 固定尺寸、fill 填充卡片
	const smImg = page.getByTestId('kit-workcover-sm')
	const smBox = await smImg.locator('xpath=..').boundingBox()
	expect(smBox && Math.round(smBox.width)).toBe(32)
	const noticeImg = page.getByTestId('kit-workcover-notice')
	const noticeBox = await noticeImg.locator('xpath=..').boundingBox()
	expect(noticeBox && Math.round(noticeBox.width)).toBe(28)
	const fillBox = await page.getByTestId('kit-workcover-fill').boundingBox()
	expect(fillBox).not.toBeNull()
	if (fillBox) {
		expect(Math.round(fillBox.width)).toBe(180)
		expect(Math.round(fillBox.height)).toBe(240)
	}
})

test('kit media grid: columns grow with viewport, frames stay fixed', async () => {
	let cols1280 = 0
	let cols1440 = 0
	let cols1920 = 0
	for (const vp of V8_VIEWPORTS) {
		await resizeV8Window(app, page, vp.width, vp.height)
		await page.getByTestId('kit-view-workbench').click()
		const expr = await gridColumns('kit-pane-grid-expr')
		const scene = await gridColumns('kit-pane-grid-scene')
		// 列数随窗口变宽不减少;同档下两格网列数关系成立
		if (vp.width === 1280) {
			cols1280 = expr
			expect(scene).toBeLessThanOrEqual(expr)
		} else if (vp.width === 1440) {
			cols1440 = expr
		} else {
			cols1920 = expr
		}
		// 图格尺寸恒定
		const frame = await boxOf('kit-pane-scene-harbor', '[data-tile-frame]')
		expect(Math.round(frame.width)).toBe(240)
		expect(Math.round(frame.height)).toBe(135)
	}
	expect(cols1440).toBeGreaterThan(cols1280)
	expect(cols1920).toBeGreaterThan(cols1440)
})

test('kit view matrices (standard / workbench / error-fit)', async () => {
	await page.getByTestId('kit-view-standard').click()
	await page.getByTestId('kit-t1-scroll').evaluate((el) => {
		el.scrollTop = 0
	})
	await shootMatrix(app, page, 'kit-standard')

	await page.getByTestId('kit-view-workbench').click()
	await page.getByTestId('kit-t2-tab-workbench').click()
	for (const vp of ['kit-pane-left-vp', 'kit-pane-main-vp']) {
		await page.getByTestId(vp).evaluate((el) => {
			el.scrollTop = 0
		})
	}
	await shootMatrix(app, page, 'kit-workbench')

	await page.getByTestId('kit-t2-tab-errorfit').click()
	await shootMatrix(app, page, 'kit-error-fit')

	await page.getByTestId('kit-view-controls').click()
})

/* ---------- kit/data + kit/feedback + kit/compare + kit/chat (Task 07 组合原语) ---------- */

/** 采样任意 CSS 颜色（含 oklch）到 0..255 sRGB + alpha，并读 backdropFilter。 */
async function readSurfacePaint(testId: string) {
	return page.getByTestId(testId).evaluate((el) => {
		const cs = getComputedStyle(el)
		const canvas = document.createElement('canvas')
		canvas.width = 1
		canvas.height = 1
		const ctx = canvas.getContext('2d')
		if (!ctx) {
			return {
				bg: cs.backgroundColor,
				alpha: 0,
				backdropFilter: cs.backdropFilter,
				radius: cs.borderTopLeftRadius,
			}
		}
		ctx.clearRect(0, 0, 1, 1)
		ctx.fillStyle = cs.backgroundColor
		ctx.fillRect(0, 0, 1, 1)
		const [, , , a] = ctx.getImageData(0, 0, 1, 1).data
		return {
			bg: cs.backgroundColor,
			alpha: a / 255,
			backdropFilter: cs.backdropFilter,
			radius: cs.borderTopLeftRadius,
		}
	})
}

test('kit data & feedback: directory, 500-chapter virtualization, sortable, citation & overlays', async () => {
	await resizeV8Window(app, page, 1440, 900)
	await page.getByTestId('kit-view-data').click()
	await expect(page.getByTestId('kit-data-page')).toBeVisible()
	await expectNoHorizontalOverflow('kit-data-main-vp')

	// VolumeList：切换激活卷并展开嵌套作品
	const volList = page.getByTestId('kit-volume-list')
	await expect(volList).toBeVisible()
	const vol2Btn = volList.getByRole('button', { name: /第二卷/ })
	await vol2Btn.click()
	await expect(vol2Btn).toHaveAttribute('aria-current', 'true')
	await expect(volList).toContainText('分场初稿')

	// NeedGrid：3 张「需要你」卡片可交互
	const needGrid = page.getByTestId('kit-need-grid')
	await expect(needGrid).toBeVisible()
	await needGrid.getByText('确认林雾灯塔回眸候选图').click()
	await expect(page.getByTestId('kit-need-state')).toContainText(
		'确认林雾灯塔回眸候选图',
	)

	// ChapterNav：点选第 02 章展开其场次；批量勾选弹出 batch SelectionToolbar 并可清空
	const nav = page.getByTestId('kit-chapter-nav')
	// 唯一卷章场目录原语校验: kit/data 仅导出 ChapterNav 一个章目录组件，普通与 500 章视图均经其渲染
	const dataIndexSrc = await readFile(
		new URL('../../packages/ui/src/kit/data/index.ts', import.meta.url),
		'utf8',
	)
	const runtimeExports = Array.from(
		dataIndexSrc.matchAll(/export\s*\{([^}]+)\}/g),
	)
		.flatMap((m) => (m[1] ?? '').split(','))
		.map((s) => s.trim())
		.filter((s) => s.length > 0 && !s.startsWith('type '))
	expect(runtimeExports).toContain('ChapterNav')
	const chapterDirExports = runtimeExports.filter((name) =>
		/Chapter|Directory|Toc|SceneNav|Outline/i.test(name),
	)
	expect(chapterDirExports).toEqual(['ChapterNav'])
	await expect(nav.locator('[data-virtualized="false"]')).toHaveAttribute(
		'data-total-chapters',
		'5',
	)
	await nav
		.locator('[data-chapter-id="ch-2"] button', { hasText: '夜航船票' })
		.click()
	await expect(nav.locator('[data-scene-id="sc-2-1"]')).toBeVisible()
	// ChapterNav 行尾操作槽: 悬停触发拆分章节与切换「不参与改编」
	const ch1Row = nav.locator('[data-chapter-id="ch-1"]')
	await expect(ch1Row).not.toHaveAttribute('data-excluded', 'true')
	await expect(nav.locator('[data-chapter-id="ch-3"]')).toHaveAttribute(
		'data-excluded',
		'true',
	)
	await ch1Row.hover()
	await ch1Row.getByRole('button', { name: '拆分章节' }).click()
	await expect(
		page.getByRole('status').filter({ hasText: '已保存第一卷章节排期与批注' }),
	).toBeVisible()
	await ch1Row.hover()
	await ch1Row.getByRole('button', { name: '切换是否参与改编' }).click()
	await expect(ch1Row).toHaveAttribute('data-excluded', 'true')
	await expect(ch1Row).toContainText('不参与改编')
	await ch1Row.hover()
	await ch1Row.getByRole('button', { name: '切换是否参与改编' }).click()
	await expect(ch1Row).not.toHaveAttribute('data-excluded', 'true')

	await nav.locator('[data-chapter-id="ch-1"] label').first().click()
	await nav.locator('[data-chapter-id="ch-2"] label').first().click()
	const batchBar = page.getByTestId('kit-selection-batch')
	await expect(batchBar).toBeVisible()
	await expect(batchBar).toContainText('2')
	await batchBar.getByRole('button', { name: '取消' }).click()
	await expect(batchBar).toBeHidden()

	// Floating SelectionToolbar：触发打开与关闭
	await page.getByTestId('kit-selection-floating-trigger').click()
	const floatingBar = page.getByTestId('kit-selection-floating')
	await expect(floatingBar).toBeVisible()
	await floatingBar.getByRole('button', { name: '收起' }).click()
	await expect(floatingBar).toBeHidden()

	// SortableList：聚焦手柄后 Alt+ArrowDown 重排并反映在顺序读数上
	const order = page.getByTestId('kit-sortable-order')
	await expect(order).toHaveText('01 → 02 → 03 → 04')
	const firstHandle = page
		.getByTestId('kit-sortable-list')
		.locator('button')
		.first()
	await firstHandle.focus()
	await page.keyboard.press('Alt+ArrowDown')
	await expect(order).toHaveText('02 → 01 → 03 → 04')
	// SortableList: 真实指针拖动触发拖拽态、邻项 --shift-y 让位与落点线，松手提交新顺序
	const sortableList = page.getByTestId('kit-sortable-list')
	await sortableList.scrollIntoViewIfNeeded()
	const dragHandle = sortableList.locator('[data-sortable-handle="sort-2"]')
	const targetItem = sortableList.locator('[data-sortable-item="sort-3"]')
	const handleBox = await dragHandle.boundingBox()
	const targetBox = await targetItem.boundingBox()
	expect(handleBox && targetBox).toBeTruthy()
	if (handleBox && targetBox) {
		const startX = handleBox.x + handleBox.width / 2
		const startY = handleBox.y + handleBox.height / 2
		const endY = targetBox.y + targetBox.height * 0.75
		await page.mouse.move(startX, startY)
		await page.mouse.down()
		await page.mouse.move(startX, endY, { steps: 10 })
		await expect(sortableList).toHaveAttribute('data-sorting', 'true')
		await expect(
			sortableList.locator('[data-sortable-item="sort-2"]'),
		).toHaveAttribute('data-dragging', 'true')
		const siblingShift = await sortableList
			.locator('[data-sortable-item="sort-1"]')
			.evaluate((el) =>
				Number.parseFloat(
					(el as HTMLElement).style.getPropertyValue('--shift-y'),
				),
			)
		expect(siblingShift).toBeLessThan(0)
		await expect(
			sortableList.locator('[data-drop-position="after"]'),
		).toBeVisible()
		await page.mouse.up()
		await expect(sortableList).toHaveAttribute('data-sorting', 'false')
		await expect(order).toHaveText('01 → 03 → 02 → 04')
	}

	// Citation：点击原文出处引用触发跳转反馈
	await page.getByTestId('kit-citation').click()
	await expect(page.getByTestId('kit-citation-state')).toContainText(
		'第 1 次跳转',
	)

	// 500 章虚拟滚动：窗口化 DOM 行数远小于 500，滚到中段与末章时对应章进入 DOM
	await page.getByTestId('kit-data-tab-scale500').click()
	const scaleNav = page.getByTestId('kit-chapternav-500')
	await expect(scaleNav).toBeVisible()
	await expect(scaleNav.locator('[data-virtualized="true"]')).toHaveAttribute(
		'data-total-chapters',
		'500',
	)
	const initialRows = await scaleNav.locator('[data-chapter-id]').count()
	expect(initialRows).toBeGreaterThan(0)
	expect(initialRows).toBeLessThan(100)

	const scaleViewport = scaleNav.locator('[data-scroll-viewport]').first()
	await scaleViewport.evaluate((el) => {
		el.scrollTop = Math.round(el.scrollHeight * 0.5)
	})
	await expect
		.poll(async () =>
			scaleNav.locator('[data-chapter-id]').evaluateAll((els) =>
				els.some((el) => {
					const num = Number(
						(el.getAttribute('data-chapter-id') ?? '').replace('s-ch-', ''),
					)
					return num >= 200 && num <= 320
				}),
			),
		)
		.toBe(true)
	const midRows = await scaleNav.locator('[data-chapter-id]').count()
	expect(midRows).toBeGreaterThan(0)
	expect(midRows).toBeLessThan(100)

	await scaleViewport.evaluate((el) => {
		el.scrollTop = el.scrollHeight
	})
	await expect(scaleNav.locator('[data-chapter-id="s-ch-500"]')).toBeVisible()
	const endRows = await scaleNav.locator('[data-chapter-id]').count()
	expect(endRows).toBeLessThan(100)

	await page.getByTestId('kit-data-tab-directory').click()

	// Popover（铃铛通知）：380px 宽、高度 ≤ 70vh、实底不透明无 backdropFilter、Esc 关闭
	await page.getByTestId('kit-popover-trigger').click()
	const popover = page.getByTestId('kit-popover-notifications')
	await expect(popover).toBeVisible()
	const popBox = await boxOf('kit-popover-notifications')
	const triggerBox = await boxOf('kit-popover-trigger')
	const viewportSize = await page.evaluate(() => ({
		width: window.innerWidth,
		height: window.innerHeight,
	}))
	const anchoredBelow = popBox.y >= triggerBox.y + triggerBox.height - 2
	const anchoredAbove = popBox.y + popBox.height <= triggerBox.y + 2
	expect(anchoredBelow || anchoredAbove).toBe(true)
	expect(popBox.x).toBeGreaterThanOrEqual(0)
	expect(popBox.y).toBeGreaterThanOrEqual(0)
	expect(popBox.x + popBox.width).toBeLessThanOrEqual(viewportSize.width)
	expect(popBox.y + popBox.height).toBeLessThanOrEqual(viewportSize.height)
	expect(Math.abs(popBox.width - 380)).toBeLessThanOrEqual(2)
	expect(popBox.height).toBeLessThanOrEqual(900 * 0.7 + 2)
	const popPaint = await readSurfacePaint('kit-popover-notifications')
	expect(popPaint.alpha).toBe(1)
	expect(popPaint.backdropFilter).toBe('none')
	await page.keyboard.press('Escape')
	await expect(popover).toBeHidden()

	// Dialog：打开与 Esc 关闭
	await page.getByTestId('kit-dialog-trigger').click()
	const dialog = page.getByTestId('kit-dialog')
	await expect(dialog).toBeVisible()
	await page.keyboard.press('Escape')
	await expect(dialog).toBeHidden()

	// Drawer：打开与关闭钮关闭
	await page.getByTestId('kit-drawer-trigger').click()
	const drawer = page.getByTestId('kit-drawer')
	await expect(drawer).toBeVisible()
	await page.getByTestId('kit-drawer-close').click()
	await expect(drawer).toBeHidden()

	// Toast：触发出现
	await page.getByTestId('kit-toast-trigger').click()
	await expect(
		page.getByRole('status').filter({ hasText: '已保存第一卷章节排期与批注' }),
	).toBeVisible()
})

test('kit usage: KPI grid, SeriesChart colors, DataTable sort, ConfirmBar & zero overflow', async () => {
	for (const vp of V8_VIEWPORTS) {
		await resizeV8Window(app, page, vp.width, vp.height)
		await page.getByTestId('kit-view-usage').click()
		await expect(page.getByTestId('kit-usage-page')).toBeVisible()
		await expectNoHorizontalOverflow('kit-usage-scroll')
	}

	await resizeV8Window(app, page, 1440, 900)

	// KpiGrid：5 格指标、不含货币符号
	const kpiGrid = page.getByTestId('kit-kpi-grid')
	await expect(kpiGrid.locator(':scope > div')).toHaveCount(5)
	const kpiText = (await kpiGrid.textContent()) ?? ''
	expect(kpiText).not.toMatch(/[¥$€]|USD|CNY/)

	// SeriesChart：高度 ~300px，各系列色解析为互异的彩色（非灰阶）
	const chart = page.getByTestId('kit-series-chart')
	const svgBox = await boxOf('kit-series-chart', 'svg')
	expect(Math.abs(svgBox.height - 300)).toBeLessThanOrEqual(4)
	const seriesColors = await chart.locator('svg rect').evaluateAll((rects) => {
		const canvas = document.createElement('canvas')
		canvas.width = 1
		canvas.height = 1
		const ctx = canvas.getContext('2d')
		if (!ctx) return []
		const out: { r: number; g: number; b: number; key: string }[] = []
		for (const rect of rects.slice(0, 4)) {
			const fill = getComputedStyle(rect).fill
			ctx.clearRect(0, 0, 1, 1)
			ctx.fillStyle = fill
			ctx.fillRect(0, 0, 1, 1)
			const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
			out.push({ r, g, b, key: `${r},${g},${b}` })
		}
		return out
	})
	expect(seriesColors.length).toBe(4)
	expect(new Set(seriesColors.map((c) => c.key)).size).toBe(4)
	for (const c of seriesColors) {
		expect(c.r === c.g && c.g === c.b).toBe(false)
	}

	// 切换堆叠柱与折线形态不报错
	await page.getByTestId('kit-chart-kind-stacked-bar').click()
	await expect(chart.locator('svg rect').first()).toBeVisible()
	await page.getByTestId('kit-chart-kind-line').click()
	await expect(chart.locator('svg polyline').first()).toBeVisible()
	await page.getByTestId('kit-chart-kind-bar').click()

	// DataTable：点击数值列排序，aria-sort 与行序同步切换
	const table = page.getByTestId('kit-data-table')
	const callsTh = table.locator('th', { hasText: '调用次数' })
	const callsBtn = callsTh.locator('button')
	await callsBtn.click()
	await expect(callsTh).toHaveAttribute('aria-sort', 'ascending')
	await expect(table.locator('tbody tr').first()).toContainText('182')
	await callsBtn.click()
	await expect(callsTh).toHaveAttribute('aria-sort', 'descending')
	await expect(table.locator('tbody tr').first()).toContainText('434')

	// Banner 与 ConfirmBar
	await expect(page.getByTestId('kit-banner-warning')).toBeVisible()
	await expect(page.getByTestId('kit-banner-neutral')).toBeVisible()
	const confirmBar = page.getByTestId('kit-confirm-bar')
	await confirmBar.getByRole('button', { name: '确认应用' }).click()
	await expect(page.getByTestId('kit-confirm-state')).toContainText(
		'已确认应用风格校准',
	)
})

test('kit compare: responsive grid, 220px frames, selection outline & impact dispositions', async () => {
	for (const vp of V8_VIEWPORTS) {
		await resizeV8Window(app, page, vp.width, vp.height)
		await page.getByTestId('kit-view-compare').click()
		await expect(page.getByTestId('kit-compare-page')).toBeVisible()
		await expectNoHorizontalOverflow('kit-compare-scroll')

		// 所有候选图框高严格 220px（±2）
		const imageHeights = await page
			.getByTestId('kit-candidate-compare')
			.locator('[data-compare-image]')
			.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))
		expect(imageHeights.length).toBeGreaterThanOrEqual(4)
		for (const h of imageHeights) {
			expect(Math.abs(h - 220)).toBeLessThanOrEqual(2)
		}

		// 1920 宽下第一行至少 3 张卡片并排
		if (vp.width === 1920) {
			const tops = await page
				.getByTestId('kit-candidate-compare')
				.locator('[data-compare-item]')
				.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top))
			const firstTop = tops[0] ?? 0
			const row1Count = tops.filter((t) => Math.abs(t - firstTop) <= 2).length
			expect(row1Count).toBeGreaterThanOrEqual(3)
		}
	}

	await resizeV8Window(app, page, 1440, 900)

	// 点击候选选项：aria-pressed 变 true、主色外框描边出现、右上勾标渲染
	const candBtn = page
		.getByTestId('kit-candidate-compare')
		.locator(
			'[data-compare-item="lin-portrait"] [data-compare-option="cand-1"]',
		)
	await expect(candBtn).toHaveAttribute('aria-pressed', 'false')
	await candBtn.click()
	await expect(candBtn).toHaveAttribute('aria-pressed', 'true')
	const outline = await candBtn
		.locator('[data-compare-image]')
		.evaluate((el) => {
			const cs = getComputedStyle(el)
			return {
				style: cs.outlineStyle,
				width: Number.parseFloat(cs.outlineWidth),
			}
		})
	expect(outline.style).toBe('solid')
	expect(outline.width).toBeGreaterThanOrEqual(2)
	await expect(candBtn.locator('[data-compare-image] svg')).toBeVisible()

	// ImpactList：逐项处置 SegmentedTabs 更新状态
	const impactList = page.getByTestId('kit-impact-list')
	await expect(page.getByTestId('kit-impact-state')).toContainText(
		'第 01 章 · 灯塔门廊拆信：同步重绘',
	)
	await impactList
		.locator('[data-impact-item="imp-1"]')
		.getByRole('tab', { name: '暂缓处理' })
		.click()
	await expect(page.getByTestId('kit-impact-state')).toContainText(
		'第 01 章 · 灯塔门廊拆信：暂缓处理',
	)
})

test('kit chat: 392px opaque overlay, maximize, 50% composer cap, image paste & cards', async () => {
	await resizeV8Window(app, page, 1440, 900)
	await page.getByTestId('kit-view-chat').click()
	const panel = page.getByTestId('kit-chat-panel')
	await expect(panel).toBeVisible()

	// 等待入场动画落定后测量几何与表面
	await page.waitForTimeout(320)
	const panelBox = await boxOf('kit-chat-panel')
	expect(Math.abs(panelBox.width - 392)).toBeLessThanOrEqual(2)
	const unmaxPaint = await readSurfacePaint('kit-chat-panel')
	expect(unmaxPaint.radius).toBe('20px')
	expect(unmaxPaint.alpha).toBe(1)
	expect(unmaxPaint.backdropFilter).toBe('none')

	// 无全屏遮罩（scrim），且面板开合不挤压底层舞台宽度
	const hasVisibleScrim = await page.evaluate(() =>
		Array.from(document.querySelectorAll('[class*="scrim"]')).some((el) => {
			const r = el.getBoundingClientRect()
			return r.width > 0 && r.height > 0
		}),
	)
	expect(hasVisibleScrim).toBe(false)
	const underlayOpen = (await boxOf('kit-chat-underlay')).width
	await panel.getByRole('button', { name: '关闭' }).click()
	await expect(panel).toBeHidden()
	const underlayClosed = (await boxOf('kit-chat-underlay')).width
	expect(Math.round(underlayOpen)).toBe(Math.round(underlayClosed))

	// 重新打开并最大化：铺满视口、0px 圆角、底色与常态完全一致，再还原
	await page.getByTestId('kit-chat-toggle').click()
	await expect(panel).toBeVisible()
	await page.waitForTimeout(320)
	await panel.getByRole('button', { name: '最大化' }).click()
	await expect(panel).toHaveAttribute('data-maximized', 'true')
	const maxBox = await boxOf('kit-chat-panel')
	expect(Math.round(maxBox.width)).toBe(1440)
	const maxPaint = await readSurfacePaint('kit-chat-panel')
	expect(maxPaint.radius).toBe('0px')
	expect(maxPaint.bg).toBe(unmaxPaint.bg)
	await panel.getByRole('button', { name: '还原' }).click()
	await expect(panel).toHaveAttribute('data-maximized', 'false')

	// Composer 向上展开：严格留在面板内且高度 ≤ 面板高度 50%
	const composer = page.getByTestId('kit-composer')
	await composer.getByRole('button', { name: '展开输入框' }).click()
	await expect(composer).toHaveAttribute('data-expanded', 'true')
	const panelAfter = await boxOf('kit-chat-panel')
	const compExpanded = await boxOf('kit-composer')
	expect(compExpanded.height).toBeLessThanOrEqual(panelAfter.height * 0.5 + 2)
	expect(compExpanded.y + compExpanded.height).toBeLessThanOrEqual(
		panelAfter.y + panelAfter.height + 1,
	)
	await composer.getByRole('button', { name: '收起输入框' }).click()
	await expect(composer).toHaveAttribute('data-expanded', 'false')

	// 粘贴图片进 Composer textarea → AttachmentStrip 立即增加一张缩略图
	const thumbsBefore = await composer.locator('img').count()
	await composer.locator('textarea').evaluate((el) => {
		const png = new Uint8Array([
			137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1,
			0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84,
			120, 156, 99, 248, 207, 192, 0, 0, 3, 1, 1, 0, 24, 221, 141, 176, 0, 0, 0,
			0, 73, 69, 78, 68, 174, 66, 96, 130,
		])
		const dt = new DataTransfer()
		dt.items.add(new File([png], 'paste-ref.png', { type: 'image/png' }))
		const ev = new ClipboardEvent('paste', {
			clipboardData: dt,
			bubbles: true,
			cancelable: true,
		})
		el.dispatchEvent(ev)
	})
	await expect(composer.locator('img')).toHaveCount(thumbsBefore + 1)
	// 点击 AttachmentStrip 缩略图打开会话图片预览 Dialog，图片解码完成且按 Esc 关闭
	await composer.locator('button:has(img)').first().click()
	const previewDialog = page.getByTestId('kit-chat-preview-dialog')
	await expect(previewDialog).toBeVisible()
	const previewImg = previewDialog.locator('img')
	await expect(previewImg).toBeVisible()
	await expect(previewImg).toHaveJSProperty('complete', true)
	expect(
		await previewImg.evaluate((el) => (el as HTMLImageElement).naturalWidth),
	).toBeGreaterThan(0)
	await page.keyboard.press('Escape')
	await expect(previewDialog).toBeHidden()

	// ContextChips 移除一项 + 发送消息追加到 MessageList
	const removeChips = composer.getByRole('button', { name: '移除定位焦点' })
	await expect(removeChips).toHaveCount(2)
	await removeChips.first().click()
	await expect(removeChips).toHaveCount(1)

	await composer.locator('textarea').fill('请把码头夜景的冷雾再压深半档')
	await composer.getByRole('button', { name: '发送' }).click()
	await expect(page.getByTestId('kit-message-list')).toContainText(
		'请把码头夜景的冷雾再压深半档',
	)

	// DecisionCard 批准 + ActionCard（文字差异与前后对比图）绝不含撤销按钮
	await page.getByTestId('kit-decision-approve').click()
	const decision = page.getByTestId('kit-decision-card')
	await expect(decision).toContainText('已同意')
	await expect(decision).toContainText('已执行 · 2 项场景设定已更新')

	const diffCard = page.getByTestId('kit-action-card-diff')
	const imgCard = page.getByTestId('kit-action-card-img')
	await expect(diffCard).toBeVisible()
	await expect(imgCard).toBeVisible()
	await expect(diffCard.locator('button')).toHaveCount(0)
	await expect(imgCard.locator('button')).toHaveCount(0)
})

test('kit composite matrices (data / notifications / usage / compare / chat)', async () => {
	await page.getByTestId('kit-view-data').click()
	await page.getByTestId('kit-data-tab-directory').click()
	for (const vp of ['kit-data-left-vp', 'kit-data-main-vp']) {
		await page.getByTestId(vp).evaluate((el) => {
			el.scrollTop = 0
		})
	}
	await shootMatrix(app, page, 'kit-data')

	await page.getByTestId('kit-popover-trigger').click()
	await expect(page.getByTestId('kit-popover-notifications')).toBeVisible()
	await shootMatrix(app, page, 'kit-notifications')
	await page.keyboard.press('Escape')
	await expect(page.getByTestId('kit-popover-notifications')).toBeHidden()

	await page.getByTestId('kit-view-usage').click()
	await page.getByTestId('kit-usage-scroll').evaluate((el) => {
		el.scrollTop = 0
	})
	await shootMatrix(app, page, 'kit-usage')

	await page.getByTestId('kit-view-compare').click()
	await page.getByTestId('kit-compare-scroll').evaluate((el) => {
		el.scrollTop = 0
	})
	await shootMatrix(app, page, 'kit-compare')

	await page.getByTestId('kit-view-chat').click()
	await expect(page.getByTestId('kit-chat-panel')).toBeVisible()
	await shootMatrix(app, page, 'kit-chat')

	await page.getByTestId('kit-view-controls').click()
})
