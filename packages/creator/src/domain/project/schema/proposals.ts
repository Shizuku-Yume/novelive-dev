import { proposalStatuses, proposalTiers } from '../../../contract/sessions'
import { PROPOSAL_TARGET_KINDS } from '../types'
import { sqlList } from './sql'
import type { SchemaFragment } from './types'

export const proposalsSchema: SchemaFragment = {
	id: 'proposals',
	coreTables: ['proposal'],
	statements: [
		`CREATE TABLE proposal (
		proposal_id TEXT PRIMARY KEY,
		work_id TEXT NOT NULL REFERENCES work(work_id) ON DELETE CASCADE,
		session_id TEXT NOT NULL REFERENCES session(session_id) ON DELETE CASCADE,
		entry_id TEXT REFERENCES session_entry(entry_id) ON DELETE SET NULL,
		action_kind TEXT NOT NULL,
		tier TEXT NOT NULL CHECK (tier IN (${sqlList(proposalTiers)})),
		status TEXT NOT NULL CHECK (status IN (${sqlList(proposalStatuses)})),
		target_kind TEXT NOT NULL CHECK (target_kind IN (${sqlList(PROPOSAL_TARGET_KINDS)})),
		target_id TEXT NOT NULL,
		target_revision INTEGER NOT NULL CHECK (target_revision >= 0),
		summary_json TEXT NOT NULL CHECK (json_valid(summary_json)),
		undo_snapshot_json TEXT CHECK (undo_snapshot_json IS NULL OR json_valid(undo_snapshot_json)),
		created_at INTEGER NOT NULL,
		resolved_at INTEGER
	) STRICT`,
		'CREATE INDEX idx_proposal_work_status ON proposal(work_id, status)',
		'CREATE INDEX idx_proposal_session ON proposal(session_id, status)',
	],
}
