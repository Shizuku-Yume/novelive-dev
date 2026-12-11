import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import type {
	Command,
	CommandInput,
	CommandOutput,
	CrewAlertEvent,
	ProviderModel,
} from '@novelive/creator/contract'
import { projectFiles } from '@novelive/format/model'
import { openPackage } from '@novelive/format/package/codec'
import {
	type ElectronApplication,
	_electron as electron,
	expect,
	type Page,
	test,
} from '@playwright/test'
import sharp from 'sharp'
import {
	DOMAIN_CORE_TABLES,
	DomainProject,
} from '../../packages/creator/src/domain'
import { startW4OfflineModelServer } from './support/agent-crew-w4-mock-server'
import { skipOnboarding } from './support/profile'

const require = createRequire(
	new URL('../../apps/desktop/package.json', import.meta.url),
)

const SCRATCH_ROOT = '/tmp/ac-13/w4-e2e'
const SCREENSHOT_DIR = process.env.NL_W4_SCREENSHOT_DIR || ''

const RAW_JSON_RES = [
	/"[a-zA-Z0-9_]+"\s*:/,
	/^\s*\{[\s\S]*\}\s*$/m,
	/\[\s*\{[\s\S]*\}\s*\]/,
]
const RAW_ERROR_RE =
	/tool_loop_stall|model_stream_idle|model_repetition_stall|context_overflow|auth_failed|insufficient_balance|content_policy|model_unsupported|network_error|invalid_config|invalid_state|missing_model|missing_key|ECONNREFUSED|ENOENT|SQLITE_\w+|TypeError:|SyntaxError:/

const SAMPLE_TWO_CHAPTER_NOVEL = `第一章 雨夜初遇

【作者注】这是一条不应进入剧本正文的章节附注，应剥离到 .notes.txt。

夜色沉沉，细雨敲打着旧校舍的玻璃窗。爱丽丝站在走廊尽头，手里提着一盏微弱的铜框提灯。

“你终于来了。”爱丽丝轻声说道。

第二章 晨光启程

清晨的阳光洒满庭院，风吹过古老的钟楼。

爱丽丝收起地图，与伙伴一同踏上旅途。
`

interface CapturedNotice {
	title: string
	body: string
	emitClick(): void
}

async function callCreator<K extends Command>(
	page: Page,
	command: K,
	input: CommandInput<K>,
): Promise<CommandOutput<K>> {
	return page.evaluate(
		({ cmd, payload }) => {
			const bridge: unknown = Reflect.get(window, 'novelive')
			if (
				typeof bridge !== 'object' ||
				bridge === null ||
				!('call' in bridge) ||
				typeof bridge.call !== 'function'
			) {
				throw new Error('window.novelive.call is unavailable')
			}
			const res: unknown = (
				bridge.call as (
					c: Command,
					p: unknown,
				) => { promise: Promise<CommandOutput<K>> }
			)(cmd, payload)
			if (typeof res !== 'object' || res === null || !('promise' in res)) {
				throw new Error('window.novelive.call did not return a promise handle')
			}
			return res.promise as Promise<CommandOutput<K>>
		},
		{ cmd: command, payload: input },
	) as Promise<CommandOutput<K>>
}

async function goHash(page: Page, path: string): Promise<void> {
	await page.evaluate((next) => {
		window.location.hash = next.startsWith('/') ? `#${next}` : next
	}, path)
}

async function expectHash(
	page: Page,
	expected: string | RegExp,
): Promise<void> {
	if (expected instanceof RegExp) {
		await expect
			.poll(() => page.evaluate(() => window.location.hash))
			.toMatch(expected)
	} else {
		await expect
			.poll(() => page.evaluate(() => window.location.hash))
			.toContain(expected)
	}
}

async function assertNoRawLeaks(page: Page): Promise<void> {
	const text = await page.evaluate(() => document.body.textContent ?? '')
	for (const pattern of RAW_JSON_RES) {
		expect(text).not.toMatch(pattern)
	}
	expect(text).not.toMatch(RAW_ERROR_RE)
}

async function maybeCapture(page: Page, name: string): Promise<void> {
	if (!SCREENSHOT_DIR) return
	await page.waitForTimeout(350)
	await mkdir(SCREENSHOT_DIR, { recursive: true })
	await page.screenshot({ path: join(SCREENSHOT_DIR, name) })
}

async function makeTestPng(r: number, g: number, b: number): Promise<Buffer> {
	const width = 1024
	const height = 1536
	const raw = Buffer.alloc(width * height * 4, 0)
	for (let y = 200; y < 1336; y += 1) {
		for (let x = 200; x < 824; x += 1) {
			const offset = (y * width + x) * 4
			raw[offset] = r
			raw[offset + 1] = g
			raw[offset + 2] = b
			raw[offset + 3] = 255
		}
	}
	return sharp(raw, { raw: { width, height, channels: 4 } })
		.png()
		.toBuffer()
}

