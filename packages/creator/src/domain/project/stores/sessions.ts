import { randomUUID } from 'node:crypto'
import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import type {
	CardChange,
	DecisionRef,
	ObjectRef,
	UiCardDto,
} from '../../../contract/refs'
import { DomainProjectError } from '../errors'
import type {
	AnchorKind,
	CrewRole,
	EntryKind,
	MessageFocus,
	SessionEntryRecord,
	SessionOrigin,
	SessionRecord,
	SessionStatus,
} from '../types'
import { CREW_ROLES } from '../types'
import {
	CapabilityStore,
	createTransactionState,
	parseJsonObject,
	parseJsonValue,
	requireRecord,
	type TransactionState,
} from './common'

interface SessionRow {
	scope_refs: string
	last_entry_id: string | null
	last_preview: string | null
	session_id: string
	work_id: string
	role: CrewRole
	anchor_kind: AnchorKind
	anchor_id: string
	linked_session_id: string | null
	title: string
	status: SessionStatus
	origin: SessionOrigin
	progress_json: string | null
	input_hash: string | null
	steered: number
	created_at: number
	updated_at: number
}

interface SessionEntryRow {
	origin: SessionOrigin
	executor_role: CrewRole
	reply_to_entry_id: string | null
	decision_ref: string | null
	task_id: string | null
	execution_id: string | null
	effective_at: SessionEntryRecord['effectiveAt'] | null
	entry_id: string
	session_id: string
	seq: number
	kind: EntryKind
	actor: string
	focus_json: string | null
	content_json: string
	created_at: number
}

function mapSession(row: SessionRow): SessionRecord {
	return {
		sessionId: row.session_id,
		scopeRefs: JSON.parse(row.scope_refs) as ObjectRef[],
		lastEntryId: row.last_entry_id ?? undefined,
		lastPreview: row.last_preview ?? undefined,
		workId: row.work_id,
		role: row.role,
		anchorKind: row.anchor_kind,
		anchorId: row.anchor_id,
		linkedSessionId: row.linked_session_id,
		title: row.title,
		status: row.status,
		origin: row.origin,
		progress: parseJsonValue<Record<string, unknown>>(row.progress_json),
		inputHash: row.input_hash,
		steered: row.steered === 1,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	}
}

function mapSessionEntry(row: SessionEntryRow): SessionEntryRecord {
	return {
		entryId: row.entry_id,
		origin: row.origin,
		executorRole: row.executor_role,
		replyToEntryId: row.reply_to_entry_id ?? undefined,
		decisionRef: parseJsonValue<DecisionRef>(row.decision_ref) ?? undefined,
		taskId: row.task_id ?? undefined,
		executionId: row.execution_id ?? undefined,
		effectiveAt: row.effective_at ?? undefined,
		sessionId: row.session_id,
		seq: row.seq,
		kind: row.kind,
		actor: row.actor,
		focus: parseJsonValue<MessageFocus>(row.focus_json),
		content: parseJsonObject(row.content_json),
		createdAt: row.created_at,
	}
}

export interface CreateSessionInput {
	scopeRefs?: ObjectRef[]
	sessionId?: string
	workId: string
	role: CrewRole
	anchorKind: AnchorKind
	anchorId: string
	linkedSessionId?: string | null
	title: string
	status?: SessionStatus
	origin: SessionOrigin
	progress?: Record<string, unknown> | null
	inputHash?: string | null
	steered?: boolean
	now?: number
}

export interface AppendSessionEntryInput {
	sourceSessionId?: string
	origin?: SessionOrigin
	executorRole?: CrewRole
	replyToEntryId?: string
	decisionRef?: DecisionRef
	taskId?: string
	executionId?: string
	effectiveAt?: SessionEntryRecord['effectiveAt']
	entryId?: string
	sessionId: string
	kind: EntryKind
	actor: string
	focus?: MessageFocus | null
	content: Record<string, unknown>
	now?: number
}

export interface EmitSyncEntryInput {
	sourceSessionId?: string
	workId: string
	sessionId?: string
	targetRole?: CrewRole
	anchorKind?: AnchorKind
	anchorId?: string
	actor: string
	summary: Record<string, unknown>
	focus?: MessageFocus
	alsoNotifyProducer?: boolean
	now?: number
}

