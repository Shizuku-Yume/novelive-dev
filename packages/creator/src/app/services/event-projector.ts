import {
	crewToolDisplayLabel,
	type GlobalCrewSummaryEvent,
	type SessionDeltaPayload,
	type UiCard,
} from '../../agent-runtime'
import type {
	CrewSummaryEvent,
	EventEnvelope,
	RoleSummaryDto,
	SessionDeltaEvent,
	StructuredRuntimeErrorDto,
} from '../../contract'
import { ALL_CREW_TOOL_NAMES } from '../../crew'
import {
	CREW_ROLES,
	createDisplayTextResolver,
	type DomainProject,
} from '../../domain'
import { type AlertRequest, deliverAlerts } from '../../domain/alerts'
import { sessionActivity, sessionIdentity } from './session-activity'

/**
 * 共用展示名净化选项：模型生成文本中出现的工具名一律投影为中文展示名，
 * 查不到展示名的内部词退回通用中文表述。实时与持久化 DTO 共用同一净化函数。
 */
export const CREW_TOOL_DISPLAY_OPTIONS = {
	toolNames: ALL_CREW_TOOL_NAMES,
	toolLabel: crewToolDisplayLabel,
} as const

export function stripRawErrorFromCard(card: UiCard): UiCard {
	const sanitizedError: StructuredRuntimeErrorDto | undefined = card.error
		? {
				code: card.error.code,
				title: card.error.title,
				message: card.error.message,
				suggestion: card.error.suggestion,
				actions: [...card.error.actions],
				retryable: card.error.retryable,
			}
		: undefined
	return {
		...(card.cardId !== undefined ? { cardId: card.cardId } : {}),
		kind: card.kind,
		status: card.status,
		title: card.title,
		summary: card.summary,
		...(card.change ? { change: card.change } : {}),
		...(card.fields ? { fields: card.fields } : {}),
		...(card.badges ? { badges: card.badges } : {}),
		...(card.assetIds ? { assetIds: card.assetIds } : {}),
		...(card.actions ? { actions: card.actions } : {}),
		...(sanitizedError ? { error: sanitizedError } : {}),
	}
}

/** 卡片标题/摘要/字段值与内嵌错误文案统一过一遍展示名净化，兜底落库文案里残留的内部标识。 */
export function resolveCardDisplayText(
	card: UiCard,
	resolve: (text: string) => string,
): UiCard {
	return {
		...card,
		title: resolve(card.title),
		summary: resolve(card.summary),
		...(card.fields
			? {
					fields: card.fields.map((field) => ({
						...field,
						value: resolve(field.value),
					})),
				}
			: {}),
		...(card.error
			? {
					error: {
						...card.error,
						title: resolve(card.error.title),
						message: resolve(card.error.message),
						suggestion: resolve(card.error.suggestion),
					},
				}
			: {}),
	}
}

export interface CrewEventProjectorOptions {
	publishEvent: (envelope: EventEnvelope) => void
	getOpenProject: (workId: string) => DomainProject | undefined
}

export interface CrewEventProjector {
	/** 各会话尚未拼完的内部标识尾部；下一个 textDelta 或正文收尾边界到达时再下发。 */
	readonly sessionDeltaTail: Map<string, string>
	publishWorkEvent(workId: string, event: EventEnvelope['event']): void
	publishSummaryEvent(event: GlobalCrewSummaryEvent): void
	publishSessionDeltaEvent(delta: SessionDeltaPayload): void
	publishAlert(workId: string, payload: AlertRequest): void
	clearSessionTail(sessionId: string): void
	clearAllTails(): void
}

