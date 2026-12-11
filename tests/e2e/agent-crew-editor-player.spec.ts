import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import {
	type AssetRegistry,
	defaultWorkSettings,
	formatVersion,
	projectFiles,
} from '@novelive/format/model'
import { openPackage } from '@novelive/format/package/codec'
import {
	type ElectronApplication,
	_electron as electron,
	expect,
	type Page,
	test,
} from '@playwright/test'
import sharp from 'sharp'
import { DomainProject } from '../../packages/creator/src/domain'
import { openProjectDatabase } from '../../packages/creator/src/project/database'
import { SourceIndex } from '../../packages/creator/src/source-index'
import { skipOnboarding } from './support/profile'

const require = createRequire(
	new URL('../../apps/desktop/package.json', import.meta.url),
)

const SCRATCH_ROOT = '/tmp/ac-12/e2e-editor-player'
const EVIDENCE_DIR =
	'/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task12'

const VOLUME_ID = 'v1'
const WORK_ID = '12345678-1234-4321-8123-123456789abc'
const CHAPTER_ID = 'ch1'
const SCENE_ID = 'aaaabbbb'

const LINE_1_ORIGINAL = 'traveler: 第一句台词。'
const LINE_2_ORIGINAL = 'traveler: 第二句台词。'
const INITIAL_SCENE = [
	'scene 空屋',
	'source p0001-p0003',
	'@bg room/dusk',
	'@show traveler/coat/calm center',
	`${LINE_1_ORIGINAL} #0001`,
	`${LINE_2_ORIGINAL} #0002`,
	'',
].join('\n')

const CHAPTER_TEXT = [
	'第一段原文。夜色降临。',
	'第二段原文。风声穿过走廊。',
	'第三段原文。门悄然合上。',
].join('\n\n')

async function makeWebp(r: number, g: number, b: number): Promise<Buffer> {
	return sharp({
		create: {
			width: 64,
			height: 64,
			channels: 4,
			background: { r, g, b, alpha: 1 },
		},
	})
		.webp({ lossless: true })
		.toBuffer()
}

async function makePng(r: number, g: number, b: number): Promise<Buffer> {
	return sharp({
		create: {
			width: 64,
			height: 64,
			channels: 4,
			background: { r, g, b, alpha: 1 },
		},
	})
		.png()
		.toBuffer()
}

