import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'
import type { ProductionUsage } from '../contract/usage'
import type { Project } from '../project'

export type UsagePhase = ProductionUsage['phase']

export const usageContext = new AsyncLocalStorage<{
	project: Project
	workId: string
	phase: UsagePhase
	taskId: string
}>()

export function withUsage<T>(
	project: Project,
	workId: string,
	phase: UsagePhase,
	action: () => T,
): T {
	if (
		!project.database
			.prepare('SELECT 1 FROM work WHERE work_id = ?')
			.get(workId)
	)
		return action()
	return usageContext.run(
		{ project, workId, phase, taskId: randomUUID() },
		action,
	)
}

export function usagePhase<T>(phase: UsagePhase, action: () => T): T {
	const current = usageContext.getStore()
	return current ? usageContext.run({ ...current, phase }, action) : action()
}

export function usageMethods<T extends object>(
	target: T,
	project: Project,
	workId: string,
	phase: UsagePhase,
): T {
	return new Proxy(target, {
		get(object, key, receiver) {
			const value = Reflect.get(object, key, receiver)
			if (typeof value !== 'function') return value
			return (...args: unknown[]) =>
				withUsage(
					project,
					workId,
					key === 'write' ||
						key === 'review' ||
						key === 'stage' ||
						key === 'draw'
						? key
						: phase,
					() => Reflect.apply(value, object, args),
				)
		},
	})
}

/**
 * Subscribers notified synchronously after every recorded usage row. Each
 * live creator runtime installs its own (app-scoped, debounced downstream
 * into the `usage.recorded` event); recording itself never depends on them
 * — rows are the source of truth, the event is only the live-update signal.
 * `at` is the row's own timestamp so a coalescing publisher can carry the
 * newest one.
 */
type UsageRecordedListener = (row: { workId: string; at: number }) => void

// A set rather than a single slot: recording happens deep in the pipeline
// with no runtime handle, and overlapping runtimes in one process (eval
// harness, unit tests) must each decide for themselves whether to publish —
// a shutting-down runtime detaches only its own subscription and can never
// strip the subscription a still-live runtime relies on.
const usageRecordedListeners = new Set<UsageRecordedListener>()

export function setUsageRecordedListener(listener: UsageRecordedListener) {
	usageRecordedListeners.add(listener)
}

/** Detach exactly this runtime's own listener; every other subscriber fans on. */
export function clearUsageRecordedListener(listener: UsageRecordedListener) {
	usageRecordedListeners.delete(listener)
}

export function notifyRecorded(workId: string, at: number) {
	for (const listener of usageRecordedListeners) {
		try {
			listener({ workId, at })
		} catch (error) {
			// The listener is a notification convenience; a failing subscriber
			// must never break the model call that just recorded its usage.
			console.error('usage.recorded listener failed', error)
		}
	}
}
