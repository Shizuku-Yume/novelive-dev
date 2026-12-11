import { sanitizeUserFacingError } from '../../agent-runtime'

export type ProductionSlotState =
	| 'idle'
	| 'running'
	| 'stopped'
	| 'waiting_confirm'

export type QueuedWorkState =
	| 'queued'
	| 'running'
	| 'paused'
	| 'waiting_confirm'
	| 'needs_attention'
	| 'done'

export interface QueuedWorkEntry {
	workId: string
	title?: string
	priority: number
	enqueuedAt: number
	state: QueuedWorkState
	reason?: string
}

export interface ProductionQueueSnapshot {
	slotState: ProductionSlotState
	activeWorkId: string | null
	entries: QueuedWorkEntry[]
	queued: QueuedWorkEntry[]
	paused: QueuedWorkEntry[]
	waitingConfirm: QueuedWorkEntry[]
}

export interface WorkRunOutcome {
	status:
		| 'done'
		| 'waiting_confirm'
		| 'paused'
		| 'needs_attention'
		| 'preempted'
	detail?: string
}

export type WorkRunnerFn = (
	workId: string,
	signal: AbortSignal,
) => Promise<WorkRunOutcome>

export interface ProductionSlotQueueOptions {
	runner: WorkRunnerFn
	autoAdvanceOnStop?: boolean
	onWorkStatusChange?: (
		workId: string,
		state: QueuedWorkState,
		reason?: string,
	) => void | Promise<void>
}

interface InternalWorkEntry extends QueuedWorkEntry {
	seq: number
}

interface ActiveRun {
	workId: string
	controller: AbortController
	settledPromise: Promise<void>
	preempted: boolean
	hardStopped: boolean
	stopReason?: string
	stopNotified: boolean
}

interface IdleWaiter {
	workId?: string
	resolve: () => void
}

function cloneEntry(entry: InternalWorkEntry): QueuedWorkEntry {
	return {
		workId: entry.workId,
		...(entry.title !== undefined ? { title: entry.title } : {}),
		priority: entry.priority,
		enqueuedAt: entry.enqueuedAt,
		state: entry.state,
		...(entry.reason !== undefined ? { reason: entry.reason } : {}),
	}
}

function compareQueuedPriority(
	a: InternalWorkEntry,
	b: InternalWorkEntry,
): number {
	if (b.priority !== a.priority) {
		return b.priority - a.priority
	}
	if (a.enqueuedAt !== b.enqueuedAt) {
		return a.enqueuedAt - b.enqueuedAt
	}
	return a.seq - b.seq
}

export class ProductionSlotQueue {
	private readonly options: ProductionSlotQueueOptions
	private readonly autoAdvanceOnStop: boolean
	private readonly entries = new Map<string, InternalWorkEntry>()
	private readonly listeners = new Set<
		(snapshot: ProductionQueueSnapshot) => void
	>()
	private readonly idleWaiters: IdleWaiter[] = []
	private slotState: ProductionSlotState = 'idle'
	private activeRun: ActiveRun | null = null
	private pendingSwitchTargetId: string | null = null
	private seq = 0

	constructor(options: ProductionSlotQueueOptions) {
		this.options = options
		this.autoAdvanceOnStop = options.autoAdvanceOnStop ?? false
	}

