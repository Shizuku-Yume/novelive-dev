import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
	type CrewCommandHandlers,
	createCrewAppRuntime,
} from '../../packages/creator/src/app'
import type { EventEnvelope } from '../../packages/creator/src/contract'
import type { CrewConfigLike } from '../../packages/creator/src/crew'
import { ALL_CREW_TOOL_NAMES } from '../../packages/creator/src/crew/tools'
import type { DomainProject } from '../../packages/creator/src/domain'
import { bootstrapCrewProject } from '../../packages/creator/src/import/bootstrap'

const SAMPLE_TXT = `第一章 雨夜初遇

夜色沉沉，细雨敲打着旧校舍的玻璃窗。

第二章 天台告别

清晨的风吹过天台，两个人影倚着栏杆。

第三章 归途

夕阳把回家的路染成了橘色。
`

function makeReadyCrewConfig(): CrewConfigLike {
	return {
		providers: [
			{
				id: 'p-main',
				name: 'Main Relay',
				baseUrl: 'https://relay.invalid/v1',
				format: 'openai-completions',
				compat: 'openai',
				models: [
					{ id: 'text-main', name: 'Text Main', kind: 'text', vision: true },
					{ id: 'img-gen', name: 'Image Gen', kind: 'image' },
				],
			},
		],
		assignments: {
			main: { providerId: 'p-main', modelId: 'text-main' },
			image: { providerId: 'p-main', modelId: 'img-gen' },
		},
	}
}

const FIXED_WORK_ID = '11111111-2222-4333-8444-555555555555'

/**
 * 界面可见文案里绝对不允许出现的内容：工具名、内部编号、UUID、
 * 资产键、英文参数名与成句英文。
 */
