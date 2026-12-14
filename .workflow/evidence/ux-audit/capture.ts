import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron, type Page } from '@playwright/test'
import sharp from 'sharp'
import { Project } from '../../../packages/creator/src/project'
import {
	defaultWorkSettings,
	projectFiles,
} from '../../../packages/format/src/model'

const require = createRequire(
	new URL('../../../apps/desktop/package.json', import.meta.url),
)

const outDir = '.workflow/evidence/ux-audit/after'

const demoWorkId = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'
const demoRef = { volumeId: 'v0001', workId: demoWorkId, chapterId: 'ch0001' }

const scene1 = `scene 黄昏月台
source p0001-p0003
@bg station/dusk
@show emilia/dress/calm left
@show subaru/tracksuit/calm right
: 暮色顺着老旧车站的铁皮屋檐垂落，橘红的余晖在铁轨上拉出细长的光带。 #0001
emilia: 你真的决定坐这班车离开了吗？ #0002
subaru (inner): 喉咙像是被什么堵住了，一时半会儿竟答不上话。 #0003
@show emilia/dress/worried left
emilia: 如果还有没说完的话，至少现在告诉我吧。 #0004
subaru: 别担心，只是去王都办点事，{wave}很快就会回来的{/wave}。 #0005
@caption 远处传来汽笛声 wait
: 列车缓缓进站，卷起一阵带着铁锈味的晚风。 #0006
emilia as 银发少女: 那我就在这里等你。一言为定。 #0007
`

const scene2 = `scene 车厢内
source p0004
@bg train/night
@show subaru/tracksuit/calm center
: 车窗外的灯火一点点向后退去，车厢里只剩下车轮敲击铁轨的节奏。 #0008
subaru (inner): 一定要赶在下一次满月之前回来。 #0009
`

