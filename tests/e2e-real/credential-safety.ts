import {
	mkdirSync,
	readdirSync,
	realpathSync,
	rmSync,
	statfsSync,
} from 'node:fs'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import type { Locator, TestInfo } from '@playwright/test'

const TMPFS = 0x01021994
const RAMFS = 0x858458f6

export function ramDirectory(path: string): string {
	let existing = path
	for (;;) {
		try {
			if (![TMPFS, RAMFS].includes(statfsSync(existing).type >>> 0))
				throw new Error(
					`实跑工作目录 ${path} 必须位于 tmpfs 或 ramfs；请设置 NL_REAL_RUN_ROOT。`,
				)
			break
		} catch (error) {
			if (
				!(error instanceof Error && 'code' in error && error.code === 'ENOENT')
			)
				throw error
			existing = dirname(existing)
		}
	}
	mkdirSync(path, { recursive: true, mode: 0o700 })
	const canonical = realpathSync(path)
	if (![TMPFS, RAMFS].includes(statfsSync(canonical).type >>> 0))
		throw new Error(`实跑工作目录 ${canonical} 必须位于 tmpfs 或 ramfs。`)
	return canonical
}

function runId() {
	// Configuration loads in both the runner and worker; share their output path.
	let id = process.env.NL_REAL_RUN_ID
	if (!id) {
		id = `${Date.now()}-${process.pid}`
		process.env.NL_REAL_RUN_ID = id
	}
	if (!/^\d+-\d+$/.test(id)) throw new Error('实跑目录标识无效。')
	return id
}

// 崩溃中断的实跑会把明文中转地址留在内存盘残留目录里，启动时清掉超龄残留。
function sweepStaleRuns(root: string) {
	const cutoff = Date.now() - 6 * 60 * 60 * 1000
	for (const entry of readdirSync(root, { withFileTypes: true })) {
		if (!entry.isDirectory()) continue
		const stamp = Number(/^real-(\d+)-\d+$/.exec(entry.name)?.[1])
		if (stamp && stamp < cutoff)
			try {
				rmSync(resolve(root, entry.name), { recursive: true, force: true })
			} catch {
				// 残留清扫失败不阻断本次实跑；本次目录仍在关机即消的内存盘。
			}
	}
}

/** 本次实跑的根目录：HOME、用户数据目录、Playwright 输出与临时文件都放这里。 */
export function realRunDirectory() {
	const root = ramDirectory(
		resolve(process.env.NL_REAL_RUN_ROOT || '/dev/shm/ac-14'),
	)
	sweepStaleRuns(root)
	return ramDirectory(resolve(root, `real-${runId()}`))
}

export function realOutputDirectory() {
	return ramDirectory(resolve(realRunDirectory(), 'playwright'))
}

/**
 * 输入供应商地址或 Key 等密文。
 * playwright-core 服务端 `_fill`/`_type` 会把完整值写进 progress log
 * （`progress2.log(\`  fill("${value2}")\`)`），动作一旦超时或失败，
 * 明文就随错误信息里的 "Call log" 进入终端输出，与 DEBUG 无关；
 * `pressSequentially` 走同一条 `elementHandle.type` 路径。
 * `evaluate` 的 progress log 不含表达式与参数，错误信息也不会回显参数，
 * 因此密文只通过 evaluate 参数进入页面，并用原型 setter 触发 React 受控输入。
 */
export async function enterSecret(
	input: Locator,
	value: string,
	options?: { timeout?: number },
) {
	const lengths = await input.evaluate(
		(element, text) => {
			const field = element as HTMLInputElement | HTMLTextAreaElement
			const proto =
				field instanceof HTMLTextAreaElement
					? HTMLTextAreaElement.prototype
					: HTMLInputElement.prototype
			Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(field, text)
			field.dispatchEvent(new Event('input', { bubbles: true }))
			// 只返回长度，任何错误信息都不会带出密文本身。
			return [field.value.length, text.length] as const
		},
		value,
		options,
	)
	if (lengths[0] !== lengths[1])
		throw new Error(
			`密文输入未生效：输入框长度 ${lengths[0]}，应为 ${lengths[1]}。`,
		)
}

export function inside(parent: string, path: string) {
	const subpath = relative(parent, path)
	return (
		subpath !== '' &&
		subpath !== '..' &&
		!subpath.startsWith('../') &&
		!isAbsolute(subpath)
	)
}

export function assertCredentialSafety(info: TestInfo) {
	for (const name of [
		'DEBUG',
		'DEBUG_FILE',
		'PWDEBUG',
		'PWDEBUGIMPL',
		'npm_config_pwdebug',
		'npm_package_config_pwdebug',
	]) {
		if (process.env[name] !== undefined)
			throw new Error(`拒绝输入供应商凭据：请取消设置 ${name}。`)
	}
	const { trace, video, screenshot } = info.project.use
	for (const [name, option] of Object.entries({ trace, video, screenshot })) {
		if (
			option !== undefined &&
			option !== 'off' &&
			(!option || typeof option !== 'object' || option.mode !== 'off')
		)
			throw new Error(`拒绝输入供应商凭据：Playwright ${name} 必须关闭。`)
	}
	if (
		info.config.reporter.some(
			([name]) => !['dot', 'line', 'list', 'null'].includes(name),
		)
	)
		throw new Error(
			'拒绝输入供应商凭据：只允许 Playwright 终端报告器（dot、line、list、null）。',
		)
	const expected = realOutputDirectory()
	if (info.project.outputDir !== expected)
		throw new Error(
			'拒绝输入供应商凭据：请勿用 --output 覆盖内存中的 Playwright 输出目录。',
		)
	if (!inside(expected, ramDirectory(info.outputDir)))
		throw new Error('拒绝运行：Playwright 输出目录未处于已验证内存目录中。')
}