const FORBIDDEN_RES: ReadonlyArray<{ label: string; re: RegExp }> = [
	{ label: '章节编号', re: /\bch\d{3,}\b/u },
	{ label: '段落编号', re: /\bp\d{3,}\b/u },
	{ label: '场景编号', re: /\bsc\d{3,}\b/u },
	{ label: '卷编号', re: /\bvol-?\d+\b/u },
	{
		label: 'UUID',
		re: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/iu,
	},
	{
		label: '内部字段名',
		re: /\b(?:chapterId|assetId|versionId|workId|sessionId|entryId|proposalId|stepId|targetId|actionKind|scopeId|sceneId|lineId|paragraphId|illustrationId|entry\.id)\b/u,
	},
	{
		label: '英文成句',
		re: /\b[A-Za-z]{3,}(?:\s+[A-Za-z']{2,}){3,}\b/u,
	},
	{ label: '错误码', re: /\b(?:ENOENT|EACCES|EPERM|SQLITE_\w+|TypeError)\b/u },
	{ label: '资产键', re: /\b[a-z][a-z0-9_-]*(?:\/[a-z0-9_-]+)+\b/u },
]

const TOOL_NAME_RES = ALL_CREW_TOOL_NAMES.map((name) => ({
	label: `工具名 ${name}`,
	re: new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'u'),
}))

type Jsonish =
	| string
	| number
	| boolean
	| null
	| undefined
	| Jsonish[]
	| { [key: string]: Jsonish }

/**
 * 机器句柄白名单：这些字段的值是前端做导航定位与动作回传的不透明标识
 * （锚点/焦点 id、提案与条目 id、画布项句柄、卡片动作 payload、工具调用
 * 句柄、文件与传输地址、枚举类机器词），不参与渲染。白名单以外的所有
 * 字符串都按创作者可见文案扫描。
 */
const MACHINE_HANDLE_KEYS: Record<string, true> = {
	// 导航/定位句柄：id 类字段
	entryId: true,
	sessionId: true,
	linkedSessionId: true,
	activeSessionId: true,
	sourceSessionId: true,
	proposalId: true,
	workId: true,
	activeWorkId: true,
	volumeId: true,
	anchorId: true,
	chapterId: true,
	scopeChapterId: true,
	targetId: true,
	itemId: true,
	assetId: true,
	cardId: true,
	versionId: true,
	sceneId: true,
	sentenceId: true,
	ruleId: true,
	stepId: true,
	id: true,
	field: true,
	// 动作回传与工具调用句柄
	actionKind: true,
	actionType: true,
	payload: true,
	assetIds: true,
	toolName: true,
	toolCallId: true,
	// 文件与传输地址
	relativePath: true,
	url: true,
	attachmentUrl: true,
	cachePath: true,
	mimeType: true,
	// 枚举/机器词（单 token，界面另行映射为中文）
	kind: true,
	status: true,
	state: true,
	slotState: true,
	role: true,
	actor: true,
	origin: true,
	tier: true,
	anchorKind: true,
	targetKind: true,
	messageRole: true,
	syncKind: true,
	gate: true,
	preset: true,
	batchingMode: true,
	sourceScope: true,
	format: true,
	type: true,
}

interface ScannedString {
	key: string
	value: string
}

/** 递归收集 DTO 里所有字符串值及其所在字段名（数组元素取父字段名）。 */
function collectStrings(
	node: Jsonish,
	key = '',
	out: ScannedString[] = [],
): ScannedString[] {
	if (typeof node === 'string') {
		out.push({ key, value: node })
		return out
	}
	if (Array.isArray(node)) {
		for (const item of node) collectStrings(item, key, out)
		return out
	}
	if (node !== null && typeof node === 'object') {
		for (const [k, v] of Object.entries(node)) {
			collectStrings(v, k, out)
		}
	}
	return out
}

describe('agent-crew 零外泄合约：会话/卡片/提案 DTO 只含创作者可读中文', () => {
	let scratchDir = ''
	let project: DomainProject | undefined

	beforeEach(async () => {
		vi.stubEnv('NL_REPLAY', '')
		scratchDir = await mkdtemp(join(tmpdir(), 'ac21-noleak-'))
	})

	afterEach(async () => {
		project?.close()
		project = undefined
		vi.unstubAllEnvs()
		vi.unstubAllGlobals()
		if (scratchDir) {
			await rm(scratchDir, { recursive: true, force: true })
		}
	})

	it('脚本化中文模型输出下：会话/概览/画布/提案/卡片 DTO 除机器句柄字段外零外泄', async () => {
		const sourcePath = join(scratchDir, 'story.txt')
		await writeFile(sourcePath, SAMPLE_TXT, 'utf8')
		const res = await bootstrapCrewProject({
			sourcePath,
			folder: join(scratchDir, 'projects'),
			projectDirName: 'story',
			title: '测试作品',
			workId: FIXED_WORK_ID,
			preset: 'default',
			config: makeReadyCrewConfig(),
		})
		if (!res.ok) throw new Error(res.userMessage)
		project = res.project
		const projectDir = res.projectRoot

		const chapter = project.store.listChapters(FIXED_WORK_ID)[0]
		expect(chapter).toBeTruthy()
		const chapterId = chapter.chapterId // ch0001

		project.store.upsertAsset({
			workId: FIXED_WORK_ID,
			assetId: 'traveler/coat/calm',
			kind: 'expression',
			scopeLevel: 'work',
			scopeId: FIXED_WORK_ID,
			filePath: 'assets/traveler_coat_calm.webp',
		})

		project.store.upsertAsset({
			workId: FIXED_WORK_ID,
			assetId: 'heroine/look',
			kind: 'character',
			scopeLevel: 'work',
			scopeId: FIXED_WORK_ID,
			filePath: 'assets/heroine_look.webp',
		})

		const session = project.store.createSession({
			workId: FIXED_WORK_ID,
			role: 'writer',
			anchorKind: 'chapter',
			anchorId: chapterId,
			title: `编剧 · 第 ${chapter.seq} 章「${chapter.title}」`,
			origin: 'pipeline',
		})

		const instructionText =
			'调用 source_read 与 script_read_chapter 读取 ch0001 的 p0001 ~ p0009，' +
			'对照原文后用 script_write 落盘；asset traveler/coat/calm 已就绪。'
		project.store.appendSessionEntry({
			sessionId: session.sessionId,
			kind: 'message',
			actor: 'user',
			focus: null,
			content: {
				format: 'pi-message-v1',
				displaySummary: `编剧撰写第 ${chapter.seq} 章「${chapter.title}」剧本。`,
				message: {
					role: 'user',
					content: [{ type: 'text', text: instructionText }],
					timestamp: Date.now(),
				},
			},
		})

		project.store.appendSessionEntry({
			sessionId: session.sessionId,
			kind: 'message',
			actor: 'writer',
			focus: {
				kind: 'chapter',
				id: chapterId,
				chapterId,
				label: `聚焦 ${chapterId}`,
			},
			content: {
				format: 'pi-message-v1',
				thinkingDurationMs: 1234,
				message: {
					role: 'assistant',
					content: [
						{ type: 'thinking', thinking: 'secret plan leaked here' },
						{
							type: 'text',
							text: `已读取 ${chapterId} 与段落 p0001，资产 traveler/coat/calm 待绘制。`,
						},
					],
					timestamp: Date.now(),
				},
			},
		})

		project.store.appendSessionEntry({
			sessionId: session.sessionId,
			kind: 'tool',
			actor: 'writer',
			focus: null,
			content: {
				format: 'pi-message-v1',
				message: {
					role: 'toolResult',
					toolCallId: 'call-0001',
					toolName: 'script_read_chapter',
					content: [
						{
							type: 'text',
							text: `工具原文输出：${chapterId} p0001 ~ p0009 traveler/coat/calm`,
						},
					],
					isError: false,
					timestamp: Date.now(),
				},
			},
		})

		project.store.appendSessionEntry({
			sessionId: session.sessionId,
			kind: 'card',
			actor: 'writer',
			focus: null,
			content: {
				card: {
					kind: 'tool_result',
					status: 'success',
					title: `读取章节（${chapterId}）`,
					summary: `共 9 段（p0001 ~ p0009），关联 traveler/coat/calm`,
					fields: [
						{ label: '章节', value: chapterId },
						{ label: '返回段数', value: 'p0001 ~ p0009' },
						{ label: '资产', value: 'traveler/coat/calm' },
					],
					assetIds: ['traveler/coat/calm'],
					actions: [
						{
							id: 'confirm',
							label: '确认',
							kind: 'primary',
							actionType: 'approve_proposal',
							payload: {
								proposalId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
							},
						},
					],
				},
			},
		})

		project.store.appendSessionEntry({
			sessionId: session.sessionId,
			kind: 'sync',
			actor: 'writer',
			focus: null,
			content: {
				kind: 'sync',
				title: `章节 ${chapterId} 更新`,
				summary: `章节 ${chapterId} 剧本已同步至下游`,
			},
		})

		project.store.appendSessionEntry({
			sessionId: session.sessionId,
			kind: 'compaction',
			actor: 'system',
			focus: null,
			content: {
				format: 'compaction-v1',
				summary: [
					`- 用户：请对照 ${chapterId} 与 traveler/coat/calm 续写`,
					'- 助手：已读取章节 | 调用工具：读取章节剧本',
					'- 工具结果（读取章节剧本）：成功',
				].join('\n'),
				compactedUpToSeq: 2,
				droppedCount: 5,
			},
		})

		project.store.createProposal({
			workId: FIXED_WORK_ID,
			sessionId: session.sessionId,
			actionKind: 'edit_scene:replace_lines',
			tier: 'confirm',
			targetKind: 'chapter',
			targetId: chapterId,
			targetRevision: 1,
			summary: { summary: `请确认对 ${chapterId} 的场景精修。` },
		})

		const runtime = createCrewAppRuntime({
			cacheDir: join(scratchDir, 'cache'),
			resolveProjectDir: async (id) =>
				id === FIXED_WORK_ID ? projectDir : null,
			publishEvent: (_envelope: EventEnvelope) => {},
		})
		const handlers: CrewCommandHandlers = runtime.getHandlers()
		const call = async <K extends keyof CrewCommandHandlers>(
			name: K,
			input: Parameters<CrewCommandHandlers[K]>[0],
		): Promise<Awaited<ReturnType<CrewCommandHandlers[K]>>> =>
			(await handlers[name](
				input as never,
				new AbortController().signal,
			)) as never

		const overview = await call('crew.overview', { workId: FIXED_WORK_ID })
		const sessionList = await call('session.list', { workId: FIXED_WORK_ID })
		const sessionGet = await call('session.get', {
			workId: FIXED_WORK_ID,
			sessionId: session.sessionId,
		})

		const canvasOutline = await call('canvas.get', {
			workId: FIXED_WORK_ID,
			kind: 'outline',
		})
		const canvasIllustrations = await call('canvas.get', {
			workId: FIXED_WORK_ID,
			kind: 'illustrations',
		})
		const canvasBible = await call('canvas.get', {
			workId: FIXED_WORK_ID,
			kind: 'bible',
		})
		const canvasVisualFinalize = await call('canvas.get', {
			workId: FIXED_WORK_ID,
			kind: 'visual_finalize',
		})

		// 派发条目：界面只见摘要，指令原文（含工具名与编号）不下发
		const dispatchEntry = sessionGet.entries.find(
			(entry) => entry.displaySummary !== undefined,
		)
		expect(dispatchEntry).toBeTruthy()
		expect(dispatchEntry?.text).toBe(dispatchEntry?.displaySummary)
		expect(dispatchEntry?.text).not.toContain('source_read')
		expect(dispatchEntry?.text).not.toContain(chapterId)

		// 模型推理：DTO 只带耗时，不带原文
		const assistantEntry = sessionGet.entries.find(
			(entry) => entry.thinkingDurationMs !== undefined,
		)
		expect(assistantEntry).toBeTruthy()
		expect(assistantEntry && 'thinking' in assistantEntry).toBe(false)
		expect(JSON.stringify(assistantEntry)).not.toContain('secret plan')

		// 兜底净化：写入端漏掉的编号在 DTO 出口被替换为展示名
		const resolvedEntry = sessionGet.entries.find((entry) =>
			entry.text?.includes('已读取'),
		)
		expect(resolvedEntry?.text).toContain(`第 ${chapter.seq} 章`)
		expect(resolvedEntry?.text).not.toContain(chapterId)
		expect(resolvedEntry?.text).not.toContain('p0001')

		const cardEntry = sessionGet.entries.find((entry) => entry.card)
		expect(cardEntry?.card?.title).toContain(`第 ${chapter.seq} 章`)
		const fieldValues = (cardEntry?.card?.fields ?? []).map((f) => f.value)
		expect(fieldValues.some((v) => v.includes(chapterId))).toBe(false)
		expect(fieldValues.some((v) => v.includes('p0001'))).toBe(false)
		expect(fieldValues.some((v) => v.includes('traveler/coat/calm'))).toBe(
			false,
		)

		const syncEntry = sessionGet.entries.find((entry) => entry.syncSummary)
		expect(syncEntry?.syncSummary).not.toContain(chapterId)

		// 压缩摘要：内部编号/资产键已投影为展示名，工具只留中文名
		const compactionEntry = sessionGet.entries.find(
			(entry) => entry.compactionSummary !== undefined,
		)
		expect(compactionEntry).toBeTruthy()
		expect(compactionEntry?.compactionSummary).toContain(`第 ${chapter.seq} 章`)
		expect(compactionEntry?.compactionSummary).not.toContain(chapterId)
		expect(compactionEntry?.compactionSummary).not.toContain('traveler/coat')
		expect(compactionEntry?.compactionSummary).not.toContain(
			'script_read_chapter',
		)
		expect(compactionEntry?.compactionSummary).toContain('读取章节剧本')

		// 工具条目：结果原文不下发，工具名/调用号仅作机器句柄字段
		const toolEntry = sessionGet.entries.find((entry) => entry.kind === 'tool')
		expect(toolEntry).toBeTruthy()
		expect(toolEntry?.text).toBeUndefined()

		// 提案标题回退为中文动作名而非 actionKind
		expect(sessionGet.proposals.length).toBeGreaterThan(0)
		expect(sessionGet.proposals[0]?.title).toBe('场景精修')
		expect(sessionGet.proposals[0]?.summary).toContain(`第 ${chapter.seq} 章`)

		// 全量 DTO 扫描：除机器句柄白名单字段外，所有字符串零泄漏
		const allStrings = [
			overview,
			sessionList,
			sessionGet,
			canvasOutline,
			canvasIllustrations,
			canvasBible,
			canvasVisualFinalize,
		].flatMap((dto) => collectStrings(dto as unknown as Jsonish))
		const scanned = allStrings.filter(({ key }) => !MACHINE_HANDLE_KEYS[key])
		expect(scanned.length).toBeGreaterThan(0)
		const leaks: string[] = []
		for (const { key, value } of scanned) {
			for (const { label, re } of [...FORBIDDEN_RES, ...TOOL_NAME_RES]) {
				if (re.test(value)) {
					leaks.push(`${label} @${key} -> ${JSON.stringify(value)}`)
				}
			}
		}
		expect(leaks).toEqual([])
	})
})
