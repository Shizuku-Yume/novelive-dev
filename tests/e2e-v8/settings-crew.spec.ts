import { expect, test } from '@playwright/test'
import { withLibrary } from './support/library-window'
import {
	callCreator,
	createV8Project,
	publishV8Chapter,
} from './support/project'
import { localCrew, onStudio } from './support/studio'

test('69 · 空书库直接读写全局职务，不借用作品', async () => {
	await withLibrary(async ({ page, shot }) => {
		const works = async () =>
			(await callCreator(page, 'library.list', {})).works
		expect(await works()).toEqual([])
		await page.getByRole('link', { name: '设置', exact: true }).click()
		await page.getByTestId('nav-role-writer').click()
		const form = page.getByTestId('settings-content')
		const tool = form.getByRole('switch', { name: '检索原文', exact: true })
		await expect(tool).toBeChecked()
		await tool.click()
		await page
			.getByTestId('settings')
			.getByRole('button', { name: '保存', exact: true })
			.click()
		await expect
			.poll(
				async () =>
					(
						await callCreator(page, 'crew.roleSettings.get', { role: 'writer' })
					).tools.find((t) => t.name === 'source_search')?.enabled,
			)
			.toBe(false)
		await expect(tool).not.toBeChecked()
		await form.getByRole('button', { name: '内置提示（只读）' }).click()
		await expect(form).toContainText('编剧（Writer）')
		await expect(form).toContainText('按作品设置')
		await expect(form).not.toContainText('{{targetLanguage}}')
		expect(await works()).toEqual([])
		await shot('settings-empty-role')
	})
})

