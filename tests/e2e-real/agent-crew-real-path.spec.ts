import { constants } from 'node:fs'
import { access, mkdir, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { clearInterval, setInterval } from 'node:timers'
import { fileURLToPath } from 'node:url'
import {
	_electron,
	type ElectronApplication,
	expect,
	type Locator,
	type Page,
	test,
} from '@playwright/test'
import {
	assertCredentialSafety,
	enterSecret,
	realRunDirectory,
} from './credential-safety'
import { failureMessage, RealEvidence } from './evidence'
import { StageDeadline } from './stage-deadline'
import { observeStop } from './stop-probe'

const root = fileURLToPath(new URL('../..', import.meta.url))
const desktop = join(root, 'apps/desktop')
const requireDesktop = createRequire(join(desktop, 'package.json'))
const fixture = join(root, 'tests/fixtures/real-short-book')
const stages = ['import', 'outline', 'visual', 'chapter1'] as const
type Stage = (typeof stages)[number]
const models = [
	{ id: 'devin-swe-2-1', context: '256000' },
	{ id: 'devin-swe-2', context: '65536' },
	{ id: 'deepseek-v4.1-flash', context: '1000000' },
	{ id: 'gpt-image-2.6-sunburst', image: true },
]

async function configureModels(page: Page, baseUrl: string, key: string) {
	await page
		.getByRole('button', { name: '添加供应商', exact: true })
		.first()
		.click()
	const provider = page.getByRole('dialog', { name: '添加供应商' })
	await provider.getByLabel('供应商名称').fill('真实模型验收')
	await provider.getByLabel('接入点格式').selectOption('openai-completions')
	// 地址与 Key 只经 evaluate 写入：fill/type 会把明文留在动作失败时的 Call log 里。
	await enterSecret(provider.getByLabel('接口地址'), baseUrl)
	await enterSecret(provider.getByLabel('API Key'), key)
	await provider
		.getByRole('button', { name: '添加供应商', exact: true })
		.click()
	await expect(provider).toBeHidden()

	for (const model of models) {
		await page
			.getByRole('region', { name: '模型列表' })
			.getByRole('button', { name: '添加模型', exact: true })
			.click()
		const dialog = page.getByRole('dialog', { name: '添加模型' })
		if (model.image)
			await dialog
				.getByRole('button', { name: '图片模型', exact: true })
				.click()
		await dialog.getByLabel('模型 ID').fill(model.id)
		if (!model.image) {
			if (model.context)
				await dialog.getByLabel('上下文长度').fill(model.context)
			await dialog.getByRole('checkbox', { name: /支持识图/ }).check()
		}
		await dialog.getByRole('button', { name: '添加', exact: true }).click()
		await expect(dialog).toBeHidden()
	}

	await page.getByRole('tab', { name: '模型角色' }).click()
	for (const [slot, label] of [
		['快速模型', 'deepseek-v4.1-flash'],
		['主模型', 'devin-swe-2-1'],
		['写作模型', 'devin-swe-2'],
		['视觉模型', 'devin-swe-2-1 · 识图'],
		['图片模型', 'gpt-image-2.6-sunburst'],
	]) {
		const select = page.getByRole('combobox', { name: slot, exact: true })
		await select.selectOption({ label })
		await expect(select.locator('option:checked')).toHaveText(label)
		await expect(select).toBeEnabled()
	}
	await expect(page.getByTestId('broken-roles-warning')).toHaveCount(0)
}

async function dropEpub(page: Page, file: string) {
	// 用本地文件的 File 对象模拟系统拖放。原文路径仍由应用的 preload 解出。
	const input = await page.evaluateHandle(() => {
		const picker = document.createElement('input')
		picker.type = 'file'
		picker.hidden = true
		document.body.append(picker)
		return picker
	})
	try {
		await input.setInputFiles(file)
		const transfer = await input.evaluateHandle((picker) => {
			const data = new DataTransfer()
			for (const file of picker.files ?? []) data.items.add(file)
			return data
		})
		try {
			await page
				.getByRole('button', { name: '选择原文' })
				.dispatchEvent('drop', { dataTransfer: transfer })
		} finally {
			await transfer.dispose()
		}
	} finally {
		await input.evaluate((picker) => picker.remove())
		await input.dispose()
	}
}

async function expandThinking(page: Page) {
	const buttons = page.getByRole('button', {
		name: '思考过程',
		expanded: false,
		exact: true,
	})
	// 从末尾打开，未展开按钮的位置不会因前一个动作而变化。
	for (const button of (await buttons.all()).reverse()) {
		if (await button.isVisible()) await button.click({ timeout: 3000 })
	}
}

async function waitForImage(images: Locator, timeout: number) {
	await expect
		.poll(
			() =>
				images.evaluateAll((nodes) =>
					nodes.some(
						(img) =>
							img instanceof HTMLImageElement &&
							img.complete &&
							img.naturalWidth > 0,
					),
				),
			{ timeout, message: '画布中有实际解码的图片' },
		)
		.toBe(true)
}

async function openGate(
	page: Page,
	kind: string,
	title: RegExp,
	timeout: number,
) {
	const card = page
		.getByTestId(`crew-canvas-card-${kind}`)
		.filter({ hasText: title })
		.last()
	await expect(card).toBeVisible({ timeout })
	await card.click()
	const drawer = page.getByTestId('crew-canvas-drawer')
	await expect(drawer).toHaveAttribute('data-canvas-kind', kind)
	await expect(drawer.getByTestId('crew-canvas-confirm')).toBeVisible()
	return drawer
}

async function confirmGate(page: Page) {
	await page.getByTestId('crew-canvas-confirm').click()
	await expect(
		page.getByTestId('crew-canvas-drawer').getByText('已确认', { exact: true }),
	).toBeVisible()
	await page.getByTestId('crew-canvas-close').click()
	await expect(page.getByTestId('crew-canvas-drawer')).toBeHidden()
}

async function captureDark(
	page: Page,
	evidence: RealEvidence,
	name: string,
	deadline?: StageDeadline,
) {
	const target = deadline ? deadline.page(page) : page
	const html = target.locator('html')
	const previous = await html.getAttribute('data-theme')
	await html.evaluate((element) => element.setAttribute('data-theme', 'dark'))
	try {
		evidence.steps.push(
			`暗色截图 ${await evidence.screenshot(page, name, deadline?.remaining(5000))}`,
		)
	} finally {
		if (!deadline?.expired)
			await html.evaluate((element, theme) => {
				if (theme === null) element.removeAttribute('data-theme')
				else element.setAttribute('data-theme', theme)
			}, previous)
	}
}

if (process.env.NL_REAL === '1') {
	test('真实模型短篇从首次导入推进到指定阶段', async () => {
		const evidenceDir = resolve(
			process.env.NL_REAL_EVIDENCE || '/tmp/ac-14/RealPath/evidence',
		)
		await mkdir(evidenceDir, { recursive: true })
		const evidence = new RealEvidence(evidenceDir)
		const { redact, key, origin, baseUrl } = evidence.secrets
		const until = process.env.NL_REAL_UNTIL || 'chapter1'
		const timeout = Number(
			process.env.NL_REAL_STAGE_TIMEOUT_MS || 15 * 60 * 1000,
		)
		const stopProbe = process.env.NL_REAL_STOP_PROBE === '1'
		if (stopProbe) evidence.probe.push('已启用，尚未开始观察。')
		const startedAt = performance.now()
		let run: string | undefined
		let profile: string | undefined
		let app: ElectronApplication | undefined
		let page: Page | undefined
		let processLog = ''
		let failure = ''
		let recorder: NodeJS.Timeout | undefined
		let sample: Promise<void> | undefined
		let stopWroteRows = false
		const addError = (message: string) => {
			evidence.errors.push(`${evidence.action} · ${redact(message)}`)
		}

		try {
			assertCredentialSafety(test.info())
			if (!stages.some((stage) => stage === until))
				throw new Error(
					'NL_REAL_UNTIL 须为 import、outline、visual 或 chapter1',
				)
			if (!Number.isSafeInteger(timeout) || timeout <= 0)
				throw new Error('NL_REAL_STAGE_TIMEOUT_MS 须为正整数')
			if (!origin || !key)
				throw new Error('须设置 NL_IMAGE_BASE_URL 和 NL_IMAGE_API_KEY')
			const target = stages.indexOf(until as Stage)
			test.setTimeout((target + 1) * timeout + 90_000)
			await Promise.all([
				access(join(fixture, 'short-book.txt')),
				access(join(fixture, 'short-book.epub')),
			])
			const packaged = process.env.NL_REAL_APP
			const executablePath = packaged
				? resolve(packaged, 'novelive')
				: String(requireDesktop('electron'))
			await access(executablePath, constants.X_OK)
			if (!packaged) await access(join(desktop, 'out/main/index.js'))
			// HOME、用户数据目录与浏览器临时文件都必须落在已验证的内存文件系统：
			// 设置必然把中转地址明文存进该 profile 的 config.json，关机即消失才安全。
			run = join(realRunDirectory(), 'app')
			await mkdir(run, { recursive: true })
			const home = join(run, 'home')
			const documents = join(home, 'Documents')
			const config = join(home, '.config')
			profile = join(run, 'user-data')
			evidence.profile = `${profile}（位于已验证 tmpfs/ramfs 内存文件系统的本次实跑目录内）`
			await Promise.all([
				mkdir(documents, { recursive: true }),
				mkdir(config, { recursive: true }),
			])
			await writeFile(
				join(config, 'user-dirs.dirs'),
				'XDG_DOCUMENTS_DIR="$HOME/Documents"\n',
			)

			evidence.action = '启动全新用户目录，加载桌面应用'
			const env = { ...process.env }
			for (const name of Object.keys(env)) {
				if (/^(?:NL_|ELECTRON_RENDERER_URL$)/.test(name)) delete env[name]
			}
			app = await _electron.launch({
				executablePath,
				args: [
					...(packaged ? [] : [desktop]),
					'--no-sandbox',
					`--user-data-dir=${profile}`,
					'--lang=zh-CN',
				],
				env: {
					...env,
					HOME: home,
					XDG_CONFIG_HOME: config,
					XDG_DATA_HOME: join(home, '.local/share'),
					XDG_CACHE_HOME: join(home, '.cache'),
					XDG_STATE_HOME: join(home, '.local/state'),
				},
				timeout: 25_000,
				artifactsDir: process.env.TMPDIR,
			})
			for (const stream of [app.process().stdout, app.process().stderr]) {
				stream?.setEncoding('utf8')
				stream?.on('data', (chunk: string) => {
					processLog += chunk
				})
			}
			const window = await app.firstWindow({ timeout: 15_000 })
			page = window
			window.setDefaultTimeout(15_000)
			window.on('pageerror', (error) => addError(error.message))
			window.on('console', (message) => {
				if (message.type() === 'error' || message.type() === 'warning')
					addError(`${message.type()} ${message.text()}`)
			})
			await window.emulateMedia({ colorScheme: 'light' })
			const host = await app.evaluate(({ app, BrowserWindow }) => {
				BrowserWindow.getAllWindows()[0].setContentSize(1400, 900)
				return {
					version: app.getVersion(),
					packaged: app.isPackaged,
					profile: app.getPath('userData'),
					documents: app.getPath('documents'),
				}
			})
			expect(host).toMatchObject({
				packaged: Boolean(packaged),
				profile,
				documents,
			})
			evidence.steps.push(
				`启动 Electron ${host.version}（${host.packaged ? '打包应用' : '本地构建'}）。默认工程目录尚未创建。`,
			)
			recorder = setInterval(() => {
				if (!sample && !window.isClosed()) {
					sample = evidence
						.observe(window)
						.catch((error: unknown) => addError(failureMessage(error)))
						.finally(() => {
							sample = undefined
						})
				}
			}, 500)

			async function capture(
				name: string,
				dark = false,
				deadline?: StageDeadline,
			) {
				if (deadline && (await window.getByTestId('crew-timeline').count()))
					await evidence.inspectCrew(window, deadline)
				else await evidence.observe(window)
				const path = await evidence.screenshot(
					window,
					`${name}-light`,
					deadline?.remaining(5000),
				)
				evidence.steps.push(
					`${evidence.action} · 到达 ${evidence.reached} · 亮色截图 ${path}\n最近已持久化会话条目：${evidence.latest || '没有可见会话'}\n最后实时会话行：${evidence.latestLive || '无'}`,
				)
				if (dark) await captureDark(window, evidence, `${name}-dark`, deadline)
			}

			async function stage(
				name: Stage,
				action: string,
				runStage: (page: Page) => Promise<void>,
			) {
				const deadline = new StageDeadline(name, timeout)
				await test.step(`${name} · ${action}`, async () => {
					evidence.action = action
					let timer: NodeJS.Timeout | undefined
					const { promise, reject } = Promise.withResolvers<void>()
					timer = setTimeout(
						() => reject(new Error(`${name} 阶段超时。`)),
						deadline.remaining(),
					)
					try {
						await Promise.race([runStage(deadline.page(window)), promise])
						evidence.reached = name
						await capture(name, name === until, deadline)
					} finally {
						clearTimeout(timer)
					}
				})
			}

			await stage(
				'import',
				'首次配置真实模型，导入 EPUB，进入制作页',
				async (window: Page) => {
					await window.getByText('简体中文', { exact: true }).click()
					await window.getByRole('button', { name: '跳过引导' }).click()
					await expect(
						window.getByRole('status').filter({ hasText: /^创作端已就绪$/ }),
					).toBeAttached()
					await window
						.getByRole('button', { name: '亮色', exact: true })
						.click()
					await expect(window.locator('html')).toHaveAttribute(
						'data-theme',
						'light',
					)
					await window.getByRole('link', { name: '新建工程' }).click()
					await expect(window.getByTestId('import-create-btn')).toBeDisabled()
					await window.getByTestId('import-model-guard-cta').click()
					evidence.action = '设置 OpenAI 兼容供应商与五个模型槽'
					await configureModels(window, baseUrl, key)
					await capture('settings')
					evidence.action = '原文拖入后按默认位置创建工程'
					await window.getByRole('link', { name: '书库', exact: true }).click()
					await window.getByRole('link', { name: '新建工程' }).click()
					await expect(window.getByTestId('import-model-guard')).toBeHidden()
					await dropEpub(window, join(fixture, 'short-book.epub'))
					await expect(
						window.getByText('short-book.epub', { exact: true }),
					).toBeVisible()
					await capture('import-form')
					await window.getByTestId('import-create-btn').click()
					const crew = window.getByTestId('crew-top-bar')
					const error = window
						.getByRole('alert')
						.filter({ hasNotText: /^\s*$/ })
						.first()
					await expect(crew.or(error).first()).toBeVisible({ timeout })
					if (!(await crew.isVisible()))
						throw new Error(`创建工程出现提示：${await error.textContent()}`)
					await expect(window.getByTestId('crew-timeline')).toBeVisible()
				},
			)

			if (target >= 1 || stopProbe) {
				const probePage = new StageDeadline(
					'资料员启动/停止探针',
					timeout,
				).page(window)
				evidence.action = '开始制作，打开资料员会话'
				const button = probePage.getByTestId('crew-stop-resume-btn')
				await expect(button).toHaveText('开始制作')
				await button.click()
				const toggle = probePage.getByTestId('sidebar-crew-toggle')
				if ((await toggle.getAttribute('aria-expanded')) !== 'true')
					await toggle.click()
				await probePage.getByTestId('sidebar-crew-role-archivist').click()
				await expect(probePage.getByTestId('crew-back-producer')).toBeVisible()
				if (stopProbe) {
					evidence.action = '资料员运行中点击停止并观察 30 秒'
					stopWroteRows = await observeStop(probePage, documents, evidence)
					await capture('stop-probe', target === 0)
					if (target > 0) {
						await button.filter({ hasText: /^继续制作$/ }).click()
						evidence.probe.push('已点击继续制作。')
					}
				}
			}

			if (target >= 1 && !stopProbe)
				await stage(
					'outline',
					'等待资料员整理原文，打开制片发出的目录确认卡',
					async (window: Page) => {
						await expect(
							window
								.getByTestId('crew-work-progress')
								.getByText('待确认', { exact: true }),
						).toBeVisible({ timeout })
						await expandThinking(window)
						await capture('archivist')
						await window.getByTestId('crew-back-producer').click()
						await expandThinking(window)
						await openGate(window, 'outline', /大纲|目录|分卷/, timeout)
						await expect(
							window.getByTestId('shared-dossier-outline'),
						).toBeVisible()
					},
				)

			if (target >= 2)
				await stage(
					'visual',
					'确认目录和 EPUB 原图，等待首章视觉定稿画布的画师候选',
					async (window: Page) => {
						await confirmGate(window)
						const illustrations = window.getByTestId(
							'crew-quick-canvas-illustrations',
						)
						await illustrations.click()
						const grid = window.getByTestId('shared-dossier-illustrations')
						await expect(grid).toBeVisible()
						const illustration = grid
							.locator('[data-testid^="illustration-card-"]')
							.first()
						await waitForImage(illustration.locator('img'), timeout)
						const selection = illustration.locator('button[aria-pressed]')
						if ((await selection.getAttribute('aria-pressed')) === 'false') {
							await selection.click()
						}
						await expect(selection).toHaveAttribute('aria-pressed', 'true')

						await capture('illustrations')
						await confirmGate(window)
						await window
							.getByTestId('crew-stop-resume-btn')
							.filter({ hasText: /^继续制作$/ })
							.click()
						const drawer = await openGate(
							window,
							'visual_finalize',
							/视觉|画风|定稿/,
							timeout,
						)
						const generated = drawer
							.locator('[data-testid^="crew-candidate-thumb-"]')
							.filter({ hasText: '画师绘制' })
						await waitForImage(generated.locator('img'), timeout)
						await generated
							.filter({ has: window.locator('img:visible') })
							.first()
							.scrollIntoViewIfNeeded()
					},
				)

			if (target >= 3)
				await stage(
					'chapter1',
					'定稿首章视觉，等待发布，进入播放器推进三句',
					async (window: Page) => {
						const groups = window
							.getByTestId('crew-canvas-drawer')
							.locator('[data-testid^="dossier-asset-"]')
						// 每项采用第一张候选。已定稿的素材不再采用其他版本。
						for (const group of await groups.all()) {
							if (
								await group
									.locator(
										'[data-testid^="crew-candidate-thumb-"][aria-pressed="true"]',
									)
									.count()
							)
								continue
							const candidate = group
								.getByTitle('点击定稿采用此版本', { exact: true })
								.first()
							if (!(await candidate.count())) continue
							await candidate.click()
							await expect(
								group.locator(
									'[data-testid^="crew-candidate-thumb-"][aria-pressed="true"]',
								),
							).toBeVisible()
						}
						await confirmGate(window)
						await window
							.getByTestId('crew-stop-resume-btn')
							.filter({ hasText: /^继续制作$/ })
							.click()
						await expect(
							window.getByTestId('crew-work-progress'),
						).toContainText(/已发布\s+1\s*\/\s*3\s*章/, { timeout })
						await capture('chapter1-published')
						await window
							.getByRole('link', { name: '游玩', exact: true })
							.click()
						const player = window.locator('main.nl-player')
						const text = player.locator('.nl-player-text .nl-text-display')
						await expect(text).toHaveText(/\S/)
						// 打字机未放完时第一次翻页只会补全当前句，照搬 W4 的有界推进
						// （tests/e2e/agent-crew-w4-journey.spec.ts advanceToSentence）：
						// 反复按键、每次等短时间，只有 data-sentence-id 真正换句才计一次推进。
						let transitions = 0
						let previous = (await player.getAttribute('data-sentence-id')) ?? ''
						for (let attempt = 0; attempt < 15 && transitions < 3; attempt++) {
							await window.keyboard.press('PageDown')
							let current = previous
							const react = performance.now() + 2000
							while (performance.now() < react) {
								await window.waitForTimeout(150)
								current = (await player.getAttribute('data-sentence-id')) ?? ''
								if (current && current !== previous) break
							}
							if (!current || current === previous) continue
							transitions++
							previous = current
							await expect(text).toHaveText(/\S/)
						}
						expect(transitions, '播放器实际推进句数').toBe(3)
					},
				)
		} catch (error) {
			const frozenReached = evidence.reached
			failure = redact(failureMessage(error))
			if (page && !page.isClosed()) {
				try {
					evidence.reached = frozenReached
					await evidence.observe(page)
					evidence.steps.push(
						`最后动作停在 ${evidence.action} · 截图 ${await evidence.screenshot(page, 'stopped-light')}`,
					)
				} catch (captureError) {
					addError(failureMessage(captureError))
				}
				// 角色/会话泄漏扫描原本只在阶段成功后的 capture 里跑；失败路径也要有界
				// 扫描一次，否则大纲等阶段超时意味着那些会话里的泄漏永远不会被发现。
				try {
					if (await page.getByTestId('crew-timeline').count()) {
						const limit = test.info().timeout
						const budget =
							limit === 0
								? 120_000
								: Math.min(
										120_000,
										limit - (performance.now() - startedAt) - 20_000,
									)
						if (budget >= 15_000) {
							const { action, latest, latestLive } = evidence
							evidence.action = `收尾泄漏扫描（${action} 失败后）`
							try {
								await evidence.inspectCrew(
									page,
									new StageDeadline('收尾泄漏扫描', budget),
								)
							} finally {
								evidence.action = action
								evidence.latest = latest
								evidence.latestLive = latestLive
							}
						} else {
							evidence.steps.push('测试剩余时间不足，收尾泄漏扫描跳过。')
						}
					}
				} catch (sweepError) {
					addError(`收尾泄漏扫描中断：${failureMessage(sweepError)}`)
				}
			}
		} finally {
			clearInterval(recorder)
			await sample
			if (evidence.leaks.size)
				failure += `\n发现 ${evidence.leaks.size} 项可见文本泄漏。`
			if (evidence.unscanned.length)
				failure += `\n有 ${evidence.unscanned.length} 个会话未能完成泄漏扫描。`
			if (stopWroteRows) failure += '\n停止后的采样观察到新的数据库提交。'
			try {
				await app?.close()
			} catch (error) {
				app?.process().kill('SIGKILL')
				failure += `\n关闭应用失败：${redact(failureMessage(error))}`
			}
			// 先读出 creator 日志摘要，再整体删除内存中的实跑目录，最后写报告，
			// 报告才能如实说明用户数据目录的去向。
			const creatorLog = await evidence.creatorSummary(profile)
			if (run) {
				try {
					await rm(run, { force: true, recursive: true })
					if (profile)
						evidence.profile = `${profile}（位于已验证 tmpfs/ramfs 内存文件系统的本次实跑目录内，收尾时已随整目录删除）`
				} catch (error) {
					failure += `\n删除内存实跑目录失败：${redact(failureMessage(error))}`
					if (profile)
						evidence.profile = `${profile}（位于已验证 tmpfs/ramfs 内存文件系统，但收尾删除失败）`
				}
			}
			await evidence.report(creatorLog, processLog, failure.trim())
		}
		if (failure)
			throw new Error(`${failure.trim()}\n报告 ${evidenceDir}/report.md`)
	})
}