	enqueue(
		workId: string,
		options?: { title?: string; priority?: number; autoStart?: boolean },
	): QueuedWorkEntry {
		const autoStart = options?.autoStart !== false
		const existing = this.entries.get(workId)

		if (existing) {
			if (options?.title !== undefined) {
				existing.title = options.title
			}
			if (options?.priority !== undefined) {
				existing.priority = options.priority
			}

			if (existing.state === 'running') {
				this.emitSnapshot()
				return cloneEntry(existing)
			}

			if (existing.state !== 'queued') {
				existing.state = 'queued'
				existing.reason = undefined
				existing.enqueuedAt = Date.now()
				existing.seq = ++this.seq
				this.notifyWorkStatus(workId, 'queued')
			}

			this.emitSnapshot()
			if (autoStart && !this.activeRun) {
				this.tryStartNext()
			}
			return cloneEntry(existing)
		}

		const created: InternalWorkEntry = {
			workId,
			...(options?.title !== undefined ? { title: options.title } : {}),
			priority: options?.priority ?? 0,
			enqueuedAt: Date.now(),
			state: 'queued',
			seq: ++this.seq,
		}
		this.entries.set(workId, created)
		this.notifyWorkStatus(workId, 'queued')
		this.emitSnapshot()

		if (autoStart && !this.activeRun) {
			this.tryStartNext()
		}

		return cloneEntry(created)
	}

	setPriority(workId: string, priority: number): QueuedWorkEntry | undefined {
		const entry = this.entries.get(workId)
		if (!entry) {
			return undefined
		}
		entry.priority = priority
		this.emitSnapshot()
		return cloneEntry(entry)
	}

	async prioritizeAndSwitch(
		workId: string,
		options?: { title?: string; preemptActive?: boolean },
	): Promise<void> {
		if (
			this.activeRun &&
			this.activeRun.workId === workId &&
			!this.activeRun.hardStopped
		) {
			const activeEntry = this.entries.get(workId)
			if (activeEntry) {
				if (options?.title !== undefined) {
					activeEntry.title = options.title
				}
				const boosted = this.computeHighestPriorityAboveOthers(
					workId,
					activeEntry.priority,
				)
				if (boosted !== activeEntry.priority) {
					activeEntry.priority = boosted
					this.emitSnapshot()
				}
			}
			return
		}

		let entry = this.entries.get(workId)
		if (!entry) {
			entry = {
				workId,
				...(options?.title !== undefined ? { title: options.title } : {}),
				priority: this.computeHighestPriorityAboveOthers(workId, 0),
				enqueuedAt: Date.now(),
				state: 'queued',
				seq: ++this.seq,
			}
			this.entries.set(workId, entry)
			this.notifyWorkStatus(workId, 'queued')
		} else {
			if (options?.title !== undefined) {
				entry.title = options.title
			}
			entry.priority = this.computeHighestPriorityAboveOthers(
				workId,
				entry.priority,
			)
			if (entry.state !== 'queued') {
				entry.state = 'queued'
				entry.reason = undefined
				entry.enqueuedAt = Date.now()
				entry.seq = ++this.seq
				this.notifyWorkStatus(workId, 'queued')
			}
		}

		const currentRun = this.activeRun
		if (currentRun && currentRun.workId !== workId) {
			if (options?.preemptActive !== false) {
				this.pendingSwitchTargetId = workId
				if (!currentRun.hardStopped) {
					currentRun.preempted = true
				}
				currentRun.controller.abort(new Error('高优先级作品插队'))
				this.emitSnapshot()
				await currentRun.settledPromise
				if (!this.activeRun && entry.state === 'queued') {
					this.tryStartNext()
				}
				return
			}
			this.emitSnapshot()
			return
		}

		this.emitSnapshot()
		if (!this.activeRun && entry.state === 'queued') {
			this.tryStartNext()
		}
	}

	async hardStop(workId: string, reason?: string): Promise<boolean> {
		const entry = this.entries.get(workId)
		if (!entry) {
			return false
		}

		if (this.pendingSwitchTargetId === workId) {
			this.pendingSwitchTargetId = null
		}

		const currentRun = this.activeRun
		if (currentRun && currentRun.workId === workId) {
			currentRun.hardStopped = true
			currentRun.stopReason = reason
			entry.state = 'paused'
			entry.reason = reason
			if (!currentRun.stopNotified) {
				currentRun.stopNotified = true
				this.notifyWorkStatus(workId, 'paused', reason)
			}
			currentRun.controller.abort(new Error(reason ?? '已停止制作'))
			this.emitSnapshot()
			await currentRun.settledPromise
			return true
		}

		if (entry.state === 'done') {
			return false
		}

		if (entry.state !== 'paused' || entry.reason !== reason) {
			entry.state = 'paused'
			entry.reason = reason
			this.notifyWorkStatus(workId, 'paused', reason)
			this.emitSnapshot()
		}
		this.resolveIdleWaiters()
		return true
	}

