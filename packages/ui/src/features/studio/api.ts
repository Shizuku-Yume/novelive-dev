import type { EventEnvelope } from '@novelive/creator/contract'

export const readRoles = (workId: string) =>
	window.novelive.call('crew.overview', { workId }).promise

export const onCreatorEvent = (listener: (event: EventEnvelope) => void) =>
	window.novelive.on('event', listener)

export const onCreatorReady = (listener: () => void) =>
	window.novelive.on('creator.ready', listener)
