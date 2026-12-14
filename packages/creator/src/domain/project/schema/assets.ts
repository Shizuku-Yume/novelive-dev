import {
	ASSET_KINDS,
	ASSET_SCOPE_LEVELS,
	ASSET_STATUSES,
	ASSET_VERSION_ORIGINS,
	ASSET_VERSION_STATUSES,
} from '../types'
import { sqlList } from './sql'
import type { SchemaFragment } from './types'

export const assetsSchema: SchemaFragment = {
	id: 'assets',
	coreTables: ['asset', 'asset_version'],
	statements: [
		`CREATE TABLE asset (
		work_id TEXT NOT NULL REFERENCES work(work_id) ON DELETE CASCADE,
		asset_id TEXT NOT NULL,
		kind TEXT NOT NULL CHECK (kind IN (${sqlList(ASSET_KINDS)})),
		scope_level TEXT NOT NULL CHECK (scope_level IN (${sqlList(ASSET_SCOPE_LEVELS)})),
		scope_id TEXT NOT NULL,
		base_asset_id TEXT,
		file_path TEXT NOT NULL,
		status TEXT NOT NULL CHECK (status IN (${sqlList(ASSET_STATUSES)})),
		active_version_id TEXT,
		revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
		depicts_json TEXT CHECK (depicts_json IS NULL OR json_valid(depicts_json)),
		metadata_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(metadata_json)),
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL,
		PRIMARY KEY (work_id, asset_id)
	) STRICT`,
		'CREATE INDEX idx_asset_work_base ON asset(work_id, base_asset_id)',
		'CREATE INDEX idx_asset_work_kind_status ON asset(work_id, kind, status)',

		`CREATE TABLE asset_version (
		version_id TEXT PRIMARY KEY,
		work_id TEXT NOT NULL,
		asset_id TEXT NOT NULL,
		origin TEXT NOT NULL CHECK (origin IN (${sqlList(ASSET_VERSION_ORIGINS)})),
		session_id TEXT REFERENCES session(session_id) ON DELETE SET NULL,
		entry_id TEXT REFERENCES session_entry(entry_id) ON DELETE SET NULL,
		file_path TEXT NOT NULL,
		status TEXT NOT NULL CHECK (status IN (${sqlList(ASSET_VERSION_STATUSES)})),
		prompt_summary TEXT,
		inspection_summary TEXT,
		created_at INTEGER NOT NULL,
		FOREIGN KEY (work_id, asset_id) REFERENCES asset(work_id, asset_id) ON DELETE CASCADE
	) STRICT`,
		'CREATE INDEX idx_asset_version_asset ON asset_version(work_id, asset_id, created_at)',
	],
}
