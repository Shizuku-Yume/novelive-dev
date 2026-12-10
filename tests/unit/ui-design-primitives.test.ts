import { join } from 'node:path'
import type { ReactNode } from 'react'
import type { Root } from 'react-dom/client'
import stylelint from 'stylelint'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '../fixtures/mini-dom'

// DOM 全局就绪后再加载 React 与组件：静态 import 会在 mini-dom 注入之前求值 react-dom（canUseDOM 在加载时固定）
const { act, createElement } = await import('react')
const { createRoot } = await import('react-dom/client')
const {
	Button,
	CREW_ROLE_IDS,
	CREW_ROLE_META,
	CrewCard,
	FocusChip,
	RoleBadge,
	SessionListItem,
	SideDrawer,
	StatusTag,
} = await import('../../packages/ui/src/components')

const repoRoot = join(__dirname, '..', '..')
const DEMO_PAGE_CSS = join(
	repoRoot,
	'packages/ui/src/pages/demo/Demo.module.css',
)
const SCROLL_AREA_CSS = join(
	repoRoot,
	'packages/ui/src/components/ScrollArea.module.css',
)
const BASE_CSS = join(repoRoot, 'packages/ui/src/styles/base.css')

const STYLELINT_CONFIG = join(repoRoot, 'stylelint.config.mjs')

async function lintCss(code: string, codeFilename = DEMO_PAGE_CSS) {
	const res = await stylelint.lint({
		code,
		codeFilename,
		configFile: STYLELINT_CONFIG,
	})
	const warnings = res.results[0]?.warnings ?? []
	return {
		errored: res.errored,
		warnings,
		rules: warnings.map((w) => w.rule),
	}
}

const mountedViews: { unmount(): Promise<void> }[] = []

async function mount(node: ReactNode) {
	const host = document.createElement('div')
	document.body.appendChild(host)
	const root: Root = createRoot(host)
	await act(async () => {
		root.render(node)
	})
	let done = false
	const view = {
		host,
		async unmount() {
			if (done) return
			done = true
			await act(async () => {
				root.unmount()
			})
			host.remove()
		},
	}
	mountedViews.push(view)
	return view
}

afterEach(async () => {
	while (mountedViews.length) {
		await mountedViews.pop()?.unmount()
	}
	document.body.innerHTML = ''
	vi.unstubAllGlobals()
})