async function seedCrewProject(projectDir: string) {
	const bgWebp = await makeWebp(32, 48, 96)
	const spriteWebp = await makeWebp(220, 100, 60)

	const project = await DomainProject.create(projectDir, {
		formatVersion,
		seriesId: 'series-ac12-e2e',
		title: '夜色测试系列',
		volumeIds: [VOLUME_ID],
	})
	try {
		await project.write(projectFiles.volume(VOLUME_ID), {
			formatVersion,
			volumeId: VOLUME_ID,
			title: '第一卷',
			workIds: [WORK_ID],
		})
		await project.write(projectFiles.work(VOLUME_ID, WORK_ID), {
			formatVersion,
			workId: WORK_ID,
			title: '夜色回响',
			version: 0,
			appVersion: '0.1.0',
			minReaderVersion: 1,
			language: 'zh-CN',
			chapterIds: [CHAPTER_ID],
			settings: defaultWorkSettings(),
		})
		await project.write(
			projectFiles.chapter({
				volumeId: VOLUME_ID,
				workId: WORK_ID,
				chapterId: CHAPTER_ID,
			}),
			{
				formatVersion,
				chapterId: CHAPTER_ID,
				title: '灯亮之时',
				sceneIds: [SCENE_ID],
				paragraphIds: ['p0001', 'p0002', 'p0003'],
				cg: [],
				published: true,
			},
		)
		await project.writeFile(
			projectFiles.chapterText(CHAPTER_ID),
			`${CHAPTER_TEXT}\n`,
		)
		await project.writeFile(
			projectFiles.scene(
				{ volumeId: VOLUME_ID, workId: WORK_ID, chapterId: CHAPTER_ID },
				SCENE_ID,
			),
			INITIAL_SCENE,
		)
		await project.write(
			projectFiles.character({ level: 'series' }, 'traveler'),
			{
				formatVersion,
				entries: [
					{ id: 'traveler', name: '旅人', status: 'confirmed', aliases: [] },
				],
			},
		)
		await project.write(projectFiles.assetRegistry({ level: 'series' }), {
			formatVersion,
			entries: [
				{
					id: 'room/dusk',
					type: 'location',
					status: 'drawn',
					path: 'assets/room.webp',
					aliases: [],
				},
				{
					id: 'traveler/coat/calm',
					type: 'character',
					status: 'drawn',
					path: 'assets/traveler.webp',
					aliases: [],
				},
			] satisfies AssetRegistry['entries'],
		})
		await project.writeFile('assets/room.webp', bgWebp)
		await project.writeFile('assets/traveler.webp', spriteWebp)

		project.store.upsertWork({
			workId: WORK_ID,
			volumeId: VOLUME_ID,
			title: '夜色回响',
			status: 'running',
		})
		project.store.upsertChapter({
			workId: WORK_ID,
			chapterId: CHAPTER_ID,
			volumeId: VOLUME_ID,
			title: '灯亮之时',
			seq: 1,
			status: 'published',
			published: true,
			revision: 1,
		})
		project.store.upsertAsset({
			workId: WORK_ID,
			assetId: 'room/dusk',
			kind: 'location',
			scopeLevel: 'work',
			scopeId: WORK_ID,
			filePath: 'assets/room.webp',
			status: 'drawn',
			revision: 1,
		})
		project.store.upsertAsset({
			workId: WORK_ID,
			assetId: 'traveler/coat/calm',
			kind: 'character',
			scopeLevel: 'work',
			scopeId: WORK_ID,
			filePath: 'assets/traveler.webp',
			status: 'drawn',
			revision: 1,
		})
		project.store.createSession({
			workId: WORK_ID,
			role: 'director',
			anchorKind: 'chapter',
			anchorId: CHAPTER_ID,
			title: '分镜导演 · 第一章',
			status: 'running',
			origin: 'pipeline',
		})
	} finally {
		project.close()
	}

	const projectDb = openProjectDatabase(join(projectDir, 'project.db'), false)
	try {
		const index = new SourceIndex(projectDb)
		index.updateChapter(WORK_ID, CHAPTER_ID, [
			{ id: 'p0001', text: '第一段原文。夜色降临。' },
			{ id: 'p0002', text: '第二段原文。风声穿过走廊。' },
			{ id: 'p0003', text: '第三段原文。门悄然合上。' },
		])
	} finally {
		projectDb.close()
	}
}

async function launchElectron(
	profileDir: string,
	homeDir: string,
	extraArgs: string[] = [],
) {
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
			NL_REPLAY: 'strict',
			HOME: homeDir,
			XDG_CONFIG_HOME: xdgConfig,
			XDG_DATA_HOME: xdgData,
		},
	})
	const page = await app.firstWindow()
	await expect(
		page.getByRole('status').filter({ hasText: /^创作端已就绪$/ }),
	).toHaveText('创作端已就绪', { timeout: 20_000 })
	return { app, page }
}

async function ensureDirectory(dir: string) {
	await mkdir(dir, { recursive: true })
}