export class SessionStore extends CapabilityStore {
	constructor(
		db: DatabaseSync,
		txState: TransactionState = createTransactionState(),
	) {
		super(db, txState)
	}

	// --- Session & Entries ---

	createSession(input: CreateSessionInput): SessionRecord {
		const sessionId = input.sessionId ?? randomUUID()
		const now = input.now ?? Date.now()
		this.db
			.prepare(
				`INSERT INTO session (
					session_id, work_id, role, anchor_kind, anchor_id, linked_session_id,
					title, status, origin, progress_json, input_hash, steered, created_at, updated_at, scope_refs
				) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			)
			.run(
				sessionId,
				input.workId,
				input.role,
				input.anchorKind,
				input.anchorId,
				input.linkedSessionId ?? null,
				input.title,
				input.status ?? 'idle',
				input.origin,
				input.progress ? JSON.stringify(input.progress) : null,
				input.inputHash ?? null,
				input.steered ? 1 : 0,
				now,
				now,
				JSON.stringify(input.scopeRefs ?? []),
			)
		return requireRecord(this.getSession(sessionId), 'Session', sessionId)
	}

	getSession(sessionId: string): SessionRecord | undefined {
		const row = this.db
			.prepare('SELECT * FROM session WHERE session_id = ?')
			.get(sessionId) as SessionRow | undefined
		return row ? mapSession(row) : undefined
	}

	findSessionByAnchor(
		workId: string,
		role: CrewRole,
		anchorKind: AnchorKind,
		anchorId: string,
	): SessionRecord | undefined {
		const row = this.db
			.prepare(
				`SELECT * FROM session
				WHERE work_id = ? AND role = ? AND anchor_kind = ? AND anchor_id = ?
				ORDER BY updated_at DESC, created_at DESC, rowid DESC
				LIMIT 1`,
			)
			.get(workId, role, anchorKind, anchorId) as SessionRow | undefined
		return row ? mapSession(row) : undefined
	}

	listSessions(
		workId: string,
		filter?: {
			role?: CrewRole
			status?: SessionStatus
			anchorKind?: AnchorKind
			anchorId?: string
		},
	): SessionRecord[] {
		const clauses = ['work_id = ?']
		const params: SQLInputValue[] = [workId]
		if (filter?.role) {
			clauses.push('role = ?')
			params.push(filter.role)
		}
		if (filter?.status) {
			clauses.push('status = ?')
			params.push(filter.status)
		}
		if (filter?.anchorKind) {
			clauses.push('anchor_kind = ?')
			params.push(filter.anchorKind)
		}
		if (filter?.anchorId) {
			clauses.push('anchor_id = ?')
			params.push(filter.anchorId)
		}
		const rows = this.db
			.prepare(
				`SELECT * FROM session WHERE ${clauses.join(' AND ')} ORDER BY created_at ASC, rowid ASC`,
			)
			.all(...params) as unknown as SessionRow[]
		return rows.map(mapSession)
	}

	updateSessionStatus(
		sessionId: string,
		status: SessionStatus,
		options?: { progress?: Record<string, unknown> | null; now?: number },
	): SessionRecord {
		const now = options?.now ?? Date.now()
		return this.transaction(() => {
			const existing = this.getSession(sessionId)
			if (!existing) {
				throw new DomainProjectError(
					'not_found',
					`Session not found: ${sessionId}`,
					sessionId,
				)
			}
			const progress =
				options?.progress !== undefined ? options.progress : existing.progress
			this.db
				.prepare(
					'UPDATE session SET status = ?, progress_json = ?, updated_at = ? WHERE session_id = ?',
				)
				.run(status, progress ? JSON.stringify(progress) : null, now, sessionId)
			return requireRecord(this.getSession(sessionId), 'Session', sessionId)
		})
	}

	markSessionSteered(
		sessionId: string,
		steered = true,
		now = Date.now(),
	): SessionRecord {
		const result = this.db
			.prepare(
				'UPDATE session SET steered = ?, updated_at = ? WHERE session_id = ?',
			)
			.run(steered ? 1 : 0, now, sessionId)
		if (Number(result.changes) === 0) {
			throw new DomainProjectError(
				'not_found',
				`Session not found: ${sessionId}`,
				sessionId,
			)
		}
		return requireRecord(this.getSession(sessionId), 'Session', sessionId)
	}

	setSessionInputHash(
		sessionId: string,
		inputHash: string | null,
		now = Date.now(),
	): SessionRecord {
		const result = this.db
			.prepare(
				'UPDATE session SET input_hash = ?, updated_at = ? WHERE session_id = ?',
			)
			.run(inputHash, now, sessionId)
		if (Number(result.changes) === 0) {
			throw new DomainProjectError(
				'not_found',
				`Session not found: ${sessionId}`,
				sessionId,
			)
		}
		return requireRecord(this.getSession(sessionId), 'Session', sessionId)
	}

	canReuseSessionStep(sessionId: string, expectedHash: string): boolean {
		const session = this.getSession(sessionId)
		return Boolean(
			session &&
				session.status === 'done' &&
				!session.steered &&
				session.inputHash !== null &&
				session.inputHash === expectedHash,
		)
	}

	appendSessionEntry(input: AppendSessionEntryInput): SessionEntryRecord {
		const entryId = input.entryId ?? randomUUID()
		const now = input.now ?? Date.now()
		return this.transaction(() => {
			const session = this.getSession(input.sessionId)
			if (!session) {
				throw new DomainProjectError(
					'not_found',
					`Session not found: ${input.sessionId}`,
					input.sessionId,
				)
			}
			// 跨会话同步保留实际执行者与来源，不能借用收件人正在进行的任务。
			const source = input.sourceSessionId
				? this.getSession(input.sourceSessionId)
				: session
			if (!source || source.workId !== session.workId)
				throw new DomainProjectError('not_found', '找不到同步消息所属的会话。')
			const actorRole = CREW_ROLES.find((role) => role === input.actor)
			const execution = input.executionId
				? undefined
				: (this.db
						.prepare(
							`SELECT e.task_id,e.execution_id,m.origin,m.focus_json,m.effective_at
				   FROM task_execution e LEFT JOIN session_entry m ON m.entry_id=e.task_id
				   WHERE e.session_id=? AND e.status='running' AND e.batch_id IS NULL
				   ORDER BY e.rowid DESC LIMIT 1`,
						)
						.get(source.sessionId) as
						| Pick<
								SessionEntryRow,
								| 'execution_id'
								| 'task_id'
								| 'origin'
								| 'focus_json'
								| 'effective_at'
						  >
						| undefined)
			const seqRow = this.db
				.prepare(
					'SELECT COALESCE(MAX(seq), 0) + 1 AS next_seq FROM session_entry WHERE session_id = ?',
				)
				.get(input.sessionId) as { next_seq: number }
			this.db
				.prepare(
					`INSERT INTO session_entry (
						entry_id, session_id, seq, kind, actor, focus_json, content_json, created_at,
						origin, executor_role, reply_to_entry_id, decision_ref, task_id, execution_id, effective_at
					) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
				)
				.run(
					entryId,
					input.sessionId,
					seqRow.next_seq,
					input.kind,
					input.actor,
					input.focus
						? JSON.stringify(input.focus)
						: input.actor === 'user'
							? null
							: (execution?.focus_json ?? null),
					JSON.stringify(input.content),
					now,
					input.origin ??
						(input.actor === 'user' && input.kind !== 'message'
							? 'user'
							: (execution?.origin ?? source.origin)),
					input.executorRole ?? actorRole ?? source.role,
					input.replyToEntryId ?? null,
					input.decisionRef ? JSON.stringify(input.decisionRef) : null,
					input.taskId ?? execution?.task_id ?? null,
					input.executionId ?? execution?.execution_id ?? null,
					input.effectiveAt ?? execution?.effective_at ?? null,
				)
			this.db
				.prepare(`UPDATE session SET updated_at = ?, last_entry_id = ?, last_preview = (
					SELECT COALESCE(json_extract(content_json, '$.displaySummary'), json_extract(content_json,'$.card.summary'),
						json_extract(content_json,'$.summary'), CASE WHEN kind='message' THEN substr(json_extract(content_json,'$.message.content[0].text'),1,140) END, last_preview)
					FROM session_entry WHERE entry_id = ?
				) WHERE session_id = ?`)
				.run(now, entryId, entryId, input.sessionId)
			const row = this.db
				.prepare('SELECT * FROM session_entry WHERE entry_id = ?')
				.get(entryId) as unknown as SessionEntryRow
			return mapSessionEntry(row)
		})
	}

	getEntry(sessionId: string, seq?: number): SessionEntryRecord | undefined {
		const row = this.db
			.prepare(
				`SELECT * FROM session_entry WHERE session_id=? AND (? IS NULL OR seq=?) ORDER BY seq DESC LIMIT 1`,
			)
			.get(sessionId, seq ?? null, seq ?? null) as SessionEntryRow | undefined
		return row ? mapSessionEntry(row) : undefined
	}

	listSessionEntries(sessionId: string): SessionEntryRecord[] {
		const rows = this.db
			.prepare(
				'SELECT * FROM session_entry WHERE session_id = ? ORDER BY seq ASC',
			)
			.all(sessionId) as unknown as SessionEntryRow[]
		return rows.map(mapSessionEntry)
	}

	recordChange(input: {
		workId: string
		role: CrewRole
		anchorKind: AnchorKind
		anchorId: string
		title: string
		summary: string
		change: CardChange
	}) {
		const { workId, role, anchorKind, anchorId, title, summary, change } = input
		const session =
			this.findSessionByAnchor(workId, role, anchorKind, anchorId) ??
			this.createSession({
				workId,
				role,
				anchorKind,
				anchorId,
				title: summary,
				origin: 'user',
			})
		const card: UiCardDto = {
			kind: change.kind === 'image' ? 'asset_preview' : 'tool_result',
			status: 'success',
			title,
			summary,
			change,
		}
		return this.appendSessionEntry({
			sessionId: session.sessionId,
			kind: 'card',
			actor: 'user',
			content: { format: 'ui-card-v1', card },
		})
	}

	emitSyncEntry(input: EmitSyncEntryInput): SessionEntryRecord[] {
		const now = input.now ?? Date.now()
		return this.transaction(() => {
			const targetSessionIds = new Set<string>()
			if (input.sessionId) {
				const session = this.getSession(input.sessionId)
				if (session && session.workId === input.workId) {
					targetSessionIds.add(session.sessionId)
				}
			} else if (input.targetRole) {
				if (input.anchorKind !== undefined && input.anchorId !== undefined) {
					const session = this.findSessionByAnchor(
						input.workId,
						input.targetRole,
						input.anchorKind,
						input.anchorId,
					)
					if (session) {
						targetSessionIds.add(session.sessionId)
					}
				} else {
					const sessions = this.listSessions(input.workId, {
						role: input.targetRole,
						...(input.anchorKind ? { anchorKind: input.anchorKind } : {}),
						...(input.anchorId ? { anchorId: input.anchorId } : {}),
					})
					for (const session of sessions) {
						targetSessionIds.add(session.sessionId)
					}
				}
			}

			if (input.alsoNotifyProducer) {
				const workProducer =
					this.findSessionByAnchor(
						input.workId,
						'producer',
						'work',
						input.workId,
					) ?? this.listSessions(input.workId, { role: 'producer' }).at(-1)
				if (workProducer) {
					targetSessionIds.add(workProducer.sessionId)
				}
			}

			const created: SessionEntryRecord[] = []
			for (const sessionId of targetSessionIds) {
				created.push(
					this.appendSessionEntry({
						sessionId,
						kind: 'sync',
						sourceSessionId: input.sourceSessionId,
						executorRole:
							CREW_ROLES.find((role) => role === input.actor) ??
							input.targetRole,
						actor: input.actor,
						focus: input.focus ?? null,
						content: input.summary,
						now,
					}),
				)
			}
			return created
		})
	}
}
