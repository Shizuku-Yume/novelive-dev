import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import {
	callCreator,
	createV8Project,
	publishV8Chapter,
} from './support/project'
import { launchV8Electron, resizeV8Window, shootMatrix } from './support/shoot'

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
	test(`真实入口：两步欢迎、书库和通知（${reducedMotion}）`, async () => {
		const root = await mkdtemp(join(tmpdir(), 'v8-shell-'))
		const profile = join(root, 'profile')
		const english = reducedMotion === 'reduce'
		try {
			const { app, page } = await launchV8Electron(
				profile,
				join(root, 'home'),
				{ firstRun: true },
			)
			try {
				await page.emulateMedia({ reducedMotion })
				await expect(
					page.getByRole('heading', { name: '选择界面语言' }),
				).toBeVisible()
				await page.getByRole('button', { name: /English/ }).click()
				await expect(
					page.getByRole('heading', { name: 'Choose an interface language' }),
				).toBeVisible()
				await expect(page.locator('html')).toHaveAttribute('lang', 'en')
				if (!english)
					await page.getByRole('button', { name: /简体中文/ }).click()
				if (reducedMotion === 'no-preference')
					await shootMatrix(app, page, 'welcome-language')
				await page
					.getByRole('button', { name: english ? 'Next' : '下一步' })
					.click()
				await expect(
					page.getByRole('heading', {
						name: english
							? 'How will you use Novelive?'
							: '你想怎样使用 Novelive？',
					}),
				).toBeVisible()
				await expect(page.getByText('模型配置', { exact: true })).toHaveCount(0)
				if (reducedMotion === 'no-preference')
					await shootMatrix(app, page, 'welcome-path')
				await page
					.getByRole('button', { name: english ? 'Just play' : '只游玩' })
					.click()
				await page
					.getByRole('button', { name: english ? 'Open library' : '进入书库' })
					.click()
				await expect(
					page.getByRole('heading', {
						name: english ? 'Your library is empty' : '书库还是空的',
					}),
				).toBeVisible()
				await expect(
					page.locator('[data-role]').filter({ visible: true }),
				).toHaveCount(7)
				await readFile(join(profile, 'onboarding-done'))
				if (english)
					await expect
						.poll(() => readFile(join(profile, 'locale'), 'utf8'))
						.toBe('en')
				expect((await callCreator(page, 'library.list', {})).works).toEqual([])
				await expect(
					page
						.getByRole('navigation', {
							name: english ? 'Main navigation' : '主导航',
						})
						.getByRole('link'),
				).toHaveCount(1)
				await expect(page.getByTestId('shell-production-slot')).toContainText(
					english ? 'Idle' : '空闲',
				)
				if (reducedMotion === 'no-preference')
					await shootMatrix(app, page, 'library-empty-play')
				await page
					.getByRole('button', {
						name: english ? 'Notifications' : '通知',
						exact: true,
					})
					.click()
				await expect(page.getByTestId('shell-notifications')).toBeVisible()
				if (reducedMotion === 'no-preference')
					await shootMatrix(app, page, 'notifications-empty')
				await page.keyboard.press('Escape')
				await expect(page.getByTestId('shell-notifications')).toHaveCount(0)
				await resizeV8Window(app, page, 1440, 900)
				const content = page.getByTestId('shell-content-scroll')
				expect(
					await content.evaluate((el) => el.scrollHeight <= el.clientHeight),
				).toBe(true)
				await expect(content).toHaveCSS('overscroll-behavior', 'contain')
				await page.evaluate(() => {
					window.location.hash = '/setup-model'
				})
				await expect(page).toHaveURL(/#\/$/)
			} finally {
				await app.close()
			}
		} finally {
			await rm(root, { recursive: true, force: true })
		}
	})
}

