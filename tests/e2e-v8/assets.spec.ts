import { expect, test } from '@playwright/test'
import { draw, picture, pictureServer } from './support/pictures'
import { callCreator } from './support/project'
import { onStudio } from './support/studio'

test('C21–C24、R610/613、S38–40、S42：同类失败、六种处理、真实重画批次', async () => {
	test.setTimeout(420000)
	await onStudio(test.info(), async (page, { workId }, shot) => {
		page.setDefaultTimeout(16000)
		page.on('console', (msg) => {
			if (msg.type() === 'error') console.log('error', msg.text().slice(0, 260))
		})
		const server = await pictureServer(page)
		try {
			const b = (name: string) =>
				page.getByRole('button', { name, exact: true })
			const tab = (name: string) =>
				page.getByRole('tab', { name, exact: true }).click()
			const items = async () =>
				(
					await callCreator(page, 'crew.items', { workId, status: 'open' })
				).items.filter((x) => x.failedAttemptId)
			const book = async () =>
				(await callCreator(page, 'bibleAssets.list', { workId })).assets
			const asset = async (assetId: string) =>
				(await callCreator(page, 'bibleAssets.get', { workId, assetId })).asset
			await callCreator(page, 'workflow.applyPreset', {
				workId,
				preset: 'full_auto',
			})
			await callCreator(page, 'crew.start', { workId, autoStart: true })
			await expect
				.poll(
					async () =>
						(await callCreator(page, 'crew.chapters', { workId })).rows.map(
							(r) => r.published,
						),
					{ timeout: 85000 },
				)
				.toEqual([true, true])
			server.inspect = true
			const inputs = [
				'cg-harbor',
				'cg-tower',
				'cg-book',
				'cg-shore',
				'cg-room',
				'cg-sky',
			]
			const originals = [
				'old-lighthouse',
				'tide-bookshop',
				'key-art',
				'harbor-pier',
				'old-lighthouse',
				'tide-bookshop',
			]
			for (const [index, assetId] of inputs.entries()) {
				await callCreator(page, 'bibleAssets.replaceUpload', {
					workId,
					assetId,
					targetRevision: 0,
					anchorId: 'ch0002',
					kind: 'cg',
					dataBase64: (await picture(originals[index])).toString('base64'),
				})
				await draw(page, workId, assetId, 'cg', true)
			}
			server.inspect = false
			const failures = await items()
			expect(failures).toHaveLength(6)
			expect(new Set(failures.map((e) => e.itemId)).size).toBe(6)
			expect(new Set(failures.map((e) => e.failedAttemptId)).size).toBe(6)
			await b('素材出错').click()
			await expect(b('挑选候选')).toBeVisible()
			const actions = page.getByTestId('error-actions')
			await expect(actions.getByRole('button')).toHaveCount(6)
			await expect(page.getByTestId('resolution')).toContainText(
				'灯塔的光束方向',
			)
			await expect(page.getByTestId('failed-image')).toBeInViewport()
			await shot('asset-error', undefined, async (width) => {
				await expect(b('挑选候选')).toBeInViewport()
				if (width < 1440) return
				for (const viewport of ['error-content', 'error-actions']) {
					expect(
						await page
							.getByTestId(viewport)
							.evaluate((e) => e.scrollHeight - e.clientHeight),
					).toBeLessThanOrEqual(1)
				}
			})
			const next = () => b('查看下一张').click()
			const done = async (index: number) => {
				await expect
					.poll(async () => (await items()).map((x) => x.itemId), {
						timeout: 30000,
					})
					.not.toContain(failures[index].itemId)
				await expect.poll(async () => (await items()).length).toBe(5 - index)
			}
			const first = failures[0]
			const initial = await asset(first.target.id)
			await b('挑选候选').click()
			await expect(b('采用这张')).toBeEnabled()
			await shot('asset-choice')
			await b('采用这张').click()
			await done(0)
			expect((await asset(first.target.id))?.revision).toBe(
				(initial?.revision ?? 0) + 1,
			)
			expect(
				(await callCreator(page, 'crew.item', { workId, itemId: first.itemId }))
					.status,
			).toBe('resolved')
			expect((await items())[0].failedAttemptId).toBe(
				failures[1].failedAttemptId,
			)
			await next()
			await b('跳过这张').click()
			await done(1)
			expect(
				(
					await callCreator(page, 'crew.item', {
						workId,
						itemId: failures[1].itemId,
					})
				).status,
			).toBe('resolved')
			expect(
				(
					await callCreator(page, 'workflow.publication', {
						workId,
						chapterId: 'ch0002',
					})
				).playable,
			).toBe(true)
			await next()
			await b('先用占位发布').click()
			await done(2)
			expect(await asset(failures[2].target.id)).toMatchObject({
				status: 'placeholder',
			})
			expect(
				await callCreator(page, 'crew.item', {
					workId,
					itemId: failures[2].itemId,
				}),
			).toMatchObject({ sourceKind: 'placeholder', status: 'open' })
			await next()
			await b('改画面再画').click()
			await page.getByLabel('修改意见').fill('改成海湾远景')
			await b('比较方案').click()
			await expect(page.getByTestId('visual-plan')).toContainText(
				'近景里的灯塔',
			)
			await expect(page.getByTestId('visual-plan')).toContainText(
				'把灯塔移到海湾远端',
			)
			expect((await items())[0].failedAttemptId).toBe(
				failures[3].failedAttemptId,
			)
			await shot('asset-plan')
			await b('采用新方案').click()
			await done(3)
			await expect
				.poll(async () => (await asset(failures[3].target.id))?.status)
				.toBe('drawn')
			await next()
			await b('换说法重试').click()
			await page.getByLabel('修改意见').fill('让岸边留一道微光')
			await b('提交重试').click()
			await done(4)
			await expect
				.poll(async () => (await asset(failures[4].target.id))?.status)
				.toBe('drawn')
			await next()
			server.hold = true
			const last = failures[5]
			const failedAttemptId = last.failedAttemptId
			const expectedRevision = last.target.revision
			if (!failedAttemptId || typeof expectedRevision !== 'number')
				throw new Error('缺少失败标识或版本。')
			const assetId = last.target.id
			const rival = await callCreator(page, 'workflow.asset.proposeVisual', {
				workId,
				assetId,
				itemId: last.itemId,
				expectedRevision,
				failedAttemptId,
				instruction: '灯塔改在远端',
			})
			const ref = rival.item.decisionRef
			if (!ref) throw new Error('缺少改画面决定。')
			const before = server.requests.length
			await b('原样重试').click()
			await expect(page.getByTestId('resolution')).toContainText('处理中')
			await expect.poll(() => server.requests.length).toBeGreaterThan(before)
			await expect(page.getByTestId('asset-error')).toContainText(
				'出错图片 · 1',
			)
			await expect(
				page
					.getByTestId('asset-error')
					.getByRole('button')
					.filter({ hasText: '处理中' }),
			).toHaveCount(1)
			// The retry has already claimed this failure. A late approval must
			// report the winning action, not approve the rival plan or draw twice.
			const { receipt } = await callCreator(page, 'session.proposal.resolve', {
				workId,
				proposalId: ref.proposalId,
				gateId: ref.gateId,
				itemId: ref.itemId,
				partId: ref.partId,
				target: ref.target,
				expectedRevision: ref.resultRevision,
				decision: 'approve',
				decisionId: crypto.randomUUID(),
				selection: {
					assetId,
					failedAttemptId,
					planRevision: rival.planRevision,
				},
			})
			expect(receipt).toMatchObject({
				itemId: last.itemId,
				acceptedSelection: null,
			})
			expect(receipt.summary).toContain('原图重试')
			expect(server.requests.length).toBe(before + 1)
			await shot('asset-retry')
			server.hold = false
			server.release()
			await done(5)
			await expect
				.poll(async () => (await asset(failures[5].target.id))?.status)
				.toBe('drawn')
			await b('返回制作台').first().click()
			await expect(b('素材出错')).toHaveCount(0)
			const scope = await callCreator(page, 'crew.rework.scope', { workId })
			const corridor = scope.targets.find((x) => x.kind === 'location')
			expect(corridor?.uses.length).toBeGreaterThan(1)
			await draw(page, workId, 'alice/casual/neutral', 'character')
			await b('重画').click()
			const tiles = page.getByTestId('redraw-tile')
			const select = (i: number) =>
				tiles.nth(i).getByRole('button').first().click()
			await select(0)
			await expect(page.getByTestId('selected-pictures')).toContainText(
				'雨中的提灯',
			)
			await shot('redraw')
			await tab('按角色')
			await expect(tiles).not.toHaveCount(0)
			await tab('按地点')
			await expect(tiles).not.toHaveCount(0)
			await tab('只看过期')
			await expect(page.getByTestId('selected-pictures')).toContainText(
				'旧校舍走廊',
			)
			await tab('只看出错')
			await tab('全部')
			await tab('单张')
			await b('清空').click()
			await tiles
				.filter({ hasText: '立绘' })
				.first()
				.getByRole('button')
				.click()
			await page
				.getByTestId('redraw-source')
				.first()
				.getByRole('button')
				.click()
			await page.getByLabel('每张候选数').fill('2')
			await b('造型不一致').click()
			await shot('redraw-candidate-source')
			await b('预览影响').click()
			await expect(page.getByTestId('redraw-preview')).toContainText(
				'生成 2 张候选',
			)
			await b('返回修改').click()
			await b('清空').click()
			await page.getByLabel('每张候选数').fill('1')
			const available = await book()
			const redraw = inputs
				.slice(0, 4)
				.filter(
					(id) => available.find((a) => a.assetId === id)?.status === 'drawn',
				)
			expect(redraw.length).toBeGreaterThanOrEqual(2)
			const ids = [...inputs]
				.filter(
					(id) => available.find((a) => a.assetId === id)?.status === 'drawn',
				)
				.slice(0, 4)
			expect(ids.length).toBeGreaterThanOrEqual(3)
			const beforeDraw = await Promise.all(ids.map(asset))
			for (const id of ids)
				await select(scope.targets.findIndex((x) => x.targetId === id))
			await b('构图不合适').click()
			await shot('redraw-options')
			await b('预览影响').click()
			server.fail = 1
			await b('开始重画').click()
			const readBatch = async () => {
				const batchId = await page.evaluate(
					(workId) => sessionStorage.getItem('redraw:' + workId),
					workId,
				)
				if (!batchId) throw new Error('未获得批次')
				return callCreator(page, 'crew.rework.get', { workId, batchId })
			}
			await expect(page.getByTestId('comparison')).toBeVisible()
			await expect
				.poll(async () => (await readBatch()).status, { timeout: 50000 })
				.toBe('partial_failure')
			const partial = await readBatch()
			const successful = partial.targets.filter((x) => x.status === 'success')
			expect(successful.length).toBe(ids.length - 1)
			await shot('redraw-failed')
			await b('只重试失败项').click()
			await expect
				.poll(async () => (await readBatch()).status, { timeout: 50000 })
				.toBe('success')
			const result = await readBatch()
			for (const prior of successful)
				expect(
					result.targets.find((x) => x.targetId === prior.targetId)
						?.candidateIds,
				).toEqual(prior.candidateIds)
			expect(result.targets.map((x) => x.targetId).sort()).toEqual(
				[...ids].sort(),
			)
			const cards = page.locator('[data-compare-item]')
			await expect(cards).toHaveCount(ids.length)
			for (const [i, id] of ids.entries())
				expect((await asset(id))?.currentContent).toEqual(
					beforeDraw[i]?.currentContent,
				)
			await cards.nth(0).locator('[data-current]').click()
			await cards
				.nth(1)
				.locator('[data-compare-option]:not([data-current])')
				.first()
				.click()
			await shot('redraw-candidates', undefined, async (width) => {
				const tops = await cards.evaluateAll((nodes) =>
					nodes.map((n) => n.getBoundingClientRect().top),
				)
				expect(tops.filter((y) => y === tops[0]).length).toBeGreaterThanOrEqual(
					width >= 1920 ? 3 : 2,
				)
			})
			await b('使用位置').nth(1).click()
			await shot('redraw-expanded')
			await b('返回全部候选').click()
			await b('应用选择 · 2 张').click()
			await expect(cards).toHaveCount(ids.length - 2)
			const kept = result.targets[0].targetId
			const adopted = result.targets[1].targetId
			expect((await asset(kept))?.currentContent).toEqual(
				beforeDraw[ids.indexOf(kept)]?.currentContent,
			)
			expect((await asset(adopted))?.revision).toBe(
				(beforeDraw[ids.indexOf(adopted)]?.revision ?? 0) + 1,
			)
			await b('返回重画').click()
			server.hold = true
			await b('预览影响').click()
			await b('开始重画').click()
			await b('停止重画').click()
			await expect.poll(async () => (await readBatch()).status).toBe('stopped')
			server.hold = false
			server.release()
		} finally {
			await server.close()
		}
	})
})
