import { existsSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { DomainProjectError } from './errors'
import {
	ANCHOR_KINDS,
	ASSET_KINDS,
	ASSET_SCOPE_LEVELS,
	ASSET_STATUSES,
	ASSET_VERSION_ORIGINS,
	ASSET_VERSION_STATUSES,
	CHAPTER_STATUSES,
	CREW_ROLES,
	ENTRY_KINDS,
	PROPOSAL_STATUSES,
	PROPOSAL_TARGET_KINDS,
	PROPOSAL_TIERS,
	SESSION_ORIGINS,
	SESSION_STATUSES,
	WORK_STATUSES,
	WORKFLOW_SCOPE_KINDS,
} from './types'

export const DOMAIN_DB_VERSION = 1

export const DOMAIN_CORE_TABLES = [
	'work',
	'chapter',
	'asset',
	'asset_version',
	'session',
	'session_entry',
	'proposal',
	'workflow_plan',
	'role_rule',
	'usage',
] as const

const sqlList = (values: readonly string[]) =>
	values.map((value) => `'${value}'`).join(', ')

const DOMAIN_SCHEMA_STATEMENTS: readonly string[] = [
	`CREATE TABLE work (
		work_id TEXT PRIMARY KEY,
		volume_id TEXT NOT NULL,
		title TEXT NOT NULL,
		status TEXT NOT NULL CHECK (status IN (${sqlList(WORK_STATUSES)})),
		revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
		metadata_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(metadata_json)),
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL
	) STRICT`,

	`CREATE TABLE chapter (
		work_id TEXT NOT NULL REFERENCES work(work_id) ON DELETE CASCADE,
		chapter_id TEXT NOT NULL,
		volume_id TEXT NOT NULL,
		title TEXT NOT NULL,
		seq INTEGER NOT NULL CHECK (seq >= 0),
		status TEXT NOT NULL CHECK (status IN (${sqlList(CHAPTER_STATUSES)})),
		published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0, 1)),
		revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL,
		PRIMARY KEY (work_id, chapter_id)
	) STRICT`,
	'CREATE INDEX idx_chapter_work_seq ON chapter(work_id, seq)',

	`CREATE TABLE session (
		session_id TEXT PRIMARY KEY,
		work_id TEXT NOT NULL REFERENCES work(work_id) ON DELETE CASCADE,
		role TEXT NOT NULL CHECK (role IN (${sqlList(CREW_ROLES)})),
		anchor_kind TEXT NOT NULL CHECK (anchor_kind IN (${sqlList(ANCHOR_KINDS)})),
		anchor_id TEXT NOT NULL,
		linked_session_id TEXT REFERENCES session(session_id) ON DELETE SET NULL,
		title TEXT NOT NULL,
		status TEXT NOT NULL CHECK (status IN (${sqlList(SESSION_STATUSES)})),
		origin TEXT NOT NULL CHECK (origin IN (${sqlList(SESSION_ORIGINS)})),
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

	`CREATE TABLE proposal (
		proposal_id TEXT PRIMARY KEY,
		work_id TEXT NOT NULL REFERENCES work(work_id) ON DELETE CASCADE,
		session_id TEXT NOT NULL REFERENCES session(session_id) ON DELETE CASCADE,
		entry_id TEXT REFERENCES session_entry(entry_id) ON DELETE SET NULL,
		action_kind TEXT NOT NULL,
		tier TEXT NOT NULL CHECK (tier IN (${sqlList(PROPOSAL_TIERS)})),
		status TEXT NOT NULL CHECK (status IN (${sqlList(PROPOSAL_STATUSES)})),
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

	`CREATE TABLE workflow_plan (
		plan_id TEXT PRIMARY KEY,
		work_id TEXT NOT NULL REFERENCES work(work_id) ON DELETE CASCADE,
		scope_kind TEXT NOT NULL CHECK (scope_kind IN (${sqlList(WORKFLOW_SCOPE_KINDS)})),
		scope_id TEXT NOT NULL,
		steps_json TEXT NOT NULL CHECK (json_valid(steps_json)),
		updated_by TEXT NOT NULL,
		updated_at INTEGER NOT NULL,
		UNIQUE (work_id, scope_kind, scope_id)
	) STRICT`,

	`CREATE TABLE role_rule (
		rule_id TEXT PRIMARY KEY,
		work_id TEXT NOT NULL REFERENCES work(work_id) ON DELETE CASCADE,
		role TEXT NOT NULL CHECK (role IN (${sqlList([...CREW_ROLES, 'all'])})),
		scope_chapter_id TEXT,
		text TEXT NOT NULL,
		enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
		source_session_id TEXT REFERENCES session(session_id) ON DELETE SET NULL,
		created_at INTEGER NOT NULL
	) STRICT`,
	'CREATE INDEX idx_role_rule_work_role ON role_rule(work_id, role, enabled)',

	`CREATE TABLE usage (
		usage_id TEXT PRIMARY KEY,
		work_id TEXT NOT NULL REFERENCES work(work_id) ON DELETE CASCADE,
		session_id TEXT REFERENCES session(session_id) ON DELETE SET NULL,
		role TEXT NOT NULL CHECK (role IN (${sqlList(CREW_ROLES)})),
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
]
const DOMAIN_AUXILIARY_STATEMENTS: readonly string[] = [
	`CREATE VIRTUAL TABLE IF NOT EXISTS source_paragraph USING fts5(
		text,
		work_id UNINDEXED,
		chapter_id UNINDEXED,
		paragraph_id UNINDEXED,
		tokenize = 'trigram'
	)`,

	`CREATE TABLE IF NOT EXISTS history (
		history_id TEXT PRIMARY KEY,
		work_id TEXT NOT NULL REFERENCES work(work_id) ON DELETE CASCADE,
		at INTEGER NOT NULL,
		origin TEXT NOT NULL,
		kind TEXT NOT NULL,
		chapter_id TEXT,
		scene_id TEXT,
		line_id TEXT,
		asset_id TEXT,
		previous TEXT CHECK (previous IS NULL OR json_valid(previous)),
		next TEXT CHECK (next IS NULL OR json_valid(next))
	) STRICT`,
	'CREATE INDEX IF NOT EXISTS history_work_date ON history(work_id, at)',

	`CREATE TABLE IF NOT EXISTS pending_action (
		pending_id TEXT PRIMARY KEY,
		work_id TEXT NOT NULL REFERENCES work(work_id) ON DELETE CASCADE,
		kind TEXT NOT NULL CHECK (kind IN ('rewrite','candidates','custom-mark')),
		chapter_id TEXT,
		scene_id TEXT,
		asset_id TEXT,
		instruction TEXT,
		payload TEXT NOT NULL CHECK (json_valid(payload)),
		created_at INTEGER NOT NULL
	) STRICT`,
	'CREATE INDEX IF NOT EXISTS pending_action_work ON pending_action(work_id, kind)',

	`CREATE TABLE IF NOT EXISTS file_write_intent (
		intent_id TEXT PRIMARY KEY,
		path TEXT NOT NULL,
		content ANY NOT NULL,
		created_at INTEGER NOT NULL,
		owner_only INTEGER NOT NULL DEFAULT 0
	) STRICT`,
]

export function ensureDomainAuxiliaryTables(database: DatabaseSync): void {
	for (const statement of DOMAIN_AUXILIARY_STATEMENTS) {
		database.exec(statement)
	}
}

export function openDomainDatabase(
	path: string,
	create: boolean,
): DatabaseSync {
	if (!create && path !== ':memory:' && !existsSync(path)) {
		throw new DomainProjectError(
			'unsupported_database',
			`Database file does not exist: ${path}`,
			path,
		)
	}
	const database = new DatabaseSync(path)
	try {
		database.exec('PRAGMA busy_timeout = 5000;')
		const row = database.prepare('PRAGMA user_version').get() as
			| { user_version?: number }
			| undefined
		const userVersion = row?.user_version ?? 0

		if (create) {
			if (userVersion !== 0) {
				throw new DomainProjectError(
					'unsupported_database',
					`Expected uninitialized database (user_version 0), found ${userVersion}`,
					path,
				)
			}
			const existingTable = database
				.prepare(
					"SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' LIMIT 1",
				)
				.get() as { name?: string } | undefined
			if (existingTable?.name) {
				throw new DomainProjectError(
					'unsupported_database',
					`Database already contains table "${existingTable.name}"`,
					path,
				)
			}
			database.exec('PRAGMA foreign_keys = ON;')
			database.exec('PRAGMA journal_mode = WAL;')
			database.exec('BEGIN IMMEDIATE;')
			try {
				for (const statement of DOMAIN_SCHEMA_STATEMENTS) {
					database.exec(statement)
				}
				ensureDomainAuxiliaryTables(database)
				database.exec(`PRAGMA user_version = ${DOMAIN_DB_VERSION};`)
				database.exec('COMMIT;')
			} catch (error) {
				try {
					database.exec('ROLLBACK;')
				} catch {
					// Ignore rollback failure after an earlier SQL error.
				}
				throw error
			}
			return database
		}

		if (userVersion !== DOMAIN_DB_VERSION) {
			throw new DomainProjectError(
				'unsupported_database',
				`Unsupported database version ${userVersion}; expected ${DOMAIN_DB_VERSION}`,
				path,
			)
		}
		const existingTables = new Set(
			(
				database
					.prepare(
						"SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
					)
					.all() as { name: string }[]
			).map((entry) => entry.name),
		)
		const missingTable = DOMAIN_CORE_TABLES.find(
			(table) => !existingTables.has(table),
		)
		if (missingTable) {
			throw new DomainProjectError(
				'unsupported_database',
				`Missing core domain table: ${missingTable}`,
				path,
			)
		}
		database.exec('PRAGMA foreign_keys = ON;')
		database.exec('PRAGMA journal_mode = WAL;')
		ensureDomainAuxiliaryTables(database)
		return database
	} catch (error) {
		database.close()
		throw error
	}
}
