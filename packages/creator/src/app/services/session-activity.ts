import { looksLikeScriptText } from '../../agent-runtime'
import type { SessionEntryDto, SessionSummaryDto } from '../../contract'
import type {
	DomainProject,
	MessageFocus,
	SessionRecord,
} from '../../domain/project'
import {
	isChildSession,
	readAnchorRedirect,
	sessionExecution,
} from '../../domain/sessions'

export function sanitizeFocus(
	focus: MessageFocus | null,
): SessionEntryDto['focus'] {
	if (!focus) return null
	return {
		...(focus.objectRevision !== undefined
			? { objectRevision: focus.objectRevision }
			: {}),
		...(focus.contentRef ? { contentRef: focus.contentRef } : {}),
		...(focus.decisionRef ? { decisionRef: focus.decisionRef } : {}),
		kind: focus.kind,
		id: focus.id,
		...(focus.label !== undefined ? { label: focus.label } : {}),
		...(focus.chapterId !== undefined ? { chapterId: focus.chapterId } : {}),
		...(focus.sceneId !== undefined ? { sceneId: focus.sceneId } : {}),
		...(focus.sentenceId !== undefined ? { sentenceId: focus.sentenceId } : {}),
		...(focus.assetId !== undefined ? { assetId: focus.assetId } : {}),
		...(focus.field !== undefined ? { field: focus.field } : {}),
	}
}

export function sessionIdentity(
	project: DomainProject,
	session: SessionRecord,
	resolve: (value: string) => string,
	seq?: number,
) {
	const entry = project.store.sessions.getEntry(session.sessionId, seq)
	const execution = sessionExecution(project, session.sessionId)
	const focus = sanitizeFocus(entry?.focus ?? null)
	if (focus?.label) focus.label = resolve(focus.label)
	// 交接行属于发起它的执行。重试会话尾轮时，必须与本会话的中断记录配对。
	const ownExecution =
		(seq === undefined && execution?.status === 'interrupted') ||
		(execution?.status === 'running' &&
			!entry?.executionId &&
			entry?.kind !== 'sync')
	return {
		origin: entry?.origin ?? session.origin,
		executorRole: entry?.executorRole ?? session.role,
		focus,
		taskId: ownExecution ? execution.taskId : entry?.taskId,
		executionId: ownExecution ? execution.executionId : entry?.executionId,
		effectiveAt: entry?.effectiveAt,
		entryId: entry?.entryId,
		tailEntryId: execution?.tailEntryId ?? undefined,
	}
}

export function sessionActivity(
	project: DomainProject,
	session: SessionRecord,
	resolve: (value: string) => string,
): SessionSummaryDto {
	const { entryId, ...identity } = sessionIdentity(project, session, resolve)
	const redirect = readAnchorRedirect(
		project,
		session.workId,
		session.anchorKind,
		session.anchorId,
	)
	const resolved = session.lastPreview
		? resolve(session.lastPreview)
		: undefined
	const preview =
		resolved && looksLikeScriptText(resolved)
			? '剧本草稿已提交，等待校验与落盘。'
			: resolved
	return {
		sessionId: session.sessionId,
		workId: session.workId,
		role: session.role,
		anchorKind: session.anchorKind,
		anchorId: session.anchorId,
		scopeRefs: session.scopeRefs,
		linkedSessionId: session.linkedSessionId,
		title: resolve(session.title),
		...(isChildSession(session.sessionId)
			? { delegation: { summary: resolve(session.title) } }
			: {}),
		status: session.status,
		steered: session.steered,
		lastEntryId: entryId,
		...(redirect ? { redirect } : {}),
		...(session.status === 'running' ? { currentAction: '处理中' } : {}),
		...(session.status === 'done' && preview ? { lastResult: preview } : {}),
		createdAt: session.createdAt,
		updatedAt: session.updatedAt,
		...identity,
	}
}
