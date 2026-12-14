import { mkdtemp, rm } from 'node:fs/promises'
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