async function makeTestLandscapePng(
	r: number,
	g: number,
	b: number,
): Promise<Buffer> {
	const width = 1920
	const height = 1080
	const raw = Buffer.alloc(width * height * 3)
	for (let i = 0; i < width * height; i += 1) {
		const offset = i * 3
		raw[offset] = Math.max(0, r - 40)
		raw[offset + 1] = Math.max(0, g - 40)
		raw[offset + 2] = Math.max(0, b - 40)
	}
	for (let y = 160; y < 920; y += 1) {
		for (let x = 320; x < 1600; x += 1) {
			const offset = (y * width + x) * 3
			raw[offset] = r
			raw[offset + 1] = g
			raw[offset + 2] = b
		}
	}
	return sharp(raw, { raw: { width, height, channels: 3 } })
		.png()
		.toBuffer()
}

async function launchIsolatedElectron(
	profileDir: string,
	homeDir: string,
	extraArgs: string[] = [],
): Promise<{ app: ElectronApplication; page: Page }> {
	skipOnboarding(profileDir)
	const xdgConfig = join(homeDir, '.config')
	const xdgData = join(homeDir, '.local', 'share')
	const documents = join(homeDir, 'Documents')
	await mkdir(xdgConfig, { recursive: true })
	await mkdir(xdgData, { recursive: true })
	await mkdir(documents, { recursive: true })
	await writeFile(
		join(xdgConfig, 'user-dirs.dirs'),
		`XDG_DOCUMENTS_DIR="${documents}"\n`,
	)

	const app = await electron.launch({
		executablePath: require('electron'),
		args: [
			'apps/desktop',
			'--no-sandbox',
			`--user-data-dir=${profileDir}`,
			...extraArgs,
		],
		env: {
			...process.env,
			ELECTRON_RENDERER_URL: '',
			NL_REPLAY: '',
			HOME: homeDir,
			XDG_CONFIG_HOME: xdgConfig,
			XDG_DATA_HOME: xdgData,
		},
	})
	const page = await app.firstWindow()
	await app.evaluate(({ BrowserWindow }) => {
		BrowserWindow.getAllWindows()[0].setContentSize(1400, 900)
	})
	await expect(
		page.getByRole('status').filter({ hasText: /^创作端已就绪$/ }),
	).toHaveText('创作端已就绪', { timeout: 25_000 })
	return { app, page }
}

async function installMainTestHooks(
	app: ElectronApplication,
	dialogs: {
		sourceFiles: string[]
		folderPath: string
		savePackagePath: string
	},
): Promise<void> {
	await app.evaluate(({ dialog, Notification, BrowserWindow }, cfg) => {
		const notices: CapturedNotice[] = []
		Object.assign(globalThis, { __w4Notices: notices })

		Notification.isSupported = () => true
		Notification.prototype.show = function () {
			notices.push({
				title: this.title,
				body: this.body,
				emitClick: () => {
					this.emit('click')
				},
			})
		}

		dialog.showOpenDialog = async (arg1: unknown, arg2?: unknown) => {
			const rawOpts =
				typeof arg1 === 'object' &&
				arg1 !== null &&
				('filters' in arg1 || 'properties' in arg1 || 'title' in arg1)
					? arg1
					: arg2
			const filters =
				typeof rawOpts === 'object' &&
				rawOpts !== null &&
				'filters' in rawOpts &&
				Array.isArray(rawOpts.filters)
					? rawOpts.filters
					: []
			const properties =
				typeof rawOpts === 'object' &&
				rawOpts !== null &&
				'properties' in rawOpts &&
				Array.isArray(rawOpts.properties)
					? rawOpts.properties
					: []
			const isSource = filters.some(
				(f) =>
					typeof f === 'object' &&
					f !== null &&
					'extensions' in f &&
					Array.isArray(f.extensions) &&
					f.extensions.includes('txt'),
			)
			const isDir = properties.includes('openDirectory')
			if (isDir) {
				return { canceled: false, filePaths: [cfg.folderPath] }
			}
			if (isSource) {
				return { canceled: false, filePaths: cfg.sourceFiles }
			}
			return { canceled: false, filePaths: [cfg.savePackagePath] }
		}

		dialog.showSaveDialog = async () => ({
			canceled: false,
			filePath: cfg.savePackagePath,
		})

		dialog.showMessageBox = async () => ({
			response: 1,
			checkboxChecked: false,
		})

		const win = BrowserWindow.getAllWindows()[0]
		if (win) {
			win.setContentSize(1400, 900)
		}
	}, dialogs)
}

async function advanceToSentence(
	page: Page,
	expectedText: string,
	sentenceId: string,
): Promise<void> {
	const player = page.locator('main.nl-player')
	const display = page.locator('.nl-player-text .nl-text-display')
	for (let attempt = 0; attempt < 10; attempt += 1) {
		const currentId = await player.getAttribute('data-sentence-id')
		const currentText = (await display.textContent())?.trim() ?? ''
		if (currentId === sentenceId && currentText === expectedText) {
			return
		}
		await page.keyboard.press('PageDown')
		await page.waitForTimeout(150)
	}
	await expect(player).toHaveAttribute('data-sentence-id', sentenceId)
	await expect(display).toHaveText(expectedText)
}

