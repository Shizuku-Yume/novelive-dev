import { anchorDisplayLabel } from '../../../domain/assets'
import type { DomainProject } from '../../../domain/project'
import { resolveAssetAnchor } from '../../../domain/sessions'
import { toDbAssetKind } from './shared'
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
	task: AssetPoolTask,
	workId: string,
): AssetPoolSessionAnchor {
	return resolveAssetAnchor(workId, { ...task, kind: toDbAssetKind(task.kind) })
}

export async function findOrCreateAssetSessions(
	project: DomainProject,
	workId: string,
	task: AssetPoolTask,
	signal?: AbortSignal,
	busyPainters?: Set<string>,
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
	// 同锚点不等于同一画面。角色轮次以会话为锁；重试优先续用这张图的原会话。
	const prior = project.database
		.prepare(
			'SELECT session_id FROM asset_attempt WHERE work_id=? AND asset_id=? ORDER BY rowid DESC LIMIT 1',
		)
		.get(workId, task.assetId)
	const painters = project.store
		.listSessions(workId, { role: 'painter', ...anchor })
		.filter(
			(session) =>
				!busyPainters?.has(session.sessionId) && session.status !== 'running',
		)
	let painterSession =
		painters.find((session) => session.sessionId === prior?.session_id) ??
		painters.sort((a, b) => b.updatedAt - a.updatedAt)[0]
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
	let supervisorSession = supervisorCandidates.find(
		(session) => session.linkedSessionId === painterSession.sessionId,
	)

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

	busyPainters?.add(painterSession.sessionId)
	return {
		anchor,
		painterSession,
		supervisorSession,
	}
}
