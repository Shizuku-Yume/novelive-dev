import { once } from 'node:events'
import { writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { kernelSse, textSse } from '../fixtures/kernel-sse'
import { picture } from './support/pictures'
import { callCreator, publishV8Chapter } from './support/project'
import { configureCrew, onStudio } from './support/studio'

test('R611–613 · 设定集、素材与出处', async () => {
	await onStudio(
		test.info(),
		async (page, { workId, secondWorkId }, shot, resize) => {
			page.setDefaultTimeout(20000)
			const { candidateAssetId: assetId, candidateId } = await publishV8Chapter(
				page,
				workId,
				{ artwork: true },
			)
			const read = () =>
				callCreator(page, 'bibleAssets.get', { workId, assetId })
			const before = await read()
			const archive = await callCreator(page, 'bibleAssets.list', { workId })
			const b = (name: string) =>
				page.getByRole('button', { name, exact: true })
			const tab = (name: string) =>
				page.getByRole('tab', { name, exact: true }).click()
			const pane = page.getByTestId('bible-main')
			await b('设定集').click()
			await expect(pane).toContainText('爱丽丝')
			await expect(pane).toContainText('Alice')
			await expect(pane).toContainText('金色及肩短发')
			await expect(page.getByRole('searchbox')).toHaveCount(0)
			await expect(
				page
					.getByTestId('bible')
					.getByRole('button', { name: '返回', exact: true }),
			).toHaveCount(0)
			await expect(
				page
					.getByRole('button', { name: '基于候选修改' })
					.filter({ visible: true }),
			).toHaveCount(1)
			await resize(1440, 900)
			await expect
				.poll(() => pane.evaluate((el) => el.scrollHeight - el.clientHeight))
				.toBe(0)
			await expect(pane.locator('[data-tile-variant="portrait"]')).toHaveCSS(
				'width',
				'180px',
			)
			await expect(
				pane.locator('[data-tile-variant="expression"]').first(),
			).toHaveCSS('height', '120px')
			await shot('bible', undefined, async (width) => {
				await expect(
					page.getByTestId('bible').locator('[data-pane-width="300"]'),
				).toBeVisible({ visible: width >= 1600 })
			})
			const hero = pane.getByTestId('bible-picture').first()
			const replace = hero.getByRole('button', { name: '换成我的图' })
			await expect(replace.locator('..')).toHaveCSS('opacity', '0')
			await hero.hover()
			await expect(replace.locator('..')).toHaveCSS('opacity', '1')
			await page.mouse.move(0, 0)
			await replace.focus()
			await expect(replace.locator('..')).toHaveCSS('opacity', '1')
			await expect(hero.getByRole('button', { name: '重画这张' })).toBeVisible()
			await shot('bible-profile')
			await b('让制作组改').click()
			await expect(page.getByTestId('shell-session')).toContainText('爱丽丝')
			await page.keyboard.press('Escape')
			await expect(page.getByTestId('shell-session')).toBeHidden()
			await b('上传参考资料').click()
			await page.getByLabel('补充说明').fill('脸部光影')
			await tab('脸部')
			await shot('bible-references')
			await page
				.getByTestId('reference-options')
				.locator('input[type=file]')
				.setInputFiles({
					name: '参考.webp',
					mimeType: 'image/webp',
					buffer: await picture('awu-standing'),
				})
			await expect
				.poll(async () =>
					(await read()).references.some(
						(ref) => ref.referenceKind === 'face' && ref.note === '脸部光影',
					),
				)
				.toBe(true)
			const after = await read()
			expect(after.asset?.currentContent).toEqual(before.asset?.currentContent)
			expect(after.asset?.status).toBe(before.asset?.status)
			expect(after.asset?.revision).toBe(before.asset?.revision)
			expect(after.candidateGroupIds).toEqual(before.candidateGroupIds)
			await expect(pane).toContainText('脸部光影')
			await tab('地点')
			const place = archive.bible.location[0]
			await expect(pane).toContainText(place.description)
			await expect(pane.locator('[data-zoom-cap=location]')).toBeVisible()
			await expect(pane.locator('[data-tile-variant=scene]').first()).toHaveCSS(
				'width',
				'240px',
			)
			await shot('bible-places')
			await tab('插图')
			await expect(pane.getByTestId('bible-picture').first()).toBeVisible()
			await shot('bible-gallery')
			await tab('画风')
			await expect(pane).toContainText('参考来源')
			await expect(pane).toContainText(archive.bible.style[0].description)
			await shot('bible-style')
			await tab('世界与术语')
			await expect(pane).toContainText('晨光启程')
			await expect(pane).toContainText(place.description)
			await shot('bible-world')
			await b('译名表').click()
			await expect(page.getByTestId('translations')).toContainText(
				'爱丽丝随身携带的复古铜框提灯',
			)
			for (const name of ['原文', '译名', '注音'])
				await expect(page.getByTestId('translations')).toContainText(name)
			const link = page
				.getByTestId('translations')
				.getByTestId('source-link')
				.first()
			await expect(link).toBeVisible()
			await link.click()
			await expect(page.getByTestId('reader')).toContainText('提灯')
			await page.keyboard.press('Escape')
			await expect(page.getByTestId('translations')).toBeVisible()
			await b('世界观').click()
			await page.getByLabel('截至章节').selectOption('ch0001')
			await expect(pane).toContainText('雨夜初遇')
			await expect(pane).not.toContainText('晨光启程')
			await shot('bible-cutoff')
			await page.getByLabel('截至章节').selectOption('')
			await expect(pane).toContainText('晨光启程')
			await page.getByLabel('分卷').selectOption(secondWorkId)
			await expect(page.getByTestId('shell-current-work')).toContainText(
				'海港灯影',
			)
			await expect(pane).not.toContainText('晨光启程')
			await page.getByLabel('分卷').selectOption(workId)
			await expect(pane).toContainText('晨光启程')
			await tab('待确认')
			await expect(pane.getByTestId('bible-picture').first()).toBeVisible()
			await shot('bible-pending')
			await tab('角色')
			expect(archive.bible.relation).toHaveLength(0)
			await expect(page.getByText('相关角色', { exact: true })).toHaveCount(0)
			await expect(page.getByTestId('bible')).toContainText('出现位置')
			await expect(b('基于候选修改')).toBeVisible()
			expect(candidateId).toBeTruthy()
			await tab('原文')
			await expect(page.getByTestId('reader')).toContainText('踏进旧校舍走廊')
			await shot('bible-source')
			await page
				.getByTestId('reader')
				.getByRole('button', { name: '返回', exact: true })
				.click()
			await expect(b('基于候选修改')).toBeVisible()
			await b('基于候选修改').click()
			await expect
				.poll(() => page.evaluate(() => history.state?.usr))
				.toMatchObject({ assetId, candidateId })
		},
		async (root) => {
			const source = join(root, '雾港夜色.txt')
			await writeFile(
				source,
				`第一章 旧校舍走廊

爱丽丝提着复古铜框提灯，踏进旧校舍走廊。她在门边发现了一把钥匙。
她听到窗外的雨落在石阶上，从走廊尽头传来猫的叫声。

第二章 雨中的提灯

爱丽丝打开了窄门，灯光照见墙边的旧画。
她记下画框背面的地址，走出屋子。
`,
			)
			return source
		},
		{ libraryHost: true },
	)
})

test('C17 R611 R612 · 有据的关系和变化由资料员写入，按卷章回读', async () => {
	await onStudio(
		test.info(),
		async (page, { workId }, shot) => {
			page.setDefaultTimeout(15000)
			const source = (
				await callCreator(page, 'bibleAssets.sourcePage', { workId })
			).items
			const first = source[0]
			const chosen = source[1]
			const replies: Response[] = []
			const server = createServer(async (req, res) => {
				req.resume()
				const next = replies.shift()
				if (!next) {
					res.writeHead(500).end()
					return
				}
				res
					.writeHead(200, { 'Content-Type': 'text/event-stream' })
					.end(await next.text())
			})
			try {
				server.listen(0, '127.0.0.1')
				await once(server, 'listening')
				const address = server.address()
				if (!address || typeof address === 'string')
					throw new Error('No local reference endpoint')
				await configureCrew(page, 'http://127.0.0.1:' + address.port)
				const { session } = await callCreator(page, 'session.open', {
					workId,
					role: 'archivist',
					anchorKind: 'import',
					anchorId: first.anchor.importId,
					origin: 'user',
				})
				const write = async (
					collection: string,
					entry: { id: string } & Record<string, unknown>,
				) => {
					const text = '已核对：' + entry.id
					replies.push(
						kernelSse('bible_write', { collection, entry }),
						textSse(text),
					)
					await callCreator(page, 'session.send', {
						workId,
						sessionId: session.sessionId,
						text: '核对设定：' + entry.id,
					})
					await expect
						.poll(
							async () =>
								(
									await callCreator(page, 'session.get', {
										workId,
										sessionId: session.sessionId,
									})
								).entries.at(-1)?.text,
						)
						.toBe(text)
				}
				const common = {
					status: 'confirmed',
					firstSeenChapter: first.chapterId,
				}
				const at = {
					chapterId: chosen.chapterId,
					paragraphId: chosen.paragraphId,
				}
				await write('character', {
					...common,
					id: 'alice',
					major: true,
					name: '爱丽丝',
					originalName: 'Alice',
					aliases: ['爱丽'],
					appearance: {
						description: '穿着深色外套',
						keyColors: { hair: '棕色', eyes: '浅蓝', clothing: '深灰' },
						anchorFeatures: ['短发', '圆框眼镜'],
					},
					voice: {
						notes: '音色温和',
						samples: [
							{ paragraphId: first.paragraphId, quote: first.text },
							{ paragraphId: chosen.paragraphId, quote: chosen.text },
						],
					},
					knows: [{ chapterId: chosen.chapterId, fact: '钥匙在门边' }],
					changes: [
						{
							chapterId: chosen.chapterId,
							field: 'identity',
							value: '成为守钥人',
						},
					],
					evidence: [at],
				})
				await write('character', {
					...common,
					id: 'cat',
					name: '小猫',
					aliases: [],
				})
				await write('relation', {
					...common,
					id: 'hall',
					from: 'alice',
					to: 'cat',
					description: '爱丽丝循着小猫的叫声寻找它。',
					evidence: [at],
				})
				const archive = await callCreator(page, 'bibleAssets.list', { workId })
				expect(archive.bible.relation).toContainEqual(
					expect.objectContaining({
						from: 'alice',
						to: 'cat',
						description: '爱丽丝循着小猫的叫声寻找它。',
					}),
				)
				expect(
					archive.citations?.find((row) => row.target.id === 'alice')?.citation,
				).toEqual(chosen.citation)
				await page.getByRole('button', { name: '设定集', exact: true }).click()
				const main = page.getByTestId('bible-main')
				for (const value of ['Alice', '浅蓝', '圆框眼镜', '钥匙在门边'])
					await expect(main).toContainText(value)
				await expect(page.getByTestId('bible')).toContainText(
					'爱丽丝循着小猫的叫声寻找它。',
				)
				await main.getByText('变化时间线', { exact: true }).click()
				await expect(main).toContainText('成为守钥人')
				await main.getByText('语音例句', { exact: true }).click()
				await expect(main).toContainText(chosen.text)
				await shot('bible-relations')
				await main.getByTestId('source-link').last().click()
				await expect(page.getByTestId('reader').locator('mark')).toHaveText(
					chosen.text,
				)
			} finally {
				await server[Symbol.asyncDispose]()
			}
		},
		undefined,
		{ libraryHost: true },
	)
})
