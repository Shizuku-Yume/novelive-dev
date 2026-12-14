import { randomUUID } from 'node:crypto'
import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import { DomainProjectError } from '../errors'
import type {
	AssetDepicts,
	AssetKind,
	AssetRecord,
	AssetScopeLevel,
	AssetStatus,
	AssetVersionOrigin,
	AssetVersionRecord,
	AssetVersionStatus,
} from '../types'
import {
	CapabilityStore,
	createTransactionState,
	escapeLike,
	parseJsonObject,
	parseJsonValue,
	requireRecord,
	type TransactionState,
} from './common'

interface AssetRow {
	work_id: string
	asset_id: string
	kind: AssetKind
	scope_level: AssetScopeLevel
	scope_id: string
	base_asset_id: string | null
	file_path: string
	status: AssetStatus
	active_version_id: string | null
	revision: number
	depicts_json: string | null
	metadata_json: string
	created_at: number
	updated_at: number
}

interface AssetVersionRow {
	version_id: string
	work_id: string
	asset_id: string
	origin: AssetVersionOrigin
	session_id: string | null
	entry_id: string | null
	file_path: string
	status: AssetVersionStatus
	prompt_summary: string | null
	inspection_summary: string | null
	created_at: number
}

function mapAsset(row: AssetRow): AssetRecord {
	return {
		workId: row.work_id,
		assetId: row.asset_id,
		kind: row.kind,
		scopeLevel: row.scope_level,
		scopeId: row.scope_id,
		baseAssetId: row.base_asset_id,
		filePath: row.file_path,
		status: row.status,
		activeVersionId: row.active_version_id,
		revision: row.revision,
		depicts: parseJsonValue<AssetDepicts>(row.depicts_json),
		metadata: parseJsonObject(row.metadata_json),
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	}
}

function mapAssetVersion(row: AssetVersionRow): AssetVersionRecord {
	return {
		versionId: row.version_id,
		workId: row.work_id,
		assetId: row.asset_id,
		origin: row.origin,
		sessionId: row.session_id,
		entryId: row.entry_id,
		filePath: row.file_path,
		status: row.status,
		promptSummary: row.prompt_summary,
		inspectionSummary: row.inspection_summary,
		createdAt: row.created_at,
	}
}

export interface UpsertAssetInput {
	workId: string
	assetId: string
	kind: AssetKind
	scopeLevel: AssetScopeLevel
	scopeId: string
	baseAssetId?: string | null
	filePath: string
	status?: AssetStatus
	activeVersionId?: string | null
	revision?: number
	depicts?: AssetDepicts | null
	metadata?: Record<string, unknown>
	now?: number
}

export interface InsertAssetVersionInput {
	versionId?: string
	workId: string
	assetId: string
	origin: AssetVersionOrigin
	sessionId?: string | null
	entryId?: string | null
	filePath: string
	status?: AssetVersionStatus
	promptSummary?: string | null
	inspectionSummary?: string | null
	now?: number
}

export class AssetStore extends CapabilityStore {
	constructor(
		db: DatabaseSync,
		txState: TransactionState = createTransactionState(),
	) {
		super(db, txState)
	}

	// --- Asset ---