test('C06–07,13,28–32 / B03–04 / R605–606 / S16–19,23 · 制作组、流程与作品设置', async () => {
	test.setTimeout(420000)
	await onStudio(test.info(), async (page, { workId }, shot) => {
		page.setDefaultTimeout(12000)
		// Obtain an actual approved style from a separate W4 project, not a synthetic StyleDto.
		const source = await createV8Project(
			page,
			test.info().outputPath('style-source'),
		)
		await publishV8Chapter(page, source.workId)
		const { assets } = await callCreator(page, 'bibleAssets.list', {
			workId: source.workId,
		})
		const styleRef = assets.find(
			(asset) => asset.kind === 'style',
		)?.currentContent
		if (!styleRef) throw new Error('没有定稿画风')
		const server = await localCrew(page)
		try {
			const settings = page.getByTestId('settings')
			const form = page.getByTestId('settings-content')
			const nav = (name: string) => page.getByTestId('nav-' + name).click()
			const tab = (name: string) => form.getByRole('tab', { name, exact: true })
			const button = (name: string) =>
				form.getByRole('button', { name, exact: true })
			const toggle = (name: string) =>
				form.getByRole('switch', { name, exact: true })
			const text = (name: string) =>
				form.getByRole('textbox', { name, exact: true })
			const combo = (name: string) =>
				form.getByRole('combobox', { name, exact: true })
			const dialog = page.getByRole('dialog')
			const save = () =>
				settings.getByRole('button', { name: '保存', exact: true }).click()
			const work = () => callCreator(page, 'workSettings.get', { workId })
			const plan = () => callCreator(page, 'workflow.get', { workId })
			const config = async () => {
				const c = await callCreator(page, 'config.get', {})
				if ('configError' in c) throw new Error(c.configError.reason)
				return c
			}
			await page.getByRole('link', { name: '设置', exact: true }).click()
			for (const role of [
				'producer',
				'archivist',
				'reviewer',
				'director',
				'art_supervisor',
				'painter',
				'writer',
			]) {
				await nav('role-' + role)
				await expect(combo('模型绑定')).toBeVisible()
				await expect(combo('快速模型')).toBeVisible()
				await expect(button('内置提示（只读）')).toBeVisible()
				if (role === 'painter') {
					await combo('差分快速模型').selectOption({ label: '快速模型' })
					await save()
					await expect
						.poll(
							async () =>
								(await config()).production.roleFastModels?.painterVariant,
						)
						.toBe('fast')
				}
			}
			await shot('settings-role')
			await combo('模型绑定').selectOption({ label: '主模型' })
			await combo('快速模型').selectOption({ label: '快速模型' })
			await toggle('检索原文').click()
			await text('追加要求').fill('对话要简短')
			await toggle('自动通过').click()
			await save()
			await expect
				.poll(async () => (await config()).production)
				.toMatchObject({
					roleModels: { writer: 'main' },
					roleFastModels: { writer: 'fast' },
					roleSettings: {
						writer: {
							toolPermissions: { source_search: false },
							promptAddition: '对话要简短',
							responsibilities: [
								{ stepId: 'chapter_write', autoAccept: false },
							],
						},
					},
				})
			await expect(text('追加要求')).toHaveValue('对话要简短')
			await expect(
				combo('快速模型').getByRole('option', { name: '沿用常规模型' }),
			).toHaveCount(1)
			await shot('settings-role-binding', combo('模型绑定'))
			await combo('快速模型').selectOption({ label: '沿用常规模型' })
			await save()
			await expect
				.poll(async () => (await config()).production.roleFastModels)
				.toEqual({ painterVariant: 'fast' })
			await expect(combo('快速模型').locator('option:checked')).toHaveText(
				'沿用常规模型',
			)
			await expect(text('追加要求')).toHaveValue('对话要简短')
			await expect(toggle('检索原文')).not.toBeChecked()
			await nav('creation')
			await tab('精简').click()
			await tab('4K').click()
			await tab('日本語').click()
			await tab('密集').click()
			await text('改编要求').fill('保留悬念')
			await toggle('文风审稿').click()
			await toggle('忠实度检查').click()
			await tab('精修').click()
			await save()
			await expect
				.poll(async () => (await config()).creationDefaults)
				.toMatchObject({
					adaptation: 'condensed',
					outputResolution: '4K',
					language: 'ja',
					stagingDensity: 'aggressive',
					requirements: '保留悬念',
					fidelityReview: false,
					styleReview: true,
					workflowPreset: 'refined',
				})
			await shot('settings-creation')
			await nav('workflow')
			for (const name of ['默认', '全自动', '精修']) {
				await tab(name).click()
				await expect(tab(name)).toHaveAttribute('aria-selected', 'true')
			}
			await expect(form).toContainText('共 5 轮')
			await page.getByTestId('flow-step-toggle-4').click()
			await page
				.getByTestId('flow-step-4')
				.getByRole('spinbutton', { name: '返修上限' })
				.fill('2')
			await expect(form).toContainText('共 3 轮')
			await expect(form).toContainText('自定义')
			await expect(page.getByTestId('flow-step-4')).not.toContainText(
				'使用占位图',
			)
			await page.getByTestId('flow-step-toggle-6').click()
			await page
				.getByTestId('flow-step-6')
				.getByRole('tab', { name: '等待', exact: true })
				.click()
			await toggle('完成后停顿').click()
			await text('停顿说明').fill('复查光影')
			await shot('settings-workflow', toggle('完成后停顿'))
			await button('另存预设').click()
			await dialog.getByLabel('预设名称').fill('光影精修')
			await dialog.getByRole('button', { name: '另存预设' }).click()
			await expect
				.poll(async () =>
					(await callCreator(page, 'workflow.presets.list', {})).presets
						.find((p) => p.name === '光影精修')
						?.steps.find((s) => s.stepId === 'chapter_paint'),
				)
				.toMatchObject({
					pauseAfter: true,
					pauseNote: '复查光影',
					failurePolicy: 'stop_and_wait',
				})
			await expect(tab('光影精修')).toBeVisible()
			await page.goto(page.url().split('#')[0] + '#/studio')
			await page.getByRole('button', { name: '作品设置', exact: true }).click()
			await page.getByRole('link', { name: '完整作品设置' }).click()
			await expect(text('作品名称')).toHaveValue('雾港夜色')
			const mode = async (field: string, custom: boolean) => {
				const row = page.getByTestId('work-' + field)
				const item = row.getByRole('tab', {
					name: custom ? '本作自定' : /跟随全局/,
				})
				if ((await item.getAttribute('aria-selected')) !== 'true')
					await item.click()
			}
			await mode('adaptation', true)
			await tab('忠实').click()
			await mode('outputResolution', true)
			await tab('2K').click()
			await mode('fidelityReview', false)
			await mode('styleReview', true)
			if ((await toggle('文风审稿').getAttribute('aria-checked')) === 'true')
				await toggle('文风审稿').click()
			await save()
			await expect
				.poll(async () => (await work()).overrides)
				.toMatchObject({
					adaptation: 'faithful',
					outputResolution: '2K',
					styleReview: false,
				})
			await expect
				.poll(
					async () =>
						(await plan()).steps.find((s) => s.stepId === 'chapter_review')
							?.enabled,
				)
				.toBe(false)
			await mode('outputResolution', false)
			await mode('styleReview', false)
			await save()
			await expect
				.poll(async () => (await work()).settings)
				.toMatchObject({
					adaptation: 'faithful',
					outputResolution: '4K',
					styleReview: true,
				})
			expect((await work()).overrides).not.toHaveProperty('outputResolution')
			await shot('work-settings')
			await nav('appearance')
			await expect(form).toContainText('画风参考')
			await expect(form).toContainText('暂无可用画风')
			await form.locator('input[type=color]').fill('#236782')
			await text('标记名称').fill('强调')
			await button('添加标记').click()
			await text('样式声明').fill('font-weight: bold;')
			await form
				.getByRole('checkbox', { name: '逐字应用', exact: true })
				.click()
			await save()
			await expect
				.poll(async () => (await work()).settings)
				.toMatchObject({
					accent: '#236782',
					customMarks: { 强调: { perChar: true, css: 'font-weight: bold;' } },
				})
			await shot('work-settings-appearance')
			await button('恢复派生取色').click()
			await save()
			await expect
				.poll(async () => (await work()).settings.accent)
				.toBeUndefined()
			const style = await callCreator(page, 'styleLibrary.createFromWork', {
				workId: source.workId,
				styleRef,
				name: '雾港水彩',
			})
			expect(style.status).toBe('ready')
			const negativePrompts = ['硬边阴影', '粗黑轮廓']
			await callCreator(page, 'styleLibrary.updateDescription', {
				styleId: style.id,
				userDescription: '浅蓝水彩',
				negativePrompts,
			})
			await nav('work')
			await nav('appearance')
			await expect(form).toContainText('硬边阴影')
			await button('用于本作').click()
			await expect(form).toContainText('本作已选')
			await expect(form.getByText('雾港水彩', { exact: true })).toHaveCount(1)
			const reference = await callCreator(page, 'styleLibrary.workReference', {
				workId,
			})
			expect(reference).toMatchObject({ styleId: style.id, negativePrompts })
			expect(reference.samples.length).toBeGreaterThan(0)
			await shot('work-settings-style')
			await nav('rules')
			await button('添加规则').click()
			await text('规则内容').fill('保留支线')
			await button('保存规则').click()
			await expect(form).toContainText('保留支线')
			await button('添加规则').click()
			await combo('适用职务').selectOption('writer')
			await combo('适用章节').selectOption({ index: 1 })
			await text('规则内容').fill('首章保留提灯意象')
			await button('保存规则').click()
			const rules = async () =>
				(await callCreator(page, 'crew.rules.list', { workId })).rules
			await expect.poll(rules).toHaveLength(2)
			expect(
				(await rules()).find((r) => r.role === 'writer')?.scopeChapterId,
			).toBeTruthy()
			expect(
				(await rules()).find((r) => r.role === 'all')?.scopeChapterId,
			).toBeNull()
			await shot('work-settings-rules')
			await button('删除规则').first().click()
			await dialog.getByRole('button', { name: '确认' }).click()
			await expect.poll(rules).toHaveLength(1)
			await nav('role-writer')
			const fastMode = (name: string) =>
				form
					.getByRole('tablist', { name: '快速模型', exact: true })
					.getByRole('tab', { name })
			const roleSettings = () =>
				callCreator(page, 'crew.roleSettings.get', { workId, role: 'writer' })
			await fastMode('本作自定').click()
			await combo('快速模型').selectOption({ label: '快速模型' })
			await save()
			await expect.poll(roleSettings).toMatchObject({
				fastBinding: 'fast',
				effectiveFastBinding: { source: 'work' },
			})
			await expect(fastMode('本作自定')).toHaveAttribute(
				'aria-selected',
				'true',
			)
			await fastMode('跟随全局').click()
			await save()
			await expect.poll(roleSettings).toMatchObject({
				fastBinding: null,
				effectiveFastBinding: { source: 'regular' },
			})
			await expect(fastMode('跟随全局')).toHaveAttribute(
				'aria-selected',
				'true',
			)
			await form
				.getByRole('tablist', { name: '追加要求' })
				.getByRole('tab', { name: '本作自定' })
				.click()
			await text('追加要求').fill('只修改叙述语')
			await save()
			await expect
				.poll(
					async () =>
						(
							await callCreator(page, 'crew.roleSettings.get', {
								workId,
								role: 'writer',
							})
						).promptSource,
				)
				.toBe('work')
			await nav('workflow')
			await tab('全自动').click()
			await save()
			await expect
				.poll(async () => (await plan()).manualChecks)
				.toMatchObject({
					outline: false,
					illustrations: false,
					style: false,
					characters: false,
					firstChapter: false,
				})
			await button('添加自定义检查').click()
			await text('检查要求').fill('检查人物称谓是否一致')
			await save()
			await expect
				.poll(
					async () =>
						(await plan()).steps.find((s) => s.kind === 'custom_check')
							?.requirement,
				)
				.toBe('检查人物称谓是否一致')
			await shot('work-settings-workflow')
			const chapters = (await callCreator(page, 'crew.chapters', { workId }))
				.rows
			await combo('应用范围').selectOption(chapters[1].chapterId)
			await page.getByTestId('flow-step-toggle-4').click()
			await page
				.getByTestId('flow-step-4')
				.getByRole('switch', { name: '启用步骤' })
				.click()
			await save()
			await expect
				.poll(
					async () =>
						(
							await callCreator(page, 'workflow.get', {
								workId,
								chapterId: chapters[1].chapterId,
							})
						).steps.find((s) => s.kind === 'chapter_review')?.enabled,
				)
				.toBe(false)
			expect(
				(await plan()).steps.find((s) => s.kind === 'chapter_review')?.enabled,
			).toBe(true)
		} finally {
			await server.close()
		}
	})
})
