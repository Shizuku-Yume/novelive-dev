import type { CommandOutput } from '@novelive/creator/contract'
import { coverImageUrl } from '../../hooks/coverImage'
import { call } from '../studio'

export type Notice =
	CommandOutput<'crew.alerts'>['groups'][number]['pending'][number]
export const list = () => call('crew.alerts', {})
export const markAll = () => call('crew.alert.read', { all: true })
export const workCovers = async () =>
	new Map(
		(await call('library.list', {})).works.map((w) => [
			w.workId,
			coverImageUrl(w.mainVisual),
		]),
	)
export async function locate(workId: string, alertId: string) {
	const identity = { workId, alertId }
	const [result, library] = await Promise.all([
		call('crew.alert.resolve', identity),
		call('library.list', {}),
	])
	const book = library.works.find((w) => w.workId === workId && !w.imported)
	if (!book || result.route.workId !== workId)
		throw new Error('Alert work mismatch')
	const { route, status } = result
	const work = {
		...book,
		coverUrl: coverImageUrl(book.mainVisual),
		volumeTitle: book.project?.volumeTitle,
	}
	const item =
		status === 'pending' && route.itemId
			? await call('crew.item', { workId, itemId: route.itemId })
			: undefined
	await call('crew.alert.read', identity)
	return { result, work, item }
}