	async resume(workId: string): Promise<void> {
		const entry = this.entries.get(workId)
		if (!entry) {
			return
		}
		if (
			entry.state === 'paused' ||
			entry.state === 'waiting_confirm' ||
			entry.state === 'needs_attention'
		) {
			entry.state = 'queued'
			entry.reason = undefined
			entry.enqueuedAt = Date.now()
			entry.seq = ++this.seq
			this.notifyWorkStatus(workId, 'queued')
			this.emitSnapshot()
		}
		if (!this.activeRun && entry.state === 'queued') {
			this.tryStartNext()
		}
	}

	async remove(workId: string): Promise<boolean> {
		const entry = this.entries.get(workId)
		if (!entry) {
			return false
		}
		if (this.pendingSwitchTargetId === workId) {
			this.pendingSwitchTargetId = null
		}
		if (this.activeRun?.workId === workId) {
			await this.hardStop(workId, '已从制作队列移除')
		}
		this.entries.delete(workId)
		if (!this.activeRun && this.entries.size === 0) {
			this.slotState = 'idle'
		}
		this.emitSnapshot()
		this.resolveIdleWaiters()
		return true
	}

	isActive(workId: string): boolean {
		return (
			this.activeRun !== null &&
			this.activeRun.workId === workId &&
			!this.activeRun.hardStopped
		)
	}

	getActiveWorkId(): string | null {
		return this.activeRun ? this.activeRun.workId : null
	}

	getActiveSignal(workId: string): AbortSignal | undefined {
		if (this.activeRun && this.activeRun.workId === workId) {
			return this.activeRun.controller.signal
		}
		return undefined
	}

	getEntry(workId: string): QueuedWorkEntry | undefined {
		const entry = this.entries.get(workId)
		return entry ? cloneEntry(entry) : undefined
	}

	getSnapshot(): ProductionQueueSnapshot {
		const all = Array.from(this.entries.values())
		all.sort((a, b) => a.seq - b.seq)

		const entries = all.map(cloneEntry)
		const queued = all
			.filter((entry) => entry.state === 'queued')
			.sort(compareQueuedPriority)
			.map(cloneEntry)
		const paused = all
			.filter((entry) => entry.state === 'paused')
			.map(cloneEntry)
		const waitingConfirm = all
			.filter((entry) => entry.state === 'waiting_confirm')
			.map(cloneEntry)

		return {
			slotState: this.slotState,
			activeWorkId: this.activeRun ? this.activeRun.workId : null,
			entries,
			queued,
			paused,
			waitingConfirm,
		}
	}

	subscribe(listener: (snapshot: ProductionQueueSnapshot) => void): () => void {
		this.listeners.add(listener)
		return () => {
			this.listeners.delete(listener)
		}
	}

	waitForIdle(workId?: string): Promise<void> {
		if (this.isIdleSatisfied(workId)) {
			return Promise.resolve()
		}
		const { promise, resolve } = Promise.withResolvers<void>()
		this.idleWaiters.push({ workId, resolve })
		return promise
	}

	private computeHighestPriorityAboveOthers(
		workId: string,
		currentPriority: number,
	): number {
		let hasOther = false
		let maxOther = Number.NEGATIVE_INFINITY
		for (const entry of this.entries.values()) {
			if (entry.workId === workId) continue
			hasOther = true
			if (entry.priority > maxOther) {
				maxOther = entry.priority
			}
		}
		if (!hasOther) {
			return Math.max(currentPriority, 1)
		}
		return currentPriority > maxOther ? currentPriority : maxOther + 1
	}

