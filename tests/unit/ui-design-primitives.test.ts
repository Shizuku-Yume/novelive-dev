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
	Drawer,
	FocusChip,
	RoleBadge,
	SessionListItem,
	StatusTag,
} = await import('../../packages/ui/src/kit')

const repoRoot = join(__dirname, '..', '..')
const DEMO_PAGE_CSS = join(
	repoRoot,
	'packages/ui/src/pages/demo/Demo.module.css',
)
const SCROLL_AREA_CSS = join(
	repoRoot,
	'packages/ui/src/kit/layout/ScrollArea.module.css',
)
const BASE_CSS = join(repoRoot, 'packages/ui/src/styles/base.css')

const STYLELINT_CONFIG = join(repoRoot, 'stylelint.config.mjs')

interface DesignViolation {
	file: string
	line: number
	column: number
	rule: string
	message: string
}

const guardUrl = new URL(
	'../../scripts/check-ui-components.mjs',
	import.meta.url,
)
// Root tsc excludes JavaScript; load the .mjs CLI via URL as in the boundary guard tests.
const {
	defaultJsxFiles,
	jsxViolations,
	kitImportViolations,
	kitIpcViolations,
	checkAllowlist,
}: {
	defaultJsxFiles(): string[]
	jsxViolations(file: string, code: string): DesignViolation[]
	kitImportViolations(file: string, code: string): DesignViolation[]
	kitIpcViolations(file: string, code: string): DesignViolation[]
	checkAllowlist(
		violations: DesignViolation[],
		entries: Record<string, { task: number; rules: Record<string, number> }>,
	): { rejected: DesignViolation[]; stale: [string, number][] }
} = await import(guardUrl.href)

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
			.box { border-radius: var(--radius-card); }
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
			'*::-webkit-scrollbar { width: var(--scrollbar-size); } *::-webkit-scrollbar-thumb { border-radius: var(--radius-full); }',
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

	it('放行新增的语义圆角 Token（control-inset 与 media 三档）', async () => {
		const result = await lintCss(`
			.searchBox { border-radius: var(--radius-control-inset); }
			.heroImg { border-radius: var(--radius-media-hero); }
			.tileImg { border-radius: var(--radius-media-tile); }
			.thumbImg { border-radius: var(--radius-media-thumb); }
			.insetBox { border-radius: calc(var(--radius-media-tile) - var(--space-px-2)); }
		`)
		expect(result.errored).toBe(false)
		expect(result.warnings).toEqual([])
	})

	it('拦截裸版面尺寸（含 repeat/minmax/calc/min 与 var() 回退），放行 Token 与 0/100%/auto/fr', async () => {
		const bad = await lintCss(`
			.a { width: 240px; }
			.b { max-width: 50vw; }
			.c { flex-basis: 20rem; }
			.d { grid-template-columns: 240px 1fr; }
			.e { aspect-ratio: 16 / 9; }
			.f { width: 45%; }
			.g { max-height: calc(100vh - 360px); }
			.h { grid-template-columns: repeat(3, 200px); }
			.i { grid-template-columns: minmax(240px, 1fr); }
			.j { width: min(300px, var(--w)); }
			.k { width: var(--w, 240px); }
			.l { aspect-ratio: 1; }
			.m { aspect-ratio: calc(16 / 9); }
		`)
		expect(bad.errored).toBe(true)
		const dimensionWarnings = bad.warnings.filter(
			(w) => w.rule === 'novelive/no-literal-layout-dimension',
		)
		expect(dimensionWarnings).toHaveLength(13)

		const clean = await lintCss(`
			.a { width: var(--pane-w-280); }
			.b { width: 0; }
			.c { min-height: 0px; }
			.d { width: 100%; }
			.e { max-width: none; }
			.f { height: auto; }
			.g { grid-template-columns: repeat(auto-fill, minmax(0, 1fr)); }
			.h { grid-template-columns: [full-start] minmax(0, 1fr) [full-end]; }
			.i { grid-template-columns: subgrid; }
			.j { width: calc(var(--tile-cover-w) * 4 / 3); }
			.k { max-height: min(var(--image-max-h), 100%); }
			.l { width: fit-content; }
			.m { aspect-ratio: var(--ratio-16-9); }
			.n { flex-basis: var(--pane-w-index); }
			.o { grid-template-columns: repeat(var(--cols), minmax(var(--tile-w), 1fr)); }
			.p { width: var(--w, auto); }
		`)
		expect(clean.errored).toBe(false)
		expect(clean.warnings).toEqual([])
	})

	it('逻辑宽高和物理宽高共用 Token 规则，窗口图标不能由外层选择器变形', async () => {
		const file = join(repoRoot, 'packages/ui/src/shell/TitleBar.module.css')
		const result = await lintCss(
			`
			.player { inline-size: 36px; block-size: 36px; }
			.frame { min-inline-size: 220px; max-block-size: min(440px, 100%); }
			.layoutRegion { max-inline-size: 52vw; min-block-size: 38rem; }
			.restore svg { transform: scaleX(-1); }
			.iconWrap > svg { inline-size: var(--text-12); }
			`,
			file,
		)
		expect(
			result.warnings.filter(
				(w) => w.rule === 'novelive/no-literal-layout-dimension',
			),
		).toHaveLength(6)
		expect(
			result.warnings.filter(
				(w) => w.rule === 'novelive/no-kit-style-override',
			),
		).toHaveLength(2)
		const clean = await lintCss(
			'.frame { min-inline-size: 0; max-block-size: 100%; inline-size: var(--titlebar-h); }',
			file,
		)
		expect(clean.warnings).toEqual([])
	})

	it('拦截页面/特性层重定义或穿入 kit 版面与原语类选择器', async () => {
		const bad = await lintCss(`
			.card { padding: var(--space-4); }
			.workbench[data-layout="two"] { gap: var(--space-2); }
			.pageGrid .tile { border-width: 1px; }
			:global(.nl-card) { background: var(--surface-raised); }
			.tabs button { border: 0; }
			.root .row { align-items: center; }
			.local[data-open="true"] .nl-qbtn { opacity: 1; }
		`)
		expect(bad.errored).toBe(true)
		const overrideWarnings = bad.warnings.filter(
			(w) => w.rule === 'novelive/no-kit-style-override',
		)
		expect(overrideWarnings).toHaveLength(7)

		const clean = await lintCss(`
			.pageGrid { display: grid; gap: var(--space-3); }
			.headerMeta { font-size: var(--text-12); }
			.tableWrap { overflow: hidden; }
			.proseBlock[data-open="true"] { opacity: 1; }
			.root:hover .item { color: var(--color-primary); }
		`)
		expect(clean.errored).toBe(false)
		expect(clean.warnings).toEqual([])

		const kitCss = await lintCss(
			'.card { padding: var(--space-4); } .tabs button { border: 0; }',
			join(repoRoot, 'packages/ui/src/kit/controls/SegmentedTabs.module.css'),
		)
		expect(kitCss.rules).not.toContain('novelive/no-kit-style-override')
	})

	it('拦截穿入 kit 原生控件内部 DOM 的后代选择器，放行本地布局选择器', async () => {
		// 页面/特性层不能自渲染原生控件，凡后代命中 button/input/select/textarea
		// 或 kit 内部钩子（role/tab 系、data-scroll-viewport）必为穿入 kit DOM。
		const bad = await lintCss(`
			.editor-chapter-select select { overflow: hidden; }
			.editor-scene-select select { text-overflow: ellipsis; }
			.editor-inspector-top select { white-space: nowrap; }
			:where(.editor-workbench, .editor-actions, .editor-subtitle)
				:where(button, select, input, textarea) { font: inherit; color: inherit; }
			.themes button[aria-pressed="true"] { opacity: 0.5; }
			.confirmDisabledShell > button { pointer-events: none; }
			.section textarea { resize: none; }
			.bar input[type="text"] { outline: none; }
			.tabRow [role="tab"] { outline: none; }
			.tabRow [role="switch"] { opacity: 1; }
			.rail [data-scroll-viewport] { overscroll-behavior: contain; }
			.root textarea.textarea.textarea { resize: none; }
			.host + button { flex-shrink: 0; }
			.host ~ input { opacity: 0.8; }
		`)
		expect(bad.errored).toBe(true)
		const overrideWarnings = bad.warnings.filter(
			(w) => w.rule === 'novelive/no-kit-style-override',
		)
		expect(overrideWarnings).toHaveLength(14)

		const clean = await lintCss(`
			.pageGrid > .cell { padding: var(--space-2); }
			.list .item span { color: inherit; }
			.tableWrap table td { padding: 0; }
			.prose p a { text-decoration: underline; }
			.media img { display: block; }
			.icon svg { fill: currentColor; }
			.hero h1 { font-size: var(--text-20); }
			.select { margin: 0; }
			.field .input:focus { outline: none; }
			.pick .select-all { gap: var(--space-1); }
			.pick .buttonize { gap: var(--space-1); }
			.a ::selection { background: var(--accent-wash); }
			.a::before { content: ""; }
			.board:has(> .toolbar) { gap: var(--space-2); }
			.list :not(.selected) { opacity: 0.5; }
		`)
		expect(clean.errored).toBe(false)
		expect(clean.warnings).toEqual([])
	})

	it('合规的 Token CSS 零警告通过', async () => {
		const clean = await lintCss(`
			.surface {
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

	it.each([
		['.sample { background: red; }', 'color-named'],
		['.sample { border: 1px solid red; }', 'color-named'],
		['.sample { box-shadow: 0 0 8px black; }', 'color-named'],
		[
			'.sample { background: color-mix(in srgb, var(--surface-canvas), red); }',
			'color-named',
		],
		[
			'.field:focus-visible { outline: 1px solid var(--color-primary); }',
			'novelive/no-solid-input-focus-outline',
		],
		['.sample { font-weight: 600; }', 'novelive/no-font-weight-600'],
		[
			'.sample { font: 600 var(--text-14) var(--font-body); }',
			'novelive/no-font-weight-600',
		],
		['.sample { gap: 7px; }', 'novelive/no-raw-spacing-or-font-size-px'],
		[
			'.sample { padding: 1px 5px; }',
			'novelive/no-raw-spacing-or-font-size-px',
		],
		[
			'.sample { padding-inline: calc(var(--space-1) + .5px); }',
			'novelive/no-raw-spacing-or-font-size-px',
		],
		['.sample { margin: -2px; }', 'novelive/no-raw-spacing-or-font-size-px'],
		[
			'.sample { font-size: 13.5px; }',
			'novelive/no-raw-spacing-or-font-size-px',
		],
	])('拦截审计 CSS 样本 %s', async (code, rule) => {
		const result = await lintCss(code)
		expect(result.errored).toBe(true)
		expect(result.rules).toContain(rule)
	})

	it('保留非文本控件的键盘焦点环以及 Token 间距和字号', async () => {
		const result = await lintCss(`
			button:focus-visible { outline: var(--focus-ring-width) solid currentColor; }
			.field:focus-within { outline: none; box-shadow: var(--shadow-focus); }
			.sample {
				margin: 0px;
				padding: var(--space-px-7);
				gap: calc(2 * var(--space-1));
				font: 500 var(--text-13) / 1.7 var(--font-body);
				border: 1px solid var(--hairline);
				box-shadow: var(--shadow-raised);
			}
		`)
		expect(result.warnings).toEqual([])
	})
})

describe('页面 JSX 设计门禁', () => {
	const nativeRule = 'novelive/no-native-ui-control'
	const inlineRule = 'novelive/no-inline-ui-style'
	const feature = 'packages/ui/src/features/crew/Demo.tsx'

	it.each([
		[feature, '<button>打开</button>', 'button'],
		['packages/ui/src/pages/demo/Demo.tsx', '<input type="text" />', 'input'],
		['packages/ui/src/pages/demo/nested/Demo.jsx', '<select />', 'select'],
		['packages/ui/src/shell/Demo.tsx', '<textarea />', 'textarea'],
		[feature, '<input type="file" />', 'input'],
		[feature, '<input hidden={false} type="file" />', 'input'],
		[feature, '<input hidden="until-found" type="file" />', 'input'],
		[feature, '<input aria-hidden="true" type="file" />', 'input'],
		[feature, '<input type="file" hidden {...props} />', 'input'],
		[feature, '<input hidden type="text" />', 'input'],
	])('拦截 %s 的原生控件 %s', (file, jsx, tag) => {
		const [violation] = jsxViolations(file, `const view = (\n  ${jsx}\n)`)
		expect(violation).toMatchObject({
			file,
			line: 2,
			column: 4,
			rule: nativeRule,
		})
		expect(violation?.message).toContain(`<${tag}>`)
	})

	it.each([
		['shell/TitleBar', '<IconButton style={{ width: 36 }} />', 'width'],
		['shell/ClosePromptModal', '<Modal width={440} />', 'width'],
		['features/library/Library', '<Skeleton height={120} />', 'height'],
		['hooks/useRegenerate', '<Modal width={460} />', 'width'],
		['hooks/useRegenerate', '<Modal width={420} />', 'width'],
		['hooks/useRegenerate', '<Modal width={560} />', 'width'],
		[
			'kit/feedback/Modal',
			'<ScrollArea viewportStyle={{ padding: "8px 24px 20px" }} />',
			'padding',
		],
		['kit/feedback/Drawer', '<aside style={{ width: "380px" }} />', 'width'],
		[
			'kit/feedback/Feedback',
			'<ScrollArea style={{ maxHeight: 220 }} />',
			'maxHeight',
		],
		['kit/feedback/ShareDialog', '<Dialog width={560} />', 'width'],
		[
			'kit/feedback/ModelPreflightBanner',
			'<Details maxHeight={160} />',
			'maxHeight',
		],
		[
			'features/library/View',
			'<div style={{ minInlineSize: "12rem" }} />',
			'minInlineSize',
		],
		[
			'features/library/View',
			'<div style={{ maxBlockSize: "calc(100% - 20px)" }} />',
			'maxBlockSize',
		],
		[
			'features/library/View',
			'<div style={{ gridTemplateColumns: "120px 1fr" }} />',
			'gridTemplateColumns',
		],
		[
			'features/library/View',
			'<div style={{ flexBasis: compact ? 210 : measured }} />',
			'flexBasis',
		],
		[
			'features/library/View',
			'<div style={{ aspectRatio: "16 / 9" }} />',
			'aspectRatio',
		],
	])('禁止 %s 的固定版面尺寸或内边距：%s', (path, jsx, key) => {
		const file = `packages/ui/src/${path}.tsx`
		const result = jsxViolations(file, `const view = ${jsx}`)
		expect(result).toHaveLength(1)
		expect(result[0]).toMatchObject({ file, rule: inlineRule })
		expect(result[0].message).toContain(`"${key}"`)
	})

	it('默认 JSX 扫描包含重新生成弹窗所在的 hook', () => {
		expect(defaultJsxFiles()).toContain(
			join('packages/ui/src/hooks/useRegenerate.tsx'),
		)
	})

	it('KitCompositeViews 的三行骨架拦截固定宽高，满宽除外', () => {
		const file = 'packages/ui/src/dev/KitCompositeViews.tsx'
		const result = jsxViolations(
			file,
			`const view = <>
			<Skeleton width="60%" height={16} />
			<Skeleton width="100%" height={14} />
			<Skeleton width="82%" height={14} />
		</>`,
		)
		expect(
			result.map(({ line, rule, message }) => [line, rule, message]),
		).toEqual(
			[
				[2, 'width'],
				[2, 'height'],
				[3, 'height'],
				[4, 'width'],
				[4, 'height'],
			].map(([line, key]) => [
				line,
				inlineRule,
				expect.stringContaining(`"${key}" on <Skeleton>`),
			]),
		)
	})

	it('kit 固定宽高不能通过解构默认值、退场快照或样式对象展开绕过门禁', () => {
		const file = 'packages/ui/src/kit/feedback/Modal.tsx'
		const result = jsxViolations(
			file,
			`
			function Modal({ width = 520, maxHeight = 220 }) {
				const shown = useRetained({ width }, open)
				const style = { maxHeight, width: shown.width }
				return <div style={{ ...style }} />
			}
			function Drawer({ width = 380 }) {
				const shown = useRetained({ width }, open)
				return <aside style={{ width: shown.width }} />
			}
		`,
		)
		expect(result.map((item) => item.rule)).toEqual([
			inlineRule,
			inlineRule,
			inlineRule,
		])
		expect(result[0].message).toContain('"maxHeight"')
		expect(result[1].message).toContain('"width"')
		expect(result[2].message).toContain('"width"')
	})

	it('保留动态测量、滚动和拖动几何；kit 可以实现原生控件', () => {
		const dynamic = `
			const view = <>
				<div style={{ width: rect.width, height: geom.height, top: drag.y, left: drag.x }} />
				<div style={{ transform: translate, maxHeight: viewport.height - gap }} />
				<div style={{ inlineSize: '100%', minBlockSize: 0, height: 'auto' }} />
				<div style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }} />
				<div style={{ width: 'var(--drawer-w)', flexBasis: 'calc(var(--pane-w-240) * 2)' }} />
				<Modal size="compact" />
				<ScrollArea viewportStyle={{ maxHeight: measuredHeight }} />
			</>
		`
		expect(jsxViolations(feature, dynamic)).toEqual([])
		expect(
			jsxViolations(
				'packages/ui/src/kit/layout/ScrollArea.tsx',
				`
			${dynamic}
			const thumb = <button style={{ top: scrollTop, height: thumbHeight }} />
		`,
			),
		).toEqual([])
	})

	it.each([
		['<section style={{ padding: 12 }} />', 'padding'],
		[
			'<Card style={{ marginInlineStart: "var(--space-1)" }} />',
			'marginInlineStart',
		],
		['<div style={{ ["row-gap"]: 7 }} />', 'row-gap'],
		['<div style={on && ({ ...{ color: "red" } } as const)} />', 'color'],
		[
			'<div style={on ? undefined : { backgroundColor: tone }} />',
			'backgroundColor',
		],
	])('拦截 JSX 行内样式 %s', (jsx, prop) => {
		const [violation] = jsxViolations(feature, `const view = ${jsx}`)
		expect(violation?.rule).toBe(inlineRule)
		expect(violation?.message).toContain(`"${prop}"`)
	})
	it.each([
		// 绑定到同文件 const 对象：以前整个表达式被跳过
		[
			'const s = { color: "red", gap: 8 }\nconst view = <div style={s} />',
			['"color"', '"gap"'],
		],
		// 展开 const 绑定同样要解析
		[
			'const s = { margin: 1 }\nconst view = <div style={{ ...s, opacity: 0.5 }} />',
			['"margin"'],
		],
		// const 链与 as 断言都要穿透
		[
			'const a = { color: "red" } as const\nconst b = a\nconst view = <div style={b} />',
			['"color"'],
		],
		// 嵌套块级作用域里的 const
		[
			'function f() { if (on) { const s = { gap: 1 }; return <div style={s} /> } }',
			['"gap"'],
		],
		// 通过展开属性夹带 style 对象
		[
			'const view = <div {...{ style: { paddingTop: 4 } }} />',
			['"paddingTop"'],
		],
	])('拦截绑定到 const 对象的行内样式 %s', (code, props) => {
		const violations = jsxViolations(feature, code)
		expect(violations.map((v) => v.rule)).toEqual(props.map(() => inlineRule))
		for (const [index, prop] of props.entries()) {
			expect(violations[index]?.message).toContain(prop)
		}
	})

	it.each([
		// 函数返回值无法证明不含禁用属性
		'const view = <div style={makeStyle()} />',
		'const s = build()\nconst view = <div style={s} />',
		// 解构/useState 不是可验证的 const 对象绑定
		'const [position] = useState({ top: 0, left: 0 })\nconst view = <div style={position} />',
		// 参数遮蔽同名 const：参数本身不可验证
		'const s = { "--x": 1 }\nconst f = (s) => <div style={s} />',
		// let/var 可重新赋值，不可验证
		'let s = { opacity: 1 }\nconst view = <div style={s} />',
		// 遍历变量不可验证
		'for (const s of items) { out.push(<div style={s} />) }',
		// 动态计算的属性名不可验证
		'const view = <div style={{ [key]: 1 }} />',
	])('拒绝无法验证的行内样式 %s', (code) => {
		const [violation] = jsxViolations(feature, code)
		expect(violation?.rule).toBe(inlineRule)
		expect(violation?.message).toContain('Cannot verify')
	})

	it('放行可证明无害的绑定与组件 style 属性', () => {
		const violations = jsxViolations(
			feature,
			`
			const custom = { '--progress': 0.5, '--ink': ink } as CSSProperties
			const safe = { transform: t, opacity: o, width: measuredWidth }
			const cond = on ? { '--x': 1 } : undefined
			const domainStyle: StyleDto = row.style
			const view = <>
				<div style={custom} />
				<div style={safe} />
				<div style={cond} />
				<div style={undefined} />
				<div {...props} />
				<StyleCard style={domainStyle} />
				<SamplesSection style={fetchStyle()} />
			</>
		`,
		)
		expect(violations).toEqual([])
	})

	it('放行控件库、隐藏文件输入和非间距/颜色的动态样式', () => {
		const violations = jsxViolations(
			feature,
			`
			const tagExample = '<textarea />'
			const view = <>
				{/* <button /> */}
				<Button />
				<Input />
				<Select />
				<Textarea />
				<input type="file" hidden />
				<input {...props} hidden={true} type={'file'} />
				<div style={{ transform: translate, opacity, width: measuredWidth }} />
			</>
		`,
		)
		expect(violations).toEqual([])
	})

	it('仅放行同一文件和规则的现存数量，并拒绝已经干净的旧条目', () => {
		const entries = { [feature]: { task: 16, rules: { [nativeRule]: 1 } } }
		const legacy = jsxViolations(feature, 'const view = <button />')
		expect(checkAllowlist(legacy, entries)).toEqual({ rejected: [], stale: [] })

		const secondFile = 'packages/ui/src/shell/New.tsx'
		const added = [
			...jsxViolations(feature, 'const view = <div style={{ gap: 7 }} />'),
			...jsxViolations(secondFile, 'const view = <button />'),
			...jsxViolations(feature, 'const view = <textarea />'),
		]
		expect(checkAllowlist([...legacy, ...added], entries)).toEqual({
			rejected: added,
			stale: [],
		})
		expect(checkAllowlist([], entries)).toEqual({
			rejected: [],
			stale: [[`${feature} ${nativeRule}`, 1]],
		})
	})

	it('只允许从 kit 出口导入，拦截 components 与 kit 深路径', () => {
		const page = 'packages/ui/src/pages/demo/Demo.tsx'
		const violations = kitImportViolations(
			page,
			`import { Button } from '../../components'
			import { Card } from '../../components/Card'
			import { Dropdown } from '../../kit/controls/Dropdown'
			export { Modal } from '../../components/Modal'
			const load = () => import('../../components/Toast')`,
		)
		expect(violations).toHaveLength(5)
		expect(violations.every((v) => v.rule === 'novelive/kit-import-only')).toBe(
			true,
		)

		expect(
			kitImportViolations(
				page,
				`import { Button } from '../../kit'
				import { Card } from '../../kit/index'
				import { t } from '../../i18n'
				import styles from './Demo.module.css'
				import type { Novelive } from '@novelive/creator/contract'`,
			),
		).toEqual([])

		// dev 目录与 main.tsx 同样只允许 kit 出口
		expect(
			kitImportViolations(
				'packages/ui/src/dev/KitGallery.tsx',
				`import { Button } from '../components'
				import { Card } from '../kit'`,
			),
		).toHaveLength(1)
		expect(
			kitImportViolations(
				'packages/ui/src/main.tsx',
				`import { ToastProvider } from './components/Toast'`,
			),
		).toHaveLength(1)
	})

	it('拦截 kit 内的 window.novelive 访问与 contract 命令导入', () => {
		const kit = 'packages/ui/src/kit/controls/Bad.tsx'
		const violations = kitIpcViolations(
			kit,
			`import { invokeCommand } from '@novelive/creator/contract'
			import type { Command } from '@novelive/creator/contract'
			import type { CommandInput } from '../shim'
			const a = window.novelive.invoke('x')
			const b = globalThis.novelive['y']
			const c = window['novelive']
			const d = (window as { novelive?: unknown }).novelive
			const e = import('@novelive/creator/contract')`,
		)
		expect(violations).toHaveLength(7)
		expect(violations.every((v) => v.rule === 'novelive/no-kit-ipc')).toBe(true)

		expect(
			kitIpcViolations(
				kit,
				`import type { Novelive, ProjectDto } from '@novelive/creator/contract'
				import { buttonClasses } from '../Button'
				const own = { novelive: 1 }
				export const view = own.novelive`,
			),
		).toEqual([])
	})

	it('豁免条目接受任意正整数 task，拒绝非整数、非正数与永久规则', () => {
		const file = 'packages/ui/src/shell/X.tsx'
		const rule = 'novelive/kit-import-only'
		const entry = (task: number) => ({
			[file]: { task, rules: { [rule]: 1 } },
		})
		for (const task of [8, 16, 30, 47]) {
			expect(() => checkAllowlist([], entry(task))).not.toThrow()
		}
		for (const task of [0, -3, 1.5, Number.NaN]) {
			expect(() => checkAllowlist([], entry(task))).toThrow(
				'Invalid design guard allowlist entry',
			)
		}
		expect(() =>
			checkAllowlist([], {
				[file]: { task: 8, rules: { 'novelive/no-kit-ipc': 1 } },
			}),
		).toThrow('Invalid design guard allowance')
	})
})

describe('Phase-2 UI Primitives', () => {
	it('Drawer: overlay 模式挂载 portal 并支持 Escape 与遮罩关闭，inline 模式流内渲染', async () => {
		const onClose = vi.fn()
		const overlayView = await mount(
			createElement(Drawer, {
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
			createElement(Drawer, {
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
		expect(aside?.getAttribute('aria-modal')).toBeNull()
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
				progress: 0.4,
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
		// 有真实比例时 fill 挂 --meter-ratio（translateX 位移，禁动画 width），不挂不定态类
		const determinateFill = root?.querySelector('[role="progressbar"]')
			?.firstElementChild as HTMLElement | null
		expect(
			Number(determinateFill?.style.getPropertyValue('--meter-ratio')),
		).toBe(0.4)
		expect(determinateFill?.className ?? '').not.toContain(
			'progress-indeterminate',
		)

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

	it('SessionListItem: 仅 progressActive 时渲染不定态进度条（无谎报百分比）', async () => {
		const view = await mount(
			createElement(SessionListItem, {
				title: '制作中 · 第 2 章',
				progressActive: true,
				testId: 'session-item-running',
			}),
		)

		const bar = view.host.querySelector('[role="progressbar"]')
		expect(bar).toBeTruthy()
		expect(bar?.getAttribute('aria-valuenow')).toBeNull()
		// 不定态是 32% 短段滑动（progress-indeterminate），不再渲染成
		// scaleX(1) 的 100% 实色满条；会话列表场景降为变体色（muted）。
		const fill = bar?.firstElementChild as HTMLElement | null
		expect(fill?.className ?? '').toContain('progress-indeterminate')
		expect(fill?.className ?? '').toContain('progress-indeterminate-muted')
		expect(fill?.style.transform ?? '').not.toContain('scaleX')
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
