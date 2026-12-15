import { expect, test } from '@playwright/test'
import { illustrated } from './support/illustrated'
import { draw, picture, pictureServer } from './support/pictures'
import { callCreator } from './support/project'
import { onStudio } from './support/studio'

test('审阅与回看：目录、插图、画风、造型', async () => {
	test.setTimeout(420000)
	await onStudio(
		test.info(),
		async (page, { workId, secondWorkId }, shot) => {
			page.setDefaultTimeout(13000)
			page.on('console', (msg) => {
				if (msg.type() === 'error')
					console.log('error', msg.text().slice(0, 220))
			})
			const server = await pictureServer(page)
			try {
				const b = (name: string) =>
					page.getByRole('button', { name, exact: true })
				const stage = async (name: string) =>
					page
						.getByRole('navigation', { name: '制作流程' })
						.getByRole('button', { name, exact: true })
						.click({ timeout: 18000 })
				const items = async () =>
					(await callCreator(page, 'crew.items', { workId, status: 'open' }))
						.items
				const outline = () =>
					callCreator(page, 'workflow.outline.get', { workId })
				const gate = (kind: string) =>
					expect
						.poll(
							async () =>
								(await items()).map((x) => x.decisionRef?.decisionKind),
							{ timeout: 40000 },
						)
						.toContain(kind)
				const back = () => b('返回制作台').click()
				const chapters = (await outline()).chapters
				expect(chapters.length).toBeGreaterThan(2)
				await callCreator(page, 'workflow.update', {
					workId,
					scopeKind: 'work',
					steps: [
						{
							stepId: 'chapter_inspect',
							enabled: false,
							role: 'art_supervisor',
							gate: 'auto',
						},
					],
				})
				await b('开始制作').click()
				await gate('outline')
				await stage('目录')
				await expect(b('确认目录')).toBeEnabled()
				await shot('review-outline')
				await b('查看原文').click()
				await expect(page.getByTestId('outline')).toContainText(
					'发现了一把钥匙',
				)
				await b('返回目录').click()
				await b('批量选择').click()
				await b('全选本卷').click()
				await shot('outline-bulk')
				await b('不参与改编').click()
				await expect
					.poll(async () => (await outline()).draft?.participation?.length)
					.toBe(1)
				await b('取消批量').click()
				await b('放弃修改').click()
				await expect.poll(async () => (await outline()).draft).toBeNull()
				const discarded = async () => {
					await b('放弃修改').click()
					await expect.poll(async () => (await outline()).draft).toBeNull()
					await expect(b('放弃修改')).toHaveCount(0)
				}
				const checkStructure = async (kind: string) => {
					await expect
						.poll(async () => (await outline()).draft?.changes?.at(-1)?.kind)
						.toBe(kind)
				}
				await b('拆分').click()
				await page.getByLabel('新标题').fill('发现钥匙')
				await expect(b('保存')).toBeDisabled()
				await b('从这里拆分').nth(1).click()
				await b('保存').click()
				await checkStructure('split')
				await discarded()
				await b('与下章合并').click()
				await checkStructure('merge')
				await discarded()
				await b('删除章节').click()
				await checkStructure('exclude')
				await discarded()
				await b('卷设置').click()
				await b('整卷不参与改编').click()
				await expect
					.poll(async () => (await outline()).draft?.participation?.[0])
					.toMatchObject({
						volumeId: chapters[0].volumeId,
						participatesInAdaptation: false,
					})
				await discarded()
				await b('卷改名').click()
				await page.getByLabel('新标题').fill('港口记事')
				await b('保存').click()
				await expect
					.poll(async () => (await outline()).draft?.renames?.[0])
					.toMatchObject({ kind: 'volume', title: '港口记事' })
				await discarded()
				const directory = page.getByTestId('directory')
				await directory.getByText(chapters[2].title, { exact: true }).click()
				await b('从本章拆卷').click()
				await page.getByLabel('新标题').fill('港口记事')
				await b('保存').click()
				await checkStructure('splitVolume')
				await b('恢复原始划分').click()
				await checkStructure('restoreOriginal')
				await discarded()
				await b('卷设置').click()
				await directory.getByText(chapters[0].title, { exact: true }).click()
				await b('改名').click()
				await page.getByLabel('新标题').fill('雾中的旧校舍')
				await b('保存').click()
				await b('下移').click()
				await expect
					.poll(async () => (await outline()).draft?.moves?.length)
					.toBe(1)
				await back()
				await stage('目录')
				await expect(page.getByTestId('directory')).toContainText(
					'雾中的旧校舍',
				)
				await b('整理建议').click()
				const composer = page
					.getByTestId('session-compose')
					.getByRole('textbox')
				await composer.fill('确认')
				await composer.press('Enter')
				await expect
					.poll(async () => (await outline()).chapters[1].title)
					.toBe('雾中的旧校舍')
				await expect(page.getByTestId('outline')).toContainText('回看目录')
				await page.keyboard.press('Escape')
				await back()
				await gate('screen_illustrations')
				await stage('插图')
				await expect(page.getByTestId('source-image')).toHaveCount(6)
				await b('取消全选').click()
				await b('全选').click()
				await b('插图 2').click()
				await b('分类与说明').first().click()
				await page.getByLabel('分类', { exact: true }).fill('地点')
				await page.getByLabel('说明', { exact: true }).fill('灯塔与海湾')
				await b('完成').click()
				await shot('review-illustrations')
				await b('上传参考图').click()
				await page
					.getByTestId('reference-only')
					.locator('input')
					.setInputFiles({
						name: '参考.webp',
						mimeType: 'image/webp',
						buffer: await picture('awu-standing'),
					})
				await expect
					.poll(
						async () =>
							(
								await callCreator(page, 'bibleAssets.listReferences', {
									workId,
									assetId: 'main_visual',
								})
							).references.length,
					)
					.toBe(1)
				await expect(
					(
						await callCreator(page, 'bibleAssets.list', { workId })
					).assets.filter((a) => a.kind === 'style'),
				).toHaveLength(0)
				await back()
				await stage('插图')
				await expect(page.getByTestId('illustrations')).toContainText(
					'灯塔与海湾',
				)
				await expect(page.getByTestId('illustrations')).toContainText(
					'保留 5 张',
				)
				for (let i = 0; i < 4; i++)
					await draw(page, workId, 'main_visual', 'main-visual')
				await b('确认取舍').click()
				const images = await callCreator(page, 'canvas.get', {
					workId,
					kind: 'illustrations',
				})
				expect(images.illustrations?.[0]).toMatchObject({
					category: '地点',
					note: '灯塔与海湾',
					screenedBy: 'user',
				})
				expect(images.illustrations?.[1]).toMatchObject({ keep: false })
				await gate('choose_style')
				await stage('画风')
				await expect(b('确认画风')).toBeEnabled()
				await expect(
					page.getByRole('button', { name: /^候选 [1-4]$/ }),
				).toHaveCount(4)
				await b('编辑描述').click()
				await page
					.getByLabel('描述', { exact: true })
					.fill('低饱和的港口和偏冷的水彩夜色')
				await page.getByLabel('排除词').fill('高饱和霓虹')
				await b('添加').click()
				await b('完成').click()
				await shot('review-visual', undefined, async () => {
					await expect(b('带意见重出候选')).toBeInViewport({ ratio: 1 })
				})
				await back()
				await stage('画风')
				await expect(page.getByTestId('visual')).toContainText('高饱和霓虹')
				await expect(page.getByTestId('visual')).toContainText(
					'低饱和的港口和偏冷的水彩夜色',
				)
				await callCreator(page, 'crew.stop', { workId })
				await b('确认画风').click()
				await expect(page.getByTestId('studio')).toBeVisible()
				await callCreator(page, 'bibleAssets.replaceUpload', {
					workId,
					assetId: 'alice/casual/neutral',
					kind: 'character',
					anchorId: 'alice',
					targetRevision: 0,
					dataBase64: (await picture('awu-standing')).toString('base64'),
				})
				for (let i = 0; i < 3; i++)
					await draw(page, workId, 'alice/casual/neutral', 'character')
				await b('继续制作').click()
				await gate('choose_outfit')
				await stage('主要角色')
				await expect(b('采用造型')).toBeEnabled()
				await shot('review-characters')
				await b('候选 2').click()
				await callCreator(page, 'crew.stop', { workId })
				const original = await callCreator(page, 'bibleAssets.get', {
					workId,
					assetId: 'alice/casual/neutral',
				})
				await b('采用造型').click()
				await expect
					.poll(
						async () =>
							(
								await callCreator(page, 'bibleAssets.get', {
									workId,
									assetId: 'alice/casual/neutral',
								})
							).asset?.revision,
					)
					.toBe((original.asset?.revision ?? 0) + 1)
				await expect(page.getByTestId('studio')).toBeVisible()
				await stage('主要角色')
				await expect(page.getByTestId('visual')).toContainText('回看主要角色')
				await shot('revisit-characters')
				await page.getByLabel('修改意见').fill('保留深色风衣')
				await b('带意见重出候选').click()
				await expect(page.getByTestId('selected-pictures')).toContainText(
					'爱丽丝',
				)
				await expect(page.getByLabel('重画原因')).toHaveValue(/保留深色风衣/)

				await back()
				await stage('画风')
				await shot('revisit-visual')
				await b('存入画风库').click()
				await expect
					.poll(async () =>
						(await callCreator(page, 'styleLibrary.list', {})).styles.map(
							(s) => s.name,
						),
					)
					.toContain('雾港夜色')
				await back()
				await stage('画风')
				await page
					.getByTestId('visual')
					.getByRole('button', { name: '雾港夜色', exact: true })
					.click()
				await b('使用此参考').click()
				await expect
					.poll(
						async () =>
							(
								await callCreator(page, 'styleLibrary.workReference', {
									workId,
								})
							).styleId,
					)
					.toBe((await callCreator(page, 'styleLibrary.list', {})).styles[0].id)
				await back()
				await stage('画风')
				await expect(page.getByTestId('visual')).toContainText(
					'参考：画风库 · 雾港夜色',
				)
				await shot('revisit-library')
				await back()
				await stage('导入')
				await shot('revisit-import')
				await back()
				await stage('目录')
				await b('不参与改编').click()
				await b('查看影响').click()
				await expect(page.getByTestId('impact')).toBeVisible()
				await shot('revisit-exclusion')
				await b('放弃修改').click()
				await b('改名').click()
				await page.getByLabel('新标题').fill('雨中的提灯')
				await b('保存').click()
				await b('查看影响').click()
				await shot('revisit-outline')
				await b('应用修改').click()
				await expect
					.poll(async () => (await outline()).chapters[0].title)
					.toBe('雨中的提灯')
				expect(
					(
						await callCreator(page, 'workflow.outline.get', {
							workId: secondWorkId,
						})
					).draft,
				).toBeNull()
				await expect(page.getByTestId('studio')).toBeVisible()
				await draw(page, workId, 'alice/casual/neutral', 'character')
				await stage('主要角色')
				await b('候选 1').click()
				await b('查看影响').click()
				await expect(page.getByTestId('impact')).toBeVisible()
				await expect(b('重画列出范围')).toBeVisible()
				await shot('revisit-look-impact')
				await b('只采用新依据，保留现有画面').click()
				await expect(page.getByTestId('studio')).toBeVisible()
				await expect
					.poll(
						async () =>
							(
								await callCreator(page, 'bibleAssets.get', {
									workId,
									assetId: 'alice/casual/neutral',
								})
							).asset?.revision,
					)
					.toBe((original.asset?.revision ?? 0) + 2)
				await page
					.getByTestId('studio')
					.getByText('第二卷 海港灯影', { exact: true })
					.first()
					.click()
				await expect(page.getByTestId('shell-current-work')).toContainText(
					'海港灯影',
				)
				await stage('目录')
				await b('继续核对').click()
				await expect(b('放弃核对')).toBeVisible()
				await b('改名').click()
				await page.getByLabel('新标题').fill('将被放弃的修改')
				await b('保存').click()
				await expect
					.poll(
						async () =>
							(
								await callCreator(page, 'workflow.outline.get', {
									workId: secondWorkId,
								})
							).draft?.renames?.[0].title,
					)
					.toBe('将被放弃的修改')
				await b('放弃核对').click()
				await b('确认').click()
				await expect(page.getByTestId('studio')).toBeVisible()
				const cancelled = await callCreator(page, 'workflow.outline.get', {
					workId: secondWorkId,
				})
				expect(cancelled.draft).toBeNull()
				expect(cancelled.chapters[0].title).not.toBe('将被放弃的修改')
			} finally {
				await server.close()
			}
		},
		illustrated,
	)
})