	private isIdleSatisfied(workId?: string): boolean {
		if (workId !== undefined) {
			const entry = this.entries.get(workId)
			if (!entry) return true
			return entry.state !== 'running' && entry.state !== 'queued'
		}
		return this.activeRun === null && this.slotState !== 'running'
	}

	private resolveIdleWaiters(): void {
		for (let i = this.idleWaiters.length - 1; i >= 0; i--) {
			const waiter = this.idleWaiters[i]
			if (this.isIdleSatisfied(waiter.workId)) {
				this.idleWaiters.splice(i, 1)
				waiter.resolve()
			}
		}
	}

	private notifyWorkStatus(
		workId: string,
		state: QueuedWorkState,
		reason?: string,
	): void {
		if (!this.options.onWorkStatusChange) {
			return
		}
		try {
			const result = this.options.onWorkStatusChange(workId, state, reason)
			if (result && typeof (result as Promise<void>).then === 'function') {
				void (result as Promise<void>).catch(() => undefined)
			}
		} catch {
			// Ignore status listener errors to preserve queue invariants.
		}
	}

	private emitSnapshot(): void {
		if (this.listeners.size === 0) {
			return
		}
		const snapshot = this.getSnapshot()
		for (const listener of this.listeners) {
			try {
				listener(snapshot)
			} catch {
				// Ignore subscriber errors to preserve queue invariants.
			}
		}
	}

	private pickNextQueued(
		preferredWorkId?: string | null,
	): InternalWorkEntry | undefined {
		if (preferredWorkId) {
			const preferred = this.entries.get(preferredWorkId)
			if (preferred && preferred.state === 'queued') {
				return preferred
			}
		}
		let best: InternalWorkEntry | undefined
		for (const entry of this.entries.values()) {
			if (entry.state !== 'queued') continue
			if (!best || compareQueuedPriority(entry, best) < 0) {
				best = entry
			}
		}
		return best
	}

	private tryStartNext(preferredWorkId?: string | null): boolean {
		if (this.activeRun) {
			return false
		}
		const next = this.pickNextQueued(preferredWorkId)
		if (!next) {
			return false
		}

		const controller = new AbortController()
		const { promise: settledPromise, resolve: resolveSettled } =
			Promise.withResolvers<void>()
		const run: ActiveRun = {
			workId: next.workId,
			controller,
			settledPromise,
			preempted: false,
			hardStopped: false,
			stopNotified: false,
		}

		this.activeRun = run
		this.slotState = 'running'
		next.state = 'running'
		next.reason = undefined
		this.notifyWorkStatus(next.workId, 'running')
		this.emitSnapshot()

		let runnerPromise: Promise<WorkRunOutcome>
		try {
			runnerPromise = Promise.resolve(
				this.options.runner(next.workId, controller.signal),
			)
		} catch (error) {
			runnerPromise = Promise.reject(error)
		}

		void runnerPromise.then(
			(outcome) => {
				this.finishActiveRun(run, { ok: true, outcome })
				resolveSettled()
			},
			(error: unknown) => {
				this.finishActiveRun(run, { ok: false, error })
				resolveSettled()
			},
		)

		return true
	}

