import { readdirSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { ALL_CREW_TOOL_NAMES } from '../../packages/creator/src/crew/tools'

const TOOL_NAMES = new RegExp(
	`\\b(?:${ALL_CREW_TOOL_NAMES.join('|')})\\b`,
	'giu',
)
const PATTERNS = [
	[
		'JSON',
		/"(?:[^"\\\r\n]|\\.)*"\s*:|\{\s*[\w-]+\s*:|\{\s*\}|(?<=^|\n)\s*\[\s*(?:\]|["{]|\d+\s*(?:,|\]))/gu,
	],
	[
		'英文段落',
		/\b[A-Za-z]{2,}(?:['’-][A-Za-z]+)?(?:(?:[\s,;:.!?]+)[A-Za-z]+(?:['’-][A-Za-z]+)?){4,}[.!?]?/gu,
	],
	['工具名', TOOL_NAMES],
	[
		'内部 ID',
		/\b(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|(?:ch|p|vol|sc)\d{4,})\b/giu,
	],
	[
		'内部错误码',
		/\b(?:ENOENT|ECONNREFUSED|SQLITE_\w+|TypeError|SyntaxError|tool_loop_stall|model_stream_idle|model_repetition_stall|context_overflow|auth_failed|insufficient_balance|content_policy|model_unsupported|network_error|invalid_config|invalid_state|missing_model|missing_key)\b/gu,
	],
] as const

export function secretValues() {
	const key = process.env.NL_IMAGE_API_KEY?.trim() ?? ''
	const origin = process.env.NL_IMAGE_BASE_URL?.trim().replace(/\/+$/, '') ?? ''
	const baseUrl = origin.endsWith('/v1') ? origin : `${origin}/v1`
	const values = [key, origin]
	if (origin) {
		values.push(baseUrl)
		if (URL.canParse(origin)) {
			const url = new URL(origin)
			values.push(url.host, url.hostname)
		}
	}
	const literals = [
		...new Set(
			values
				.filter(Boolean)
				.flatMap((value) => [
					value,
					encodeURIComponent(value),
					JSON.stringify(value).slice(1, -1),
				]),
		),
	].sort((a, b) => b.length - a.length)
	return {
		key,
		baseUrl,
		origin,
		literals,
		redact(text: string) {
			return literals.reduce(
				(value, literal) => value.replaceAll(literal, '〔已遮挡〕'),
				text,
			)
		},
	}
}

export function failureMessage(error: unknown) {
	return error instanceof Error ? error.message : String(error)
}

export async function timelineEntries(page: Page) {
	const rows = await page
		.locator(
			'[data-testid="crew-timeline"] > div:is([class*="assistantRow"], [class*="userRow"], [class*="syncRow"], [class*="divider"]):visible',
		)
		.allInnerTexts()
	return rows.map((text) => text.trim()).filter(Boolean)
}

export class RealEvidence {
	action = '初始化'
	reached = '尚未到达'
	latest = ''
	readonly steps: string[] = []
	readonly errors: string[] = []
	readonly probe: string[] = []
	readonly leaks = new Map<string, string>()
	readonly secrets = secretValues()

	constructor(readonly directory: string) {}

	async observe(page: Page) {
		// 只取渲染文字，排除折叠的思考内容、模板和脚本。
		const [rows, body, inputs] = await Promise.all([
			timelineEntries(page),
			page.locator('body').allInnerTexts(),
			page
				.locator('input:not([type="password"]):visible, textarea:visible')
				.evaluateAll((fields) =>
					fields.map((field) => {
						const { value, placeholder } = field as
							| HTMLInputElement
							| HTMLTextAreaElement
						return value || placeholder
					}),
				),
		])
		const latest = rows.at(-1)
		if (latest) this.latest = this.secrets.redact(latest)
		const clean = this.secrets.redact([...body, ...inputs].join('\n'))
		for (const [kind, pattern] of PATTERNS) {
			for (const match of clean.matchAll(pattern)) {
				const fragment = match[0].replace(/\s+/g, ' ').trim()
				const key = `${kind} ${fragment}`
				if (!this.leaks.has(key)) this.leaks.set(key, `${this.action} · ${key}`)
			}
		}
	}

	async screenshot(page: Page, name: string) {
		const path = join(this.directory, `${name}.png`)
		const mask = [
			page.locator(
				'input[type="password"], input[aria-label="API Key"], input[placeholder="https://…/v1"]',
			),
		]
		// 错误提示也可能回显地址或 Key。截图遮挡包含敏感值的文本，而不只是表单。
		for (const literal of this.secrets.literals) {
			mask.push(
				page.getByText(literal),
				page.locator(
					`[title*=${JSON.stringify(literal)}], [value*=${JSON.stringify(literal)}]`,
				),
			)
		}
		await page.screenshot({ path, mask, animations: 'disabled', timeout: 5000 })
		return path
	}

	async report(
		profile: string | undefined,
		processLog: string,
		failure: string,
	) {
		let creatorLog = '应用未生成独立 creator.log。'
		if (profile) {
			try {
				const file = await readFile(
					join(profile, 'logs', 'creator.log'),
					'utf8',
				)
				const lines = this.secrets.redact(file).trim().split('\n')
				creatorLog = file.trim()
					? [
							`共 ${lines.length} 行，末尾 25 行如下。`,
							...lines.slice(-25),
						].join('\n')
					: 'creator.log 为空。'
			} catch (error) {
				if (
					!(
						error instanceof Error &&
						'code' in error &&
						error.code === 'ENOENT'
					)
				) {
					creatorLog = `无法读取 creator.log：${failureMessage(error)}`
				}
			}
		}
		const summary = this.secrets
			.redact(processLog)
			.trim()
			.split('\n')
			.slice(-25)
			.join('\n')
		const list = (entries: Iterable<string>) =>
			[...entries]
				.map((entry) => `- ${entry.replaceAll('\n', '\n  ')}`)
				.join('\n') || '无。'
		const content = [
			'# 真实模型短篇实跑',
			`到达阶段：${this.reached}\n\n最后动作：${this.action}\n\n最后会话条目：${this.latest || '没有可见会话'}\n\n${failure ? `失败原因：${failure}` : '已走到本次指定阶段。'}`,
			`## 步骤与截图\n\n${list(this.steps)}`,
			`## 可见文本泄漏\n\n${list(this.leaks.values())}`,
			`## 渲染端控制台与页面错误\n\n${list(this.errors)}`,
			`## 创作端日志摘要\n\n${creatorLog}\n\nElectron 进程输出末尾（含共享的子进程标准流，若有）：\n\n${summary || '无输出。'}`,
			`## 停止探针\n\n${this.probe.length ? list(this.probe) : '未启用。'}`,
		].join('\n\n')
		await writeFile(
			join(this.directory, 'report.md'),
			`${this.secrets.redact(content)}\n`,
		)
	}
}

export function projectDatabase(root: string): string | undefined {
	for (const entry of readdirSync(root, {
		withFileTypes: true,
		recursive: true,
	})) {
		if (entry.isFile() && entry.name === 'project.db')
			return join(entry.parentPath, entry.name)
	}
	return undefined
}
