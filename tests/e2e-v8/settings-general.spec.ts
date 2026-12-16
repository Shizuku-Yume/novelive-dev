import { writeFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { startW4OfflineModelServer } from '../e2e/support/agent-crew-w4-mock-server'
import { callCreator } from './support/project'
import { onStudio } from './support/studio'

test('R602–604 / C26–27,31 / S09–10 · 设置与跨供应商槽位', async () => {
	test.setTimeout(420000)
	await onStudio(test.info(), async (page, _, shot) => {
		page.setDefaultTimeout(12000)
		const server = await startW4OfflineModelServer()
		try {
			const config = async () => {
				const v = await callCreator(page, 'config.get', {})
				if ('configError' in v) throw new Error(v.configError.reason)
				return v
			}
			const nav = async (name: string) =>
				page.getByTestId('nav-' + name).click()
			const settings = page.getByTestId('settings')
			const form = page.getByTestId('settings-content')
			const button = (name: string) =>
				settings.getByRole('button', { name, exact: true })
			const tab = (name: string) =>
				settings.getByRole('tab', { name, exact: true })
			const spin = (name: string) =>
				form.getByRole('spinbutton', { name, exact: true })
			const save = async () => {
				await button('保存').click()
				await expect(button('保存')).toBeDisabled()
			}
			await page.getByRole('link', { name: '设置', exact: true }).click()
			await expect(form).toContainText('桌面通知')
			await page.keyboard.press('Control+k')
			const search = page.getByRole('searchbox', { name: '搜索设置' })
			await search.fill('托盘')
			await search.fill('放大档位')
			await expect(page.getByTestId('nav-advanced')).toBeVisible()
			await expect(page.getByTestId('nav-general')).toHaveCount(0)
			await search.press('Escape')
			await search.press('Escape')
			await tab('日本語').click()
			await save()
			await expect.poll(async () => (await config()).language).toBe('ja')
			await expect(form).toContainText('デスクトップ通知')
			await tab('简体中文').click()
			await save()
			await expect.poll(async () => (await config()).language).toBe('zh-CN')
			await tab('最小化到托盘').click()
			await tab('暗色').click()
			for (const label of [
				'等待确认',
				'需要处理',
				'新章就绪',
				'制作完成',
				'提示音',
			])
				await form.getByRole('switch', { name: label, exact: true }).click()
			await save()
			await expect.poll(config).toMatchObject({
				theme: 'dark',
				closeAction: 'tray',
				notifications: {
					confirm: false,
					attention: false,
					chapterReady: false,
					workDone: false,
					sound: false,
				},
			})
			await tab('退出应用').click()
			await save()
			await expect.poll(async () => (await config()).closeAction).toBe('quit')
			await tab('每次询问').click()
			await tab('跟随系统').click()
			await save()
			await expect.poll(async () => (await config()).closeAction).toBe('ask')
			await button('重置配置').click()
			await expect(page.getByRole('dialog')).toContainText('作品不会删除')
			await page.keyboard.press('Escape')
			await button('重置配置').click()
			await page
				.getByRole('dialog')
				.getByRole('button', { name: '确认' })
				.click()
			await expect
				.poll(async () => (await config()).notifications?.sound)
				.not.toBe(false)
			await expect
				.poll(
					async () =>
						(await callCreator(page, 'library.list', {})).works.length,
				)
				.toBe(2)
			// Only Electron exposes a profile owned by this test. Never write a user's configuration.
			if (!process.env.NL_STUDIO_WEB) {
				await writeFile(
					test.info().outputPath('studio', 'profile', 'config.json'),
					'{"broken":',
				)
				await page.reload()
				await expect(
					page.getByText('配置文件格式错误。', { exact: true }),
				).toBeVisible()
				await expect(page.locator('body')).not.toContainText('invalid_json')
				await page.getByRole('button', { name: '重置配置' }).click()
				await page
					.getByRole('dialog')
					.getByRole('button', { name: '确认' })
					.click()
				await expect(form).toContainText('桌面通知')
				await expect.poll(async () => (await config()).providers).toEqual([])
			}
			await shot('settings')
			await nav('playback')
			await spin('自动播放倍率').fill('1.5')
			await spin('文字速度').fill('35')
			await spin('字号').fill('26')
			await spin('对话框不透明度').fill('0.7')
			await form.getByRole('switch', { name: '已读跳过' }).click()
			await form.getByRole('switch', { name: '全屏' }).click()
			await save()
			await expect
				.poll(async () => (await config()).playerDefaults)
				.toMatchObject({
					autoPlaySpeedMultiplier: 1.5,
					textMillisecondsPerCharacter: 35,
					fontSize: 26,
					dialogueOpacity: 0.7,
					skipRead: true,
					fullscreen: true,
				})
			await shot('settings-playback')
			await nav('advanced')
			await spin('文本并发').fill('4')
			await spin('同时出图数').fill('3')
			await spin('生图失败重试数').fill('2')
			await tab('两次').click()
			await tab('精细').click()
			await save()
			await expect.poll(config).toMatchObject({
				production: { textConcurrency: 4 },
				models: {
					image: {
						concurrency: 3,
						retries: 2,
						postProcess: 'double',
						upscaleTier: 'detail',
					},
				},
			})
			await shot('settings-advanced')
			await nav('about')
			for (const title of ['检查更新', '开源许可', '第三方许可', '源代码'])
				await expect(form.getByText(title, { exact: true })).toBeVisible()
			if (process.env.NL_STUDIO_WEB)
				await expect(button('检查更新')).toBeDisabled()
			else await expect(button('检查更新')).toBeEnabled()
			await shot('settings-about')
			await nav('models')
			await expect(form).toContainText('接入第一个供应商')
			await shot('settings-providers-empty')
			const dialog = page.getByRole('dialog')
			const add = async (name: string) => {
				await button('添加供应商').click()
				await dialog.getByLabel('供应商名称').fill(name)
				await expect(dialog.getByRole('option')).toHaveCount(3)
				await dialog.getByLabel('接口地址').fill(server.baseUrl + '/v1')
				await dialog.getByLabel('API 密钥').fill('offline-only')
				await dialog.getByRole('button', { name: '保存' }).click()
				await expect(dialog).toHaveCount(0)
				await expect(form.getByLabel('供应商名称')).toHaveValue(name)
			}
			await add('青空')
			const format = form.getByLabel('接入点格式')
			await expect(format.locator('option:checked')).toHaveText(
				'OpenAI Chat Completions',
			)
			await shot('settings-connection', format, async (width) => {
				const fit = await format.evaluate((el: HTMLSelectElement) => {
					const style = getComputedStyle(el)
					const context = document.createElement('canvas').getContext('2d')
					if (!context) throw new Error('无法测量接入点格式文字')
					context.font = style.font
					return {
						text: context.measureText(el.selectedOptions[0].text).width,
						inner:
							el.clientWidth -
							Number.parseFloat(style.paddingLeft) -
							Number.parseFloat(style.paddingRight),
					}
				})
				expect(
					fit.inner,
					width + 'px 接入点格式可用宽度',
				).toBeGreaterThanOrEqual(fit.text)
			})
			await button('测试连接').click()
			await expect(button('连接正常')).toBeVisible()
			expect(server.requests.some((r) => r.roleHint === 'models')).toBe(true)
			await form.getByLabel('API 密钥').fill('replacement')
			await button('还原').click()
			await expect(form.getByLabel('API 密钥')).toHaveValue('••••')
			await form.getByLabel('API 密钥').fill('offline-replaced')
			await save()
			await expect
				.poll(async () => (await config()).providers[0].apiKeyLength)
				.toBe('offline-replaced'.length)
			await button('从接口获取').click()
			await dialog
				.getByRole('checkbox', { name: 'w4-text-model', exact: true })
				.click()
			await dialog
				.getByRole('checkbox', { name: 'w4-image-model', exact: true })
				.click()
			await dialog.getByRole('searchbox', { name: '搜索模型' }).click()
			await dialog.getByRole('searchbox').fill('text')
			await expect(dialog.getByRole('checkbox')).toHaveCount(1)
			await shot('settings-providers-fetch')
			await dialog.getByRole('button', { name: /添加所选/ }).click()
			await expect(dialog).toHaveCount(0)
			const imported = (await config()).providers[0].models
			expect(imported.map((m) => m.name).sort()).toEqual([
				'w4-image-model',
				'w4-text-model',
			])
			await button('编辑模型')
				.nth(imported.findIndex((m) => m.name === 'w4-text-model'))
				.click()
			await expect(dialog.getByLabel('接口模型名')).toHaveValue('w4-text-model')
			await dialog.getByRole('switch', { name: '识图' }).click()
			await dialog.getByLabel('上下文长度').fill('128000')
			await dialog.getByLabel('最大输出').fill('4096')
			await dialog.getByRole('button', { name: '确定' }).click()
			await expect(dialog).toHaveCount(0)
			await button('编辑模型')
				.nth(imported.findIndex((m) => m.name === 'w4-image-model'))
				.click()
			await expect(dialog.getByLabel('接口模型名')).toHaveValue(
				'w4-image-model',
			)
			await dialog.getByRole('tab', { name: '图片' }).click()
			await dialog.getByRole('button', { name: '确定' }).click()
			await expect(dialog).toHaveCount(0)
			await add('灯塔')
			await button('手动添加模型').click()
			await dialog.getByLabel('接口模型名').fill('w4-text-model')
			await dialog.getByLabel('显示名称').fill('灯塔文字')
			await dialog.getByLabel('上下文长度').fill('128000')
			await dialog.getByLabel('最大输出').fill('4096')
			await dialog.getByRole('button', { name: '确定' }).click()
			await expect(dialog).toHaveCount(0)
			await settings
				.getByTestId('provider-list')
				.getByRole('button', { name: /青空/ })
				.click()
			await expect(form).toContainText('识图')
			await expect(form).not.toContainText(/云端|兼容模式|offline-replaced/)
			await shot('settings-providers')
			await tab('角色模型').click()
			const slot = (value: string) => page.getByTestId('slot-' + value)
			await expect(
				slot('visual').getByRole('option', { name: /灯塔文字/ }),
			).toBeDisabled()
			await expect(slot('visual')).toContainText('需要识图能力')
			for (const [key, value] of Object.entries({
				fast: '青空 · w4-text-model',
				main: '灯塔 · 灯塔文字',
				writing: '灯塔 · 灯塔文字',
				visual: '青空 · w4-text-model',
				image: '青空 · w4-image-model',
			}))
				await slot(key).getByRole('combobox').selectOption({ label: value })
			await save()
			const c = await config()
			expect(c.providers).toHaveLength(2)
			expect(c.assignments).toMatchObject({
				fast: { providerId: c.providers[0].id },
				main: { providerId: c.providers[1].id },
				writing: { providerId: c.providers[1].id },
				visual: { providerId: c.providers[0].id },
				image: { modelId: 'w4-image-model' },
			})
			for (const key of ['fast', 'main', 'writing', 'visual', 'image']) {
				await slot(key).getByRole('button', { name: '测试' }).click()
				await expect(slot(key)).toContainText('通过', { timeout: 30000 })
			}
			// W4 provides opaque landscape images. The real creator must reject those for the alpha probe.
			for (const status of [
				'文生图 · 通过',
				'透明底 · 不支持',
				'图片编辑 · 通过',
			])
				await expect(slot('image')).toContainText(status)
			expect(
				server.requests.filter((r) => r.roleHint === 'image'),
			).toHaveLength(3)
			expect(
				server.requests.some((r) => r.path.endsWith('/images/edits')),
			).toBe(true)
			await shot('settings-role-models')
			await page.goto(
				page.url().split('#')[0] +
					'#/settings/models?returnTo=/create&resume=1',
			)
			await expect(
				page.getByRole('heading', { name: '模型与供应商' }),
			).toBeVisible()
			await expect(button('返回新建作品')).toBeVisible()
			await page.getByRole('button', { name: '新建作品', exact: true }).click()
			await expect(page).toHaveURL(/#\/create\?resume=1$/)
		} finally {
			await server.close()
		}
	})
})
