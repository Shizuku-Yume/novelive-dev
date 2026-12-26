import { once } from 'node:events'
import { writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { text } from 'node:stream/consumers'
import { expect, type Page, test } from '@playwright/test'
import { textSse } from '../fixtures/kernel-sse'
import { type LibraryWindow, withLibrary } from './support/library-window'
import { callCreator } from './support/project'
import { localCrew } from './support/studio'

const story = `第一章 序曲

车站里只剩下守夜人。
他合上手中的书。

第二章 雨巷

门后的日历已经泛黄。
阿凛停下脚步，问：“你听见钟声了吗？”
雨里传来一声钟响。
最后一班船驶出了港口。

第三章 长信

${'那一晚，他写下了每一盏熄灭的灯。'.repeat(90)}`

const button = (page: Page, name: string) =>
	page.getByRole('button', { name, exact: true })
async function chooseBook({ root, page, pick }: LibraryWindow) {
	const path = join(root, '雨巷来信.txt')
	await writeFile(path, story)
	await button(page, '新建作品').first().click()
	await pick([path], () => page.getByText('拖入原文，或点击选择文件').click())
	await expect(page.getByRole('textbox', { name: '作品名称' })).toHaveValue(
		'雨巷来信',
	)
	await expect(button(page, '先看样片')).toBeEnabled()
}

test('样片 · 仍能直接导入并开始制作', async () => {
	await withLibrary(async (ctx) => {
		const { page } = ctx
		const crew = await localCrew(page)
		try {
			await chooseBook(ctx)
			await button(page, '开始制作').click()
			await expect(page).toHaveURL(/#\/studio$/)
			const { works } = await callCreator(page, 'library.list', {})
			expect(works).toHaveLength(1)
			const workId = works[0].workId
			await callCreator(page, 'crew.stop', { workId })
			expect(
				(await callCreator(page, 'sample.open', { workId })).latest,
			).toBeNull()
		} finally {
			await crew.close()
		}
	})
})

test('样片 · 无模型也能看原文，设置返回后保留选段', async () => {
	await withLibrary(async (ctx) => {
		const { page, shot } = ctx
		await chooseBook(ctx)
		await button(page, '先看样片').click()
		const sample = page.getByTestId('sample-page')
		const original = sample.getByTestId('sample-source')
		await sample
			.getByRole('combobox', { name: '章节' })
			.selectOption({ index: 2 })
		await expect(original).toContainText('熄灭的灯')
		await original.evaluate((el) => {
			el.scrollTop = (el.scrollHeight - el.clientHeight) / 2
		})
		expect(await original.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
		await shot('sample-long')
		await sample
			.getByRole('combobox', { name: '章节' })
			.selectOption({ index: 1 })
		await expect(original).toContainText('门后的日历')
		await sample.getByRole('combobox', { name: '起始段落' }).selectOption('2')
		await sample.getByRole('combobox', { name: '结束段落' }).selectOption('2')
		await expect(original).toHaveText('雨里传来一声钟响。')
		await button(page, '前往模型设置').click()
		await expect(
			page.getByRole('heading', { name: '模型与供应商' }),
		).toBeVisible()
		const crew = await localCrew(page)
		try {
			await button(page, '新建作品').click()
			await expect(original).toHaveText('雨里传来一声钟响。')
			await expect(button(page, '生成样片')).toBeEnabled()
			const { works } = await callCreator(page, 'library.list', {})
			expect(works).toHaveLength(1)
			expect(
				(await callCreator(page, 'crew.overview', { workId: works[0].workId }))
					.status,
			).toBe('idle')
			expect(crew.requests).toEqual([])
		} finally {
			await crew.close()
		}
	})
})

test('样片 · 先选段再请求，取消、换段、回看、丢弃与明确采用', async () => {
	await withLibrary(async (ctx) => {
		const { page, shot } = ctx
		const requests: string[] = []
		const reached = Promise.withResolvers<void>()
		const release = Promise.withResolvers<void>()
		const server = createServer(async (req, res) => {
			const body = await text(req)
			requests.push(body)
			if (requests.length === 1) {
				reached.resolve()
				await release.promise
			}
			const notes = JSON.stringify(JSON.parse(body).messages?.[0]).includes(
				'Writer notes',
			)
			const short = !body.includes('雨里传来一声钟响')
			const response = textSse(
				notes
					? '备料笔记：阿凛在雨中停下脚步。'
					: [
							'scene 雨巷',
							short ? 'source p0002-p0002' : 'source p0002-p0003',
							'',
							'lin as 阿凛: 你听见钟声了吗？ #aaaa',
							...(short ? [] : [': 雨里传来一声钟响。 #bbbb']),
						].join('\n'),
			)
			res.writeHead(200, { 'content-type': 'text/event-stream' })
			res.end(await response.text())
		})
		server.listen(0, '127.0.0.1')
		await once(server, 'listening')
		try {
			const address = server.address()
			if (!address || typeof address === 'string')
				throw new Error('未能打开本地文字模型')
			const override = { providerId: 'chapter', modelId: 'chapter-writer' }
			await callCreator(page, 'config.update', {
				providers: [
					{
						id: override.providerId,
						name: '章节专用',
						format: 'openai-completions',
						compat: 'openai',
						baseUrl: `http://127.0.0.1:${address.port}/v1`,
						apiKey: 'local-w4',
						models: [
							{
								id: 'regular',
								name: '默认编剧',
								kind: 'text',
								vision: true,
								contextWindow: 128000,
								maxOutputTokens: 4096,
							},
							{
								id: override.modelId,
								name: '选段模型',
								kind: 'text',
								vision: true,
								contextWindow: 128000,
								maxOutputTokens: 4096,
							},
						],
					},
				],
				assignments: {
					fast: override,
					main: override,
					writing: { providerId: override.providerId, modelId: 'regular' },
					visual: override,
					image: null,
				},
			})
			await chooseBook(ctx)
			await shot('sample-import')
			const click = (name: string) => button(page, name).click()
			await click('先看样片')
			const sample = page.getByTestId('sample-page')
			const combo = (name: string) => sample.getByRole('combobox', { name })
			await expect(combo('章节')).toBeEnabled()
			const workId = (await callCreator(page, 'library.list', {})).works[0]
				.workId
			const selectedChapter = (
				await callCreator(page, 'sample.open', { workId })
			).chapters[1]
			await expect(sample).toContainText('章节专用 / 默认编剧')
			const bindChapter = (enabled: boolean) =>
				callCreator(page, 'workflow.update', {
					workId,
					scopeKind: 'chapter',
					scopeId: selectedChapter.chapterId,
					steps: [
						{
							stepId: 'chapter_write',
							role: 'writer',
							enabled,
							gate: 'auto',
							modelBinding: override,
						},
					],
				})
			await bindChapter(false)
			await combo('章节').selectOption({ index: 1 })
			const original = sample.getByTestId('sample-source')
			await expect(original).toContainText('门后的日历')
			await combo('起始段落').selectOption('1')
			await combo('结束段落').selectOption('2')
			await expect(original).toContainText('雨里传来一声钟响')
			await expect(original).not.toContainText(/日历|最后一班船/)
			await expect(sample).toContainText('图片 0 次')
			await expect(sample).toContainText('章节专用 / 选段模型')
			await shot('sample-selection')
			const { works } = await callCreator(page, 'library.list', {})
			expect(works).toHaveLength(1)
			const saved = () => callCreator(page, 'sample.open', { workId })
			expect(requests).toEqual([])
			await click('生成样片')
			await reached.promise
			await shot('sample-writing')
			await click('取消')
			await expect(sample).toContainText('已取消')
			release.resolve()
			expect((await saved()).latest).toBeNull()
			await click('生成样片')
			const stage = sample.getByTestId('sample-stage')
			const alias = stage.locator('.nl-player-name')
			await expect(alias).toHaveText('阿凛')
			await expect(stage.locator('.nl-player-text')).toHaveAttribute(
				'data-text-finished',
				'true',
			)
			await shot('sample-playing')
			await stage.click()
			await expect(stage.locator('.nl-player-text')).toContainText(
				'雨里传来一声钟响',
			)
			await expect(stage.locator('.nl-player-text')).toHaveAttribute(
				'data-text-finished',
				'true',
			)
			await click('下一句')
			await expect(stage).toContainText('样片结束')
			await shot('sample-end')
			await click('重新播放')
			await expect(alias).toHaveText('阿凛')
			const first = await saved()
			expect(first.latest?.sourceIds).toEqual(['p0002', 'p0003'])
			expect(first.adopted).toBeNull()
			await click('重新选段')
			await combo('结束段落').selectOption('1')
			await expect(original).not.toContainText('雨里传来一声钟响')
			await click('回看样片')
			await expect(alias).toHaveText('阿凛')
			await click('丢弃样片')
			await click('取消')
			expect((await saved()).latest?.sampleId).toBe(first.latest?.sampleId)
			await click('丢弃样片')
			await click('丢弃')
			await expect(combo('章节')).toBeEnabled()
			expect((await saved()).latest).toBeNull()
			await bindChapter(true)
			await combo('章节').selectOption({ index: 1 })
			await expect(original).toContainText('门后的日历')
			await expect(sample).toContainText('章节专用 / 选段模型')
			await combo('起始段落').selectOption('1')
			await combo('结束段落').selectOption('1')
			await click('生成样片')
			await expect(alias).toHaveText('阿凛')
			const second = await saved()
			expect(second.latest?.sampleId).not.toEqual(first.latest?.sampleId)
			expect(second.latest?.sourceIds).toEqual(['p0002'])
			expect(second.adopted).toBeNull()
			await sample.getByRole('button', { name: '书库', exact: true }).click()
			await button(page, '雨巷来信').first().click()
			await page.getByTestId('open-studio').click()
			await click('先看样片')
			await expect(alias).toHaveText('阿凛')
			await click('采用这版')
			await expect(
				sample.getByRole('status').filter({ hasText: '正式制作会参考' }),
			).toBeVisible()
			await expect(button(page, '开始制作')).toHaveClass(/primary/)
			await expect(page.getByText('已中断', { exact: true })).toHaveCount(0)
			expect((await saved()).adopted?.sampleId).toEqual(second.latest?.sampleId)
			await shot('sample-adopted')
			expect(requests).toHaveLength(5)
			for (const body of requests) {
				expect(JSON.parse(body).model).toBe('选段模型')
				expect(body).toContain('你听见钟声了吗')
				expect(body).not.toMatch(/守夜人|门后的日历|最后一班船/)
			}
			for (const body of requests.slice(-2))
				expect(body).not.toContain('雨里传来一声钟响')
			expect((await callCreator(page, 'library.list', {})).works).toHaveLength(
				1,
			)
			const status = await callCreator(page, 'production.playerStatus', {
				workId,
			})
			expect(status.chapters.some((ch) => ch.published)).toBe(false)
			await callCreator(page, 'workflow.applyPreset', {
				workId,
				scopeKind: 'chapter',
				scopeId: selectedChapter.chapterId,
				preset: 'default',
			})
			const crew = await localCrew(page)
			try {
				await click('开始制作')
				await expect(page).toHaveURL(/#\/studio$/)
				await callCreator(page, 'crew.stop', { workId })
			} finally {
				await crew.close()
			}
		} finally {
			release.resolve()
			server.closeAllConnections()
			await server[Symbol.asyncDispose]()
		}
	})
})
