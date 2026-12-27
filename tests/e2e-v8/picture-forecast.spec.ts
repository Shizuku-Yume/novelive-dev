import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { DomainProject } from '../../packages/creator/src/domain/project'
import { readLocale } from '../../tools/i18n/locales'
import { picture } from './support/pictures'
import {
	callCreator,
	createV8Project,
	publishV8Chapter,
} from './support/project'
import { changeLanguage, namedButton, visit } from './support/render-audit'
import {
	launchV8Electron,
	resizeV8Window,
	waitFontsAndImages,
} from './support/shoot'

test('图量：桌面更换原文、离线制作、退稿、切书及超量后重启', async () => {
	const root = await mkdtemp(join(tmpdir(), 'nl-forecast-'))
	const launch = () =>
		launchV8Electron(join(root, 'profile'), join(root, 'home'), {
			replay: 'off',
		})
	const dir = process.env.NL_SHOTS_DIR
	let desktop = await launch()
	try {
		const { app, page } = desktop
		await resizeV8Window(app, page, 1280, 800)
		const capture = async (step: string) => {
			if (!dir) return
			await mkdir(dir, { recursive: true })
			await waitFontsAndImages(page)
			await page.screenshot({
				path: join(dir, `${step}.png`),
				animations: 'disabled',
			})
		}
		const short = join(root, '微光.txt')
		const book = join(root, '雾港夜色.txt')
		await writeFile(short, '第一章 灯\n\n石阶上有一盏灯。')
		await writeFile(
			book,
			'第一章 旧校舍走廊\n\n爱丽丝提着灯，踏进旧校舍走廊。她在门边发现了一把钥匙。\n她听到窗外的雨落在石阶上，从走廊尽头传来猫的叫声。\n\n第二章 雨中的提灯\n\n爱丽丝打开了窄门，灯光照见墙边的旧画。\n她记下画框背面的地址，走出屋子。',
		)
		const inspect = async (sourcePath: string) => {
			const result = await callCreator(page, 'import.inspect', { sourcePath })
			if (result.status !== 'ready') throw new Error(result.status)
			return result.pictures
		}
		const brief = await inspect(short)
		const initial = await inspect(book)
		expect(initial.max).toBeGreaterThan(brief.max)
		const baseline = `${initial.min}–${initial.max}`
		const range = `${initial.min}[–～]${initial.max}`
		const preview = page.getByTestId('import-pictures')
		const studio = page.getByTestId('studio-pictures')
		const locales = ['zh-CN', 'en', 'ja', 'zh-TW'] as const
		for (const locale of locales) {
			await changeLanguage(page, locale)
			await visit(page, '/create')
			const labels = readLocale(locale, 'create')
			const choose = async (file: string) => {
				await app.evaluate(({ dialog }, path) => {
					dialog.showOpenDialog = async () => ({
						canceled: false,
						filePaths: [path],
					})
				}, file)
				await page.getByText(labels['拖入原文，或点击选择文件']).click()
			}
			await choose(short)
			await expect(preview).toHaveText(
				new RegExp(`${brief.min}[–～]${brief.max}`),
			)
			await capture(`${locale}-import-short`)
			await namedButton(page, labels.移除).click()
			await expect(preview).toHaveCount(0)
			await choose(book)
			await expect(preview).toHaveText(new RegExp(range))
			await capture(`${locale}-import-chapters`)
			if (locale === 'zh-CN') {
				const directory = page.getByRole('button', { name: /原文含 0 张插图/ })
				await directory.click()
				await expect(page.getByText(/旧校舍走廊 · .*雨中的提灯/)).toBeVisible()
				expect(
					await preview.evaluate((el) => el.getBoundingClientRect().bottom),
				).toBeLessThanOrEqual(
					await directory.evaluate((el) => el.getBoundingClientRect().top),
				)
				await capture('zh-CN-import-directory')
				await namedButton(page, labels.移除).click()
				await app.evaluate(
					({ dialog }, filePaths) => {
						dialog.showOpenDialog = async () => ({ canceled: false, filePaths })
					},
					[short, book],
				)
				await page.getByText(labels['拖入原文，或点击选择文件']).click()
				await expect(preview).toHaveText(
					`首卷预计生成 ${brief.min}–${brief.max} 张图`,
				)
				await namedButton(page, '拖动排序').last().press('Alt+ArrowUp')
				await expect(preview).toHaveText(`首卷预计生成 ${baseline} 张图`)
				await capture('zh-CN-import-first-volume')
			}
		}
		await changeLanguage(page, 'zh-CN')
		const { workId, secondWorkId, projectDir } = await createV8Project(
			page,
			root,
			book,
		)
		const enter = async () => {
			await visit(desktop.page, '/')
			await namedButton(desktop.page, '雾港夜色').first().click()
			await desktop.page.getByTestId('open-studio').click()
		}
		await enter()
		await expect(studio).toHaveText(`已画 0 张 · 预计共 ${baseline} 张`)
		const { candidateAssetId, candidateId, failedAssetId } =
			await publishV8Chapter(page, workId, { failCG: true })
		const usage = await callCreator(page, 'usage.workSpend', { workId })
		const drawn = usage.totals.imageCount
		expect(drawn).toBeGreaterThan(0)
		await expect(studio).toContainText(`已画 ${drawn} 张`)
		const rejected = await callCreator(page, 'bibleAssets.rejectCandidate', {
			workId,
			assetId: candidateAssetId,
			candidateId,
		})
		expect(rejected.state).toBe('rejected')
		const forecast = await callCreator(page, 'crew.pictureForecast', { workId })
		expect(forecast).toMatchObject({ drawn, initial })
		console.log('offline', {
			returned: drawn,
			forecast,
			rejected: rejected.state,
		})
		for (const locale of locales) {
			await changeLanguage(page, locale)
			await visit(page, '/studio')
			await expect(studio).toContainText(String(drawn))
			await capture(`${locale}-studio`)
		}
		await changeLanguage(page, 'zh-CN')
		await visit(page, '/studio')
		await page
			.getByTestId('studio')
			.getByRole('button', { name: /海港灯影/ })
			.click()
		await expect(studio).toContainText('已画 0 张')
		expect(
			(
				await callCreator(page, 'crew.pictureForecast', {
					workId: secondWorkId,
				})
			).drawn,
		).toBe(0)
		// 仅在隔离测试书中追加回执，跨过提醒线；不再请求离线模型。
		{
			using project = await DomainProject.open(projectDir)
			project.store.recordUsage({
				workId,
				requestKey: 'returned-batch',
				kind: 'image',
				role: 'painter',
				model: 'offline',
				connection: 'local',
				imageCount: 16,
			})
		}
		await page
			.getByTestId('studio')
			.getByRole('button', { name: /雾港夜色/ })
			.click()
		await expect(studio).toContainText(`已画 ${drawn + 16} 张`)
		const warning = page.getByText(`超过最初预计的 ${baseline} 张`)
		await expect(warning).toBeVisible()
		await capture('zh-CN-overrun')
		await expect(warning).toHaveCount(0)
		for (const locale of locales) {
			if (locale !== 'zh-CN') {
				await changeLanguage(page, locale)
				await visit(page, '/studio')
			}
			await expect(studio).toHaveText(
				new RegExp(`${drawn + 16}.*${range}.*\\d+[–～]\\d+`),
			)
			await expect(page.locator('[data-toast-stack]')).not.toContainText(
				new RegExp(range),
			)
			await capture(`${locale}-overrun-persistent`)
			if (locale === 'en') {
				const hint = page.getByRole('button', {
					name: /Includes unused images/,
				})
				await hint.focus()
				await resizeV8Window(app, page, 400, 800)
				const tip = page.getByRole('tooltip')
				await expect(tip).toBeInViewport()
				await expect
					.poll(() =>
						tip.evaluate((el) => {
							const bubble = el.firstElementChild
							if (!bubble) return false
							const box = bubble.getBoundingClientRect()
							const lines = document.createRange()
							lines.selectNodeContents(bubble)
							return (
								box.left >= 0 &&
								box.right <= window.innerWidth &&
								lines.getClientRects().length > 1 &&
								bubble.scrollWidth <= bubble.clientWidth
							)
						}),
					)
					.toBe(true)
				if (dir)
					await tip.screenshot({
						path: join(dir, 'en-tooltip-narrow.png'),
						animations: 'disabled',
					})
				await page.keyboard.press('Tab')
				await resizeV8Window(app, page, 1280, 800)
			}
		}
		await changeLanguage(page, 'zh-CN')
		await visit(page, '/studio')
		const info = page.getByRole('button', { name: /含未采用和重画的图片/ })
		await info.focus()
		await page.keyboard.press('Tab')
		await page.keyboard.press('Shift+Tab')
		await expect(info).toBeFocused()
		await expect(page.getByRole('tooltip')).toContainText(
			'不含原文插图和复用的图片',
		)
		await capture('zh-CN-picture-hint')
		await page.keyboard.press('Tab')
		await expect(page.getByRole('tooltip')).toHaveCount(0)
		const { items } = await callCreator(page, 'crew.items', {
			workId,
			status: 'open',
		})
		const failure = items.find(
			(item) => item.target.id === failedAssetId && item.failedAttemptId,
		)
		if (
			!failure?.failedAttemptId ||
			typeof failure.target.revision !== 'number'
		)
			throw new Error('缺少待替换的插图')
		await callCreator(page, 'workflow.asset.replaceUpload', {
			workId,
			assetId: failure.target.id,
			itemId: failure.itemId,
			failedAttemptId: failure.failedAttemptId,
			expectedRevision: failure.target.revision,
			dataBase64: (await picture('old-lighthouse')).toString('base64'),
		})
		const complete = `已画 ${drawn + 16} 张 · 最初预计 ${baseline} 张`
		await expect(studio).toHaveText(complete)
		await capture('zh-CN-studio-complete')
		await app.close()
		desktop = await launch()
		await enter()
		await expect(desktop.page.getByTestId('studio-pictures')).toHaveText(
			complete,
		)
		await waitFontsAndImages(desktop.page)
		await expect(desktop.page.getByText(/超过最初预计/)).toHaveCount(0)
	} finally {
		await desktop.app.close()
		await rm(root, { recursive: true, force: true })
	}
})
