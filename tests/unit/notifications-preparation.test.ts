import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProductionSnapshot } from '../../packages/creator/src/contract'

const state = vi.hoisted(() => ({
	listeners: new Map<string, ((event: unknown, input: unknown) => void)[]>(),
	shown: [] as { title: string; body: string; click(): void }[],
	locations: [] as string[],
}))

vi.mock('electron', () => ({
	ipcMain: {
		on: (
			channel: string,
			listener: (event: unknown, input: unknown) => void,
		) => {
			const list = state.listeners.get(channel) ?? []
			list.push(listener)
			state.listeners.set(channel, list)
		},
		removeListener: (
			channel: string,
			listener: (event: unknown, input: unknown) => void,
		) => {
			const list = state.listeners.get(channel) ?? []
			state.listeners.set(
				channel,
				list.filter((item) => item !== listener),
			)
		},
	},
	Notification: class {
		static isSupported() {
			return true
		}
		readonly title: string
		readonly body: string
		private handlers = new Map<string, () => void>()
		constructor(options: { title: string; body: string }) {
			this.title = options.title
			this.body = options.body
		}
		once(event: string, handler: () => void) {
			this.handlers.set(event, handler)
		}
		show() {
			state.shown.push({
				title: this.title,
				body: this.body,
				click: () => this.handlers.get('click')?.(),
			})
		}
		close() {}
	},
}))

import { installNotifications } from '../../apps/desktop/src/main/notifications'

const workId = '1b4833c0-f854-4ca4-aec8-eea2752f030a'
const chapterId = '2c5944d1-f965-5db5-bfd9-ffb3863g141b'

function snapshot(partial: Partial<ProductionSnapshot>): ProductionSnapshot {
	return {
		workId,
		phase: 'preview',
		status: 'stopped',
		chapters: [],
		visual: null,
		spend: {
			inputTokens: 0,
			outputTokens: 0,
			images: 0,
			referenceCostUsd: null,
		},
		...partial,
	} as ProductionSnapshot
}

const webContents = {
	send: (channel: string, path: string) => {
		if (channel === 'novelive:locate') state.locations.push(path)
	},
}

function emit(input: unknown) {
	for (const listener of state.listeners.get('novelive:production-event') ?? [])
		listener({ sender: webContents }, input)
}

function emitCrewAlert(input: unknown) {
	for (const listener of state.listeners.get('novelive:crew-alert') ?? [])
		listener({ sender: webContents }, input)
}

function reset() {
	state.listeners.clear()
	state.shown.length = 0
	state.locations.length = 0
}

function install() {
	const win = { webContents, isFocused: () => true }
	return installNotifications(
		() => win as never,
		() => {},
	)
}

function fire(partial: Partial<ProductionSnapshot>) {
	emit({
		type: 'production.snapshot',
		payload: snapshot(partial),
	})
}

describe('preparation-failure notification', () => {
	beforeEach(reset)

	it('does not fire on the first snapshot ever seen for a work, even when it is failed', () => {
		install()
		// The restart case: the work failed long ago, the creator already heard
		// about it, and the first snapshot the fresh process sees is the stale
		// failure — no transition happened, so nothing notifies.
		fire({
			preparation: {
				status: 'failed',
				stages: [],
				error: { code: 'network', message: 'offline' },
				updatedAt: 1,
			},
		})
		expect(state.shown).toEqual([])
	})

	it('fires on a real transition into failed', () => {
		install()
		fire({
			preparation: { status: 'running', stages: [], updatedAt: 1 },
		})
		expect(state.shown).toEqual([])
		fire({
			preparation: {
				status: 'failed',
				stages: [],
				error: { code: 'network', message: 'offline' },
				updatedAt: 2,
			},
		})
		expect(state.shown).toHaveLength(1)
		// A repeated failed snapshot after the notification is not a new
		// transition either — exactly one notification per failure.
		fire({
			preparation: {
				status: 'failed',
				stages: [],
				error: { code: 'network', message: 'offline' },
				updatedAt: 3,
			},
		})
		expect(state.shown).toHaveLength(1)
	})

	it('fires again when preparation fails anew after recovering', () => {
		install()
		fire({
			preparation: { status: 'running', stages: [], updatedAt: 1 },
		})
		fire({
			preparation: {
				status: 'failed',
				stages: [],
				error: { code: 'network', message: 'offline' },
				updatedAt: 2,
			},
		})
		expect(state.shown).toHaveLength(1)
		fire({
			preparation: { status: 'running', stages: [], updatedAt: 3 },
		})
		fire({
			preparation: {
				status: 'failed',
				stages: [],
				error: { code: 'network', message: 'offline again' },
				updatedAt: 4,
			},
		})
		expect(state.shown).toHaveLength(2)
	})
})

