import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { CrewRole, UsageRecord, UsageSummaryRow } from '../types'
import {
	CapabilityStore,
	createTransactionState,
	type TransactionState,
} from './common'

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

export class UsageStore extends CapabilityStore {
	constructor(
		db: DatabaseSync,
		txState: TransactionState = createTransactionState(),
	) {
		super(db, txState)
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