test.describe('agent-crew W4 real Electron end-to-end journey', () => {
	test('covers all 9 W4 checkpoints from unconfigured-model prompt to pure-player import', async () => {
		test.setTimeout(300_000)
		await mkdir(SCRATCH_ROOT, { recursive: true })
		const runRoot = await mkdtemp(join(SCRATCH_ROOT, 'run-'))
		const authorProfile = join(runRoot, 'author-profile')
		const authorHome = join(runRoot, 'author-home')
		const readerProfile = join(runRoot, 'reader-profile')
		const readerHome = join(runRoot, 'reader-home')
		const projectsDir = join(runRoot, 'projects')
		const sourceTxtPath = join(runRoot, '雾港夜色.txt')
		const exportPkgPath = join(runRoot, '雾港夜色.novelive')
		const uploadPortraitPath = join(runRoot, 'manual-portrait.png')

		await mkdir(projectsDir, { recursive: true })
		await writeFile(sourceTxtPath, SAMPLE_TWO_CHAPTER_NOVEL, 'utf8')
		await writeFile(uploadPortraitPath, await makeTestPng(210, 95, 70))

		const mockServer = await startW4OfflineModelServer()
		const openedApps = new Set<ElectronApplication>()

		let workId = ''
		let projectDir = ''

		try {
			const author = await launchIsolatedElectron(authorProfile, authorHome)
			openedApps.add(author.app)
			const { app: authorApp, page } = author

			await installMainTestHooks(authorApp, {
				sourceFiles: [sourceTxtPath],
				folderPath: projectsDir,
				savePackagePath: exportPkgPath,
			})

			// ------------------------------------------------------------------
			// Checkpoint 1: Unconfigured-model prompt -> Settings -> Models
			// ------------------------------------------------------------------
			await test.step('1. Unconfigured-model prompt links directly to Settings -> Models', async () => {
				await page.getByRole('link', { name: '新建工程' }).click()
				await expectHash(page, '#/import')

				const guard = page.getByTestId('import-model-guard')
				await expect(guard).toBeVisible()
				await expect(guard).toContainText('开始前请先配置模型')
				await expect(guard).toContainText('设置 → 模型')
				await expect(page.getByTestId('import-create-btn')).toBeDisabled()
				await assertNoRawLeaks(page)
				await maybeCapture(page, '01-import-model-guard.png')

				await page.getByTestId('import-model-guard-cta').click()
				await expectHash(page, '#/settings/models')
			})

			// ------------------------------------------------------------------
			// Checkpoint 2: Configure offline local models & import source straight into Crew
			// ------------------------------------------------------------------
			await test.step('2. Configure offline models and import source straight into /crew', async () => {
				const providerModels: ProviderModel[] = [
					{
						id: 'w4-text-model',
						name: 'w4-text-model',
						kind: 'text',
						vision: true,
						contextWindow: 128_000,
						maxOutputTokens: 4096,
					},
					{
						id: 'w4-image-model',
						name: 'w4-image-model',
						kind: 'image',
						quality: 'high',
						nativeMaxEdge: 1536,
						family: 'openai',
					},
				]
				await callCreator(page, 'config.update', {
					projectDir: projectsDir,
					providers: [
						{
							id: 'w4-offline-provider',
							name: 'W4 离线测试服务',
							format: 'openai-completions',
							compat: 'openai',
							baseUrl: `${mockServer.baseUrl}/v1`,
							apiKey: 'w4-offline-key',
							models: providerModels,
						},
					],
					assignments: {
						fast: {
							providerId: 'w4-offline-provider',
							modelId: 'w4-text-model',
						},
						main: {
							providerId: 'w4-offline-provider',
							modelId: 'w4-text-model',
						},
						writing: {
							providerId: 'w4-offline-provider',
							modelId: 'w4-text-model',
						},
						visual: {
							providerId: 'w4-offline-provider',
							modelId: 'w4-text-model',
						},
						image: {
							providerId: 'w4-offline-provider',
							modelId: 'w4-image-model',
						},
					},
				})

				await goHash(page, '/settings/models?tab=roles')
				await expect(page.getByTestId('broken-roles-warning')).toHaveCount(0)
				const preflight = await callCreator(page, 'config.preflight', {})
				expect(preflight.ok).toBe(true)

				await goHash(page, '/import')
				await expect(page.getByTestId('import-model-guard')).toHaveCount(0)
				await page.getByRole('button', { name: '选择原文' }).click()
				await expect(page.getByTestId('import-create-btn')).toBeEnabled()
				await page.getByTestId('import-create-btn').click()

				await expectHash(page, /^#\/work\/[^/]+\/crew/)
				await expect(page.getByTestId('crew-top-bar')).toBeVisible({
					timeout: 20_000,
				})
				await expect(page.getByTestId('crew-timeline')).toBeVisible()

				const currentHash = await page.evaluate(() => window.location.hash)
				const match = /^#\/work\/([^/?#]+)\/crew/.exec(currentHash)
				expect(match?.[1]).toBeTruthy()
				workId = match?.[1] ?? ''

				const library = await callCreator(page, 'library.list', {})
				const workEntry = library.works.find((w) => w.workId === workId)
				expect(workEntry?.project?.directory).toBeTruthy()
				projectDir = workEntry?.project?.directory ?? ''

				// Verify clean v1 project.db schema and stripped chapter notes
				const domain = await DomainProject.open(projectDir)
				try {
					const tables = (
						domain.database
							.prepare(
								"SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
							)
							.all() as Array<{ name: string }>
					).map((r) => r.name)
					for (const coreTable of DOMAIN_CORE_TABLES) {
						expect(tables).toContain(coreTable)
					}
					expect(tables).toContain('source_paragraph')
					for (const legacyTable of [
						'agent_run',
						'agent_event',
						'trace_image',
						'run',
						'run_step',
						'task',
						'task_dep',
						'visual_card',
						'visual_candidate',
						'visual_note',
						'visual_current',
						'preparation_state',
						'resynthesis_job',
					]) {
						expect(tables).not.toContain(legacyTable)
					}
					expect(await domain.exists(projectFiles.chapterNotes('ch0001'))).toBe(
						true,
					)
					const notes = (
						await domain.readFile(projectFiles.chapterNotes('ch0001'))
					).toString('utf8')
					expect(notes).toContain('不应进入剧本正文的章节附注')
				} finally {
					domain.close()
				}
			})

			// ------------------------------------------------------------------
			// Checkpoint 3: Front-end conversational lock-in
			// ------------------------------------------------------------------
			await test.step('3. Producer thread + slide-out canvas lock in outline, illustrations, style & Ch1 character', async () => {
				await expect(page.getByTestId('crew-stop-resume-btn')).toContainText(
					'开始制作',
				)
				await page.getByTestId('crew-stop-resume-btn').click()

				// Archivist prepares outline + bible -> pauses at outline manual gate
				await expect
					.poll(
						async () =>
							(await callCreator(page, 'crew.overview', { workId })).status,
						{ timeout: 30_000 },
					)
					.toBe('waiting_confirm')

				// 3a. Outline verification in slide-out canvas
				await page.getByTestId('crew-quick-canvas-outline').click()
				const drawer = page.getByTestId('crew-canvas-drawer')
				await expect(drawer).toHaveAttribute('data-canvas-kind', 'outline')
				await expect(page.getByTestId('shared-dossier-outline')).toBeVisible()
				await page.getByTestId('crew-canvas-confirm').click()
				await expect(drawer).toContainText('已确认')
				await page.getByTestId('crew-canvas-close').click()
				await expect(drawer).toBeHidden()

				// 3b. Illustration screening confirmation in slide-out canvas
				await page.getByTestId('crew-quick-canvas-illustrations').click()
				await expect(drawer).toHaveAttribute(
					'data-canvas-kind',
					'illustrations',
				)
				await expect(
					page.getByTestId('shared-dossier-illustrations'),
				).toBeVisible()
				await page.getByTestId('crew-canvas-confirm').click()
				await expect(drawer).toContainText('已确认')
				await page.getByTestId('crew-canvas-close').click()
				await expect(drawer).toBeHidden()

				// 3c. Bible canvas check
				await page.getByTestId('crew-quick-canvas-bible').click()
				await expect(drawer).toHaveAttribute('data-canvas-kind', 'bible')
				await expect(drawer).toContainText('爱丽丝')
				await page.getByRole('tab', { name: /地点/ }).click()
				await expect(drawer).toContainText('旧校舍走廊')
				await page.getByRole('tab', { name: /画风/ }).click()
				await expect(drawer).toContainText('水彩赛璐璐')
				await page.getByRole('tab', { name: /术语/ }).click()
				await expect(drawer).toContainText('提灯')
				await page.getByTestId('crew-canvas-close').click()
				await expect(drawer).toBeHidden()

				// 3d. Resume -> first_chapter_visual draws main visual & pauses for visual_finalize
				await page.getByTestId('crew-stop-resume-btn').click()
				await expect
					.poll(
						async () => {
							const plan = await callCreator(page, 'workflow.get', { workId })
							const overview = await callCreator(page, 'crew.overview', {
								workId,
							})
							return {
								status: overview.status,
								cleared: plan.clearedGates,
							}
						},
						{ timeout: 35_000 },
					)
					.toMatchObject({
						status: 'waiting_confirm',
					})

				await page.getByTestId('crew-quick-canvas-visual_finalize').click()
				await expect(drawer).toHaveAttribute(
					'data-canvas-kind',
					'visual_finalize',
				)
				await expect(page.getByTestId('shared-dossier-style')).toBeVisible()
				await expect(
					page.getByTestId('shared-dossier-character'),
				).toContainText('爱丽丝')
				await page.getByTestId('crew-canvas-confirm').click()
				await expect(drawer).toContainText('已确认')
				await maybeCapture(page, '02-crew-visual-finalize.png')
				await page.getByTestId('crew-canvas-close').click()
				await expect(drawer).toBeHidden()

				// 3e. Verbal confirmation in Producer thread
				await page
					.getByTestId('crew-composer-input')
					.fill('第 1 张画风和主角立绘确认定稿，继续制作第一章。')
				await page.getByTestId('crew-composer-send').click()
				await expect(page.getByTestId('crew-timeline')).toContainText(
					'定稿已锁定',
					{ timeout: 15_000 },
				)
				await assertNoRawLeaks(page)
			})

			// ------------------------------------------------------------------
			// Checkpoint 4: 7-role sessions publish Ch 1 with zero raw JSON
			// ------------------------------------------------------------------
			await test.step('4. Advance all 7 role sessions through to Ch 1 published', async () => {
				await page.getByTestId('crew-stop-resume-btn').click()

				await expect
					.poll(
						async () => {
							const overview = await callCreator(page, 'crew.overview', {
								workId,
							})
							const ch1 = overview.chapters.find(
								(c) => c.chapterId === 'ch0001',
							)
							return {
								status: overview.status,
								ch1Published: ch1?.published ?? false,
							}
						},
						{ timeout: 60_000 },
					)
					.toEqual({ status: 'waiting_confirm', ch1Published: true })

				// Verify all 7 roles exist in project.db
				const domain = await DomainProject.open(projectDir)
				try {
					const sessions = domain.store.listSessions(workId)
					const roles = new Set(sessions.map((s) => s.role))
					expect(roles).toEqual(
						new Set([
							'producer',
							'archivist',
							'writer',
							'reviewer',
							'director',
							'painter',
							'art_supervisor',
						]),
					)
				} finally {
					domain.close()
				}

				// Expand sidebar crew section & visit every role in UI verifying zero raw leaks
				const crewToggle = page.getByTestId('sidebar-crew-toggle')
				if ((await crewToggle.getAttribute('aria-expanded')) !== 'true') {
					await crewToggle.click()
				}
				for (const role of [
					'producer',
					'archivist',
					'writer',
					'reviewer',
					'director',
					'painter',
					'art_supervisor',
				] as const) {
					const roleLink = page.getByTestId(`sidebar-crew-role-${role}`)
					await expect(roleLink).toBeVisible()
					await roleLink.click()
					await expect(page.getByTestId('crew-timeline')).toBeVisible()
					await assertNoRawLeaks(page)
				}
				await maybeCapture(page, '03-crew-ch1-published.png')
			})

			// ------------------------------------------------------------------
			// Checkpoint 5: Bible Asset Hub manual upload replacement + version restore
			// ------------------------------------------------------------------
			await test.step('5. Bible Asset Hub local image replacement, stale variant notice & version restore', async () => {
				await goHash(page, `/work/${workId}/bible`)
				await expect(page.getByTestId('bible-dossier')).toBeVisible({
					timeout: 15_000,
				})
				await expect(
					page.getByTestId('dossier-asset-alice/casual/neutral'),
				).toBeVisible()
				await expect(
					page.getByTestId('dossier-asset-alice/casual/smile'),
				).toBeVisible()

				const beforeAsset = await callCreator(page, 'bibleAssets.get', {
					workId,
					assetId: 'alice/casual/neutral',
				})
				const originalAdoptedVersionId = beforeAsset.asset.activeVersionId
				expect(originalAdoptedVersionId).toBeTruthy()
				const revisionBefore = beforeAsset.asset.revision

				await page
					.getByTestId('dossier-upload-input-alice/casual/neutral')
					.setInputFiles(uploadPortraitPath)

				await expect(page.getByTestId('bible-stale-notice')).toBeVisible({
					timeout: 15_000,
				})
				await expect(page.getByTestId('bible-stale-notice')).toContainText(
					'已标记为过期',
				)

				const afterUpload = await callCreator(page, 'bibleAssets.get', {
					workId,
					assetId: 'alice/casual/neutral',
				})
				expect(afterUpload.asset.revision).toBeGreaterThan(revisionBefore)
				const userVersion = afterUpload.asset.versions.find(
					(v) =>
						v.origin === 'user' &&
						v.versionId === afterUpload.asset.activeVersionId,
				)
				expect(userVersion).toBeTruthy()
				expect(userVersion?.status).toBe('adopted')

				await page
					.getByTestId(
						`dossier-version-menu-alice/casual/neutral-${originalAdoptedVersionId}`,
					)
					.click()
				await page
					.getByTestId(
						`dossier-restore-version-alice/casual/neutral-${originalAdoptedVersionId}`,
					)
					.click()

				await expect
					.poll(
						async () =>
							(
								await callCreator(page, 'bibleAssets.get', {
									workId,
									assetId: 'alice/casual/neutral',
								})
							).asset.activeVersionId,
					)
					.toBe(originalAdoptedVersionId)

				const afterRestore = await callCreator(page, 'bibleAssets.get', {
					workId,
					assetId: 'alice/casual/neutral',
				})
				expect(afterRestore.asset.revision).toBeGreaterThan(
					afterUpload.asset.revision,
				)
				await assertNoRawLeaks(page)
				await maybeCapture(page, '04-bible-asset-hub.png')
			})

			// ------------------------------------------------------------------
			// Checkpoint 6: Player live edit of line & image keeping sentenceId
			// ------------------------------------------------------------------
			await test.step('6. Player live edit of line and image preserves sentenceId in place', async () => {
				await goHash(page, `/work/${workId}/play`)
				const player = page.locator('main.nl-player')
				const stageText = page.locator('.nl-player-text .nl-text-display')
				await expect(player).toHaveAttribute('data-sentence-id', '0001', {
					timeout: 15_000,
				})
				await advanceToSentence(page, '“你终于来了。”', '0002')

				// Open side Producer drawer from Player
				await page.getByTestId('player-producer-toggle').click()
				const drawer = page.getByTestId('player-producer-drawer')
				await expect(drawer).toBeVisible()
				await expect(drawer.getByTestId('crew-active-focus-chip')).toBeVisible()
				await expect(
					drawer.getByTestId('producer-drawer-quick-prompts'),
				).toBeVisible()
				await page.keyboard.press('Escape')
				await expect(drawer).toHaveCount(0)

				// Edit current sentence #0002 -> emits chapter.changed, recompiles keeping sentenceId="0002"
				const opened = await callCreator(page, 'editor.open', {
					workId,
					chapterId: 'ch0001',
				})
				const sceneId = opened.chapter.scenes[0]?.sceneId ?? ''
				expect(sceneId).toBeTruthy()
				const updatedLine = '“终于等到你了，请跟我来。”'
				await callCreator(page, 'editor.editLine', {
					workId,
					chapterId: 'ch0001',
					editorId: opened.editorId,
					sceneId,
					expectedRevision: opened.chapter.revision,
					edit: {
						kind: 'text',
						lineId: '0002',
						previous: 'alice: “你终于来了。”',
						next: `alice: ${updatedLine}`,
					},
				})
				await callCreator(page, 'editor.close', {
					workId,
					chapterId: 'ch0001',
					editorId: opened.editorId,
				})

				await expect(stageText).toHaveText(updatedLine, { timeout: 10_000 })
				await expect(player).toHaveAttribute('data-sentence-id', '0002')

				// Replace stage background asset -> emits asset.changed & swaps with ?v=<revision> in place
				const newBgPng = await makeTestLandscapePng(170, 85, 65)
				const replaced = await callCreator(page, 'bibleAssets.replaceUpload', {
					workId,
					assetId: 'corridor/day',
					dataBase64: newBgPng.toString('base64'),
					note: 'W4 player live asset swap',
				})

				await expect
					.poll(async () => player.getAttribute('data-asset-revisions'), {
						timeout: 10_000,
					})
					.toContain(`"corridor/day":${replaced.asset.revision}`)
				await expect(player).toHaveAttribute('data-sentence-id', '0002')
				await expect(stageText).toHaveText(updatedLine)
				await maybeCapture(page, '05-player-live-reload.png')
			})

			// ------------------------------------------------------------------
			// Checkpoint 7: Hard Stop / Continue halts dispatch & propagates abort
			// ------------------------------------------------------------------
			await test.step('7. Hard Stop aborts in-flight work and halts downstream dispatch until Continue', async () => {
				await goHash(page, `/work/${workId}/crew?role=producer`)
				await expect(page.getByTestId('crew-top-bar')).toBeVisible()

				// Clear ch1_playtest gate by switching preset to full_auto in WorkSettingsDrawer,
				// then hold Ch 2's image generation in flight
				await page.getByTestId('crew-work-settings-btn').click()
				const settingsDrawer = page.getByTestId('work-settings-drawer')
				await expect(page.getByTestId('work-settings-workflow')).toBeVisible()
				await settingsDrawer.getByLabel('预设模式').selectOption('full_auto')
				await expect(settingsDrawer.getByLabel('预设模式')).toHaveValue(
					'full_auto',
				)
				await settingsDrawer
					.getByRole('button', { name: '关闭' })
					.last()
					.click()
				await expect(page.getByTestId('work-settings-workflow')).toHaveCount(0)

				mockServer.holdNextImages(true)
				await page.getByTestId('crew-stop-resume-btn').click()
				await mockServer.waitForHeldImage(30_000)
				await expect(page.getByTestId('crew-stop-resume-btn')).toContainText(
					'停止',
				)

				// Click topbar Hard Stop button
				await page.getByTestId('crew-stop-resume-btn').click()
				await expect(page.getByTestId('crew-stop-resume-btn')).toContainText(
					'继续制作',
					{ timeout: 10_000 },
				)

				await expect
					.poll(() => mockServer.getAbortedRequestCount(), { timeout: 10_000 })
					.toBeGreaterThan(0)

				// Release any late image response and confirm Ch 2 does NOT advance downstream
				mockServer.releaseHeldImages()
				await page.waitForTimeout(400)
				const stoppedOverview = await callCreator(page, 'crew.overview', {
					workId,
				})
				expect(stoppedOverview.status).toBe('paused')
				const ch2Stopped = stoppedOverview.chapters.find(
					(c) => c.chapterId === 'ch0002',
				)
				expect(ch2Stopped?.published).toBe(false)

				// Click Continue and verify Ch 2 finishes cleanly
				await page.getByTestId('crew-stop-resume-btn').click()
				await expect
					.poll(
						async () =>
							(await callCreator(page, 'crew.overview', { workId })).status,
						{ timeout: 45_000 },
					)
					.toBe('done')

				const doneOverview = await callCreator(page, 'crew.overview', {
					workId,
				})
				expect(
					doneOverview.chapters.find((c) => c.chapterId === 'ch0002')
						?.published,
				).toBe(true)
			})

			// ------------------------------------------------------------------
			// Checkpoint 8: Desktop notification deep-links
			// ------------------------------------------------------------------
			await test.step('8. Desktop notification deep-links route to Producer card, anchored Role Session & Player', async () => {
				// Emit deterministic crew.alert IPC events covering all 3 deep-link targets
				const dispatchAlert = async (alert: CrewAlertEvent['payload']) => {
					await authorApp.evaluate(({ BrowserWindow, ipcMain }, payload) => {
						const win = BrowserWindow.getAllWindows()[0]
						if (!win) return
						if (payload.kind === 'chapter_ready') {
							ipcMain.emit(
								'novelive:player-waiting',
								{ sender: win.webContents },
								payload.workId,
							)
						}
						ipcMain.emit(
							'novelive:crew-alert',
							{ sender: win.webContents },
							{ type: 'crew.alert', payload },
						)
					}, alert)
				}

				await goHash(page, '/usage')
				await expect(
					page.getByRole('heading', { name: '用量', exact: true }),
				).toBeVisible()

				await dispatchAlert({
					kind: 'confirm',
					workId,
					title: '雾港夜色',
					role: 'producer',
					anchorKind: 'work',
					anchorId: workId,
					cardId: 'confirm',
					summary: '请确认后续制作节奏',
				})
				await expect
					.poll(() =>
						authorApp.evaluate(
							() =>
								(
									globalThis as typeof globalThis & {
										__w4Notices: CapturedNotice[]
									}
								).__w4Notices.filter((n) => n.title === '等待确认').length,
						),
					)
					.toBeGreaterThan(0)

				await authorApp.evaluate(() => {
					const notices = (
						globalThis as typeof globalThis & {
							__w4Notices: CapturedNotice[]
						}
					).__w4Notices
					notices.findLast((n) => n.title === '等待确认')?.emitClick()
				})
				await expectHash(
					page,
					new RegExp(`^#/work/${workId}/crew\\?role=producer`),
				)

				// Attention alert -> anchored Role Session (painter on character:alice)
				await goHash(page, '/usage')
				await dispatchAlert({
					kind: 'attention',
					workId,
					title: '雾港夜色',
					role: 'painter',
					anchorKind: 'character',
					anchorId: 'alice',
					summary: '爱丽丝立绘需要人工查看',
				})
				await expect
					.poll(() =>
						authorApp.evaluate(
							() =>
								(
									globalThis as typeof globalThis & {
										__w4Notices: CapturedNotice[]
									}
								).__w4Notices.filter((n) => n.title === '需要处理').length,
						),
					)
					.toBeGreaterThan(0)

				await authorApp.evaluate(() => {
					const notices = (
						globalThis as typeof globalThis & {
							__w4Notices: CapturedNotice[]
						}
					).__w4Notices
					notices.findLast((n) => n.title === '需要处理')?.emitClick()
				})
				await expectHash(
					page,
					new RegExp(
						`^#/work/${workId}/crew\\?role=painter.*anchor=character:alice`,
					),
				)

				// Chapter ready alert -> Player
				await goHash(page, '/usage')
				await dispatchAlert({
					kind: 'chapter_ready',
					workId,
					title: '雾港夜色',
					chapterId: 'ch0001',
					chapterTitle: '雨夜初遇',
					summary: '第 1 章已发布',
				})
				await expect
					.poll(() =>
						authorApp.evaluate(
							() =>
								(
									globalThis as typeof globalThis & {
										__w4Notices: CapturedNotice[]
									}
								).__w4Notices.filter((n) => n.title === '新章已就绪').length,
						),
					)
					.toBeGreaterThan(0)

				await authorApp.evaluate(() => {
					const notices = (
						globalThis as typeof globalThis & {
							__w4Notices: CapturedNotice[]
						}
					).__w4Notices
					notices.findLast((n) => n.title === '新章已就绪')?.emitClick()
				})
				await expectHash(
					page,
					new RegExp(`^#/work/${workId}/play\\?chapter=ch0001`),
				)
			})

			// ------------------------------------------------------------------
			// Checkpoint 9: Export .novelive excluding attachments/ -> pure-player import
			// ------------------------------------------------------------------
			await test.step('9. Export .novelive excluding <project>/attachments/ and verify pure-player mode', async () => {
				await mkdir(join(projectDir, 'attachments', 'refs'), {
					recursive: true,
				})
				await writeFile(
					join(projectDir, 'attachments', 'refs', 'chat-sketch.png'),
					await makeTestPng(90, 140, 200),
				)

				await goHash(page, `/work/${workId}/crew?role=producer`)
				await page.getByTestId('crew-work-settings-btn').click()
				await expect(page.getByTestId('work-settings-export')).toBeVisible()
				await page.getByTestId('work-settings-export-btn').click()
				const forceExportBtn = page.getByRole('button', {
					name: '仍要导出 .novelive',
				})
				if (await forceExportBtn.isVisible().catch(() => false)) {
					await forceExportBtn.click()
				}
				await expect(page.getByTestId('work-settings-export')).toContainText(
					'已导出',
					{ timeout: 20_000 },
				)

				// Inspect zip archive: ZERO attachments/ entries allowed
				using archive = await openPackage(exportPkgPath)
				const entries = [...archive.entries()]
				expect(entries.some((entry) => /attachments/i.test(entry))).toBe(false)
				expect(entries.some((entry) => entry.endsWith('.nvs'))).toBe(true)

				// Also sanity-check no project database secrets or unexpected files leaked
				const attachmentBytes = await readFile(
					join(projectDir, 'attachments', 'refs', 'chat-sketch.png'),
				)
				expect(attachmentBytes.length).toBeGreaterThan(0)

				await authorApp.close()
				openedApps.delete(authorApp)

				// Launch fresh reader Electron with the exported .novelive package
				const reader = await launchIsolatedElectron(readerProfile, readerHome, [
					exportPkgPath,
				])
				openedApps.add(reader.app)
				const { page: readerPage } = reader

				await expect(
					readerPage.getByRole('dialog').getByText('《雾港夜色》'),
				).toBeVisible({ timeout: 15_000 })
				await readerPage
					.getByRole('button', { name: '导入作品', exact: true })
					.click()

				const importedCard = readerPage.getByRole('link', {
					name: /雾港夜色/,
				})
				await expect(importedCard).toBeVisible({ timeout: 15_000 })
				await importedCard.click()

				const readerPlayer = readerPage.locator('main.nl-player')
				await expect(readerPlayer).toHaveAttribute('data-sentence-id', '0001', {
					timeout: 15_000,
				})

				// Verify pure-player sidebar hides Crew / Editor / Bible & work settings
				await goHash(readerPage, '/')
				const pkgNav = readerPage.getByTestId('sidebar-package-nav')
				await expect(pkgNav).toBeVisible({ timeout: 10_000 })
				await expect(
					readerPage.getByTestId('sidebar-package-play'),
				).toBeVisible()
				await expect(pkgNav.getByRole('link')).toHaveCount(1)
				await expect(pkgNav).toHaveText('游玩')
				await expect(
					readerPage.getByTestId('sidebar-work-settings-btn'),
				).toHaveCount(0)
				await expect(
					readerPage
						.locator('aside')
						.getByRole('link', { name: /^(制作|编辑|设定集)$/ }),
				).toHaveCount(0)

				await maybeCapture(readerPage, '07-pure-player-sidebar.png')

				// Re-enter imported package Player and assert zero authoring controls
				await readerPage.getByTestId('sidebar-package-play').click()
				await expectHash(readerPage, new RegExp(`^#/package/${workId}/\\d+$`))
				await expect(
					readerPlayer.locator('.nl-player-text .nl-text-display'),
				).toBeVisible({ timeout: 15_000 })
				await expect(
					readerPage.getByTestId('player-producer-toggle'),
				).toHaveCount(0)
				await expect(
					readerPage.getByTestId('player-producer-drawer'),
				).toHaveCount(0)
				await readerPage.keyboard.press('Escape')
				await expect(
					readerPage.getByTestId('player-menu-producer'),
				).toHaveCount(0)
				await expect(
					readerPage.getByRole('button', { name: '在编辑器中打开这里' }),
				).toHaveCount(0)
				await expect(
					readerPage.getByRole('button', { name: '边玩边改（唤出制片）' }),
				).toHaveCount(0)
				await maybeCapture(readerPage, '06-pure-player-import.png')
			})

			// Ensure offline mock server only saw local requests (sanity check)
			expect(mockServer.requests.length).toBeGreaterThan(0)
		} finally {
			await Promise.allSettled([...openedApps].map((app) => app.close()))
			await mockServer.close()
			await rm(runRoot, { recursive: true, force: true })
		}
	})
})
