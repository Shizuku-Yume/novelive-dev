import { anchorKinds, crewRoles } from '../../../contract/refs'
import { sessionOrigins, sessionStatuses } from '../../../contract/sessions'
import { ENTRY_KINDS } from '../types'
import { sqlList } from './sql'
import type { SchemaFragment } from './types'

export const sessionsSchema: SchemaFragment = {
	id: 'sessions',
	coreTables: ['session', 'session_entry'],
	statements: [
		`CREATE TABLE session (
		session_id TEXT PRIMARY KEY,
		work_id TEXT NOT NULL REFERENCES work(work_id) ON DELETE CASCADE,
		role TEXT NOT NULL CHECK (role IN (${sqlList(crewRoles)})),
		anchor_kind TEXT NOT NULL CHECK (anchor_kind IN (${sqlList(anchorKinds)})),
		anchor_id TEXT NOT NULL,
		linked_session_id TEXT REFERENCES session(session_id) ON DELETE SET NULL,
		title TEXT NOT NULL,
		status TEXT NOT NULL CHECK (status IN (${sqlList(sessionStatuses)})),
		origin TEXT NOT NULL CHECK (origin IN (${sqlList(sessionOrigins)})),
		progress_json TEXT CHECK (progress_json IS NULL OR json_valid(progress_json)),
		input_hash TEXT,
		steered INTEGER NOT NULL DEFAULT 0 CHECK (steered IN (0, 1)),
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL
	) STRICT`,
		'CREATE INDEX idx_session_anchor ON session(work_id, role, anchor_kind, anchor_id)',
		'CREATE INDEX idx_session_work_status ON session(work_id, status)',

		`CREATE TABLE session_entry (
		entry_id TEXT PRIMARY KEY,
		session_id TEXT NOT NULL REFERENCES session(session_id) ON DELETE CASCADE,
		seq INTEGER NOT NULL CHECK (seq >= 1),
		kind TEXT NOT NULL CHECK (kind IN (${sqlList(ENTRY_KINDS)})),
		actor TEXT NOT NULL,
		focus_json TEXT CHECK (focus_json IS NULL OR json_valid(focus_json)),
		content_json TEXT NOT NULL CHECK (json_valid(content_json)),
		created_at INTEGER NOT NULL,
		UNIQUE (session_id, seq)
	) STRICT`,
		'CREATE INDEX idx_session_entry_seq ON session_entry(session_id, seq)',
	],
}