describe('stylelint UI 红线守卫', () => {
	it('拦截硬编码 hex、rgb/rgba 与命名颜色', async () => {
		const hex = await lintCss('.box { color: #ff0000; }')
		expect(hex.errored).toBe(true)
		expect(hex.rules).toContain('color-no-hex')

		const rgb = await lintCss('.box { background: rgba(255, 0, 0, 0.5); }')
		expect(rgb.errored).toBe(true)
		expect(rgb.rules).toContain('function-disallowed-list')

		const named = await lintCss('.box { border-color: red; }')
		expect(named.errored).toBe(true)
		expect(named.rules).toContain('declaration-property-value-disallowed-list')
	})

	it('拦截原始像素圆角与物理阶梯圆角 Token，放行语义 Token 与同心 calc()', async () => {
		const rawPx = await lintCss('.card { border-radius: 8px; }')
		expect(rawPx.errored).toBe(true)
		expect(rawPx.rules).toContain('novelive/radius-token-only')

		const rawCorner = await lintCss(
			'.card { border-start-start-radius: 0.5rem; }',
		)
		expect(rawCorner.errored).toBe(true)
		expect(rawCorner.rules).toContain('novelive/radius-token-only')

		const physical = await lintCss('.card { border-radius: var(--radius-md); }')
		expect(physical.errored).toBe(true)
		expect(physical.rules).toContain('novelive/radius-token-only')

		const badCalc = await lintCss('.card { border-radius: calc(10px - 2px); }')
		expect(badCalc.errored).toBe(true)
		expect(badCalc.rules).toContain('novelive/radius-token-only')

		const semantic = await lintCss(`
			.card { border-radius: var(--radius-card); }
			.inner { border-radius: calc(var(--radius-control) - 3px); }
			.flush { border-radius: 0; }
			.circle { border-radius: 50%; }
		`)
		expect(semantic.errored).toBe(false)
		expect(semantic.warnings).toEqual([])
	})

	it('拦截页面中的原生滚动条选择器与属性，仅放行 base.css 与 ScrollArea.module.css', async () => {
		const webkitPage = await lintCss(
			'.list::-webkit-scrollbar { width: 6px; }',
			DEMO_PAGE_CSS,
		)
		expect(webkitPage.errored).toBe(true)
		expect(webkitPage.rules).toContain('novelive/no-native-scrollbar')

		const widthPage = await lintCss(
			'.list { scrollbar-width: thin; scrollbar-color: var(--scrollbar-thumb) transparent; }',
			DEMO_PAGE_CSS,
		)
		expect(widthPage.errored).toBe(true)
		expect(widthPage.rules).toContain('novelive/no-native-scrollbar')

		const allowedScrollArea = await lintCss(
			'.viewport { scrollbar-width: none; } .viewport::-webkit-scrollbar { display: none; }',
			SCROLL_AREA_CSS,
		)
		expect(allowedScrollArea.errored).toBe(false)

		const allowedBase = await lintCss(
			'*::-webkit-scrollbar { width: 6px; } *::-webkit-scrollbar-thumb { border-radius: var(--radius-full); }',
			BASE_CSS,
		)
		expect(allowedBase.errored).toBe(false)
	})

	it('拦截文字标签/胶囊使用 var(--radius-full)，放行进度条与开关圆点', async () => {
		const pill = await lintCss(
			'.statusPill { border-radius: var(--radius-full); }',
		)
		expect(pill.errored).toBe(true)
		expect(pill.rules).toContain('novelive/no-pill-radius-full')

		const tag = await lintCss(
			'.tag { padding: var(--space-1) var(--space-2); border-radius: var(--radius-full); }',
		)
		expect(tag.errored).toBe(true)
		expect(tag.rules).toContain('novelive/no-pill-radius-full')

		const chip = await lintCss('.chip { border-radius: var(--radius-full); }')
		expect(chip.errored).toBe(true)
		expect(chip.rules).toContain('novelive/no-pill-radius-full')

		const textStyled = await lintCss(
			'.badgeLike { font-size: var(--text-12); white-space: nowrap; padding: 2px 8px; border-radius: var(--radius-full); }',
		)
		expect(textStyled.errored).toBe(true)
		expect(textStyled.rules).toContain('novelive/no-pill-radius-full')

		const allowed = await lintCss(`
			.progressTrack { border-radius: var(--radius-full); }
			.progressFill { border-radius: var(--radius-full); }
			.toggleKnob { border-radius: var(--radius-full); }
			.radioBox { border-radius: var(--radius-full); }
			.thumb { border-radius: var(--radius-full); }
		`)
		expect(allowed.errored).toBe(false)
		expect(allowed.warnings).toEqual([])
	})

	it('拦截圆点状态指示器，不误伤 dotted 边框或 .editor 类名', async () => {
		const statusDot = await lintCss(
			'.statusDot { width: 8px; height: 8px; background: var(--color-success); }',
		)
		expect(statusDot.errored).toBe(true)
		expect(statusDot.rules).toContain('novelive/no-status-dot')

		const pulseDot = await lintCss(
			'.pulseDot { animation: pulse var(--dur-breath) infinite; }',
		)
		expect(pulseDot.errored).toBe(true)
		expect(pulseDot.rules).toContain('novelive/no-status-dot')

		const camelStatusDot = await lintCss(
			'.crewStatusDot { width: 6px; height: 6px; border-radius: 50%; }',
		)
		expect(camelStatusDot.errored).toBe(true)
		expect(camelStatusDot.rules).toContain('novelive/no-status-dot')

		const allowed = await lintCss(`
			.editor { border-bottom: 1px dotted var(--hairline); }
			.shimmer { animation: ink-shimmer var(--dur-breath) var(--ease-in-out) infinite; }
		`)
		expect(allowed.errored).toBe(false)
		expect(allowed.warnings).toEqual([])
	})

	it('拦截文本输入控件实线聚焦描边，放行 outline: none 与 checkbox/radio/range 焦点环', async () => {
		const inputOutline = await lintCss(
			'input:focus { outline: 2px solid var(--color-primary); }',
		)
		expect(inputOutline.errored).toBe(true)
		expect(inputOutline.rules).toContain(
			'novelive/no-solid-input-focus-outline',
		)

		const textareaOutline = await lintCss(
			'textarea:focus { outline: 1px solid var(--accent-border-35); }',
		)
		expect(textareaOutline.errored).toBe(true)
		expect(textareaOutline.rules).toContain(
			'novelive/no-solid-input-focus-outline',
		)

		const selectOutline = await lintCss(
			'select:focus-visible { outline-style: solid; }',
		)
		expect(selectOutline.errored).toBe(true)
		expect(selectOutline.rules).toContain(
			'novelive/no-solid-input-focus-outline',
		)

		const allowed = await lintCss(`
			input:focus { outline: none; box-shadow: var(--shadow-focus); }
			textarea:focus { outline: none; background: var(--white-90); box-shadow: var(--shadow-focus); }
			input[type="checkbox"]:focus-visible + .box { outline: 2px solid var(--focus-ring-color); }
			input[type="radio"]:focus-visible + .box { outline: 2px solid var(--focus-ring-color); }
			input[type="range"]:focus-visible { outline: 2px solid var(--focus-ring-color); }
		`)
		expect(allowed.errored).toBe(false)
		expect(allowed.warnings).toEqual([])
	})

	it('拦截 transition: all 与 transition-property: all', async () => {
		const shorthand = await lintCss('.btn { transition: all 200ms ease; }')
		expect(shorthand.errored).toBe(true)
		expect(shorthand.rules).toContain('novelive/no-transition-all')

		const prop = await lintCss('.btn { transition-property: all; }')
		expect(prop.errored).toBe(true)
		expect(prop.rules).toContain('novelive/no-transition-all')
	})

	it('合规的 Token CSS 零警告通过', async () => {
		const clean = await lintCss(`
			.panel {
				padding: var(--space-4);
				border: 1px solid var(--hairline);
				border-radius: var(--radius-card);
				background: var(--surface-raised);
				color: var(--color-on-surface);
				box-shadow: var(--shadow-raised);
				transition:
					background var(--dur-fast) var(--ease-out),
					border-color var(--dur-fast) var(--ease-out);
			}
			.tag {
				border-radius: var(--radius-tag);
				background: var(--accent-wash);
				color: var(--color-primary);
			}
			.input:focus {
				outline: none;
				box-shadow: var(--shadow-focus);
			}
		`)
		expect(clean.errored).toBe(false)
		expect(clean.warnings).toEqual([])
	})
})

