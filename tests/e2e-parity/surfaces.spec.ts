import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
	type ElectronApplication,
	expect,
	type Page,
	test,
} from '@playwright/test'
import {
	startW4OfflineModelServer,
	type W4OfflineModelServer,
} from '../e2e/support/agent-crew-w4-mock-server'
import {
	appendIndexRow,
	callCreator,
	captureSurface,
	configureOfflineModels,
	drivePipelineToFirstChapter,
	goHash,
	installDialogHooks,
	launchParityElectron,
	PARITY_SAMPLE_NOVEL,
	SHOTS_DIR,
	type SurfaceBaseline,
	seedCharacterCandidates,
	seedIllustrationAssets,
	setTheme,
	settleImages,
	setVolatileNeedles,
	shootSurface,
} from './support'

/**
 * 0.2.0 并排截图 spec：真实 Electron + 真实 creator + W4 离线模型服务器
 * （HTTP 层替身，不接管 creator IPC）。beforeAll 走一遍真实制作流水线到
 * 第一章发布，之后 19 个界面各拍 1400×900 亮/暗截图写入 $NL_SHOTS_DIR，
 * 并向 index.md 追加「新图 | 0.2.0 基准 | 备注」对照行。界面顺序固定、
 * workers=1、不重试，保证整轮运行的 index.md 行序稳定。
 */

const BASELINE: Record<string, SurfaceBaseline> = {
	library: { prefixes: ['library'], note: '书库首页（制作中作品卡）' },
	import: { prefixes: ['import'], note: '新建工程向导起始页（模型已配置）' },
	'crew-producer': {
		prefixes: ['production-real'],
		note: '制片会话（停在首章试玩确认）',
	},
	'crew-writer': {
		prefixes: ['production-real', 'agent-panel'],
		note: '编剧会话（章节锚定，链路条）；0.2.0 对照制作页与 AgentPanel',
	},
	'crew-painter': {
		prefixes: ['production-real', 'agent-panel'],
		note: '画师会话（出图记录）；0.2.0 对照制作页与 AgentPanel',
	},
	'session-rail-chain': {
		prefixes: ['production-real', 'agent-panel'],
		note: '会话 rail 展开 + 编剧—审稿—导演链路条',
	},
	'canvas-outline': {
		prefixes: ['import'],
		note: '目录画布抽屉（已确认）；0.2.0 目录嵌在导入向导',
	},
	'canvas-illustrations': {
		prefixes: ['import-illustrations-real'],
		note: '插图筛选画布抽屉（已确认）',
	},
	'canvas-visual-finalize': {
		prefixes: ['visual-workbench-real', 'visual-workbench-character-real'],
		note: '首章视觉定稿画布（画风+角色候选已定稿）；0.2.0 对照视觉工作台',
	},
	'member-drawer': {
		prefixes: null,
		note: '编剧角色规则/模型抽屉（无基准，按 DESIGN.md）',
	},
	'work-settings-drawer': {
		prefixes: null,
		note: '作品设置与导出抽屉（无基准，按 DESIGN.md）',
	},
	'bible-characters': {
		prefixes: ['bible-characters'],
		note: '设定集角色页',
	},
	'bible-styles': {
		prefixes: null,
		note: '设定集画风页（无基准，按 DESIGN.md）',
	},
	'bible-sources': {
		prefixes: null,
		note: '设定集原文来源页（无基准，按 DESIGN.md）',
	},
	editor: { prefixes: ['editor'], note: '编辑器（第一章）' },
	'editor-side-producer': {
		prefixes: ['editor'],
		note: '编辑器旁制片抽屉',
	},
	player: {
		prefixes: ['player'],
		note: '工程播放器（推进到第二句，含背景与立绘）',
	},
	'player-side-producer': {
		prefixes: ['player'],
		note: '播放器旁制片抽屉',
	},
	'player-side-producer-800': {
		prefixes: null,
		note: '播放器旁制片抽屉（800px 窄窗口，快捷栏完整可见）',
	},
	settings: {
		prefixes: ['settings-models'],
		note: '设置·模型页（离线供应商已配置）',
	},
}