	upsertAsset(input: UpsertAssetInput): AssetRecord {
		const now = input.now ?? Date.now()
		return this.transaction(() => {
			const existing = this.getAsset(input.workId, input.assetId)
			if (!existing) {
				this.db
					.prepare(
						`INSERT INTO asset (
							work_id, asset_id, kind, scope_level, scope_id, base_asset_id,
							file_path, status, active_version_id, revision, depicts_json,
							metadata_json, created_at, updated_at
						) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
					)
					.run(
						input.workId,
						input.assetId,
						input.kind,
						input.scopeLevel,
						input.scopeId,
						input.baseAssetId ?? null,
						input.filePath,
						input.status ?? 'pending',
						input.activeVersionId ?? null,
						input.revision ?? 1,
						input.depicts ? JSON.stringify(input.depicts) : null,
						JSON.stringify(input.metadata ?? {}),
						now,
						now,
					)
			} else {
				const baseAssetId =
					input.baseAssetId !== undefined
						? input.baseAssetId
						: existing.baseAssetId
				const activeVersionId =
					input.activeVersionId !== undefined
						? input.activeVersionId
						: existing.activeVersionId
				const depicts =
					input.depicts !== undefined ? input.depicts : existing.depicts
				this.db
					.prepare(
						`UPDATE asset
						SET kind = ?, scope_level = ?, scope_id = ?, base_asset_id = ?,
							file_path = ?, status = ?, active_version_id = ?, revision = ?,
							depicts_json = ?, metadata_json = ?, updated_at = ?
						WHERE work_id = ? AND asset_id = ?`,
					)
					.run(
						input.kind,
						input.scopeLevel,
						input.scopeId,
						baseAssetId,
						input.filePath,
						input.status ?? existing.status,
						activeVersionId,
						input.revision ?? existing.revision,
						depicts ? JSON.stringify(depicts) : null,
						JSON.stringify(input.metadata ?? existing.metadata),
						now,
						input.workId,
						input.assetId,
					)
			}
			return requireRecord(
				this.getAsset(input.workId, input.assetId),
				'Asset',
				`${input.workId}/${input.assetId}`,
			)
		})
	}

	getAsset(workId: string, assetId: string): AssetRecord | undefined {
		const row = this.db
			.prepare('SELECT * FROM asset WHERE work_id = ? AND asset_id = ?')
			.get(workId, assetId) as AssetRow | undefined
		return row ? mapAsset(row) : undefined
	}

	listAssets(
		workId: string,
		filter?: {
			kind?: AssetKind
			status?: AssetStatus
			scopeLevel?: AssetScopeLevel
			scopeId?: string
		},
	): AssetRecord[] {
		const clauses = ['work_id = ?']
		const params: SQLInputValue[] = [workId]
		if (filter?.kind) {
			clauses.push('kind = ?')
			params.push(filter.kind)
		}
		if (filter?.status) {
			clauses.push('status = ?')
			params.push(filter.status)
		}
		if (filter?.scopeLevel) {
			clauses.push('scope_level = ?')
			params.push(filter.scopeLevel)
		}
		if (filter?.scopeId) {
			clauses.push('scope_id = ?')
			params.push(filter.scopeId)
		}
		const rows = this.db
			.prepare(
				`SELECT * FROM asset WHERE ${clauses.join(' AND ')} ORDER BY created_at ASC, asset_id ASC`,
			)
			.all(...params) as unknown as AssetRow[]
		return rows.map(mapAsset)
	}

	listDependentAssets(workId: string, baseAssetId: string): AssetRecord[] {
		const prefixPattern = `${escapeLike(baseAssetId)}/%`
		const rows = this.db
			.prepare(
				`SELECT * FROM asset
				WHERE work_id = ?
				AND (
					base_asset_id = ?
					OR (asset_id LIKE ? ESCAPE '\\' AND asset_id != ?)
				)
				ORDER BY created_at ASC, asset_id ASC`,
			)
			.all(
				workId,
				baseAssetId,
				prefixPattern,
				baseAssetId,
			) as unknown as AssetRow[]
		return rows.map(mapAsset)
	}

	bumpAssetRevision(workId: string, assetId: string, now = Date.now()): number {
		const row = this.db
			.prepare(
				`UPDATE asset SET revision = revision + 1, updated_at = ?
				WHERE work_id = ? AND asset_id = ? RETURNING revision`,
			)
			.get(now, workId, assetId) as { revision: number } | undefined
		if (!row) {
			throw new DomainProjectError(
				'not_found',
				`Asset not found: ${workId}/${assetId}`,
				assetId,
			)
		}
		return row.revision
	}

	updateAssetStatus(
		workId: string,
		assetId: string,
		status: AssetStatus,
		options?: { bumpRevision?: boolean; filePath?: string; now?: number },
	): AssetRecord {
		const now = options?.now ?? Date.now()
		return this.transaction(() => {
			const existing = this.getAsset(workId, assetId)
			if (!existing) {
				throw new DomainProjectError(
					'not_found',
					`Asset not found: ${workId}/${assetId}`,
					assetId,
				)
			}
			const revision = options?.bumpRevision
				? existing.revision + 1
				: existing.revision
			const filePath = options?.filePath ?? existing.filePath
			this.db
				.prepare(
					`UPDATE asset
					SET status = ?, file_path = ?, revision = ?, updated_at = ?
					WHERE work_id = ? AND asset_id = ?`,
				)
				.run(status, filePath, revision, now, workId, assetId)
			return requireRecord(
				this.getAsset(workId, assetId),
				'Asset',
				`${workId}/${assetId}`,
			)
		})
	}

	// --- AssetVersion ---

	insertAssetVersion(input: InsertAssetVersionInput): AssetVersionRecord {
		const versionId = input.versionId ?? randomUUID()
		const now = input.now ?? Date.now()
		this.db
			.prepare(
				`INSERT INTO asset_version (
					version_id, work_id, asset_id, origin, session_id, entry_id,
					file_path, status, prompt_summary, inspection_summary, created_at
				) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			)
			.run(
				versionId,
				input.workId,
				input.assetId,
				input.origin,
				input.sessionId ?? null,
				input.entryId ?? null,
				input.filePath,
				input.status ?? 'candidate',
				input.promptSummary ?? null,
				input.inspectionSummary ?? null,
				now,
			)
		return requireRecord(
			this.getAssetVersion(versionId),
			'AssetVersion',
			versionId,
		)
	}

	getAssetVersion(versionId: string): AssetVersionRecord | undefined {
		const row = this.db
			.prepare('SELECT * FROM asset_version WHERE version_id = ?')
			.get(versionId) as AssetVersionRow | undefined
		return row ? mapAssetVersion(row) : undefined
	}

	listAssetVersions(workId: string, assetId: string): AssetVersionRecord[] {
		const rows = this.db
			.prepare(
				`SELECT * FROM asset_version
				WHERE work_id = ? AND asset_id = ?
				ORDER BY created_at ASC, rowid ASC`,
			)
			.all(workId, assetId) as unknown as AssetVersionRow[]
		return rows.map(mapAssetVersion)
	}

	adoptAssetVersion(
		workId: string,
		assetId: string,
		versionId: string,
		options?: number | { now?: number; activeFilePath?: string },
	): {
		asset: AssetRecord
		version: AssetVersionRecord
		previousVersionId: string | null
	} {
		const now =
			typeof options === 'number' ? options : (options?.now ?? Date.now())
		const activeFilePath =
			typeof options === 'number' ? undefined : options?.activeFilePath
		return this.transaction(() => {
			const asset = this.getAsset(workId, assetId)
			if (!asset) {
				throw new DomainProjectError(
					'not_found',
					`Asset not found: ${workId}/${assetId}`,
					assetId,
				)
			}
			const target = this.getAssetVersion(versionId)
			if (!target || target.workId !== workId || target.assetId !== assetId) {
				throw new DomainProjectError(
					'not_found',
					`Asset version not found for ${workId}/${assetId}: ${versionId}`,
					versionId,
				)
			}
			const previousVersionId = asset.activeVersionId

			this.db
				.prepare(
					`UPDATE asset_version SET status = 'candidate'
					WHERE work_id = ? AND asset_id = ? AND status = 'adopted' AND version_id != ?`,
				)
				.run(workId, assetId, versionId)

			this.db
				.prepare(
					"UPDATE asset_version SET status = 'adopted' WHERE version_id = ?",
				)
				.run(versionId)

			this.db
				.prepare(
					`UPDATE asset
					SET active_version_id = ?, file_path = ?, status = 'drawn',
						revision = revision + 1, updated_at = ?
					WHERE work_id = ? AND asset_id = ?`,
				)
				.run(versionId, activeFilePath ?? target.filePath, now, workId, assetId)

			return {
				asset: requireRecord(
					this.getAsset(workId, assetId),
					'Asset',
					`${workId}/${assetId}`,
				),
				version: requireRecord(
					this.getAssetVersion(versionId),
					'AssetVersion',
					versionId,
				),
				previousVersionId,
			}
		})
	}

	rejectAssetVersion(versionId: string): AssetVersionRecord {
		return this.transaction(() => {
			const existing = this.getAssetVersion(versionId)
			if (!existing) {
				throw new DomainProjectError(
					'not_found',
					`Asset version not found: ${versionId}`,
					versionId,
				)
			}
			if (existing.status === 'adopted') {
				throw new DomainProjectError(
					'conflict',
					`Cannot reject currently adopted asset version: ${versionId}`,
					versionId,
				)
			}
			this.db
				.prepare(
					"UPDATE asset_version SET status = 'rejected' WHERE version_id = ?",
				)
				.run(versionId)
			return requireRecord(
				this.getAssetVersion(versionId),
				'AssetVersion',
				versionId,
			)
		})
	}
}