describe('invalid snapshot rejection', () => {
	beforeEach(reset)

	it('drops invalid snapshots without notifying but logs the validation failure', () => {
		install()
		const errors: unknown[][] = []
		const original = console.error
		console.error = (...args: unknown[]) => {
			errors.push(args)
		}
		try {
			// Missing the required spend field — exactly the fixture drift that
			// silently disabled every notification before the rejection was
			// logged. The drop itself stays: a corrupt snapshot must never
			// reach a notification.
			emit({
				type: 'production.snapshot',
				payload: {
					workId,
					phase: 'done',
					status: 'idle',
					chapters: [],
					visual: null,
				},
			})
			expect(state.shown).toEqual([])
			expect(errors).toHaveLength(1)
			expect(errors[0][0]).toBe(
				'Novelive dropped an invalid production snapshot event',
			)
		} finally {
			console.error = original
		}
	})

	it('does not log for valid snapshots', () => {
		install()
		const errors: unknown[][] = []
		const original = console.error
		console.error = (...args: unknown[]) => {
			errors.push(args)
		}
		try {
			emit({
				type: 'production.snapshot',
				payload: snapshot({ phase: 'done', status: 'idle' }),
			})
			expect(errors).toEqual([])
		} finally {
			console.error = original
		}
	})
})

describe('notification click deep links', () => {
	beforeEach(reset)

	it('routes a preparation-failure click to the archivist import anchor, never /production', () => {
		install()
		fire({
			preparation: { status: 'running', stages: [], updatedAt: 1 },
		})
		fire({
			preparation: {
				status: 'failed',
				stages: [],
				error: { code: 'network', message: 'offline' },
				updatedAt: 2,
			},
		})
		expect(state.shown).toHaveLength(1)
		state.shown[0].click()
		expect(state.locations).toEqual([
			`/work/${workId}/crew?role=archivist&anchor=import:${workId}`,
		])
		expect(state.locations[0]).not.toContain('/production')
	})

	it('routes a confirm click to the producer confirm card, never /confirm/first', () => {
		install()
		fire({ status: 'confirm' })
		expect(state.shown).toHaveLength(1)
		state.shown[0].click()
		expect(state.locations).toEqual([
			`/work/${workId}/crew?role=producer&card=confirm`,
		])
	})

	it('routes a done click to the player, never a bare /work/:id', () => {
		install()
		fire({ phase: 'done' })
		expect(state.shown).toHaveLength(1)
		state.shown[0].click()
		expect(state.locations).toEqual([`/work/${workId}/play`])
	})

	it('routes a chapter issue click to the owning role anchored on the chapter, never /production', () => {
		install()
		fire({
			chapters: [
				{
					chapterId,
					status: 'waiting',
					priority: false,
					issue: { kind: 'image_needs_pick' },
				},
			],
		})
		expect(state.shown).toHaveLength(1)
		state.shown[0].click()
		expect(state.locations).toEqual([
			`/work/${workId}/crew?role=painter&anchor=chapter:${chapterId}`,
		])
		expect(state.locations[0]).not.toContain('/production')
	})

	it('routes a write-step chapter issue click to the writer', () => {
		install()
		fire({
			chapters: [
				{
					chapterId,
					status: 'producing',
					step: 'write',
					priority: false,
					issue: { kind: 'network' },
				},
			],
		})
		expect(state.shown).toHaveLength(1)
		state.shown[0].click()
		expect(state.locations).toEqual([
			`/work/${workId}/crew?role=writer&anchor=chapter:${chapterId}`,
		])
	})
})

describe('crew alert notifications', () => {
	beforeEach(reset)

	it('delivers a confirm alert routed to the producer confirm card by default', () => {
		install()
		emitCrewAlert({
			type: 'crew.alert',
			payload: { workId, kind: 'confirm' },
		})
		expect(state.shown).toHaveLength(1)
		state.shown[0].click()
		expect(state.locations).toEqual([
			`/work/${workId}/crew?role=producer&card=confirm`,
		])
	})

	it('delivers an attention alert routed to the payload role, session and anchor', () => {
		install()
		emitCrewAlert({
			type: 'crew.alert',
			payload: {
				workId,
				kind: 'attention',
				role: 'writer',
				sessionId: 'session-1',
				anchorKind: 'chapter',
				anchorId: chapterId,
			},
		})
		expect(state.shown).toHaveLength(1)
		state.shown[0].click()
		expect(state.locations).toEqual([
			`/work/${workId}/crew?role=writer&session=session-1&anchor=chapter:${chapterId}`,
		])
	})

	it('delivers a work_done alert routed to the player', () => {
		install()
		emitCrewAlert({
			type: 'crew.alert',
			payload: { workId, kind: 'work_done' },
		})
		expect(state.shown).toHaveLength(1)
		state.shown[0].click()
		expect(state.locations).toEqual([`/work/${workId}/play`])
	})

	it('drops invalid crew alerts without notifying but logs the validation failure', () => {
		install()
		const errors: unknown[][] = []
		const original = console.error
		console.error = (...args: unknown[]) => {
			errors.push(args)
		}
		try {
			emitCrewAlert({
				type: 'crew.alert',
				payload: { workId, kind: 'not-a-kind' },
			})
			expect(state.shown).toEqual([])
			expect(errors).toHaveLength(1)
			expect(errors[0][0]).toBe('Novelive dropped an invalid crew alert event')
		} finally {
			console.error = original
		}
	})
})

describe('notification cleanup', () => {
	beforeEach(reset)

	it('removes its ipcMain listeners on uninstall', () => {
		const uninstall = install()
		expect(state.listeners.get('novelive:production-event')).toHaveLength(1)
		expect(state.listeners.get('novelive:crew-alert')).toHaveLength(1)
		uninstall()
		expect(state.listeners.get('novelive:production-event')).toEqual([])
		expect(state.listeners.get('novelive:crew-alert')).toEqual([])
		expect(state.listeners.get('novelive:player-waiting')).toEqual([])
	})
})
