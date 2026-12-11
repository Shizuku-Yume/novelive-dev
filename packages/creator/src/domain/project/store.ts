import { randomUUID } from 'node:crypto'
import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import {
	arr,
	bool,
	compile,
	int,
	map,
	obj,
	oneOf,
	opt,
	str,
	unknown,
} from '@earendil-works/pi-schema'
import { DomainProjectError } from './errors'
import {
	type AnchorKind,
	type AssetDepicts,
	type AssetKind,
	type AssetRecord,
	type AssetScopeLevel,
	type AssetStatus,
	type AssetVersionOrigin,
	type AssetVersionRecord,
	type AssetVersionStatus,
	type ChapterRecord,
	type ChapterStatus,
	CREW_ROLES,
	type CrewRole,
	type EntryKind,
	type MessageFocus,
	type ProposalRecord,
	type ProposalStatus,
	type ProposalTargetKind,
	type ProposalTier,
	type RoleRuleRecord,
	type RuleRole,
	type SessionEntryRecord,
	type SessionOrigin,
	type SessionRecord,
	type SessionStatus,
	type UsageRecord,
	type UsageSummaryRow,
	WORKFLOW_GATES,
	type WorkflowPlanRecord,
	type WorkflowScopeKind,
	type WorkflowStep,
	type WorkRecord,
	type WorkStatus,
} from './types'

const workflowStepSchema = obj({
	stepId: str({ minLength: 1 }),
	role: oneOf([...CREW_ROLES]),
	enabled: bool(),
	gate: oneOf([...WORKFLOW_GATES]),
	maxRetries: opt(int({ minimum: 0 })),
	options: opt(map(unknown())),
})

const workflowStepsValidator = compile(arr(workflowStepSchema))

function escapeLike(value: string): string {
	return value
		.replaceAll('\\', '\\\\')
		.replaceAll('%', '\\%')
		.replaceAll('_', '\\_')
}

function parseJsonObject(raw: string): Record<string, unknown> {
	const parsed = JSON.parse(raw) as unknown
	if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
		throw new DomainProjectError('invalid_document', 'Expected JSON object')
	}
	return parsed as Record<string, unknown>
}

function parseJsonValue<T>(raw: string | null): T | null {
	if (raw === null) return null
	return JSON.parse(raw) as T
}

function requireRecord<T>(value: T | undefined, label: string, id: string): T {
	if (value === undefined) {
		throw new DomainProjectError('not_found', `${label} not found: ${id}`, id)
	}
	return value
}

interface WorkRow {
	work_id: string
	volume_id: string
	title: string
	status: WorkStatus
	revision: number
	metadata_json: string
	created_at: number
	updated_at: number
}

interface ChapterRow {
	work_id: string
	chapter_id: string
	volume_id: string
	title: string
	seq: number
	status: ChapterStatus
	published: number
	revision: number
	created_at: number
	updated_at: number
}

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

interface ProposalRow {
	proposal_id: string
	work_id: string
	session_id: string
	entry_id: string | null
	action_kind: string
	tier: ProposalTier
	status: ProposalStatus
	target_kind: ProposalTargetKind
	target_id: string
	target_revision: number
	summary_json: string
	undo_snapshot_json: string | null
	created_at: number
	resolved_at: number | null
}

interface WorkflowPlanRow {
	plan_id: string
	work_id: string
	scope_kind: WorkflowScopeKind
	scope_id: string
	steps_json: string
	updated_by: string
	updated_at: number
}

interface RoleRuleRow {
	rule_id: string
	work_id: string
	role: RuleRole
	scope_chapter_id: string | null
	text: string
	enabled: number
	source_session_id: string | null
	created_at: number
}

interface UsageRow {
	usage_id: string
	work_id: string
	session_id: string | null
	role: CrewRole
	model: string
	connection: string
	input_tokens: number
	output_tokens: number
	cache_read_tokens: number
	cache_write_tokens: number
	image_count: number
	cost_usd: number
	cost_priced: number
	created_at: number
}

interface UsageAggregateRow {
	group_key: string
	input_tokens: number
	output_tokens: number
	cache_read_tokens: number
	cache_write_tokens: number
	image_count: number
	cost_usd: number
	unpriced_count: number
	entry_count: number
}