test('真实工程：创建系列及多卷，打开会话宿主，Esc 按层返回', async () => {
	const root = await mkdtemp(join(tmpdir(), 'v8-shell-project-'))
	try {
		const { app, page } = await launchV8Electron(
			join(root, 'profile'),
			join(root, 'home'),
			{ replay: 'off' },
		)
		try {
			const fixture = await createV8Project(page, root)
			await expect
				.poll(async () => {
					const list = await callCreator(page, 'library.list', {})
					return list.works
						.filter((work) => work.project?.seriesId === fixture.seriesId)
						.map((work) => work.workId)
				})
				.toEqual(expect.arrayContaining([fixture.workId, fixture.secondWorkId]))
			const library = page.getByRole('heading', { name: '书库', exact: true })
			const first = page.getByRole('button', { name: '雾港夜色', exact: true })
			const second = page.getByRole('button', {
				name: '第二卷 海港灯影',
				exact: true,
			})
			const current = page.getByTestId('shell-current-work')
			const session = page.getByTestId('shell-session')
			await expect(first).toBeVisible()
			await expect(second).toBeVisible()

			// 即使是真实有效的作品 ID，未登记的占位路由也必须退回书库。
			await page.evaluate((id) => {
				window.location.hash = `/work/${encodeURIComponent(id)}`
			}, fixture.workId)
			await expect(page).toHaveURL(/#\/$/)
			const libraryURL = page.url()
			const expectLibrary = async () => {
				await expect(page).toHaveURL(libraryURL)
				await expect(library).toBeVisible()
				await expect(first).toBeVisible()
				await expect(second).toBeVisible()
				await expect(
					page
						.getByRole('main')
						.getByRole('heading', { name: '雾港夜色', exact: true }),
				).toHaveCount(0)
			}
			await expectLibrary()
			await expect(current).toHaveCount(0)
			await expect(first).toHaveAttribute('aria-pressed', 'false')

			// 缩小真实窗口制造滚动，不注入页面内容或替换 IPC。
			await resizeV8Window(app, page, 900, 240)
			const sidebar = page.getByTestId('shell-sidebar')
			const titlebar = page.getByRole('banner')
			const scroll = page.getByTestId('shell-content-scroll')
			const scrollTop = () => scroll.evaluate((element) => element.scrollTop)
			const scrollLibrary = async () => {
				// 会话面板只覆盖右侧；从左侧可见内容区滚动。
				await scroll.hover({ position: { x: 12, y: 12 } })
				await page.mouse.wheel(0, 340)
				await expect.poll(scrollTop).toBeGreaterThan(0)
			}
			await expect(titlebar).toBeVisible()
			await expect(sidebar).toBeVisible()
			const fixedBounds = () =>
				Promise.all([
					titlebar.boundingBox(),
					sidebar.boundingBox(),
					library.boundingBox(),
				])
			const before = await fixedBounds()
			await scrollLibrary()
			expect(await fixedBounds()).toEqual(before)
			await first.scrollIntoViewIfNeeded()
			const beforeSelection = await scrollTop()
			expect(beforeSelection).toBeGreaterThan(0)
			await first.click()
			await expect(current).toContainText('雾港夜色')
			await expect(first).toHaveAttribute('aria-pressed', 'true')
			await expect(second).toHaveAttribute('aria-pressed', 'false')
			await expectLibrary()
			await expect.poll(scrollTop).toBe(beforeSelection)

			// 展开成员和截图用正常视口，避免依赖窄高窗口中的侧栏滚动。
			await resizeV8Window(app, page, 1440, 900)
			await sidebar.getByRole('button', { name: /空闲成员/ }).click()
			await sidebar.getByRole('button', { name: /制片/ }).click()
			await expect(session).toBeVisible()
			await expect(session.getByRole('heading', { name: /制片/ })).toBeVisible()
			await shootMatrix(app, page, 'project-chat')

			// 截图矩阵会改变可滚动范围，回到窄高窗口后再记录实际非零位置。
			await resizeV8Window(app, page, 900, 240)
			await scrollLibrary()
			const savedScroll = await scrollTop()
			await page.keyboard.press('Escape')
			await expect(session).toHaveCount(0)
			await expect(current).toContainText('雾港夜色')
			await expect(first).toHaveAttribute('aria-pressed', 'true')
			await expect(second).toHaveAttribute('aria-pressed', 'false')
			await expectLibrary()
			await expect.poll(scrollTop).toBe(savedScroll)
			await page.keyboard.press('Escape')
			await expect(current).toHaveCount(0)
			await expect(first).toHaveAttribute('aria-pressed', 'false')
			await expectLibrary()
			await expect.poll(scrollTop).toBe(savedScroll)
			await publishV8Chapter(page, fixture.workId)
		} finally {
			await app.close()
		}
	} finally {
		await rm(root, { recursive: true, force: true })
	}
})
