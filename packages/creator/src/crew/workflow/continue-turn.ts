import { isDeepStrictEqual } from 'node:util'
import type { AgentMessage } from '@earendil-works/pi-agent-core'
import { loadSessionMessages } from '../../agent-runtime'
import { currentProductionExecutionId } from '../../domain/execution'
import type { StepRunRoleTurnInput } from './steps/types'

function userText(message?: AgentMessage) {
	if (message?.role !== 'user') return
	return typeof message.content === 'string'
		? message.content
		: message.content
				.filter((part) => part.type === 'text')
				.map((part) => part.text)
				.join('')
}

/** Follow actual production ancestry, including old role turns created without a resume link. */
export async function continuationFor(
	input: StepRunRoleTurnInput,
	recoveryKey: string,
) {
	const { project, workId, session, chapterId, prompt } = input
	const productionId = currentProductionExecutionId(project, workId)
	if (
		!productionId ||
		session.role === 'painter' ||
		session.role === 'art_supervisor'
	)
		return
	const revision = chapterId
		? project.store.getChapter(workId, chapterId)?.revision
		: undefined
	const candidates = project.database
		.prepare(`WITH RECURSIVE lineage(id) AS (
			SELECT resumes_execution_id FROM task_execution WHERE execution_id=? AND work_id=?
			UNION ALL SELECT e.resumes_execution_id FROM task_execution e JOIN lineage l ON e.execution_id=l.id
			WHERE e.work_id=?
		)
		SELECT e.execution_id id,e.status,e.input_ref ref,
			EXISTS (SELECT 1 FROM model_request r WHERE r.execution_id=e.execution_id
				AND r.target_id=e.session_id AND r.retry_approved_at IS NOT NULL) approved
		FROM task_execution e JOIN lineage l ON l.id=json_extract(e.input_ref,'$.productionExecutionId')
		WHERE e.work_id=? AND e.session_id=? AND e.task_kind IS NULL AND (e.status='interrupted' OR (e.status='superseded' AND json_extract(e.input_ref,'$.workflowRecoveryKey') IS NULL))
		AND json_extract(e.input_ref,'$.chapterId') IS ?
		AND json_extract(e.input_ref,'$.inputChapterRevision') IS ?
		AND NOT EXISTS (SELECT 1 FROM model_request r WHERE r.execution_id=e.execution_id
			AND r.state IN ('unknown','accepted','requested') AND r.retry_approved_at IS NULL)
		ORDER BY e.rowid DESC`)
		.all(
			productionId,
			workId,
			workId,
			workId,
			session.sessionId,
			chapterId ?? null,
			revision ?? null,
		)
	if (!candidates.length) return
	const text = typeof prompt === 'string' ? prompt : prompt.text
	const sessionEntries = project.store.listSessionEntries(session.sessionId)
	const inputOf = (raw: unknown) => {
		const {
			productionExecutionId: _production,
			workflowRecoveryKey,
			...refs
		} = JSON.parse(String(raw))
		return { key: workflowRecoveryKey, refs }
	}
	const matches: {
		executionId: string
		scope: Set<string>
		initialSeq: number
		replaced: boolean
	}[] = []
	let identity: ReturnType<typeof inputOf> | undefined
	for (const row of candidates) {
		if (matches.some(({ scope }) => scope.has(String(row.id)))) continue
		// A detached historical turn is evidence only after an explicit retry of that turn.
		if (!matches.length && row.status !== 'interrupted') continue
		if (matches.length && !row.approved) continue
		const candidate = inputOf(row.ref)
		if (candidate.key && candidate.key !== recoveryKey) break
		if (identity && !isDeepStrictEqual(candidate.refs, identity.refs)) continue
		const scope = new Set(
			project.database
				.prepare(`WITH RECURSIVE turns(id) AS (
			SELECT ? UNION ALL SELECT e.resumes_execution_id FROM task_execution e
			JOIN turns t ON t.id=e.execution_id WHERE e.work_id=? AND e.session_id=?
		) SELECT id FROM turns WHERE id IS NOT NULL`)
				.all(row.id, workId, session.sessionId)
				.map((r) => String(r.id)),
		)
		const history = sessionEntries.filter(
			(e) => e.executionId && scope.has(e.executionId),
		)
		const initial = history.find(
			(entry) => entry.kind === 'message' && entry.actor === 'user',
		)
		if (!initial) continue
		const [first] = await loadSessionMessages(project, [initial])
		if (userText(first) !== text) {
			if (!matches.length) return
			continue
		}
		identity ??= candidate
		matches.push({
			executionId: String(row.id),
			scope,
			initialSeq: initial.seq,
			replaced: row.status === 'superseded',
		})
	}
	if (!matches.length) return
	const oldestSeq = Math.min(...matches.map((turn) => turn.initialSeq))
	const duplicates = new Set(
		matches
			.filter((turn) => turn.initialSeq !== oldestSeq)
			.map((turn) => turn.initialSeq),
	)
	const entries = sessionEntries.filter(
		(entry) =>
			entry.executionId &&
			matches.some((turn) => turn.scope.has(entry.executionId ?? '')) &&
			!duplicates.has(entry.seq),
	)
	const messages = (await loadSessionMessages(project, entries)).filter(
		(message) =>
			message.role !== 'assistant' ||
			!['aborted', 'error'].includes(message.stopReason),
	)
	return {
		executionId: matches[0].executionId,
		replaced: matches
			.slice(1)
			.filter((turn) => !turn.replaced)
			.map((turn) => turn.executionId),
		messages: [
			...(input.initialMessages ?? []).filter(
				(message) =>
					!messages.some(
						(prior) =>
							prior.timestamp === message.timestamp &&
							isDeepStrictEqual(prior, message),
					),
			),
			...messages,
		],
	}
}

export function retainedDirectReceipt(
	messages: readonly AgentMessage[],
	chapterId: string,
) {
	return messages.some((message) => {
		if (
			message.role !== 'toolResult' ||
			message.toolName !== 'art_direct' ||
			message.isError
		)
			return false
		const details = message.details
		return (
			details &&
			typeof details === 'object' &&
			!Array.isArray(details) &&
			'chapterId' in details &&
			details.chapterId === chapterId &&
			'plannedAssetIds' in details &&
			Array.isArray(details.plannedAssetIds) &&
			!('errorMessage' in details && details.errorMessage)
		)
	})
}