function mapWork(row: WorkRow): WorkRecord {
	return {
		workId: row.work_id,
		volumeId: row.volume_id,
		title: row.title,
		status: row.status,
		revision: row.revision,
		metadata: parseJsonObject(row.metadata_json),
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	}
}

function mapChapter(row: ChapterRow): ChapterRecord {
	return {
		workId: row.work_id,
		chapterId: row.chapter_id,
		volumeId: row.volume_id,
		title: row.title,
		seq: row.seq,
		status: row.status,
		published: row.published === 1,
		revision: row.revision,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	}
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

function mapProposal(row: ProposalRow): ProposalRecord {
	return {
		proposalId: row.proposal_id,
		workId: row.work_id,
		sessionId: row.session_id,
		entryId: row.entry_id,
		actionKind: row.action_kind,
		tier: row.tier,
		status: row.status,
		targetKind: row.target_kind,
		targetId: row.target_id,
		targetRevision: row.target_revision,
		summary: parseJsonObject(row.summary_json),
		undoSnapshot:
			row.undo_snapshot_json === null
				? undefined
				: (JSON.parse(row.undo_snapshot_json) as unknown),
		createdAt: row.created_at,
		resolvedAt: row.resolved_at,
	}
}

function mapWorkflowPlan(row: WorkflowPlanRow): WorkflowPlanRecord {
	return {
		planId: row.plan_id,
		workId: row.work_id,
		scopeKind: row.scope_kind,
		scopeId: row.scope_id,
		steps: JSON.parse(row.steps_json) as WorkflowStep[],
		updatedBy: row.updated_by,
		updatedAt: row.updated_at,
	}
}

function mapRoleRule(row: RoleRuleRow): RoleRuleRecord {
	return {
		ruleId: row.rule_id,
		workId: row.work_id,
		role: row.role,
		scopeChapterId: row.scope_chapter_id,
		text: row.text,
		enabled: row.enabled === 1,
		sourceSessionId: row.source_session_id,
		createdAt: row.created_at,
	}
}

function mapUsage(row: UsageRow): UsageRecord {
	return {
		usageId: row.usage_id,
		workId: row.work_id,
		sessionId: row.session_id,
		role: row.role,
		model: row.model,
		connection: row.connection,
		inputTokens: row.input_tokens,
		outputTokens: row.output_tokens,
		cacheReadTokens: row.cache_read_tokens,
		cacheWriteTokens: row.cache_write_tokens,
		imageCount: row.image_count,
		costUsd: row.cost_usd,
		costPriced: row.cost_priced === 1,
		createdAt: row.created_at,
	}
}

export interface UpsertWorkInput {
	workId: string
	volumeId: string
	title: string
	status?: WorkStatus
	revision?: number
	metadata?: Record<string, unknown>
	now?: number
}

export interface UpsertChapterInput {
	workId: string
	chapterId: string
	volumeId: string
	title: string
	seq: number
	status?: ChapterStatus
	published?: boolean
	revision?: number
	now?: number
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

export interface CreateProposalInput {
	proposalId?: string
	workId: string
	sessionId: string
	entryId?: string | null
	actionKind: string
	tier: ProposalTier
	status?: ProposalStatus
	targetKind: ProposalTargetKind
	targetId: string
	targetRevision: number
	summary: Record<string, unknown>
	undoSnapshot?: unknown
	now?: number
}

export type ClaimProposalResult =
	| { claimed: true; proposal: ProposalRecord }
	| {
			claimed: false
			reason: 'already_resolved' | 'not_found'
			currentStatus?: ProposalStatus
	  }

export type ApproveProposalResult<T> =
	| { ok: true; proposal: ProposalRecord; result: T }
	| {
			ok: false
			reason: 'already_resolved' | 'not_found'
			currentStatus?: ProposalStatus
	  }

export type RejectProposalResult =
	| { ok: true; proposal: ProposalRecord }
	| {
			ok: false
			reason: 'already_resolved' | 'not_found'
			currentStatus?: ProposalStatus
	  }

export type UndoProposalResult<T> =
	| { ok: true; proposal: ProposalRecord; result: T }
	| {
			ok: false
			reason:
				| 'not_found'
				| 'not_undoable'
				| 'invalid_status'
				| 'missing_snapshot'
				| 'target_not_found'
			currentStatus?: ProposalStatus
	  }
	| {
			ok: false
			reason: 'revision_conflict'
			expectedRevision: number
			actualRevision: number
	  }

export interface UpsertWorkflowPlanInput {
	planId?: string
	workId: string
	scopeKind: WorkflowScopeKind
	scopeId: string
	steps: WorkflowStep[]
	updatedBy: string
	now?: number
}

export interface AddRoleRuleInput {
	ruleId?: string
	workId: string
	role: RuleRole
	scopeChapterId?: string | null
	text: string
	enabled?: boolean
	sourceSessionId?: string | null
	now?: number
}

export interface RecordUsageInput {
	usageId?: string
	workId: string
	sessionId?: string | null
	role: CrewRole
	model: string
	connection: string
	inputTokens?: number
	outputTokens?: number
	cacheReadTokens?: number
	cacheWriteTokens?: number
	imageCount?: number
	costUsd?: number
	costPriced?: boolean
	now?: number
}

export class ProjectStore {
	private inTx = false

	constructor(private readonly db: DatabaseSync) {}

	private transaction<T>(fn: () => T): T {
		if (this.inTx) return fn()
		this.db.exec('BEGIN IMMEDIATE')
		this.inTx = true
		try {
			const result = fn()
			this.db.exec('COMMIT')
			return result
		} catch (error) {
			try {
				this.db.exec('ROLLBACK')
			} catch {
				// Ignore rollback failure after an earlier error.
			}
			throw error
		} finally {
			this.inTx = false
		}
	}

	/** Run synchronous state changes under one SQLite transaction. */
	runInTransaction<T>(fn: () => T): T {
		return this.transaction(fn)
	}

	// --- Work ---

	upsertWork(input: UpsertWorkInput): WorkRecord {
		const now = input.now ?? Date.now()
		return this.transaction(() => {
			const existing = this.getWork(input.workId)
			if (!existing) {
				this.db
					.prepare(
						`INSERT INTO work (
							work_id, volume_id, title, status, revision, metadata_json, created_at, updated_at
						) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
					)
					.run(
						input.workId,
						input.volumeId,
						input.title,
						input.status ?? 'idle',
						input.revision ?? 1,
						JSON.stringify(input.metadata ?? {}),
						now,
						now,
					)
			} else {
				this.db
					.prepare(
						`UPDATE work
						SET volume_id = ?, title = ?, status = ?, revision = ?, metadata_json = ?, updated_at = ?
						WHERE work_id = ?`,
					)
					.run(
						input.volumeId,
						input.title,
						input.status ?? existing.status,
						input.revision ?? existing.revision,
						JSON.stringify(input.metadata ?? existing.metadata),
						now,
						input.workId,
					)
			}
			return requireRecord(this.getWork(input.workId), 'Work', input.workId)
		})
	}

	getWork(workId: string): WorkRecord | undefined {
		const row = this.db
			.prepare('SELECT * FROM work WHERE work_id = ?')
			.get(workId) as WorkRow | undefined
		return row ? mapWork(row) : undefined
	}

	listWorks(): WorkRecord[] {
		const rows = this.db
			.prepare('SELECT * FROM work ORDER BY created_at ASC, work_id ASC')
			.all() as unknown as WorkRow[]
		return rows.map(mapWork)
	}

	bumpWorkRevision(workId: string, now = Date.now()): number {
		const row = this.db
			.prepare(
				'UPDATE work SET revision = revision + 1, updated_at = ? WHERE work_id = ? RETURNING revision',
			)
			.get(now, workId) as { revision: number } | undefined
		if (!row) {
			throw new DomainProjectError(
				'not_found',
				`Work not found: ${workId}`,
				workId,
			)
		}
		return row.revision
	}

	updateWorkStatus(
		workId: string,
		status: WorkStatus,
		now = Date.now(),
	): WorkRecord {
		const result = this.db
			.prepare('UPDATE work SET status = ?, updated_at = ? WHERE work_id = ?')
			.run(status, now, workId)
		if (Number(result.changes) === 0) {
			throw new DomainProjectError(
				'not_found',
				`Work not found: ${workId}`,
				workId,
			)
		}
		return requireRecord(this.getWork(workId), 'Work', workId)
	}

	// --- Chapter ---

	upsertChapter(input: UpsertChapterInput): ChapterRecord {
		const now = input.now ?? Date.now()
		return this.transaction(() => {
			const existing = this.getChapter(input.workId, input.chapterId)
			if (!existing) {
				this.db
					.prepare(
						`INSERT INTO chapter (
							work_id, chapter_id, volume_id, title, seq, status, published, revision, created_at, updated_at
						) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
					)
					.run(
						input.workId,
						input.chapterId,
						input.volumeId,
						input.title,
						input.seq,
						input.status ?? 'pending',
						input.published ? 1 : 0,
						input.revision ?? 1,
						now,
						now,
					)
			} else {
				this.db
					.prepare(
						`UPDATE chapter
						SET volume_id = ?, title = ?, seq = ?, status = ?, published = ?, revision = ?, updated_at = ?
						WHERE work_id = ? AND chapter_id = ?`,
					)
					.run(
						input.volumeId,
						input.title,
						input.seq,
						input.status ?? existing.status,
						(input.published ?? existing.published) ? 1 : 0,
						input.revision ?? existing.revision,
						now,
						input.workId,
						input.chapterId,
					)
			}
			return requireRecord(
				this.getChapter(input.workId, input.chapterId),
				'Chapter',
				`${input.workId}/${input.chapterId}`,
			)
		})
	}

	getChapter(workId: string, chapterId: string): ChapterRecord | undefined {
		const row = this.db
			.prepare('SELECT * FROM chapter WHERE work_id = ? AND chapter_id = ?')
			.get(workId, chapterId) as ChapterRow | undefined
		return row ? mapChapter(row) : undefined
	}

	listChapters(workId: string): ChapterRecord[] {
		const rows = this.db
			.prepare(
				'SELECT * FROM chapter WHERE work_id = ? ORDER BY seq ASC, chapter_id ASC',
			)
			.all(workId) as unknown as ChapterRow[]
		return rows.map(mapChapter)
	}

	bumpChapterRevision(
		workId: string,
		chapterId: string,
		now = Date.now(),
	): number {
		const row = this.db
			.prepare(
				`UPDATE chapter SET revision = revision + 1, updated_at = ?
				WHERE work_id = ? AND chapter_id = ? RETURNING revision`,
			)
			.get(now, workId, chapterId) as { revision: number } | undefined
		if (!row) {
			throw new DomainProjectError(
				'not_found',
				`Chapter not found: ${workId}/${chapterId}`,
				chapterId,
			)
		}
		return row.revision
	}

	updateChapterStatus(
		workId: string,
		chapterId: string,
		status: ChapterStatus,
		options?: { published?: boolean; bumpRevision?: boolean; now?: number },
	): ChapterRecord {
		const now = options?.now ?? Date.now()
		return this.transaction(() => {
			const existing = this.getChapter(workId, chapterId)
			if (!existing) {
				throw new DomainProjectError(
					'not_found',
					`Chapter not found: ${workId}/${chapterId}`,
					chapterId,
				)
			}
			const published = options?.published ?? existing.published
			const revision = options?.bumpRevision
				? existing.revision + 1
				: existing.revision
			this.db
				.prepare(
					`UPDATE chapter
					SET status = ?, published = ?, revision = ?, updated_at = ?
					WHERE work_id = ? AND chapter_id = ?`,
				)
				.run(status, published ? 1 : 0, revision, now, workId, chapterId)
			return requireRecord(
				this.getChapter(workId, chapterId),
				'Chapter',
				`${workId}/${chapterId}`,
			)
		})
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

	// --- Proposals ---

	createProposal(input: CreateProposalInput): ProposalRecord {
		const proposalId = input.proposalId ?? randomUUID()
		const now = input.now ?? Date.now()
		this.db
			.prepare(
				`INSERT INTO proposal (
					proposal_id, work_id, session_id, entry_id, action_kind, tier, status,
					target_kind, target_id, target_revision, summary_json, undo_snapshot_json,
					created_at, resolved_at
				) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			)
			.run(
				proposalId,
				input.workId,
				input.sessionId,
				input.entryId ?? null,
				input.actionKind,
				input.tier,
				input.status ?? 'pending',
				input.targetKind,
				input.targetId,
				input.targetRevision,
				JSON.stringify(input.summary),
				input.undoSnapshot === undefined
					? null
					: JSON.stringify(input.undoSnapshot),
				now,
				null,
			)
		return requireRecord(this.getProposal(proposalId), 'Proposal', proposalId)
	}

	getProposal(proposalId: string): ProposalRecord | undefined {
		const row = this.db
			.prepare('SELECT * FROM proposal WHERE proposal_id = ?')
			.get(proposalId) as ProposalRow | undefined
		return row ? mapProposal(row) : undefined
	}

	listProposals(
		workId: string,
		filter?: {
			status?: ProposalStatus
			sessionId?: string
			tier?: ProposalTier
		},
	): ProposalRecord[] {
		const clauses = ['work_id = ?']
		const params: SQLInputValue[] = [workId]
		if (filter?.status) {
			clauses.push('status = ?')
			params.push(filter.status)
		}
		if (filter?.sessionId) {
			clauses.push('session_id = ?')
			params.push(filter.sessionId)
		}
		if (filter?.tier) {
			clauses.push('tier = ?')
			params.push(filter.tier)
		}
		const rows = this.db
			.prepare(
				`SELECT * FROM proposal WHERE ${clauses.join(' AND ')} ORDER BY created_at ASC, rowid ASC`,
			)
			.all(...params) as unknown as ProposalRow[]
		return rows.map(mapProposal)
	}

	claimPendingProposal(
		proposalId: string,
		now = Date.now(),
	): ClaimProposalResult {
		const result = this.db
			.prepare(
				`UPDATE proposal SET status = 'approved', resolved_at = ?
				WHERE proposal_id = ? AND status = 'pending'`,
			)
			.run(now, proposalId)
		if (Number(result.changes) === 1) {
			return {
				claimed: true,
				proposal: requireRecord(
					this.getProposal(proposalId),
					'Proposal',
					proposalId,
				),
			}
		}
		const existing = this.getProposal(proposalId)
		if (!existing) {
			return { claimed: false, reason: 'not_found' }
		}
		return {
			claimed: false,
			reason: 'already_resolved',
			currentStatus: existing.status,
		}
	}

	async approveProposal<T = void>(
		proposalId: string,
		execute?: (proposal: ProposalRecord) => Promise<T> | T,
	): Promise<ApproveProposalResult<T>> {
		const claim = this.claimPendingProposal(proposalId)
		if (!claim.claimed) {
			return {
				ok: false,
				reason: claim.reason,
				...(claim.currentStatus ? { currentStatus: claim.currentStatus } : {}),
			}
		}
		if (!execute) {
			return {
				ok: true,
				proposal: claim.proposal,
				result: undefined as T,
			}
		}
		const result = await execute(claim.proposal)
		this.db
			.prepare(
				"UPDATE proposal SET status = 'executed' WHERE proposal_id = ? AND status = 'approved'",
			)
			.run(proposalId)
		return {
			ok: true,
			proposal: requireRecord(
				this.getProposal(proposalId),
				'Proposal',
				proposalId,
			),
			result,
		}
	}

	rejectProposal(proposalId: string, now = Date.now()): RejectProposalResult {
		const result = this.db
			.prepare(
				`UPDATE proposal SET status = 'rejected', resolved_at = ?
				WHERE proposal_id = ? AND status = 'pending'`,
			)
			.run(now, proposalId)
		if (Number(result.changes) === 1) {
			return {
				ok: true,
				proposal: requireRecord(
					this.getProposal(proposalId),
					'Proposal',
					proposalId,
				),
			}
		}
		const existing = this.getProposal(proposalId)
		if (!existing) {
			return { ok: false, reason: 'not_found' }
		}
		return {
			ok: false,
			reason: 'already_resolved',
			currentStatus: existing.status,
		}
	}

	getTargetRevision(
		workId: string,
		targetKind: ProposalTargetKind,
		targetId: string,
	): number | undefined {
		switch (targetKind) {
			case 'work': {
				const row = this.db
					.prepare('SELECT revision FROM work WHERE work_id = ?')
					.get(targetId) as { revision: number } | undefined
				return row?.revision
			}
			case 'chapter': {
				const row = this.db
					.prepare(
						'SELECT revision FROM chapter WHERE work_id = ? AND chapter_id = ?',
					)
					.get(workId, targetId) as { revision: number } | undefined
				return row?.revision
			}
			case 'asset': {
				const row = this.db
					.prepare(
						'SELECT revision FROM asset WHERE work_id = ? AND asset_id = ?',
					)
					.get(workId, targetId) as { revision: number } | undefined
				return row?.revision
			}
			case 'bible':
			case 'workflow':
			case 'rule':
				return undefined
		}
	}

	async undoProposal<T = void>(
		proposalId: string,
		options: {
			signal?: AbortSignal
			getCurrentRevision?: (
				proposal: ProposalRecord,
			) => Promise<number | undefined> | number | undefined
			applyRollback: (
				snapshot: unknown,
				proposal: ProposalRecord,
			) => Promise<T> | T
		},
	): Promise<UndoProposalResult<T>> {
		const proposal = this.getProposal(proposalId)
		if (!proposal) {
			return { ok: false, reason: 'not_found' }
		}
		if (proposal.tier !== 'undoable') {
			return {
				ok: false,
				reason: 'not_undoable',
				currentStatus: proposal.status,
			}
		}
		if (proposal.status !== 'executed' && proposal.status !== 'approved') {
			return {
				ok: false,
				reason: 'invalid_status',
				currentStatus: proposal.status,
			}
		}
		if (proposal.undoSnapshot === undefined) {
			return {
				ok: false,
				reason: 'missing_snapshot',
				currentStatus: proposal.status,
			}
		}

		const actualRevision = options.getCurrentRevision
			? await options.getCurrentRevision(proposal)
			: this.getTargetRevision(
					proposal.workId,
					proposal.targetKind,
					proposal.targetId,
				)
		options.signal?.throwIfAborted()
		if (actualRevision === undefined) {
			return {
				ok: false,
				reason: 'target_not_found',
				currentStatus: proposal.status,
			}
		}
		if (actualRevision !== proposal.targetRevision) {
			this.db
				.prepare(
					`UPDATE proposal SET status = 'conflict'
					WHERE proposal_id = ? AND status IN ('executed', 'approved')`,
				)
				.run(proposalId)
			return {
				ok: false,
				reason: 'revision_conflict',
				expectedRevision: proposal.targetRevision,
				actualRevision,
			}
		}
		options.signal?.throwIfAborted()

		const previousStatus = proposal.status
		const claim = this.db
			.prepare(
				`UPDATE proposal SET status = 'undone', resolved_at = ?
				WHERE proposal_id = ? AND status IN ('executed', 'approved')`,
			)
			.run(Date.now(), proposalId)
		if (Number(claim.changes) !== 1) {
			const latest = this.getProposal(proposalId)
			return {
				ok: false,
				reason: 'invalid_status',
				currentStatus: latest?.status,
			}
		}
		let result: T
		try {
			options.signal?.throwIfAborted()
			result = await options.applyRollback(proposal.undoSnapshot, proposal)
		} catch (error) {
			this.db
				.prepare(
					`UPDATE proposal SET status = ?, resolved_at = ?
					WHERE proposal_id = ? AND status = 'undone'`,
				)
				.run(previousStatus, proposal.resolvedAt ?? null, proposalId)
			throw error
		}
		return {
			ok: true,
			proposal: requireRecord(
				this.getProposal(proposalId),
				'Proposal',
				proposalId,
			),
			result,
		}
	}

	// --- WorkflowPlan ---

	upsertWorkflowPlan(input: UpsertWorkflowPlanInput): WorkflowPlanRecord {
		const validated = workflowStepsValidator.validate(input.steps)
		if (!validated.ok) {
			throw new DomainProjectError(
				'invalid_document',
				`Invalid workflow steps: ${JSON.stringify(validated.errors)}`,
				`${input.scopeKind}:${input.scopeId}`,
			)
		}
		const seenStepIds = new Set<string>()
		for (const step of validated.value) {
			if (seenStepIds.has(step.stepId)) {
				throw new DomainProjectError(
					'invalid_document',
					`Duplicate workflow stepId: ${step.stepId}`,
					step.stepId,
				)
			}
			seenStepIds.add(step.stepId)
		}

		const now = input.now ?? Date.now()
		const stepsJson = JSON.stringify(validated.value)
		return this.transaction(() => {
			const existing = this.getWorkflowPlan(
				input.workId,
				input.scopeKind,
				input.scopeId,
			)
			if (!existing) {
				this.db
					.prepare(
						`INSERT INTO workflow_plan (
							plan_id, work_id, scope_kind, scope_id, steps_json, updated_by, updated_at
						) VALUES (?, ?, ?, ?, ?, ?, ?)`,
					)
					.run(
						input.planId ?? randomUUID(),
						input.workId,
						input.scopeKind,
						input.scopeId,
						stepsJson,
						input.updatedBy,
						now,
					)
			} else {
				this.db
					.prepare(
						`UPDATE workflow_plan
						SET steps_json = ?, updated_by = ?, updated_at = ?
						WHERE work_id = ? AND scope_kind = ? AND scope_id = ?`,
					)
					.run(
						stepsJson,
						input.updatedBy,
						now,
						input.workId,
						input.scopeKind,
						input.scopeId,
					)
			}
			return requireRecord(
				this.getWorkflowPlan(input.workId, input.scopeKind, input.scopeId),
				'WorkflowPlan',
				`${input.scopeKind}:${input.scopeId}`,
			)
		})
	}

	getWorkflowPlan(
		workId: string,
		scopeKind: WorkflowScopeKind,
		scopeId: string,
	): WorkflowPlanRecord | undefined {
		const row = this.db
			.prepare(
				'SELECT * FROM workflow_plan WHERE work_id = ? AND scope_kind = ? AND scope_id = ?',
			)
			.get(workId, scopeKind, scopeId) as WorkflowPlanRow | undefined
		return row ? mapWorkflowPlan(row) : undefined
	}
	deleteWorkflowPlan(
		workId: string,
		scopeKind: WorkflowScopeKind,
		scopeId: string,
	): boolean {
		const result = this.db
			.prepare(
				'DELETE FROM workflow_plan WHERE work_id = ? AND scope_kind = ? AND scope_id = ?',
			)
			.run(workId, scopeKind, scopeId)
		return Number(result.changes) > 0
	}

	resolveWorkflowPlan(
		workId: string,
		scope?: { volumeId?: string; chapterId?: string },
	): WorkflowStep[] {
		const layers: WorkflowStep[][] = []
		const workPlan = this.getWorkflowPlan(workId, 'work', workId)
		if (workPlan) layers.push(workPlan.steps)
		if (scope?.volumeId) {
			const volumePlan = this.getWorkflowPlan(workId, 'volume', scope.volumeId)
			if (volumePlan) layers.push(volumePlan.steps)
		}
		if (scope?.chapterId) {
			const chapterPlan = this.getWorkflowPlan(
				workId,
				'chapter',
				scope.chapterId,
			)
			if (chapterPlan) layers.push(chapterPlan.steps)
		}

		const merged: WorkflowStep[] = []
		const indexById = new Map<string, number>()
		for (const layer of layers) {
			for (const step of layer) {
				const existingIndex = indexById.get(step.stepId)
				if (existingIndex !== undefined) {
					merged[existingIndex] = step
				} else {
					indexById.set(step.stepId, merged.length)
					merged.push(step)
				}
			}
		}
		return merged
	}

	// --- RoleRule ---

	addRoleRule(input: AddRoleRuleInput): RoleRuleRecord {
		const ruleId = input.ruleId ?? randomUUID()
		const now = input.now ?? Date.now()
		this.db
			.prepare(
				`INSERT INTO role_rule (
					rule_id, work_id, role, scope_chapter_id, text, enabled, source_session_id, created_at
				) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
			)
			.run(
				ruleId,
				input.workId,
				input.role,
				input.scopeChapterId ?? null,
				input.text,
				(input.enabled ?? true) ? 1 : 0,
				input.sourceSessionId ?? null,
				now,
			)
		const row = this.db
			.prepare('SELECT * FROM role_rule WHERE rule_id = ?')
			.get(ruleId) as unknown as RoleRuleRow
		return mapRoleRule(row)
	}

	listRoleRules(
		workId: string,
		filter?: { role?: CrewRole; chapterId?: string; enabledOnly?: boolean },
	): RoleRuleRecord[] {
		const clauses = ['work_id = ?']
		const params: SQLInputValue[] = [workId]
		if (filter?.role) {
			clauses.push("role IN (?, 'all')")
			params.push(filter.role)
		}
		if (filter?.chapterId) {
			clauses.push('(scope_chapter_id IS NULL OR scope_chapter_id = ?)')
			params.push(filter.chapterId)
		}
		if (filter?.enabledOnly) {
			clauses.push('enabled = 1')
		}
		const rows = this.db
			.prepare(
				`SELECT * FROM role_rule WHERE ${clauses.join(' AND ')} ORDER BY created_at ASC, rowid ASC`,
			)
			.all(...params) as unknown as RoleRuleRow[]
		return rows.map(mapRoleRule)
	}

	toggleRoleRule(ruleId: string, enabled?: boolean): RoleRuleRecord {
		return this.transaction(() => {
			const existing = this.db
				.prepare('SELECT * FROM role_rule WHERE rule_id = ?')
				.get(ruleId) as RoleRuleRow | undefined
			if (!existing) {
				throw new DomainProjectError(
					'not_found',
					`Role rule not found: ${ruleId}`,
					ruleId,
				)
			}
			const nextEnabled =
				enabled !== undefined
					? enabled
						? 1
						: 0
					: existing.enabled === 1
						? 0
						: 1
			this.db
				.prepare('UPDATE role_rule SET enabled = ? WHERE rule_id = ?')
				.run(nextEnabled, ruleId)
			const updated = this.db
				.prepare('SELECT * FROM role_rule WHERE rule_id = ?')
				.get(ruleId) as unknown as RoleRuleRow
			return mapRoleRule(updated)
		})
	}

	deleteRoleRule(ruleId: string): boolean {
		const result = this.db
			.prepare('DELETE FROM role_rule WHERE rule_id = ?')
			.run(ruleId)
		return Number(result.changes) > 0
	}

	// --- Usage ---

	recordUsage(input: RecordUsageInput): UsageRecord {
		const usageId = input.usageId ?? randomUUID()
		const now = input.now ?? Date.now()
		this.db
			.prepare(
				`INSERT INTO usage (
					usage_id, work_id, session_id, role, model, connection,
					input_tokens, output_tokens, cache_read_tokens, cache_write_tokens,
					image_count, cost_usd, cost_priced, created_at
				) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			)
			.run(
				usageId,
				input.workId,
				input.sessionId ?? null,
				input.role,
				input.model,
				input.connection,
				input.inputTokens ?? 0,
				input.outputTokens ?? 0,
				input.cacheReadTokens ?? 0,
				input.cacheWriteTokens ?? 0,
				input.imageCount ?? 0,
				input.costUsd ?? 0,
				input.costPriced ? 1 : 0,
				now,
			)
		const row = this.db
			.prepare('SELECT * FROM usage WHERE usage_id = ?')
			.get(usageId) as unknown as UsageRow
		return mapUsage(row)
	}

	summarizeUsage(
		workId: string,
		groupBy: 'day' | 'model' | 'role' = 'model',
	): UsageSummaryRow[] {
		const groupExpr =
			groupBy === 'day'
				? "strftime('%Y-%m-%d', created_at / 1000, 'unixepoch')"
				: groupBy === 'role'
					? 'role'
					: 'model'
		const rows = this.db
			.prepare(
				`SELECT
					${groupExpr} AS group_key,
					COALESCE(SUM(input_tokens), 0) AS input_tokens,
					COALESCE(SUM(output_tokens), 0) AS output_tokens,
					COALESCE(SUM(cache_read_tokens), 0) AS cache_read_tokens,
					COALESCE(SUM(cache_write_tokens), 0) AS cache_write_tokens,
					COALESCE(SUM(image_count), 0) AS image_count,
					COALESCE(SUM(cost_usd), 0) AS cost_usd,
					COALESCE(SUM(CASE WHEN cost_priced = 0 THEN 1 ELSE 0 END), 0) AS unpriced_count,
					COUNT(*) AS entry_count
				FROM usage
				WHERE work_id = ?
				GROUP BY ${groupExpr}
				ORDER BY group_key ASC`,
			)
			.all(workId) as unknown as UsageAggregateRow[]
		return rows.map((row) => ({
			groupKey: row.group_key,
			inputTokens: row.input_tokens,
			outputTokens: row.output_tokens,
			cacheReadTokens: row.cache_read_tokens,
			cacheWriteTokens: row.cache_write_tokens,
			imageCount: row.image_count,
			costUsd: row.cost_usd,
			unpricedCount: row.unpriced_count,
			entryCount: row.entry_count,
		}))
	}
}
