import { randomUUID } from 'node:crypto'
import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import type {
	ProposalRecord,
	ProposalStatus,
	ProposalTargetKind,
	ProposalTier,
} from '../types'
import {
	CapabilityStore,
	createTransactionState,
	parseJsonObject,
	requireRecord,
	type TransactionState,
} from './common'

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

export class ProposalStore extends CapabilityStore {
	constructor(
		db: DatabaseSync,
		txState: TransactionState = createTransactionState(),
	) {
		super(db, txState)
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
}
