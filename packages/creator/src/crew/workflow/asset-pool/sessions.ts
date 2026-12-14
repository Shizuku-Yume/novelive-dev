import { anchorDisplayLabel } from '../../../domain/assets'
import type { DomainProject } from '../../../domain/project'
import { firstAssetSegment } from './shared'
import type {
	AssetPoolSessionAnchor,
	AssetPoolSessions,
	AssetPoolTask,
} from './types'

function buildPainterSessionTitle(
	anchor: AssetPoolSessionAnchor,
	anchorLabel: string,
): string {
	switch (anchor.anchorKind) {
		case 'style':
			return '主视觉与画风定调（原画）'
		case 'character':
			return `角色立绘：${anchorLabel}`
		case 'location':
			return `场景背景：${anchorLabel}`
		case 'chapter':
			return `章节插画 CG：${anchorLabel}`
		default:
			return `美术绘制：${anchorLabel}`
	}
}

function buildSupervisorSessionTitle(
	anchor: AssetPoolSessionAnchor,
	anchorLabel: string,
): string {
	switch (anchor.anchorKind) {
		case 'style':
			return '主视觉与画风定调（视觉验收）'
		case 'character':
			return `角色立绘验收：${anchorLabel}`
		case 'location':
			return `场景背景验收：${anchorLabel}`
		case 'chapter':
			return `章节插画验收：${anchorLabel}`
		default:
			return `美术验收：${anchorLabel}`
	}
}

export function resolveAssetSessionAnchor(
	task: Pick<
		AssetPoolTask,
		'assetId' | 'kind' | 'characterId' | 'locationId' | 'chapterId'
	> & { workId?: string },
	workId?: string,
): AssetPoolSessionAnchor {
	switch (task.kind) {
		case 'main_visual':
		case 'main-visual':
		case 'style_ref':
		case 'style':
			return {
				anchorKind: 'style',
				anchorId: workId ?? task.workId ?? task.assetId,
			}
		case 'character_base':
		case 'character_expression':
		case 'character':
		case 'expression':
			return {
				anchorKind: 'character',
				anchorId: task.characterId ?? firstAssetSegment(task.assetId),
			}
		case 'location_base':
		case 'location_variant':
		case 'location':
		case 'variant':
			return {
				anchorKind: 'location',
				anchorId: task.locationId ?? firstAssetSegment(task.assetId),
			}
		case 'cg':
		case 'illustration':
			return {
				anchorKind: 'chapter',
				anchorId: task.chapterId ?? task.assetId,
			}
	}
}

export async function findOrCreateAssetSessions(
	project: DomainProject,
	workId: string,
	task: Pick<
		AssetPoolTask,
		'assetId' | 'kind' | 'characterId' | 'locationId' | 'chapterId'
	>,
	signal?: AbortSignal,
): Promise<AssetPoolSessions> {
	signal?.throwIfAborted()
	const anchor = resolveAssetSessionAnchor(task, workId)
	const anchorLabel = await anchorDisplayLabel(
		project,
		workId,
		anchor.anchorKind,
		anchor.anchorId,
	)
	signal?.throwIfAborted()
	let painterSession = project.store.findSessionByAnchor(
		workId,
		'painter',
		anchor.anchorKind,
		anchor.anchorId,
	)
	if (!painterSession) {
		painterSession = project.store.createSession({
			workId,
			role: 'painter',
			anchorKind: anchor.anchorKind,
			anchorId: anchor.anchorId,
			title: buildPainterSessionTitle(anchor, anchorLabel),
			status: 'idle',
			origin: 'pipeline',
		})
	}

	const supervisorCandidates = project.store.listSessions(workId, {
		role: 'art_supervisor',
		anchorKind: anchor.anchorKind,
		anchorId: anchor.anchorId,
	})
	let supervisorSession =
		supervisorCandidates.find(
			(session) => session.linkedSessionId === painterSession.sessionId,
		) ??
		supervisorCandidates.find((session) => session.linkedSessionId === null)

	if (!supervisorSession) {
		supervisorSession = project.store.createSession({
			workId,
			role: 'art_supervisor',
			anchorKind: anchor.anchorKind,
			anchorId: anchor.anchorId,
			linkedSessionId: painterSession.sessionId,
			title: buildSupervisorSessionTitle(anchor, anchorLabel),
			status: 'idle',
			origin: 'pipeline',
		})
	}

	return {
		anchor,
		painterSession,
		supervisorSession,
	}
}