describe('Phase-2 UI Primitives', () => {
	it('SideDrawer: overlay 模式挂载 portal 并支持 Escape 与遮罩关闭，inline 模式流内渲染', async () => {
		const onClose = vi.fn()
		const overlayView = await mount(
			createElement(SideDrawer, {
				open: true,
				title: '分卷与目录',
				subtitle: '第 1 卷',
				onClose,
				footer: createElement('div', null, '底部操作'),
				testId: 'drawer-overlay',
				children: createElement('p', null, '抽屉内容'),
			}),
		)

		expect(overlayView.host.querySelector('[role="dialog"]')).toBeNull()
		const dialog = document.body.querySelector('[data-testid="drawer-overlay"]')
		expect(dialog?.getAttribute('role')).toBe('dialog')
		expect(dialog?.getAttribute('aria-modal')).toBe('true')
		expect(dialog?.textContent).toContain('分卷与目录')
		expect(dialog?.textContent).toContain('第 1 卷')
		expect(dialog?.textContent).toContain('抽屉内容')
		expect(dialog?.textContent).toContain('底部操作')

		await act(async () => {
			window.dispatchEvent(
				new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
			)
		})
		expect(onClose).toHaveBeenCalledTimes(1)

		const scrim = document.body.querySelector('[aria-hidden="true"]')
		expect(scrim).toBeTruthy()
		await act(async () => {
			;(scrim as HTMLElement).click()
		})
		expect(onClose).toHaveBeenCalledTimes(2)
		await overlayView.unmount()

		const inlineView = await mount(
			createElement(SideDrawer, {
				open: true,
				mode: 'inline',
				title: '成员规则',
				onClose: vi.fn(),
				testId: 'drawer-inline',
				children: createElement('span', null, '流内内容'),
			}),
		)
		const aside = inlineView.host.querySelector(
			'aside[data-testid="drawer-inline"]',
		)
		expect(aside).toBeTruthy()
		expect(aside?.getAttribute('data-mode')).toBe('inline')
		expect(aside?.textContent).toContain('成员规则')
		expect(aside?.textContent).toContain('流内内容')
		await inlineView.unmount()
	})

	it('CrewCard: 渲染 info/task/confirm/error 四种卡片并支持键盘/点击交互与进度条', async () => {
		const onCardClick = vi.fn()
		const onApprove = vi.fn()
		const view = await mount(
			createElement(
				'div',
				null,
				createElement(
					CrewCard,
					{
						kind: 'info',
						eyebrow: '资料员同步',
						title: '设定集已更新',
						subtitle: '新增 2 条角色条目',
						badge: createElement(StatusTag, {
							tone: 'success',
							children: '已完成',
						}),
						testId: 'card-info',
					},
					'已自动关联第 3 章出场记录',
				),
				createElement(CrewCard, {
					kind: 'task',
					title: '生成第 1 章场景插画',
					progress: 65,
					progressActive: true,
					onClick: onCardClick,
					actions: createElement(
						Button,
						{ variant: 'primary', onClick: onApprove },
						'查看候选',
					),
					testId: 'card-task',
				}),
				createElement(CrewCard, {
					kind: 'confirm',
					title: '确认重做整章演出',
					subtitle: '此操作会覆盖当前人工微调',
					testId: 'card-confirm',
				}),
				createElement(CrewCard, {
					kind: 'error',
					title: '视觉模型暂不可用',
					subtitle: '请检查设置中的视觉模型配置',
					testId: 'card-error',
				}),
			),
		)

		const info = view.host.querySelector('[data-testid="card-info"]')
		expect(info?.getAttribute('data-kind')).toBe('info')
		expect(info?.textContent).toContain('设定集已更新')
		expect(info?.textContent).toContain('已完成')
		expect(info?.textContent).not.toMatch(/^\s*\{.*\}\s*$/)

		const task = view.host.querySelector(
			'[data-testid="card-task"]',
		) as HTMLElement
		expect(task.getAttribute('role')).toBe('button')
		expect(task.querySelector('[role="progressbar"]')).toBeTruthy()

		// 点击卡片本身触发 onClick；点击内部按钮不冒泡触发卡片 onClick
		await act(async () => {
			task.click()
		})
		expect(onCardClick).toHaveBeenCalledTimes(1)

		const innerBtn = task.querySelector('button') as HTMLButtonElement
		await act(async () => {
			innerBtn.click()
		})
		expect(onApprove).toHaveBeenCalledTimes(1)
		expect(onCardClick).toHaveBeenCalledTimes(1)

		await act(async () => {
			task.dispatchEvent(
				new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
			)
		})
		expect(onCardClick).toHaveBeenCalledTimes(2)

		expect(
			view.host
				.querySelector('[data-testid="card-confirm"]')
				?.getAttribute('data-kind'),
		).toBe('confirm')
		expect(
			view.host
				.querySelector('[data-testid="card-error"]')
				?.getAttribute('data-kind'),
		).toBe('error')

		await view.unmount()
	})

	it('StatusTag: 支持 5 种语义色调与 sm/md 尺寸且不包含圆点指示元素', async () => {
		const tones = ['neutral', 'active', 'success', 'warning', 'error'] as const
		const view = await mount(
			createElement(
				'div',
				null,
				...tones.map((tone) =>
					createElement(StatusTag, {
						key: tone,
						tone,
						size: tone === 'active' ? 'sm' : 'md',
						busy: tone === 'active',
						testId: `tag-${tone}`,
						children: `状态-${tone}`,
					}),
				),
			),
		)

		for (const tone of tones) {
			const el = view.host.querySelector(`[data-testid="tag-${tone}"]`)
			expect(el).toBeTruthy()
			expect(el?.getAttribute('data-tone')).toBe(tone)
			expect(el?.getAttribute('data-size')).toBe(
				tone === 'active' ? 'sm' : 'md',
			)
			expect(el?.textContent).toContain(`状态-${tone}`)
			const descendants: Element[] = []
			const stack = [...(el?.children ?? [])]
			while (stack.length) {
				const node = stack.pop()
				if (!node) continue
				descendants.push(node)
				stack.push(...node.children)
			}
			expect(
				descendants.some((node) => /dot/i.test(node.className ?? '')),
			).toBe(false)
		}

		const activeTag = view.host.querySelector('[data-testid="tag-active"]')
		expect(activeTag?.querySelector('[aria-hidden="true"]')).toBeTruthy()
		await view.unmount()
	})

	it('SessionListItem: 渲染标题、状态标签、当前动作、进度条、激活态与折叠详情', async () => {
		const onSelect = vi.fn()
		const onExpandedChange = vi.fn()
		const view = await mount(
			createElement(SessionListItem, {
				title: '第 1 章 · 初入雾港',
				subtitle: '编剧主线',
				statusLabel: '制作中',
				statusTone: 'active',
				currentAction: '正在润色第 3 场对白',
				progress: 40,
				progressActive: true,
				active: true,
				collapsible: true,
				details: createElement('div', null, '最近同步：已通知导演'),
				onClick: onSelect,
				onExpandedChange,
				testId: 'session-item',
			}),
		)

		const root = view.host.querySelector('[data-testid="session-item"]')
		expect(root?.getAttribute('data-active')).toBe('true')
		expect(root?.textContent).toContain('第 1 章 · 初入雾港')
		expect(root?.textContent).toContain('制作中')
		expect(root?.textContent).toContain('正在润色第 3 场对白')
		expect(root?.querySelector('[aria-current="true"]')).toBeTruthy()
		expect(root?.querySelector('[role="progressbar"]')).toBeTruthy()

		const mainBtn = root?.querySelector(
			'button[aria-current="true"]',
		) as HTMLButtonElement
		await act(async () => {
			mainBtn.click()
		})
		expect(onSelect).toHaveBeenCalledTimes(1)

		const toggleBtn = root?.querySelector(
			'button[aria-expanded]',
		) as HTMLButtonElement
		expect(toggleBtn.getAttribute('aria-expanded')).toBe('false')
		await act(async () => {
			toggleBtn.click()
		})
		expect(toggleBtn.getAttribute('aria-expanded')).toBe('true')
		expect(onExpandedChange).toHaveBeenCalledWith(true)
		expect(root?.textContent).toContain('最近同步：已通知导演')

		await view.unmount()
	})

	it('FocusChip: 渲染标签、分类与缩略图，支持点击与独立移除按钮且无嵌套 button', async () => {
		const onClick = vi.fn()
		const onRemove = vi.fn()
		const view = await mount(
			createElement(FocusChip, {
				label: '沈清秋 · 常服立绘',
				category: '角色',
				thumbnailSrc: 'data:image/png;base64,iVBORw0KGgo=',
				active: true,
				onClick,
				onRemove,
				testId: 'focus-chip',
			}),
		)

		const chip = view.host.querySelector('[data-testid="focus-chip"]')
		expect(chip?.getAttribute('data-active')).toBe('true')
		expect(chip?.textContent).toContain('角色')
		expect(chip?.textContent).toContain('沈清秋 · 常服立绘')

		const img = chip?.querySelector('img')
		expect(img?.getAttribute('src')).toContain('data:image/png')

		const buttons = [...(chip?.querySelectorAll('button') ?? [])]
		expect(buttons).toHaveLength(2)
		for (const btn of buttons) {
			expect(btn.querySelector('button')).toBeNull()
		}

		await act(async () => {
			buttons[0]?.click()
			buttons[1]?.click()
		})
		expect(onClick).toHaveBeenCalledTimes(1)
		expect(onRemove).toHaveBeenCalledTimes(1)

		await view.unmount()
	})

	it('RoleBadge: 渲染全部 7 个制作组角色字徽与名称，支持 sm/md/lg、active 与 showLabel', async () => {
		expect(CREW_ROLE_IDS).toHaveLength(7)
		const view = await mount(
			createElement(
				'div',
				null,
				...CREW_ROLE_IDS.map((role, idx) =>
					createElement(RoleBadge, {
						key: role,
						role,
						size: idx === 0 ? 'sm' : idx === 1 ? 'lg' : 'md',
						active: role === 'producer',
						showLabel: role === 'writer',
						testId: `role-${role}`,
					}),
				),
			),
		)

		for (const role of CREW_ROLE_IDS) {
			const el = view.host.querySelector(`[data-testid="role-${role}"]`)
			expect(el).toBeTruthy()
			expect(el?.getAttribute('data-role')).toBe(role)
			const meta = CREW_ROLE_META[role]
			expect(el?.textContent).toContain(meta.monogram)
			if (role === 'writer') {
				expect(el?.textContent).toContain(meta.label)
				expect(el?.getAttribute('role')).toBeNull()
			} else {
				expect(el?.getAttribute('role')).toBe('img')
				expect(el?.getAttribute('aria-label')).toBe(meta.label)
			}
		}

		expect(
			view.host
				.querySelector('[data-testid="role-producer"]')
				?.getAttribute('data-active'),
		).toBe('true')
		expect(
			view.host
				.querySelector('[data-testid="role-producer"]')
				?.getAttribute('data-size'),
		).toBe('sm')
		expect(
			view.host
				.querySelector('[data-testid="role-archivist"]')
				?.getAttribute('data-size'),
		).toBe('lg')

		await view.unmount()
	})
})