test.describe('0.2.0 parity surfaces', () => {
	let app: ElectronApplication
	let page: Page
	let workId = ''
	let runRoot = ''
	let projectDir = ''
	let mockServer: W4OfflineModelServer

	test.beforeAll(async () => {
		test.setTimeout(600_000)
		if (!SHOTS_DIR) throw new Error('NL_SHOTS_DIR 未设置，无法落截图')
		// 运行目录必须逐轮唯一：并发跑两轮 parity 时固定目录会互相
		// 删除对方的 profile 与工程。随机后缀不进截图——工程文件夹放在
		// 假 HOME 的 Documents 下，界面按 formatPath 折叠成 ~/Documents/…
		// 稳定显示；折叠万一失效，截图遮罩按 runRoot 文本兜底隐藏。
		await mkdir('/tmp/ac-14/Parity', { recursive: true })
		runRoot = await mkdtemp('/tmp/ac-14/Parity/run-')
		const authorProfile = join(runRoot, 'author-profile')
		const authorHome = join(runRoot, 'author-home')
		const projectsDir = join(authorHome, 'Documents', 'Novelive')
		const sourceTxtPath = join(authorHome, 'Documents', '雾港夜色.txt')
		await mkdir(projectsDir, { recursive: true })
		await writeFile(sourceTxtPath, PARITY_SAMPLE_NOVEL, 'utf8')

		mockServer = await startW4OfflineModelServer()
		setVolatileNeedles({ baseUrl: mockServer.baseUrl, runRoot })

		const launched = await launchParityElectron(authorProfile, authorHome)
		app = launched.app
		page = launched.page
		await installDialogHooks(app, {
			sourceFiles: [sourceTxtPath],
			folderPath: projectsDir,
		})
		await configureOfflineModels(page, projectsDir, mockServer.baseUrl)
		workId = await drivePipelineToFirstChapter(page)

		// TXT 原文没有插图，插图筛选画布是空态；对照需要候选图，按播种
		// 助手直写 project.db（creator 停在门禁空转，WAL 无并发冲突）。
		const library = await callCreator(page, 'library.list', {})
		projectDir =
			library.works.find((w) => w.workId === workId)?.project?.directory ?? ''
		if (!projectDir) throw new Error('书库里找不到刚创建的工程目录')
		await seedIllustrationAssets(projectDir, workId)
	})

	test.afterAll(async () => {
		await app?.close().catch(() => {})
		await mockServer?.close().catch(() => {})
		if (runRoot && !process.env.NL_PARITY_KEEP) {
			await rm(runRoot, { recursive: true, force: true })
		}
	})

	async function expectTimelineNonEmpty(): Promise<void> {
		await expect(page.getByTestId('crew-timeline')).toBeVisible()
		await expect
			.poll(
				async () =>
					((await page.getByTestId('crew-timeline').textContent()) ?? '').trim()
						.length,
				{ timeout: 15_000 },
			)
			.toBeGreaterThan(20)
	}

	async function openCanvas(kind: string, readyTestId: string): Promise<void> {
		await goHash(page, `/work/${workId}/crew?role=producer`)
		await expect(page.getByTestId(`crew-quick-canvas-${kind}`)).toBeVisible()
		await page.getByTestId(`crew-quick-canvas-${kind}`).click()
		const drawer = page.getByTestId('crew-canvas-drawer')
		await expect(drawer).toHaveAttribute('data-canvas-kind', kind)
		await expect(page.getByTestId(readyTestId)).toBeVisible()
	}

	/**
	 * 把播放器推进到指定句子并等逐字渲染走完：第一句时导演的 bg/show
	 * 指令（afterLineId=第一句）尚未生效，舞台是空的；到第二句才能拍到
	 * 带背景与立绘的真实播放画面。PageDown 在逐字未完成时先补全文本、
	 * 再次按下才翻页，所以轮询按压直到句号与文本同时就位。
	 */
	async function advancePlayerTo(
		sentenceId: string,
		textFragment: string,
	): Promise<void> {
		const player = page.locator('main.nl-player')
		const display = page.locator('.nl-player-text .nl-text-display').first()
		for (let attempt = 0; attempt < 10; attempt += 1) {
			const currentId = await player.getAttribute('data-sentence-id')
			const currentText = (await display.textContent()) ?? ''
			if (currentId === sentenceId && currentText.includes(textFragment)) {
				return
			}
			await page.keyboard.press('PageDown')
			await page.waitForTimeout(250)
		}
		await expect(player).toHaveAttribute('data-sentence-id', sentenceId)
		await expect(display).toContainText(textFragment)
	}

	/** 播放器舞台是 pixi canvas，<img> 就绪检查覆盖不到：到位后多给一拍
	 *  让本地纹理装载与首帧渲染完成。 */
	async function settlePlayerStage(): Promise<void> {
		await expect(page.locator('.nl-player-stage canvas')).toBeVisible()
		await page.waitForTimeout(800)
	}

	test('library', async () => {
		await captureSurface(page, 'library', BASELINE.library, async () => {
			await expect(
				page.getByRole('heading', { name: '书库', exact: true }),
			).toBeVisible()
			// 书库进度走模块级缓存 + 事件回流，流水线刚结束时计数可能滞后：
			// 等到第一章发布计数真正落进卡片再拍。
			await expect(page.locator(`#work-progress-${workId}`)).toContainText(
				'已发布 1 / 2 章',
			)
		})
	})

	test('import', async () => {
		await captureSurface(page, 'import', BASELINE.import, async () => {
			await goHash(page, '/import')
			await expect(
				page.getByRole('heading', { name: '新建工程' }),
			).toBeVisible()
			await expect(page.getByRole('button', { name: '选择原文' })).toBeVisible()
			// 工程文件夹显示依赖家目录折叠（runRoot 的随机后缀折叠进 ~）。
			// 折叠生效才拍：路径文本逐轮稳定；没折叠出来就是环境坏了，让
			// 这一轮大声失败，而不是靠遮罩兜底悄悄吞掉。
			await expect(
				page.getByText('~/Documents/Novelive', { exact: true }),
			).toBeVisible()
		})
	})

	test('crew-producer', async () => {
		await captureSurface(
			page,
			'crew-producer',
			BASELINE['crew-producer'],
			async () => {
				await goHash(page, `/work/${workId}/crew?role=producer`)
				await expect(page.getByTestId('crew-top-bar')).toBeVisible()
				await expectTimelineNonEmpty()
			},
		)
	})

	test('crew-writer', async () => {
		await captureSurface(
			page,
			'crew-writer',
			BASELINE['crew-writer'],
			async () => {
				await goHash(page, `/work/${workId}/crew?role=writer`)
				await expect(page.getByTestId('crew-top-bar')).toBeVisible()
				await expectTimelineNonEmpty()
				await expect(page.getByTestId('crew-chain-bar')).toBeVisible()
				await expect(page.getByTestId('crew-chain-node-writer')).toBeVisible()
			},
		)
	})

	test('crew-painter', async () => {
		await captureSurface(
			page,
			'crew-painter',
			BASELINE['crew-painter'],
			async () => {
				await goHash(page, `/work/${workId}/crew?role=painter`)
				await expect(page.getByTestId('crew-top-bar')).toBeVisible()
				await expectTimelineNonEmpty()
			},
		)
	})

	test('session-rail-chain', async () => {
		await captureSurface(
			page,
			'session-rail-chain',
			BASELINE['session-rail-chain'],
			async () => {
				await goHash(page, `/work/${workId}/crew?role=writer`)
				await expect(page.getByTestId('crew-chain-bar')).toBeVisible()
				await page.getByTestId('crew-rail-toggle').click()
				await expect(page.getByTestId('crew-session-rail')).toBeVisible()
				await expectTimelineNonEmpty()
			},
		)
	})

	test('session-rail-topic-form', async () => {
		await captureSurface(
			page,
			'session-rail-topic-form',
			{ prefixes: null, note: '发起专项讨论的范围 Chip 表单' },
			async () => {
				await goHash(page, `/work/${workId}/crew?role=writer`)
				await expect(page.getByTestId('crew-top-bar')).toBeVisible()
				await page.getByTestId('crew-rail-toggle').click()
				await expect(page.getByTestId('crew-session-rail')).toBeVisible()
				await page.getByTestId('crew-new-topic-btn').click()
				await expect(page.getByTestId('crew-topic-form')).toBeVisible()
			},
		)
	})

	test('canvas-outline', async () => {
		await captureSurface(
			page,
			'canvas-outline',
			BASELINE['canvas-outline'],
			async () => {
				await openCanvas('outline', 'shared-dossier-outline')
				await expect(page.getByTestId('crew-canvas-confirm')).toHaveCount(0)
			},
		)
	})

	test('canvas-illustrations', async () => {
		await captureSurface(
			page,
			'canvas-illustrations',
			BASELINE['canvas-illustrations'],
			async () => {
				await openCanvas('illustrations', 'shared-dossier-illustrations')
				await expect(page.getByTestId('crew-canvas-drawer')).toContainText(
					'第一章插图 · 雨夜初遇',
				)
			},
		)
	})

	test('canvas-illustrations-mixed-selection', async () => {
		await captureSurface(
			page,
			'canvas-illustrations-mixed',
			BASELINE['canvas-illustrations'],
			async () => {
				await openCanvas('illustrations', 'shared-dossier-illustrations')
				const dawn = page.getByRole('button', {
					name: '第二章插图 · 晨光启程',
					exact: true,
				})
				const rain = page.getByRole('button', {
					name: '第一章插图 · 雨夜初遇',
					exact: true,
				})
				await expect(dawn).toHaveAttribute('aria-pressed', 'true')
				await dawn.click()
				await expect(dawn).toHaveAttribute('aria-pressed', 'false')
				await expect(rain).toHaveAttribute('aria-pressed', 'true')
				await dawn.press('Tab')
				await expect(
					page
						.getByTestId('illustration-card-ill-ch0002-dawn')
						.getByRole('button', { name: '查看与裁切焦点' }),
				).toBeFocused()
			},
		)
	})

	test('canvas-visual-finalize', async () => {
		await captureSurface(
			page,
			'canvas-visual-finalize',
			BASELINE['canvas-visual-finalize'],
			async () => {
				await openCanvas('visual_finalize', 'shared-dossier-style')
				await expect(
					page.getByTestId('shared-dossier-character'),
				).toContainText('爱丽丝')
			},
		)
	})

	test('canvas-visual-finalize-characters', async () => {
		const assetId = await seedCharacterCandidates(projectDir, workId)
		await captureSurface(
			page,
			'canvas-visual-finalize-characters',
			{
				prefixes: ['visual-workbench-character-real'],
				note: '首章角色定稿画布的三个立绘版本',
			},
			async () => {
				await openCanvas('visual_finalize', 'shared-dossier-style')
				const asset = page.getByTestId(`dossier-asset-${assetId}`)
				const thumbnails = asset.locator('button[aria-pressed]')
				await expect(thumbnails).toHaveCount(3)
				await asset.evaluate((element) =>
					element.scrollIntoView({ block: 'start' }),
				)
				await expect(thumbnails.last()).toBeInViewport()
			},
		)
	})

	test('canvas-bible', async () => {
		await captureSurface(
			page,
			'canvas-bible',
			{ prefixes: null, note: '作品设定集核对画布' },
			async () => {
				await openCanvas('bible', 'shared-dossier-character')
				await expect(page.getByTestId('crew-canvas-drawer')).toContainText(
					'爱丽丝',
				)
			},
		)
	})

	test('member-drawer', async () => {
		await captureSurface(
			page,
			'member-drawer',
			BASELINE['member-drawer'],
			async () => {
				await goHash(page, `/work/${workId}/crew?role=writer`)
				await expect(page.getByTestId('crew-top-bar')).toBeVisible()
				await page.getByTestId('crew-member-drawer-btn').click()
				await expect(page.getByTestId('crew-member-drawer')).toBeVisible()
				await expect(page.getByTestId('member-drawer-profile')).toBeVisible()
			},
			// overlay 抽屉 portal 挂在 body 上：scrim 会拦截下一轮主题切换的
			// 点击，拍完必须关掉（同 work-settings-drawer 的 cleanup）。
			async () => {
				const drawer = page.getByTestId('crew-member-drawer')
				if (await drawer.isVisible().catch(() => false)) {
					await drawer.getByRole('button', { name: '关闭' }).last().click()
					await expect(page.getByTestId('crew-member-drawer')).toHaveCount(0)
				}
			},
		)
	})

	test('work-settings-drawer', async () => {
		await captureSurface(
			page,
			'work-settings-drawer',
			BASELINE['work-settings-drawer'],
			async () => {
				await goHash(page, `/work/${workId}/crew?role=producer`)
				await expect(page.getByTestId('crew-top-bar')).toBeVisible()
				await page.getByTestId('crew-work-settings-btn').click()
				await expect(page.getByTestId('work-settings-drawer')).toBeVisible()
				await expect(page.getByTestId('work-settings-workflow')).toBeVisible()
			},
			// AppShell 级 overlay 不随 hash 导航卸载：拍完必须关掉，
			// 否则 scrim 会拦截下一轮的主题切换点击。
			async () => {
				const drawer = page.getByTestId('work-settings-drawer')
				if (await drawer.isVisible().catch(() => false)) {
					await drawer.getByRole('button', { name: '关闭' }).last().click()
					await expect(page.getByTestId('work-settings-workflow')).toHaveCount(
						0,
					)
				}
			},
		)
	})

	test('bible-characters', async () => {
		await captureSurface(
			page,
			'bible-characters',
			BASELINE['bible-characters'],
			async () => {
				await goHash(page, `/work/${workId}/bible`)
				await expect(page.getByTestId('bible-dossier')).toBeVisible({
					timeout: 15_000,
				})
				await expect(page.getByTestId('bible-dossier')).toContainText('爱丽丝')
			},
		)
	})

	test('bible-styles', async () => {
		await captureSurface(
			page,
			'bible-styles',
			BASELINE['bible-styles'],
			async () => {
				// 不用 ?category= 深链：BiblePage 的归属卷重定向会重写整个
				// query 把 category 冲掉；点击分类页签才是用户真实路径。
				await goHash(page, `/work/${workId}/bible`)
				await expect(page.getByTestId('bible-dossier')).toBeVisible({
					timeout: 15_000,
				})
				await page.getByTestId('bible-tab-styles').click()
				await expect(page.getByTestId('bible-dossier')).toContainText(
					'水彩赛璐璐',
				)
			},
		)
	})

	test('bible-sources', async () => {
		await captureSurface(
			page,
			'bible-sources',
			BASELINE['bible-sources'],
			async () => {
				await goHash(page, `/work/${workId}/bible`)
				await expect(page.getByTestId('bible-dossier')).toBeVisible({
					timeout: 15_000,
				})
				await page.getByTestId('bible-tab-sources').click()
				await expect(page.getByTestId('bible-sources-view')).toBeVisible()
				await expect(page.getByTestId('bible-sources-list')).toBeVisible()
			},
		)
	})

	test('editor', async () => {
		await captureSurface(page, 'editor', BASELINE.editor, async () => {
			await goHash(page, `/work/${workId}/edit?chapterId=ch0001`)
			await expect(
				page.locator('.editor-sentence-trigger').first(),
			).toBeVisible({ timeout: 15_000 })
		})
	})

	test('editor-side-producer', async () => {
		await captureSurface(
			page,
			'editor-side-producer',
			BASELINE['editor-side-producer'],
			async () => {
				await goHash(page, `/work/${workId}/edit?chapterId=ch0001`)
				await expect(
					page.locator('.editor-sentence-trigger').first(),
				).toBeVisible({ timeout: 15_000 })
				await page.getByTestId('editor-producer-toggle').click()
				const drawer = page.getByTestId('editor-producer-drawer')
				await expect(drawer).toBeVisible()
				await expect(drawer.getByTestId('crew-active-focus-chip')).toBeVisible()
			},
			// 编辑器在 AppShell 内、主题组直接可点：overlay scrim 会拦截下一轮
			// 主题切换点击，拍完必须关掉抽屉。
			async () => {
				const drawer = page.getByTestId('editor-producer-drawer')
				if (await drawer.isVisible().catch(() => false)) {
					await drawer.getByRole('button', { name: '关闭' }).last().click()
					await expect(page.getByTestId('editor-producer-drawer')).toHaveCount(
						0,
					)
				}
			},
		)
	})

	test('player', async () => {
		await captureSurface(page, 'player', BASELINE.player, async () => {
			await goHash(page, `/work/${workId}/play`)
			const player = page.locator('main.nl-player')
			// 播放进度会持久化：同一工程第二次进播放器直接续到 0002，
			// 不能断言初始句号；章节锚定后再幂等推进。
			await expect(player).toHaveAttribute('data-chapter-id', 'ch0001', {
				timeout: 15_000,
			})
			await advancePlayerTo('0002', '你终于来了')
			await settlePlayerStage()
		})
	})

	test('player-side-producer', async () => {
		await captureSurface(
			page,
			'player-side-producer',
			BASELINE['player-side-producer'],
			async () => {
				await goHash(page, `/work/${workId}/play`)
				const player = page.locator('main.nl-player')
				await expect(player).toHaveAttribute('data-chapter-id', 'ch0001', {
					timeout: 15_000,
				})
				await advancePlayerTo('0002', '你终于来了')
				await settlePlayerStage()
				await page.getByTestId('player-producer-toggle').click()
				const drawer = page.getByTestId('player-producer-drawer')
				await expect(drawer).toBeVisible()
				await expect(drawer.getByTestId('crew-active-focus-chip')).toBeVisible()
			},
		)
	})

	test('player-side-producer-800', async () => {
		// 800px 窄窗口下开制片抽屉：验收抽屉 overlay 不挤压舞台、快捷栏
		// 完整可见。截图规格与 captureSurface 的 1400×900 不同（窗口先缩到
		// 800×900 再拍），拍完立即恢复，避免影响后续界面的尺寸断言。
		for (const theme of ['light', 'dark'] as const) {
			await setTheme(page, theme)
			await goHash(page, '/')
			await expect(
				page.getByRole('heading', { name: '书库', exact: true }),
			).toBeVisible()
			await goHash(page, `/work/${workId}/play`)
			const player = page.locator('main.nl-player')
			await expect(player).toHaveAttribute('data-chapter-id', 'ch0001', {
				timeout: 15_000,
			})
			await advancePlayerTo('0002', '你终于来了')
			await settlePlayerStage()
			await page.getByTestId('player-producer-toggle').click()
			const drawer = page.getByTestId('player-producer-drawer')
			await expect(drawer).toBeVisible()
			await expect(drawer.getByTestId('crew-active-focus-chip')).toBeVisible()
			try {
				await app.evaluate(({ BrowserWindow }) => {
					BrowserWindow.getAllWindows()[0].setContentSize(800, 900)
				})
				await expect
					.poll(() => page.evaluate(() => window.innerWidth))
					.toBe(800)
				await expect(page.locator('div[aria-live="polite"] > *')).toHaveCount(
					0,
					{ timeout: 8_000 },
				)
				await settleImages(page)
				await shootSurface(
					page,
					`player-side-producer-800-${theme}`,
					[800, 900],
				)
			} finally {
				await app.evaluate(({ BrowserWindow }) => {
					BrowserWindow.getAllWindows()[0].setContentSize(1400, 900)
				})
			}
			await appendIndexRow(
				'player-side-producer-800',
				theme,
				BASELINE['player-side-producer-800'],
			)
		}
	})

	test('settings', async () => {
		await captureSurface(page, 'settings', BASELINE.settings, async () => {
			await goHash(page, '/settings/models')
			await expect(page.getByText('W4 离线测试服务').first()).toBeVisible()
			await expect(page.getByRole('tab', { name: '供应商' })).toBeVisible()
			// 接口地址输入框异步渲染：等它真正带上随机端口值再拍，否则
			// 打标扫描会漏掉这个输入框，随机端口露进截图。
			await expect
				.poll(async () =>
					page.evaluate(() =>
						[...document.querySelectorAll('input')].some((el) =>
							el.value.includes('127.0.0.1:'),
						),
					),
				)
				.toBe(true)
		})
	})

	test('session-rail-running', async () => {
		const { revision } = await callCreator(page, 'workSettings.get', { workId })
		await callCreator(page, 'workSettings.save', {
			workId,
			revision,
			patch: { workflowPreset: 'full_auto' },
		})
		mockServer.holdNextImages(true)
		const prepareRunningRail = async () => {
			await goHash(page, `/work/${workId}/crew?role=painter`)
			await expect(page.getByTestId('crew-top-bar')).toBeVisible()
			await page.getByTestId('crew-rail-toggle').click()
			const rail = page.getByTestId('crew-session-rail')
			const progress = rail.getByRole('progressbar')
			await expect(progress).toBeVisible()
			await expect(progress).toHaveCSS('height', '2px')
			await expect(progress).not.toHaveAttribute('aria-valuenow')
			const running = rail
				.getByTestId(/^crew-session-item-/)
				.filter({ has: page.getByRole('progressbar') })
			await running.getByRole('button').click()
			await expect(running).toHaveAttribute('data-active', 'true')
		}
		try {
			await callCreator(page, 'crew.resume', { workId })
			await mockServer.waitForHeldImage()
			await captureSurface(
				page,
				'session-rail-running',
				{
					prefixes: ['production-real', 'agent-panel'],
					note: '画师会话制作中的 2px 不定态进度条',
				},
				prepareRunningRail,
			)
			// prefers-reduced-motion 退化态：不定态段不滑动，
			// 落在一条安静的满宽 hairline 底轨上。
			await page.emulateMedia({ reducedMotion: 'reduce' })
			try {
				await captureSurface(
					page,
					'session-rail-running-reduced',
					{
						prefixes: null,
						note: '减弱动效下的不定态进度条退化态',
					},
					prepareRunningRail,
				)
			} finally {
				await page.emulateMedia({ reducedMotion: 'no-preference' })
			}
		} finally {
			try {
				await callCreator(page, 'crew.stop', { workId })
			} finally {
				mockServer.releaseHeldImages()
			}
		}
	})
})
