import { existsSync } from 'node:fs'
import { mkdtemp, realpath, rename, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'
import { DomainProjectError, ProjectBackupError } from './errors'
import { withResourceLock } from './locks'
import {
	DOMAIN_AUXILIARY_STATEMENTS,
	DOMAIN_CORE_TABLES,
	DOMAIN_DB_VERSION,
	DOMAIN_SCHEMA_STATEMENTS,
} from './schema'
import { usageColumnsV2 } from './schema/usage'

export { DOMAIN_CORE_TABLES, DOMAIN_DB_VERSION } from './schema'

function ensureDomainAuxiliaryTables(database: DatabaseSync): void {
	for (const statement of DOMAIN_AUXILIARY_STATEMENTS) {
		database.exec(statement)
	}
}

function userVersion(database: DatabaseSync) {
	return database.prepare('PRAGMA user_version').get()?.user_version
}

export function createDomainDatabase(path: string): DatabaseSync {
	const database = new DatabaseSync(path)
	try {
		database.exec('PRAGMA busy_timeout = 5000;')
		const version = userVersion(database)
		if (version !== 0) {
			throw new DomainProjectError(
				'unsupported_database',
				`Expected uninitialized database (user_version 0), found ${version}`,
				path,
			)
		}
		const existingTable = database
			.prepare(
				"SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' LIMIT 1",
			)
			.get()
		if (existingTable?.name) {
			throw new DomainProjectError(
				'unsupported_database',
				`Database already contains table "${existingTable.name}"`,
				path,
			)
		}
		database.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;')
		database.exec('BEGIN IMMEDIATE;')
		for (const statement of DOMAIN_SCHEMA_STATEMENTS) database.exec(statement)
		ensureDomainAuxiliaryTables(database)
		database.exec(`PRAGMA user_version = ${DOMAIN_DB_VERSION}; COMMIT;`)
		return database
	} catch (error) {
		database.close()
		throw error
	}
}

async function backupV1(path: string) {
	const timestamp = new Date().toISOString().replace(/[-:.]/g, '')
	let folder: string | undefined
	try {
		folder = await mkdtemp(join(dirname(path), `backup-v1-${timestamp}-`))
		const temp = join(folder, 'project-v1.tmp')
		// SQLite's backup API sees committed WAL pages but cannot read from
		// the connection holding our write transaction. Publish only on success.
		using reader = new DatabaseSync(path, { readOnly: true })
		await backup(reader, temp)
		await rename(temp, join(folder, 'project-v1.db'))
	} catch (cause) {
		if (folder) {
			try {
				await rm(folder, { recursive: true, force: true })
			} catch {
				// A leftover .tmp is not a published backup. Report the original failure.
			}
		}
		throw new ProjectBackupError(path, cause)
	}
}

async function upgradeV1(database: DatabaseSync, path: string) {
	// Queue local openers rather than blocking the event loop (and the backup)
	// on busy_timeout. The SQLite writer lock also covers other processes.
	const root = await realpath(dirname(path))
	await withResourceLock({ root }, 'upgrade-v1', async () => {
		database.exec('BEGIN IMMEDIATE')
		try {
			if (userVersion(database) === 1) {
				await backupV1(path)
				for (const column of usageColumnsV2)
					database.exec(`ALTER TABLE usage ADD COLUMN ${column}`)
				database.exec('PRAGMA user_version = 2')
			}
			database.exec('COMMIT')
		} finally {
			if (database.isTransaction) database.exec('ROLLBACK')
		}
	})
}

export async function openDomainDatabase(path: string): Promise<DatabaseSync> {
	if (!existsSync(path)) {
		throw new DomainProjectError(
			'unsupported_database',
			`Database file does not exist: ${path}`,
			path,
		)
	}
	const database = new DatabaseSync(path)
	try {
		database.exec('PRAGMA busy_timeout = 5000;')
		const version = userVersion(database)
		if (version !== 1 && version !== DOMAIN_DB_VERSION) {
			throw new DomainProjectError(
				'unsupported_database',
				`Unsupported database version ${version}; expected ${DOMAIN_DB_VERSION}`,
				path,
			)
		}
		const existingTables = new Set(
			database
				.prepare(
					"SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
				)
				.all()
				.map((entry) => entry.name),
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
		if (version === 1) await upgradeV1(database, path)
		database.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;')
		ensureDomainAuxiliaryTables(database)
		return database
	} catch (error) {
		database.close()
		throw error
	}
}
