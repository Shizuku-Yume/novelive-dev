import { randomUUID } from 'node:crypto'
import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import type { CardChange, UiCardDto } from '../../../contract/refs'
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
import {
	CapabilityStore,
	createTransactionState,
	parseJsonObject,
	parseJsonValue,
	requireRecord,
	type TransactionState,
} from './common'

interface SessionRow {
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
	entryId?: string
	sessionId: string
	kind: EntryKind
	actor: string
	focus?: MessageFocus | null
	content: Record<string, unknown>
	now?: number
}

export interface EmitSyncEntryInput {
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
					title, status, origin, progress_json, input_hash, steered, created_at, updated_at
				) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
			const seqRow = this.db
				.prepare(
					'SELECT COALESCE(MAX(seq), 0) + 1 AS next_seq FROM session_entry WHERE session_id = ?',
				)
				.get(input.sessionId) as { next_seq: number }
			this.db
				.prepare(
					`INSERT INTO session_entry (
						entry_id, session_id, seq, kind, actor, focus_json, content_json, created_at
					) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
				)
				.run(
					entryId,
					input.sessionId,
					seqRow.next_seq,
					input.kind,
					input.actor,
					input.focus ? JSON.stringify(input.focus) : null,
					JSON.stringify(input.content),
					now,
				)
			this.db
				.prepare('UPDATE session SET updated_at = ? WHERE session_id = ?')
				.run(now, input.sessionId)
			const row = this.db
				.prepare('SELECT * FROM session_entry WHERE entry_id = ?')
				.get(entryId) as unknown as SessionEntryRow
			return mapSessionEntry(row)
		})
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
