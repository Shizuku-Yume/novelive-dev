import { randomUUID } from 'node:crypto'
import type { Usage } from '@earendil-works/pi-ai'
import { notifyRecorded, usageContext } from './context.js'
import {
	textUsageSlots,
	type UsageSlot,
	usageConnections,
	usagePricing,
} from './text-slots.js'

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
	slot?: UsageSlot,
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
		(usage_id, work_id, at, slot, purpose, model, provider_name, connection, usage_input, usage_output, usage_cache_read, usage_cache_write, cost_usd, cost_priced)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
		.run(
			randomUUID(),
			workId,
			at,
			slot ?? textUsageSlots.get(source ?? {}) ?? 'main',
			phase,
			model,
			identity?.providerName ?? null,
			identity?.connection ?? null,
			usage.input,
			usage.output,
			usage.cacheRead,
			usage.cacheWrite,
			priced ? usage.cost.total : 0,
			priced ? 1 : 0,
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
		(usage_id, work_id, at, slot, purpose, model, provider_name, connection, image_count, cost_usd, cost_priced)
		VALUES (?, ?, ?, 'image', ?, ?, ?, ?, ?, ?, ?)`)
		.run(
			randomUUID(),
			workId,
			at,
			phase,
			model,
			identity?.providerName ?? null,
			identity?.connection ?? null,
			imageCount,
			costUsd ?? 0,
			costUsd === null ? 0 : 1,
		)
	notifyRecorded(workId, at)
}
