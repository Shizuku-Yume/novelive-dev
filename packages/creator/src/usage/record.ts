import { randomUUID } from 'node:crypto'
import type { Usage } from '@earendil-works/pi-ai'
import type { CrewRole } from '../domain'
import { notifyRecorded, usageContext } from './context.js'
import { type UsageSlot, usageConnections, usagePricing } from './text-slots.js'

const PHASE_TO_ROLE: Record<string, CrewRole> = {
	chat: 'producer',
	import: 'archivist',
	synthesize: 'archivist',
	write: 'writer',
	review: 'reviewer',
	stage: 'director',
	draw: 'painter',
	preview: 'art_supervisor',
}
/**
 * Record one text model call. `source` is the pi-ai model object the stream
 * ran on: slot, connection identity and the priced marker are read from the
 * metadata the config/model layers attach to it (see `usage/text-slots`).
 * Cost is the pi-ai usage cost total — catalog-derived or provider-reported
 * — and is only persisted when the model carried a real rate card; the
 * zero-cost fallback marks the row honestly unpriced.
 */
export function recordTextUsage(
	model: string,
	usage: Usage,
	_slot?: UsageSlot,
	source?: object,
) {
	const current = usageContext.getStore()
	if (!current) return
	const { project, workId, phase } = current
	const identity = (source && usageConnections.get(source)) ?? null
	const priced = source ? (usagePricing.get(source) ?? false) : false
	const at = Date.now()
	project.database
		.prepare(`INSERT INTO usage
		(usage_id, work_id, session_id, role, model, connection, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, image_count, cost_usd, cost_priced, created_at)
		VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`)
		.run(
			randomUUID(),
			workId,
			PHASE_TO_ROLE[phase] ?? 'producer',
			model,
			identity?.connection ?? '',
			usage.input,
			usage.output,
			usage.cacheRead,
			usage.cacheWrite,
			priced ? usage.cost.total : 0,
			priced ? 1 : 0,
			at,
		)
	notifyRecorded(workId, at)
}

/**
 * Record one image generation/edit batch. `costUsd` is the batch's catalog
 * price (pi-ai per-token rates applied to the token usage the endpoint
 * reported) when the model has a real rate card, `null` otherwise — image
 * rows are metered per image, so zero returned images means zero cost
 * either way (and no row is recorded).
 */
export function recordImageUsage(
	model: string,
	imageCount: number,
	options?: { costUsd?: number | null; source?: object },
) {
	const current = usageContext.getStore()
	if (!current || !imageCount) return
	const { project, workId, phase } = current
	const identity =
		(options?.source && usageConnections.get(options.source)) ?? null
	const costUsd = options?.costUsd ?? null
	const at = Date.now()
	project.database
		.prepare(`INSERT INTO usage
		(usage_id, work_id, session_id, role, model, connection, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, image_count, cost_usd, cost_priced, created_at)
		VALUES (?, ?, NULL, ?, ?, ?, 0, 0, 0, 0, ?, ?, ?, ?)`)
		.run(
			randomUUID(),
			workId,
			PHASE_TO_ROLE[phase] ?? 'painter',
			model,
			identity?.connection ?? '',
			imageCount,
			costUsd ?? 0,
			costUsd === null ? 0 : 1,
			at,
		)
	notifyRecorded(workId, at)
}
