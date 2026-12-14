import {
	unknown as anyValue,
	arr,
	bool,
	compile,
	int,
	lit,
	nullable,
	obj,
	oneOf,
	type Static,
	str,
	union,
} from '@earendil-works/pi-schema'
import {
	crewErrorCodes,
	importErrorCodes,
	internalErrorDetail,
	isStructuredCrewSourceError,
	stateErrorCodes,
	toCrewCommandError,
} from './errors'
import { eventUnionSchema } from './events'
import { projectErrorCodes } from './project'

// 传输层分片：事件信封、命令错误、IPC 帧与宿主/窗口状态接口。
const generation = int({ minimum: 1 })
const scope = oneOf(['app', 'work'])
const requestId = int({ minimum: 1 })
const appSnapshot = obj({ ready: bool(), generation })
const envelope = obj({
	seq: int({ minimum: 1 }),
	scope,
	scopeId: str(),
	at: str(),
	event: eventUnionSchema,
})
export const commandErrorSchema = obj({
	// 命令错误的机器码：通用命令码之外，导入／工程错误码与状态门禁码
	// （invalid_state / visual_style_not_final / visual_busy）也能原样穿过
	// IPC 边界，UI 按码本地化或取门槛错误自带的可操作中文文案
	// （全部派生自导出列表，禁止重复字面量）。
	code: oneOf([
		'auth',
		'not_found',
		'unsupported',
		'network',
		'moderation',
		'invalid_config',
		'vision_unsupported',
		'context_limit',
		'reasoning_limit',
		'stale_revision',
		'unpublished',
		'cancelled',
		'validation',
		'creator_down',
		'creator_slow',
		'internal',
		...importErrorCodes,
		...projectErrorCodes,
		...stateErrorCodes,
		...crewErrorCodes,
	]),
	message: str(),
})

export const eventsListCommand = {
	input: obj({ scope, scopeId: str(), afterSeq: int({ minimum: 0 }) }),
	output: obj({
		events: arr(envelope),
		gap: bool(),
		snapshot: nullable(appSnapshot),
	}),
}

export type CommandError = Static<typeof commandErrorSchema>
export type EventEnvelope = Static<typeof envelope>

const clientSchema = union([
	obj({
		type: lit('call'),
		generation,
		requestId,
		command: str(),
		payload: anyValue(),
	}),
	obj({ type: lit('cancel'), generation, requestId }),
])

const creatorSchema = union([
	obj({ type: lit('result'), generation, requestId, result: anyValue() }),
	obj({ type: lit('error'), generation, requestId, error: commandErrorSchema }),
	obj({ type: lit('event'), generation, envelope }),
])

export const clientFrame = compile(clientSchema)
export const creatorFrame = compile(creatorSchema)
export const commandError = compile(commandErrorSchema)
export function creatorCommandError(error: unknown): CommandError {
	if (isStructuredCrewSourceError(error)) {
		return toCrewCommandError(error)
	}
	const failure =
		error instanceof Error && 'code' in error
			? { code: error.code, message: error.message }
			: error
	if (commandError.check(failure)) return failure
	// The wire shape has no detail slot, so the original failure rides the
	// message field after the localized prefix — but only after localized
	// mapping: filesystem errors become a Chinese cause plus the path,
	// other failures keep only already-Chinese detail. Raw errno codes,
	// syscall names and English messages never reach the UI.
	const detail = internalErrorDetail(error)
	return {
		code: 'internal',
		message: detail ? `创作端命令失败：${detail}` : '创作端命令失败',
	}
}
export type ClientFrame = Static<typeof clientSchema>
export type CreatorFrame = Static<typeof creatorSchema>

export interface HostState {
	creator: 'starting' | 'ready' | 'down' | 'failed'
	generation: number
	breakerOpen: boolean
	logDir: string
	homeDir: string
}

export interface WindowState {
	maximized: boolean
	fullscreen: boolean
}

export type CloseAction = 'ask' | 'tray' | 'quit'

export interface NoveliveEvents {
	'creator.ready': { generation: number }
	'creator.down': { generation: number }
	/**
	 * 创作端进程活着但对心跳/读取没有响应（卡住未死）：主进程看门狗
	 * 或快读命令的软超时都可能触发；界面据此给出重启入口。
	 */
	'creator.slow': { generation: number }
	event: EventEnvelope
	'package.open': undefined
	/**
	 * 宿主请求界面转去某个位置（系统通知点击、作品包打开）。导航与否
	 * 由界面决定——正在播放/编辑时先给可点击的提示，绝不硬改写 hash
	 * 把用户从当前页面拽走。
	 */
	'shell.navigate': { path: string }
	/** 点击关闭窗口且偏好为「每次询问」时，通知界面弹出关闭确认框。 */
	'window.closePrompt': undefined
	/** 关闭窗口偏好变更时同步给设置页。 */
	'window.closeActionChanged': CloseAction
}
