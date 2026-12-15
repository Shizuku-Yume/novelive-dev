import type {
	AnchorKindDto,
	CommandOutput,
	CrewItem,
	CrewRoleDto,
	DraftContent,
	SourceCitation,
} from '@novelive/creator/contract'
import { type ComponentType, createContext, useContext } from 'react'
import { call } from './api'
export type Target = Pick<
	DraftContent,
	'focus' | 'page' | 'decisionRef' | 'citations' | 'replyToEntryId'
> & {
	workId: string
	role: CrewRoleDto
	sessionId?: string
	anchorKind?: AnchorKindDto
	anchorId?: string
	settings?: boolean
	proposalId?: string
	batchId?: string
	item?: CrewItem
}
export type SessionLink = ComponentType<{
	workId: string
	citation: SourceCitation
	label: string
	excerpt?: string
}>
type Host = {
	SourceLink: SessionLink
	active?: Target
	open: (target: Target) => void
	closeWork: (id: string) => void
}
export const Context = createContext<Host | null>(null)
export function useSessions() {
	const host = useContext(Context)
	if (!host) throw new Error('SessionsProvider')
	return host
}
export async function locate(target: Target) {
	const { workId, role, focus } = target
	if (target.sessionId) return target.sessionId
	let { anchorKind, anchorId } = target
	if (role === 'producer') {
		anchorKind = 'work'
		anchorId = workId
	} else if (!anchorId) {
		if (!focus) {
			const recent = await call('session.list', { workId, role, limit: 1 })
			if (recent.sessions[0]) return recent.sessions[0].sessionId
		}
		if (role === 'archivist') {
			const { items } = await call('bibleAssets.sourcePage', {
				workId,
				limit: 1,
			})
			anchorKind = 'import'
			anchorId = items[0]?.anchor.importId
		} else if (role === 'painter' || role === 'art_supervisor') {
			anchorKind = 'style'
			anchorId = workId
		} else {
			anchorKind = 'chapter'
			anchorId = focus?.chapterId ?? target.page?.chapterId
			if (!anchorId) {
				const series = await call('crew.series', { workId })
				anchorId = series.volumes
					.flatMap((volume) => volume.works)
					.find((work) => work.workId === workId)
					?.chapters.find((ch) => ch.participatesInAdaptation)?.chapterId
			}
		}
	}
	if (!anchorKind || !anchorId) throw new Error('Missing session anchor')
	const { session } = await call('session.open', {
		workId,
		role,
		anchorKind,
		anchorId,
		focus: focus ?? undefined,
		origin: 'user',
	})
	return session.sessionId
}
type Receipt = CommandOutput<'crew.decision'>
export type Decisions = {
	items: CrewItem[]
	receipts: Map<string, Receipt>
	batches: Map<string, string>
}