async function advanceToSentence(
	page: Page,
	expectedText: string,
	sentenceId: string,
) {
	const player = page.locator('main.nl-player')
	const display = page.locator('.nl-player-text .nl-text-display')
	for (let attempt = 0; attempt < 8; attempt += 1) {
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

test.describe('agent-crew editor & player live reload + attachments + pure-player', () => {
	test('covers editor sync + producer drawer + live player reload + attachments exclusion + pure-player degradation', async () => {
		test.setTimeout(180_000)
		await ensureDirectory(SCRATCH_ROOT)
		await ensureDirectory(EVIDENCE_DIR)
		const runRoot = await mkdtemp(join(SCRATCH_ROOT, 'run-'))
		const projectDir = join(runRoot, 'project')
		const authorProfile = join(runRoot, 'author-profile')
		const authorHome = join(runRoot, 'author-home')
		const readerProfile = join(runRoot, 'reader-profile')
		const readerHome = join(runRoot, 'reader-home')
		const openedApps = new Set<ElectronApplication>()

		try {
			await seedCrewProject(projectDir)
			await mkdir(join(authorProfile, 'projects'), { recursive: true })
			await writeFile(join(authorProfile, 'projects', WORK_ID), projectDir)

			const author = await launchElectron(authorProfile, authorHome)
			openedApps.add(author.app)
			const { app: authorApp, page } = author

			// ------------------------------------------------------------------
			// Scenario 1: Editor SourceParagraphPopover + Manual Save + Side Producer
			// Awareness + Downstream Director Conflict Card + Anchor+Focus Jumps
			// ------------------------------------------------------------------
			await page.evaluate(
				({ workId, chapterId }) => {
					window.location.hash = `/work/${workId}/edit?chapterId=${chapterId}`
				},
				{ workId: WORK_ID, chapterId: CHAPTER_ID },
			)
			await expect(
				page
					.locator('.editor-sentence-trigger')
					.filter({ hasText: '第一句台词。' }),
			).toBeVisible({ timeout: 15_000 })

			// Open SourcePanel & SourceParagraphPopover (paginated source-index read)
			await page.getByRole('button', { name: '原文', exact: true }).click()
			await expect(
				page.getByTestId('editor-source-popover-p0001'),
			).toBeVisible()
			await page.getByTestId('editor-source-popover-p0001').click()
			const popover = page.getByRole('dialog')
			await expect(popover).toBeVisible()
			await expect(popover).toContainText('第一段原文。夜色降临。')
			await expect(popover).toContainText('第二段原文。风声穿过走廊。')
			await popover.getByRole('button', { name: '展开下一段' }).click()
			await expect(popover).toContainText('第三段原文。门悄然合上。')
			await page.keyboard.press('Escape')
			await expect(popover).toHaveCount(0)

			// Select sentence #0002, edit it, and Save
			const secondCard = page
				.locator('.editor-sentence-trigger')
				.filter({ hasText: '第二句台词。' })
			await secondCard.click()
			await expect(secondCard).toHaveAttribute('aria-current', 'true')
			const lineInput = page.getByRole('textbox', { name: '文本', exact: true })
			const editedSentence2 = '修改后的第二句台词。'
			await lineInput.fill(editedSentence2)
			await page
				.getByRole('button', { name: '保存', exact: true })
				.first()
				.click()
			await expect(page.locator('.editor-saved-note')).toHaveText('已保存', {
				timeout: 10_000,
			})

			// Verify chapter.revision incremented in project.db
			const afterSaveDomain = await DomainProject.open(projectDir)
			try {
				const chRow = afterSaveDomain.store.getChapter(WORK_ID, CHAPTER_ID)
				expect(chRow?.revision).toBe(2)
			} finally {
				afterSaveDomain.close()
			}

			// Open side Producer drawer and verify focus, lightweight sync, and director conflict card
			await page.getByTestId('editor-producer-toggle').click()
			const editorDrawer = page.getByTestId('editor-producer-drawer')
			await expect(editorDrawer).toBeVisible()
			await expect(
				editorDrawer.getByTestId('crew-active-focus-chip'),
			).toBeVisible()
			await expect(editorDrawer).toContainText('编辑器手动保存')
			await expect(editorDrawer).toContainText('中止旧出图按新版重来')
			await expect(editorDrawer).toContainText('先让当前批次跑完')

			const drawerText = (await editorDrawer.textContent()) ?? ''
			expect(drawerText).not.toMatch(
				/\{["'](?:cardId|proposalId|syncSummary)["']/,
			)
			expect(drawerText).not.toContain('"actionType"')

			await expect
				.poll(async () =>
					editorDrawer.evaluate((el) => {
						const running = el
							.getAnimations()
							.some((anim) => anim.playState === 'running')
						return (
							!running &&
							Math.round(el.getBoundingClientRect().right) ===
								Math.round(window.innerWidth)
						)
					}),
				)
				.toBe(true)

			await page.screenshot({
				path: join(EVIDENCE_DIR, '01-editor-producer-sync.png'),
			})
			await page.keyboard.press('Escape')
			await expect(editorDrawer).toHaveCount(0)

			// Anchor + Focus Writer jump（收进「问制片 ▾」菜单）
			await page.getByTestId('editor-producer-menu').click()
			await page.getByTestId('editor-jump-writer').click()
			await expect
				.poll(() => page.evaluate(() => window.location.hash))
				.toMatch(
					new RegExp(
						`^#/work/${WORK_ID}/crew\\?role=writer&anchor=chapter:${CHAPTER_ID}&focus=sentence:`,
					),
				)
			await expect(page.getByTestId('crew-active-focus-chip')).toBeVisible()

			// Return to Editor and test Anchor + Focus Director jump
			await page.evaluate(
				({ workId, chapterId }) => {
					window.location.hash = `/work/${workId}/edit?chapterId=${chapterId}`
				},
				{ workId: WORK_ID, chapterId: CHAPTER_ID },
			)
			await page.getByTestId('editor-producer-menu').click()
			await expect(page.getByTestId('editor-jump-director')).toBeVisible({
				timeout: 15_000,
			})
			await page.getByTestId('editor-jump-director').click()
			await expect
				.poll(() => page.evaluate(() => window.location.hash))
				.toMatch(
					new RegExp(
						`^#/work/${WORK_ID}/crew\\?role=director&anchor=chapter:${CHAPTER_ID}&focus=sentence:`,
					),
				)
			await expect(page.getByTestId('crew-active-focus-chip')).toBeVisible()

			// ------------------------------------------------------------------
			// Scenario 2: Player in-place live reload (chapter.changed & asset.changed)
			// + side Producer drawer on project work
			// ------------------------------------------------------------------
			await page.evaluate((workId) => {
				window.location.hash = `/work/${workId}/play`
			}, WORK_ID)
			const player = page.locator('main.nl-player')
			const stageText = page.locator('.nl-player-text .nl-text-display')
			await expect(player).toHaveAttribute('data-sentence-id', '0001', {
				timeout: 15_000,
			})
			await expect(stageText).toHaveText('第一句台词。')

			// Advance to #0002 before triggering live reload
			await advanceToSentence(page, editedSentence2, '0002')

			// Open Player side Producer drawer and verify sentence focus & quick prompts
			await page.getByTestId('player-producer-toggle').click()
			const playerDrawer = page.getByTestId('player-producer-drawer')
			await expect(playerDrawer).toBeVisible()
			await expect(
				playerDrawer.getByTestId('crew-active-focus-chip'),
			).toBeVisible()
			await expect(
				playerDrawer.getByTestId('producer-drawer-quick-prompts'),
			).toBeVisible()
			await expect(playerDrawer).toContainText('修改当前这句台词')
			await page.keyboard.press('Escape')
			await expect(playerDrawer).toHaveCount(0)

			// Trigger live edit to #0002 via backend editor.editLine -> emits chapter.changed
			const liveEditedSentence2 = '热更新后的第二句台词。'
			await page.evaluate(
				async ({ workId, chapterId, sceneId, prevText, nextText }) => {
					const opened = await window.novelive.call('editor.open', {
						workId,
						chapterId,
					}).promise
					await window.novelive.call('editor.editLine', {
						workId,
						chapterId,
						editorId: opened.editorId,
						sceneId,
						expectedRevision: opened.chapter.revision,
						edit: {
							kind: 'text',
							lineId: '0002',
							previous: `traveler: ${prevText}`,
							next: `traveler: ${nextText}`,
						},
					}).promise
					await window.novelive.call('editor.close', {
						workId,
						chapterId,
						editorId: opened.editorId,
					}).promise
				},
				{
					workId: WORK_ID,
					chapterId: CHAPTER_ID,
					sceneId: SCENE_ID,
					prevText: editedSentence2,
					nextText: liveEditedSentence2,
				},
			)

			// Player updates IN PLACE to show the new text of #0002 while keeping sentenceId="0002"
			await expect(stageText).toHaveText(liveEditedSentence2, {
				timeout: 10_000,
			})
			await expect(player).toHaveAttribute('data-sentence-id', '0002')

			// Replace active stage background asset -> emits asset.changed & updates revision
			const newBgPng = await makePng(180, 40, 80)
			await page.evaluate(
				async ({ workId, dataBase64 }) => {
					await window.novelive.call('bibleAssets.replaceUpload', {
						workId,
						assetId: 'room/dusk',
						dataBase64,
						note: 'live reload test replacement',
					}).promise
				},
				{
					workId: WORK_ID,
					dataBase64: newBgPng.toString('base64'),
				},
			)

			await expect
				.poll(async () => player.getAttribute('data-asset-revisions'), {
					timeout: 10_000,
				})
				.toContain('"room/dusk":2')
			await expect(player).toHaveAttribute('data-sentence-id', '0002')
			await expect(stageText).toHaveText(liveEditedSentence2)

			await page.screenshot({
				path: join(EVIDENCE_DIR, '02-player-live-reload.png'),
			})

			// ------------------------------------------------------------------
			// Scenario 3: .novelive export excludes <project>/attachments/
			// ------------------------------------------------------------------
			const pngBytes = await makePng(90, 140, 200)
			const webpBytes = await makeWebp(140, 90, 200)
			await mkdir(join(projectDir, 'attachments', 'sub'), { recursive: true })
			await writeFile(join(projectDir, 'attachments', 'chat-ref.png'), pngBytes)
			await writeFile(
				join(projectDir, 'attachments', 'sub', 'sketch.webp'),
				webpBytes,
			)

			const pkgNoSource = join(runRoot, 'export-no-source.novelive')
			const pkgWithSource = join(runRoot, 'export-with-source.novelive')

			const exportWithoutSourceRes = await page.evaluate(
				async ({ projectRoot, volumeId, workId, destination }) => {
					const share = window.novelive.host.share
					if (!share) throw new Error('Missing window.novelive.host.share')
					return share.call({
						operation: 'export',
						projectRoot,
						scope: { level: 'work', volumeId, workId },
						includeSource: false,
						destination,
					})
				},
				{
					projectRoot: projectDir,
					volumeId: VOLUME_ID,
					workId: WORK_ID,
					destination: pkgNoSource,
				},
			)
			expect(exportWithoutSourceRes.ok).toBe(true)

			const exportWithSourceRes = await page.evaluate(
				async ({ projectRoot, volumeId, workId, destination }) => {
					const share = window.novelive.host.share
					if (!share) throw new Error('Missing window.novelive.host.share')
					return share.call({
						operation: 'export',
						projectRoot,
						scope: { level: 'work', volumeId, workId },
						includeSource: true,
						destination,
					})
				},
				{
					projectRoot: projectDir,
					volumeId: VOLUME_ID,
					workId: WORK_ID,
					destination: pkgWithSource,
				},
			)
			expect(exportWithSourceRes.ok).toBe(true)

			for (const [pkgPath, expectSource] of [
				[pkgNoSource, false],
				[pkgWithSource, true],
			] as const) {
				using archive = await openPackage(pkgPath)
				const entries = [...archive.entries()]
				expect(entries.some((entry) => /attachments/i.test(entry))).toBe(false)
				expect(entries).toContain(
					projectFiles.scene(
						{ volumeId: VOLUME_ID, workId: WORK_ID, chapterId: CHAPTER_ID },
						SCENE_ID,
					),
				)
				expect(entries).toContain('assets/room.webp')
				expect(
					entries.some((entry) =>
						entry.includes(`source/chapters/${CHAPTER_ID}.txt`),
					),
				).toBe(expectSource)
			}

			await authorApp.close()
			openedApps.delete(authorApp)

			// ------------------------------------------------------------------
			// Scenario 4: Imported .novelive package pure-player degradation
			// ------------------------------------------------------------------
			const reader = await launchElectron(readerProfile, readerHome, [
				pkgNoSource,
			])
			openedApps.add(reader.app)
			const { page: readerPage } = reader

			await expect(
				readerPage.getByRole('dialog').getByText('《夜色回响》'),
			).toBeVisible({ timeout: 15_000 })
			await expect(
				readerPage.getByRole('dialog').getByText('v1 · 新作品'),
			).toBeVisible()
			await readerPage
				.getByRole('button', { name: '导入作品', exact: true })
				.click()
			// Verify sidebar shows ONLY 「游玩」 for the imported package and hides creator controls
			const importedLink = readerPage.getByRole('link', { name: /夜色回响/ })
			await expect(importedLink).toBeVisible({ timeout: 15_000 })
			await importedLink.click()
			const readerPlayer = readerPage.locator('main.nl-player')
			await expect(
				readerPlayer.locator('.nl-player-text .nl-text-display'),
			).toHaveText('第一句台词。', { timeout: 15_000 })
			await expect(readerPlayer.locator('canvas')).toBeVisible()

			// Check package sidebar by navigating back to library or checking AppShell route with imported package memory
			await readerPage.evaluate(() => {
				window.location.hash = '/'
			})
			const pkgNav = readerPage.getByTestId('sidebar-package-nav')
			await expect(pkgNav).toBeVisible({ timeout: 10_000 })
			await expect(readerPage.getByTestId('sidebar-package-play')).toBeVisible()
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

			// Enter imported package Player via sidebar 「游玩」
			await readerPage.getByTestId('sidebar-package-play').click()
			await expect
				.poll(() => readerPage.evaluate(() => window.location.hash))
				.toMatch(new RegExp(`^#/package/${WORK_ID}/\\d+$`))
			await expect(
				readerPlayer.locator('.nl-player-text .nl-text-display'),
			).toHaveText('第一句台词。', { timeout: 15_000 })

			// Zero creator controls in Player QuickBar / Drawer / MenuScreen
			await expect(
				readerPage.getByTestId('player-producer-toggle'),
			).toHaveCount(0)
			await expect(
				readerPage.getByTestId('player-producer-drawer'),
			).toHaveCount(0)
			await readerPage.keyboard.press('Escape')
			await expect(
				readerPage.getByRole('heading', { name: '夜色回响' }),
			).toBeVisible()
			await expect(readerPage.getByTestId('player-menu-producer')).toHaveCount(
				0,
			)
			await expect(
				readerPage.getByRole('button', { name: '在编辑器中打开这里' }),
			).toHaveCount(0)
			await expect(
				readerPage.getByRole('button', { name: '问制片' }),
			).toHaveCount(0)
			await expect(
				readerPage.getByRole('button', { name: '返回作品页' }),
			).toHaveCount(0)

			await readerPage.screenshot({
				path: join(EVIDENCE_DIR, '03-pure-player-degradation.png'),
			})
		} finally {
			await Promise.allSettled([...openedApps].map((app) => app.close()))
			await rm(runRoot, { recursive: true, force: true })
		}
	})
})