export function createCrewEventProjector(
	options: CrewEventProjectorOptions,
): CrewEventProjector {
	const sessionDeltaTail = new Map<string, string>()

	function publishWorkEvent(
		workId: string,
		event: EventEnvelope['event'],
	): void {
		options.publishEvent({
			scope: 'work',
			scopeId: workId,
			seq: 0,
			at: new Date().toISOString(),
			event,
		})
	}

	function publishSummaryEvent(event: GlobalCrewSummaryEvent): void {
		const project = options.getOpenProject(event.workId)
		const resolve = project
			? createDisplayTextResolver(
					project,
					event.workId,
					CREW_TOOL_DISPLAY_OPTIONS,
				)
			: undefined
		const sessions = project?.store.listSessions(event.workId) ?? []
		const roles: RoleSummaryDto[] = CREW_ROLES.map((role) => ({
			...event.roles[role],
			activities:
				project && resolve
					? sessions
							.filter((s) => s.role === role)
							.map((s) => sessionActivity(project, s, resolve))
					: [],
		}))
		const payload: CrewSummaryEvent = {
			type: 'crew.summary',
			payload: {
				workId: event.workId,
				roles,
				updatedAt: event.updatedAt,
			},
		}
		publishWorkEvent(event.workId, payload)
	}

	function publishSessionDeltaEvent(delta: SessionDeltaPayload): void {
		const project = options.getOpenProject(delta.workId)
		const resolveDisplay = project
			? createDisplayTextResolver(
					project,
					delta.workId,
					CREW_TOOL_DISPLAY_OPTIONS,
				)
			: undefined
		const cards = delta.cards?.map((card) => {
			const stripped = stripRawErrorFromCard(card)
			return resolveDisplay
				? resolveCardDisplayText(stripped, resolveDisplay)
				: stripped
		})

		// 内部标识可能被拆到相邻 delta 里（如 source_ + read）。
		// 逐 delta 净化前先拼回上次保留的尾部，再把本轮末尾可能未拼完的
		// 标识前缀留下，待下一个 delta 或正文收尾边界到达后再下发；
		// 卡片穿插不清尾（工具卡可能插在正文流中间）。
		let textDelta = delta.textDelta
		const pendingTail = sessionDeltaTail.get(delta.sessionId) ?? ''
		// 只有产生端显式标记的正文收尾（消息开始/结束、工具调用开始、中止、
		// 出错、回合完成）才能冲刷尾部；entrySeq/status 由合帧而来，可能是
		// 与正文无关的条目序号，不能当作文本边界，否则会把未拼完的标识片段
		// 原样下发。
		const closesTextRun = delta.textEnd === true
		if (textDelta !== undefined || pendingTail.length > 0) {
			const combined = pendingTail + (textDelta ?? '')
			let emit: string
			if (closesTextRun) {
				sessionDeltaTail.delete(delta.sessionId)
				emit = combined
			} else {
				const boundary = combined.search(/[0-9A-Za-z_/-]+$/)
				if (boundary >= 0) {
					emit = combined.slice(0, boundary)
					sessionDeltaTail.set(delta.sessionId, combined.slice(boundary))
				} else {
					emit = combined
					sessionDeltaTail.delete(delta.sessionId)
				}
			}
			const resolved = resolveDisplay ? resolveDisplay(emit) : emit
			textDelta = resolved.length > 0 ? resolved : undefined
		}

		const session = project?.store.getSession(delta.sessionId)
		const identity =
			project && session && resolveDisplay
				? sessionIdentity(project, session, resolveDisplay, delta.entrySeq)
				: undefined
		const payload: SessionDeltaEvent = {
			type: 'session.delta',
			payload: {
				...(identity
					? {
							entryId: identity.entryId,
							origin: identity.origin,
							executorRole: identity.executorRole,
							focus: identity.focus,
							taskId: identity.taskId,
							executionId: identity.executionId,
							effectiveAt: identity.effectiveAt,
						}
					: {}),
				sessionId: delta.sessionId,
				workId: delta.workId,
				role: delta.role,
				...(textDelta !== undefined ? { textDelta } : {}),
				...(delta.thinkingDurationMs !== undefined
					? { thinkingDurationMs: delta.thinkingDurationMs }
					: {}),
				...(cards && cards.length > 0 ? { cards } : {}),
				...(delta.status !== undefined ? { status: delta.status } : {}),
				...(delta.entrySeq !== undefined ? { entrySeq: delta.entrySeq } : {}),
				...(delta.done !== undefined ? { done: delta.done } : {}),
				updatedAt: delta.updatedAt,
			},
		}
		publishWorkEvent(delta.workId, payload)
	}

	function publishAlert(workId: string, payload: AlertRequest): void {
		const project = options.getOpenProject(workId)
		if (!project) throw new Error('发送通知时找不到作品。')
		for (const delivery of deliverAlerts(project, workId, payload))
			publishWorkEvent(workId, { type: 'crew.alert', payload: delivery })
	}

	return {
		sessionDeltaTail,
		publishWorkEvent,
		publishSummaryEvent,
		publishSessionDeltaEvent,
		publishAlert,
		clearSessionTail(sessionId: string): void {
			sessionDeltaTail.delete(sessionId)
		},
		clearAllTails(): void {
			sessionDeltaTail.clear()
		},
	}
}
