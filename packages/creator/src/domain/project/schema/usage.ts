import { crewRoles } from '../../../contract/refs'
import { sqlList } from './sql'
import type { SchemaFragment } from './types'

export const usageSchema: SchemaFragment = {
	id: 'usage',
	coreTables: ['usage'],
	statements: [
		`CREATE TABLE usage (
		usage_id TEXT PRIMARY KEY,
		work_id TEXT NOT NULL REFERENCES work(work_id) ON DELETE CASCADE,
		session_id TEXT REFERENCES session(session_id) ON DELETE SET NULL,
		role TEXT NOT NULL CHECK (role IN (${sqlList(crewRoles)})),
		model TEXT NOT NULL,
		connection TEXT NOT NULL,
		input_tokens INTEGER NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
		output_tokens INTEGER NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
		cache_read_tokens INTEGER NOT NULL DEFAULT 0 CHECK (cache_read_tokens >= 0),
		cache_write_tokens INTEGER NOT NULL DEFAULT 0 CHECK (cache_write_tokens >= 0),
		image_count INTEGER NOT NULL DEFAULT 0 CHECK (image_count >= 0),
		cost_usd REAL NOT NULL DEFAULT 0 CHECK (cost_usd >= 0),
		cost_priced INTEGER NOT NULL DEFAULT 0 CHECK (cost_priced IN (0, 1)),
		created_at INTEGER NOT NULL
	) STRICT`,
		'CREATE INDEX idx_usage_work_created ON usage(work_id, created_at)',
		'CREATE INDEX idx_usage_work_model ON usage(work_id, model)',
	],
}