async function makeGradientBg(
	top: string,
	bottom: string,
	width = 1280,
	height = 720,
) {
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${top}"/>
        <stop offset="65%" stop-color="${bottom}"/>
        <stop offset="100%" stop-color="#141824"/>
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <circle cx="${width * 0.72}" cy="${height * 0.34}" r="64" fill="#ffdfb8" opacity="0.55"/>
    <rect x="0" y="${height * 0.72}" width="${width}" height="${height * 0.28}" fill="#1a1d28" opacity="0.88"/>
  </svg>`
	return sharp(Buffer.from(svg)).png().toBuffer()
}

async function seedRichEditorWork(root: string) {
	const bg1 = await makeGradientBg('#263252', '#c86c48')
	const bg2 = await makeGradientBg('#10172a', '#243554')
	const sprite1 = await readFile(
		'.workflow/evidence/style-samples/r1/images/convert-7c1ad5cb564d.png',
	)
	const sprite2 = await readFile(
		'.workflow/evidence/style-samples/r1/images/fill1-new-1.png',
	)

	using project = await Project.create(root, {
		formatVersion: 1,
		seriesId: 'demo-station',
		title: '星夜下的旧车站',
		volumeIds: ['v0001'],
	})
	await project.write(projectFiles.volume('v0001'), {
		formatVersion: 1,
		volumeId: 'v0001',
		title: '第一卷',
		workIds: [demoWorkId],
	})
	await project.write(projectFiles.work('v0001', demoWorkId), {
		formatVersion: 1,
		workId: demoWorkId,
		title: '星夜下的旧车站',
		chapterIds: ['ch0001'],
		version: 1,
		minReaderVersion: 1,
		appVersion: '0.1.0',
		language: 'zh-CN',
		settings: {
			...defaultWorkSettings(),
			customMarks: {
				wave: { css: 'color: #f3c27a', perChar: false },
			},
		},
	})
	await project.write(projectFiles.chapter(demoRef), {
		formatVersion: 1,
		chapterId: 'ch0001',
		title: '第一章 末班车的汽笛',
		paragraphIds: ['p0001', 'p0002', 'p0003', 'p0004'],
		sceneIds: ['aaaa0001', 'bbbb0002'],
		cg: [],
	})
	await project.writeFile(
		projectFiles.chapterText('ch0001'),
		[
			'暮色顺着老旧车站的铁皮屋檐垂落，橘红的余晖在铁轨上拉出细长的光带。银发少女站在月台边，轻声问他是不是真的决定坐这班车离开。少年喉咙发紧，一时答不上话。',
			'她微微皱起眉，说如果还有没说完的话，至少现在告诉她。他勉强笑了一下，说只是去王都办点事，很快就会回来。远处传来汽笛声。',
			'列车缓缓进站，卷起一阵带着铁锈味的晚风。银发少女说她会在这里等他，一言为定。',
			'车窗外的灯火一点点向后退去，车厢里只剩下车轮敲击铁轨的节奏。他在心里默念，一定要赶在下一次满月之前回来。',
		].join('\n\n'),
	)
	await project.writeFile(projectFiles.scene(demoRef, 'aaaa0001'), scene1)
	await project.writeFile(projectFiles.scene(demoRef, 'bbbb0002'), scene2)
	for (const [id, name] of [
		['emilia', '爱蜜莉雅'],
		['subaru', '菜月昂'],
	] as const) {
		await project.write(projectFiles.character({ level: 'series' }, id), {
			formatVersion: 1,
			entries: [{ id, name, aliases: [], status: 'confirmed' }],
		})
	}
	await project.write(projectFiles.assetRegistry({ level: 'series' }), {
		formatVersion: 1,
		entries: [
			{
				id: 'station/dusk',
				type: 'location',
				path: 'assets/station-dusk.png',
				aliases: [],
				status: 'drawn',
			},
			{
				id: 'train/night',
				type: 'location',
				path: 'assets/train-night.png',
				aliases: [],
				status: 'drawn',
			},
			{
				id: 'emilia/dress/calm',
				type: 'expression',
				path: 'assets/emilia.png',
				aliases: [],
				status: 'drawn',
			},
			{
				id: 'emilia/dress/worried',
				type: 'expression',
				path: 'assets/emilia.png',
				aliases: [],
				status: 'drawn',
			},
			{
				id: 'subaru/tracksuit/calm',
				type: 'expression',
				path: 'assets/subaru.png',
				aliases: [],
				status: 'drawn',
			},
		],
	})
	await project.writeFile('assets/station-dusk.png', bg1)
	await project.writeFile('assets/train-night.png', bg2)
	await project.writeFile('assets/emilia.png', sprite1)
	await project.writeFile('assets/subaru.png', sprite2)
}

async function auditDom(page: Page, screen: string) {
	return page.evaluate((screenName) => {
		// 1. Native scrollbar leaks (scrollable elements without hiding webkit scrollbar)
		const nativeScrolls: string[] = []
		for (const el of document.querySelectorAll('*')) {
			const st = getComputedStyle(el)
			if (st.display === 'none' || st.visibility === 'hidden') continue
			const rc = el.getBoundingClientRect()
			if (rc.width <= 0 || rc.height <= 0) continue
			const oy = st.overflowY
			const ox = st.overflowX
			if (
				(oy === 'auto' || oy === 'scroll' || ox === 'auto' || ox === 'scroll') &&
				(el.scrollHeight > el.clientHeight + 2 ||
					el.scrollWidth > el.clientWidth + 2)
			) {
				const sw = st.scrollbarWidth
				const isScrollArea =
					el.className?.toString().includes('viewport') ||
					el.className?.toString().includes('nl-scroll-hidden') ||
					sw === 'none'
				if (!isScrollArea) {
					nativeScrolls.push(
						`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} (oy=${oy},ox=${ox},sw=${sw},h=${el.clientHeight}/${el.scrollHeight})`,
					)
				}
			}
		}

		// 2. Duplicate visible buttons with identical label
		const btnLabels = new Map<string, number>()
		for (const btn of document.querySelectorAll('button, a[role="button"]')) {
			const st = getComputedStyle(btn)
			if (st.display === 'none' || st.visibility === 'hidden') continue
			const rc = btn.getBoundingClientRect()
			if (rc.width <= 0 || rc.height <= 0) continue
			const txt = (btn.textContent ?? '').replace(/\s+/g, ' ').trim()
			if (!txt || txt.length > 30) continue
			btnLabels.set(txt, (btnLabels.get(txt) ?? 0) + 1)
		}
		const duplicateButtons = [...btnLabels.entries()]
			.filter(([, count]) => count > 1)
			.map(([label, count]) => `${label} ×${count}`)

		// 3. Border-radius distribution for visible buttons / inputs / cards
		const radii = new Map<string, number>()
		for (const el of document.querySelectorAll(
			'button, input, textarea, select, [class*="card" i], [class*="chip" i]',
		)) {
			const st = getComputedStyle(el)
			if (st.display === 'none' || st.visibility === 'hidden') continue
			const rc = el.getBoundingClientRect()
			if (rc.width <= 0 || rc.height <= 0) continue
			const r = st.borderRadius
			if (!r || r === '0px') continue
			const key = `${el.tagName.toLowerCase()}:${r}`
			radii.set(key, (radii.get(key) ?? 0) + 1)
		}

		// 4. Suspicious raw English/ID leaks in visible text
		const bodyText = document.body.innerText || ''
		const rawLeaks = [
			...new Set(
				(
					bodyText.match(
						/\b(Paragraph id|colorMode|characterId|confidence|ymin|xmin|ymax|xmax|new-character-[a-z0-9]+|p\d{4}|evidence|Voice|Samples|Notes|Quote)\b/g,
					) ?? []
				),
			),
		]

		return {
			screen: screenName,
			nativeScrolls: nativeScrolls.slice(0, 8),
			duplicateButtons,
			radii: Object.fromEntries([...radii.entries()].sort()),
			rawLeaks,
		}
	}, screen)
}

async function nav(page: Page, hash: string, waitMs = 900) {
	await page.evaluate((h) => {
		window.location.hash = h
	}, hash)
	await page.waitForTimeout(waitMs)
}

async function main() {
	await mkdir(outDir, { recursive: true })
	const tmp = await mkdtemp(join(tmpdir(), 'nl-ux-audit-'))
	const profile = join(tmp, 'profile')
	const re0Copy = join(tmp, 're0')
	const demoRoot = join(tmp, 'demo-station')
	const realProfile = join(homedir(), '.config', '@novelive', 'desktop')
	const realRe0 = join(homedir(), '文档', 'Re：从零开始的异世界生活-01')

	try {
		await mkdir(join(profile, 'projects'), { recursive: true })
		// Copy safe onboarding/locale/styles; write clean temp config.json (avoid safeStorage keychain mismatch under xvfb)
		for (const name of ['locale', 'onboarding-done', 'styles']) {
			try {
				await cp(join(realProfile, name), join(profile, name), {
					recursive: true,
				})
			} catch {}
		}
		// Copy Re0 project into tmp so real data is untouched
		await cp(realRe0, re0Copy, { recursive: true })
		const re0Vol1Id = '25d5aa39-b858-4d9c-90bb-cb778d0eb2e9'
		const re0WorkId = '45ff5304-0d23-418d-b419-30eb88447c09'
		await writeFile(
			join(profile, 'projects', re0Vol1Id),
			`${re0Copy}\nRe：从零开始的异世界生活-01`,
		)
		await writeFile(
			join(profile, 'projects', re0WorkId),
			`${re0Copy}\nRe：从零开始的异世界生活-01`,
		)
		// Seed rich editor demo work
		await seedRichEditorWork(demoRoot)
		await writeFile(join(profile, 'projects', demoWorkId), demoRoot)

		const app = await electron.launch({
			executablePath: require('electron'),
			args: [
				'apps/desktop',
				'--enable-unsafe-swiftshader',
				'--use-gl=angle',
				'--use-angle=swiftshader',
				`--user-data-dir=${profile}`,
			],
			env: {
				...process.env,
				NL_E2E: '1',
				ELECTRON_RENDERER_URL: '',
				WAYLAND_DISPLAY: '',
				XDG_SESSION_TYPE: 'x11',
				ELECTRON_OZONE_PLATFORM_HINT: 'x11',
			},
		})

		const findings: unknown[] = []
		try {
			const page = await app.firstWindow()
			await app.evaluate(({ BrowserWindow }) => {
				BrowserWindow.getAllWindows()[0].setContentSize(1440, 900)
			})
			await page.waitForSelector('text=书库', { timeout: 20000 })
			await page.waitForTimeout(1200)

			// Force dark theme first
			await page.evaluate(() => {
				document.documentElement.dataset.theme = 'dark'
			})
			await page.waitForTimeout(300)

			const capture = async (name: string) => {
				await page.screenshot({ path: join(outDir, `${name}.png`) })
				findings.push(await auditDom(page, name))
			}

			// 1. Library
			await nav(page, '/', 1000)
			await capture('01-library')
			await page.evaluate(() => {
				document.documentElement.dataset.theme = 'light'
			})
			await page.waitForTimeout(300)
			await capture('01b-library-light')
			await page.evaluate(() => {
				document.documentElement.dataset.theme = 'dark'
			})
			await page.waitForTimeout(250)
			// 2. Styles empty
			await nav(page, '/styles', 1000)
			await capture('02-styles')

			// 3. Usage
			await nav(page, '/usage', 1000)
			await capture('03-usage')

			// 4. Settings & Model Settings
			await nav(page, '/settings', 1000)
			await capture('04-settings')
			await nav(page, '/settings/models', 1000)
			await capture('04b-settings-models')

			// 5. Re0 Overview
			await nav(page, `/work/${re0WorkId}`, 1000)
			await capture('05-re0-overview')

			// 6. Re0 Visual Workbench (Vol 1)
			await nav(page, `/work/${re0Vol1Id}/visual`, 1200)
			await capture('06-re0-visual')

			// 7. Re0 Production
			await nav(page, `/work/${re0WorkId}/production`, 1200)
			await capture('07-re0-production')

			// 8. Re0 Bible (Characters, Puck w/ voice & popover, Relations, Glossary, Timeline, Foreshadowing, 1920px)
			await nav(page, `/work/${re0WorkId}/bible`, 1500)
			await capture('08-re0-bible-char')
			// Click Emilia (爱蜜莉雅) explicitly + capture dark & light
			const emiliaRow = page.getByRole('button', { name: /爱蜜莉雅/ }).first()
			if ((await emiliaRow.count()) > 0) {
				await emiliaRow.click()
				await page.waitForTimeout(500)
				await capture('08a-re0-bible-emilia')
				await page.evaluate(() => {
					document.documentElement.dataset.theme = 'light'
				})
				await page.waitForTimeout(350)
				await capture('08g-re0-bible-light')
				await page.evaluate(() => {
					document.documentElement.dataset.theme = 'dark'
				})
				await page.waitForTimeout(250)
			}
			const puckRow = page.getByRole('button', { name: /帕克/ }).first()
			if ((await puckRow.count()) > 0) {
				await puckRow.click()
				await page.waitForTimeout(500)
				await capture('08b-re0-bible-puck')
				const occRow = page.locator('main button:visible').filter({ hasText: /第 \d+ 段/ }).first()
				if ((await occRow.count()) > 0) {
					await occRow.scrollIntoViewIfNeeded().catch(() => {})
					await occRow.click({ timeout: 5000 }).catch(() => {})
					await page.waitForTimeout(800)
					await capture('08b2-re0-bible-popover')
					await page.keyboard.press('Escape')
					await page.waitForTimeout(300)
				}
			}
			await page.getByTestId('bible-tab-relations').click().catch(() => {})
			await page.waitForTimeout(500)
			await capture('08c-re0-bible-relations')
			await page.getByTestId('bible-tab-glossary').click().catch(() => {})
			await page.waitForTimeout(500)
			await capture('08d-re0-bible-glossary')
			await page.getByTestId('bible-tab-timeline').click().catch(() => {})
			await page.waitForTimeout(500)
			await capture('08e-re0-bible-timeline')
			await page.getByTestId('bible-tab-foreshadowing').click().catch(() => {})
			await page.waitForTimeout(500)
			await capture('08f-re0-bible-foreshadowing')

			// 9. Re0 Runs list + inline detail + entity card
			await nav(page, `/work/${re0WorkId}/runs`, 1500)
			await capture('09-re0-runs-list')
			const firstRunLink = page.getByText('准备制作').first()
			if ((await firstRunLink.count()) > 0) {
				await firstRunLink.click()
				await page.waitForTimeout(1000)
				await capture('09b-re0-run-detail')
				const synthBtn = page.locator('main button').filter({ hasText: '整理设定集' }).first()
				if ((await synthBtn.count()) > 0) {
					const expanded = await synthBtn.getAttribute('aria-expanded')
					if (expanded !== 'true') {
						await synthBtn.click({ timeout: 5000 }).catch(() => {})
						await page.waitForTimeout(500)
					}
				}
				const firstItem = page.locator('main button').filter({ hasText: '爱蜜莉雅' }).first()
				if ((await firstItem.count()) > 0) {
					await firstItem.click({ timeout: 5000 }).catch(() => {})
					await page.waitForTimeout(800)
				}
				await capture('09c-re0-run-inspector')
			}

			// 10. Rich Editor (Default, Source Split, Script View, Dirty State, Cast Popover, Light Theme)
			await nav(page, `/work/${demoWorkId}/edit?chapterId=ch0001`, 1500)
			await capture('10-editor-default')
			const sourceBtn = page.getByRole('button', { name: /原文/ }).first()
			if ((await sourceBtn.count()) > 0 && (await sourceBtn.isEnabled())) {
				await sourceBtn.click()
				await page.waitForTimeout(500)
				await capture('10b-editor-source')
				await sourceBtn.click()
				await page.waitForTimeout(300)
			}
			const scriptTab = page.getByRole('tab', { name: /脚本/ }).first()
			if ((await scriptTab.count()) > 0) {
				await scriptTab.click()
				await page.waitForTimeout(500)
				await capture('10c-editor-script')
				const sentencesTab = page.getByRole('tab', { name: /句子/ }).first()
				if ((await sentencesTab.count()) > 0) {
					await sentencesTab.click()
					await page.waitForTimeout(300)
				}
			}
			// Click a cast strip tile specifically to capture popover (dark)
			const castTile = page.locator('.editor-cast-tile').filter({ hasText: '爱蜜莉雅' }).first()
			if ((await castTile.count()) > 0) {
				await castTile.click()
				await page.waitForTimeout(450)
				await capture('10e-editor-cast-popover')
				await page.keyboard.press('Escape')
				await page.waitForTimeout(250)
			}
			// Capture dirty editor state (放弃 + 保存 in header)
			const editorTextarea = page.locator('.editor-textarea').first()
			if ((await editorTextarea.count()) > 0) {
				const orig = await editorTextarea.inputValue()
				await editorTextarea.fill(`${orig}（改）`)
				await page.waitForTimeout(350)
				await capture('10f-editor-dirty')
				await editorTextarea.fill(orig)
				await page.waitForTimeout(250)
			}
			await page.evaluate(() => {
				document.documentElement.dataset.theme = 'light'
			})
			await page.waitForTimeout(400)
			await capture('10d-editor-light')
			await page.evaluate(() => {
				document.documentElement.dataset.theme = 'dark'
			})
			await page.waitForTimeout(300)

			// 11. Agent Panel open over Editor
			const agentBtn = page.getByRole('button', { name: /Novelive Agent/ })
			if ((await agentBtn.count()) > 0) {
				await agentBtn.click()
				await page.waitForTimeout(500)
				await capture('11-agent-panel')
				await page.keyboard.press('Escape')
				await page.waitForTimeout(300)
			}

			// 12. Player
			await nav(page, `/work/${demoWorkId}/play`, 1500)
			await capture('12-player')
			await page.mouse.click(720, 450)
			await page.waitForTimeout(700)
			await capture('12b-player-dialogue')
			// 13. Import page
			await nav(page, '/import', 1000)
			await capture('13-import')

			await writeFile(
				join(outDir, 'dom-audit.json'),
				JSON.stringify(findings, null, 2),
			)
			console.log('Captured all screens:', findings.length)
		} finally {
			await app.close()
		}
	} finally {
		await rm(tmp, { recursive: true, force: true })
	}
}

main().catch((err) => {
	console.error(err)
	process.exit(1)
})
