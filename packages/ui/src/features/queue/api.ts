import type { EventEnvelope } from '@novelive/creator/contract'

export const readQueue = () => window.novelive.call('crew.queue', {}).promise

export const onCreatorEvent = (listener: (event: EventEnvelope) => void) =>
	window.novelive.on('event', listener)