	private finishActiveRun(
		run: ActiveRun,
		result:
			| { ok: true; outcome: WorkRunOutcome }
			| { ok: false; error: unknown },
	): void {
		if (this.activeRun === run) {
			this.activeRun = null
		}

		const entry = this.entries.get(run.workId)
		const switchTargetId = this.pendingSwitchTargetId
		this.pendingSwitchTargetId = null

		let shouldAutoAdvance = false
		let nextSlotState: ProductionSlotState = 'idle'
		let excludeSelfOnAdvance = false

		if (run.hardStopped) {
			if (entry) {
				entry.state = 'paused'
				entry.reason = run.stopReason
				if (!run.stopNotified) {
					run.stopNotified = true
					this.notifyWorkStatus(run.workId, 'paused', run.stopReason)
				}
			}
			if (switchTargetId) {
				shouldAutoAdvance = true
			} else if (this.autoAdvanceOnStop) {
				shouldAutoAdvance = true
			}
			nextSlotState = 'stopped'
		} else if (run.preempted) {
			if (entry) {
				entry.state = 'queued'
				entry.reason = undefined
				this.notifyWorkStatus(run.workId, 'queued')
			}
			shouldAutoAdvance = true
			nextSlotState = 'idle'
		} else if (result.ok) {
			const { outcome } = result
			if (outcome.status === 'done') {
				if (entry) {
					entry.state = 'done'
					entry.reason = outcome.detail
					this.notifyWorkStatus(run.workId, 'done', outcome.detail)
				}
				shouldAutoAdvance = true
				nextSlotState = 'idle'
			} else if (outcome.status === 'needs_attention') {
				if (entry) {
					entry.state = 'needs_attention'
					entry.reason = outcome.detail
					this.notifyWorkStatus(run.workId, 'needs_attention', outcome.detail)
				}
				shouldAutoAdvance = true
				nextSlotState = 'idle'
			} else if (outcome.status === 'waiting_confirm') {
				if (entry) {
					entry.state = 'waiting_confirm'
					entry.reason = outcome.detail
					this.notifyWorkStatus(run.workId, 'waiting_confirm', outcome.detail)
				}
				shouldAutoAdvance = Boolean(switchTargetId)
				nextSlotState = 'waiting_confirm'
			} else if (outcome.status === 'paused') {
				if (entry) {
					entry.state = 'paused'
					entry.reason = outcome.detail
					this.notifyWorkStatus(run.workId, 'paused', outcome.detail)
				}
				shouldAutoAdvance = Boolean(switchTargetId) || this.autoAdvanceOnStop
				nextSlotState = 'stopped'
			} else {
				// outcome.status === 'preempted'
				if (entry) {
					entry.state = 'queued'
					entry.reason = outcome.detail
					this.notifyWorkStatus(run.workId, 'queued', outcome.detail)
				}
				shouldAutoAdvance = true
				excludeSelfOnAdvance = !switchTargetId
				nextSlotState = 'idle'
			}
		} else {
			if (run.controller.signal.aborted) {
				if (entry) {
					entry.state = 'paused'
					entry.reason = run.stopReason
					if (!run.stopNotified) {
						run.stopNotified = true
						this.notifyWorkStatus(run.workId, 'paused', run.stopReason)
					}
				}
				shouldAutoAdvance = Boolean(switchTargetId) || this.autoAdvanceOnStop
				nextSlotState = 'stopped'
			} else {
				const reason = sanitizeUserFacingError(
					result.error,
					'作品制作过程中断，请查看会话详情后重试。',
				)
				if (entry) {
					entry.state = 'needs_attention'
					entry.reason = reason
					this.notifyWorkStatus(run.workId, 'needs_attention', reason)
				}
				shouldAutoAdvance = true
				nextSlotState = 'idle'
			}
		}

		let startedNext = false
		if (shouldAutoAdvance) {
			if (switchTargetId) {
				const target = this.entries.get(switchTargetId)
				if (target && target.state === 'queued') {
					startedNext = this.tryStartNext(switchTargetId)
				}
			} else if (excludeSelfOnAdvance) {
				const otherQueued = Array.from(this.entries.values())
					.filter(
						(item) => item.state === 'queued' && item.workId !== run.workId,
					)
					.sort(compareQueuedPriority)[0]
				if (otherQueued) {
					startedNext = this.tryStartNext(otherQueued.workId)
				}
			} else {
				startedNext = this.tryStartNext()
			}
		}

		if (!startedNext) {
			this.slotState = nextSlotState
			this.emitSnapshot()
		}

		this.resolveIdleWaiters()
	}
}
