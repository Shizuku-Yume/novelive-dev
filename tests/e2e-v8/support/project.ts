import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type {
	Command,
	CommandInput,
	CommandOutput,
} from '@novelive/creator/contract'
import { expect, type Page } from '@playwright/test'
import { withOfflineModels } from './offline-models'

export function callCreator<K extends Command>(
	page: Page,
	command: K,
	payload: CommandInput<K>,
): Promise<CommandOutput<K>> {
	return page.evaluate(
		({ command, payload }) =>
			window.novelive
				.call(command, payload as CommandInput<K>)
				.promise.catch((e) => {
					throw new Error(command + ' ' + JSON.stringify(e))
				}),
		{ command, payload },
	)
}

const story = `第一章 旧校舍走廊

爱丽丝提着灯，踏进旧校舍走廊。她在门边发现了一把钥匙。
她听到窗外的雨落在石阶上，从走廊尽头传来猫的叫声。

第二章 雨中的提灯

爱丽丝打开了窄门，灯光照见墙边的旧画。
她记下画框背面的地址，走出屋子。
`

/** 在隔离档案里走真正的导入/制作调用；只有模型端点替换为仓库 W4 回放服务。
 * 要启动制作时用 launchV8Electron(..., { replay: 'off' })，只连接本机服务。
 */
export async function createV8Project(
	page: Page,
	root: string,
	illustrated?: string,
	title = '雾港夜色',
) {
	const projectDir = join(root, 'projects')
	await mkdir(projectDir, { recursive: true })
	const read = async (name: string, content: string) => {
		const path = join(root, `${name}.txt`)
		await writeFile(path, content)
		return path
	}
	const sourcePath = illustrated ?? (await read(title, story))
	const first = await callCreator(page, 'import.file', {
		sourcePath,
		folder: projectDir,
		title,
		encoding: 'utf-8',
	})
	if (first.status !== 'ready')
		throw new Error(`导入首卷：${JSON.stringify(first)}`)
	const layout = {
		...first.suggested,
		autoFinalize: true,
		confirmFirstChapter: false,
	}
	const checked = await callCreator(page, 'import.revise', {
		projectDir: first.projectDir,
		layout,
		selectedIllustrations: illustrated
			? first.illustrations.map((x) => x.id)
			: [],
	})
	if (checked.status !== 'ready')
		throw new Error(`核对首卷：${JSON.stringify(checked)}`)
	const target = await callCreator(page, 'import.target', {
		projectDir: first.projectDir,
	})
	const second = await callCreator(page, 'import.file', {
		sourcePath: await read('海港灯影', `第二卷 海港灯影\n\n${story}`),
		folder: projectDir,
		title: '海港灯影',
		encoding: 'utf-8',
		join: { projectDir: target.projectDir, seriesId: target.seriesId },
	})
	if (second.status !== 'joined')
		throw new Error(`导入续卷：${JSON.stringify(second)}`)
	return {
		workId: checked.workId,
		projectDir: checked.projectDir,
		seriesId: target.seriesId,
		secondWorkId: second.workId,
	}
}

/** 发布首章并保留两个真实分支供后续用例复用：第二章 CG 重试耗尽、立绘有未采用候选。 */
export async function publishV8Chapter(page: Page, workId: string) {
	return withOfflineModels(async (urls) => {
		const text = { providerId: 'v8-offline', modelId: 'w4-text-model' }
		const image = { providerId: 'v8-offline-images', modelId: 'w4-image-model' }
		await callCreator(page, 'config.update', {
			providers: [
				{
					id: text.providerId,
					name: '离线模型',
					format: 'openai-completions',
					compat: 'openai',
					baseUrl: urls.text,
					apiKey: 'v8-offline',
					models: [
						{
							id: text.modelId,
							name: text.modelId,
							kind: 'text',
							vision: true,
							contextWindow: 128_000,
							maxOutputTokens: 4096,
						},
					],
				},
				{
					id: image.providerId,
					name: '离线图片',
					format: 'openai-completions',
					compat: 'openai',
					baseUrl: urls.image,
					apiKey: 'v8-offline',
					models: [
						{
							id: image.modelId,
							name: image.modelId,
							kind: 'image',
							quality: 'high',
							nativeMaxEdge: 1536,
							family: 'openai',
						},
					],
				},
			],
			assignments: {
				fast: text,
				main: text,
				writing: text,
				visual: text,
				image,
			},
		})
		await callCreator(page, 'workflow.applyPreset', {
			workId,
			preset: 'full_auto',
		})
		await callCreator(page, 'crew.start', { workId, autoStart: true })
		try {
			await expect
				.poll(
					async () => ({
						status: (await callCreator(page, 'crew.overview', { workId }))
							.status,
						chapters: (await callCreator(page, 'crew.chapters', { workId }))
							.rows,
					}),
					{
						timeout: 75_000,
					},
				)
				.toMatchObject({
					status: 'needs_attention',
					chapters: [
						{ chapterId: 'ch0001', status: 'published', published: true },
						{
							chapterId: 'ch0002',
							status: 'needs_attention',
							published: true,
							playable: true,
							placeholderCount: 0,
						},
					],
				})
		} catch (error) {
			await callCreator(page, 'crew.stop', { workId })
			throw error
		}
		const failedAssetId = 'cg-ch0002-dawn'
		const { asset: failed } = await callCreator(page, 'bibleAssets.get', {
			workId,
			assetId: failedAssetId,
		})
		expect(failed).toMatchObject({
			kind: 'cg',
			status: 'placeholder',
			cachePath: expect.stringMatching(/\.webp$/),
		})
		const candidateAssetId = 'alice/casual/neutral'
		const { session } = await callCreator(page, 'session.open', {
			workId,
			role: 'painter',
			anchorKind: 'character',
			anchorId: 'alice',
		})
		const sessionId = session.sessionId
		const turn = await callCreator(page, 'session.send', {
			workId,
			sessionId,
			text: `请重绘美术资产「${candidateAssetId}」（类型：character），保留为候选供我比较。`,
		})
		expect(turn.mode).toBe('started')
		await expect
			.poll(async () => {
				const { session, entries } = await callCreator(page, 'session.get', {
					workId,
					sessionId,
				})
				return {
					status: session.status,
					answered: entries.some(
						(e) =>
							e.seq > turn.entry.seq && e.messageRole === 'assistant' && e.text,
					),
				}
			})
			.toEqual({ status: 'done', answered: true })
		const { asset, candidateGroupIds } = await callCreator(
			page,
			'bibleAssets.get',
			{
				workId,
				assetId: candidateAssetId,
			},
		)
		const groups = await Promise.all(
			candidateGroupIds.map((groupId) =>
				callCreator(page, 'bibleAssets.candidateGroup', { workId, groupId }),
			),
		)
		const candidate = groups
			.flatMap((group) => group.targets)
			.find((target) => target.assetId === candidateAssetId)
			?.candidates.find((image) => image.state === 'pending')
		if (!candidate) throw new Error('画师未生成新的候选立绘')
		expect(candidate.cachePath).toMatch(/\.webp$/)
		if (!asset) throw new Error('当前立绘不存在。')
		expect(asset.currentContent).toMatchObject({
			contentId: expect.stringMatching(/^[0-9a-f]{64}$/),
			path: asset.filePath,
		})
		return {
			failedAssetId,
			candidateAssetId,
			candidateId: candidate.candidateId,
		}
	})
}
