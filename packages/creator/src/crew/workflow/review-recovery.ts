import type { ChapterRef } from '@novelive/format/model'
import type { CrewItem } from '../../contract/items'
import type { ObjectRef } from '../../contract/refs'
import type { Route } from '../../contract/routes'
import { resumeIntent } from '../../domain/execution'
import { finishItem, listItems, readItem, upsertItem } from '../../domain/items'
import { adaptationChapters } from '../../domain/outline'
import {
	type ChapterRecord,
	type DomainProject,
	DomainProjectError,
	type SessionRecord,
} from '../../domain/project'
import { withChapterWriteLock } from '../../domain/script'
import { computeStepInputHash } from './fingerprints'
import { evaluateChapterPlan, isStepEnabled } from './plan'
import { reviewScript } from './review-script'

async function reviewScriptFingerprint(
	project: DomainProject,
	chapter: ChapterRef,
) {
	return computeStepInputHash({ script: await reviewScript(project, chapter) })
}

export const reviewRecoveryKind = 'review_recovery'
export const reviewRecoveryReason = '本章审稿重复要求返修，但剧本没有变化。'

function recoveryItem(
	project: DomainProject,
	workId: string,
	status: CrewItem['status'],
	chapterId?: string,
	taskId?: string,
) {
	return listItems(project, { workId, status, chapterId }).items.find(
		(item) =>
			item.sourceKind === reviewRecoveryKind &&
			(taskId === undefined || item.blockedIds.includes(taskId)),
	)
}

export function openReviewRecovery(
	project: DomainProject,
	workId: string,
	chapterId?: string,
) {
	return (
		recoveryItem(project, workId, 'open', chapterId) ??
		recoveryItem(project, workId, 'in_progress', chapterId)
	)
}

export function activeReviewRecovery(
	project: DomainProject,
	workId: string,
	taskId: string,
) {
	return recoveryItem(project, workId, 'in_progress', undefined, taskId)
}

// Gate approval resumes the queued production task, not the delivered attempt.
export function carryAppliedReview(
	project: DomainProject,
	workId: string,
	itemId: string,
	fromTaskId: string,
	toTaskId: string,
) {
	const item = readItem(project, workId, itemId)
	if (item.status === 'in_progress' && item.blockedIds.includes(fromTaskId))
		upsertItem(project, { ...item, blockedIds: [toTaskId] })
}

export async function recordReviewRecovery(
	project: DomainProject,
	chapter: ChapterRef,
	reviewerSessionId: string,
	reviewedRevision: number,
	taskId?: string,
	signal?: AbortSignal,
) {
	const { workId, chapterId } = chapter
	return withChapterWriteLock(project, workId, chapterId, async () => {
		requireReviewVersion(
			project.store.getChapter(workId, chapterId),
			reviewedRevision,
		)
		const revision = await reviewScriptFingerprint(project, chapter)
		signal?.throwIfAborted()
		requireReviewVersion(
			project.store.getChapter(workId, chapterId),
			reviewedRevision,
		)
		const itemId = `review-recovery:${chapterId}`
		upsertItem(project, {
			workId,
			itemId,
			sourceKind: reviewRecoveryKind,
			sourceId: chapterId,
			status: 'open',
			priority: 2,
			createdAt: Date.now(),
			blockingScope: taskId ? 'task' : 'none',
			blockedIds: taskId ? [taskId] : [],
			target: { kind: 'chapter', id: chapterId, chapterId, revision },
			reason: reviewRecoveryReason,
			impact: '查看审稿要求，应用本章修改后再复审。',
			ownerRoute: {
				workId,
				itemId,
				chapterId,
				view: reviewRecoveryKind,
				role: 'reviewer',
				sessionId: reviewerSessionId,
				anchorKind: 'chapter',
				anchorId: chapterId,
				focus: { kind: 'chapter', id: chapterId, chapterId },
			},
			actions: ['resume'],
			chapterId,
			sessionId: reviewerSessionId,
		})
		finishItem(project, workId, itemId, 'open')
		return itemId
	})
}

function reviewResultRoute(item: CrewItem, chapter: ChapterRecord): Route {
	const { chapterId, revision } = chapter
	const resultRef: ObjectRef = {
		kind: 'chapter',
		id: chapterId,
		chapterId,
		revision,
	}
	return { ...item.ownerRoute, resultRef }
}

/** Accept only the applied script, not a draft or a newer number for equivalent text. */
export async function resumeAppliedReview(
	project: DomainProject,
	item: CrewItem,
	signal?: AbortSignal,
) {
	const { workId, itemId } = item
	const chapterId = item.target.id
	return withChapterWriteLock(project, workId, chapterId, async () => {
		signal?.throwIfAborted()
		const latest = readItem(project, workId, itemId)
		if (
			(latest.status !== 'open' && latest.status !== 'in_progress') ||
			!project.database
				.prepare(`SELECT 1 FROM task_execution WHERE work_id=?
					AND task_id IN (SELECT value FROM json_each(?))
					AND task_kind IN ('production','repair') AND status IN ('interrupted','queued','held')`)
				.get(workId, JSON.stringify(latest.blockedIds))
		)
			return false
		const chapter = project.store.getChapter(workId, chapterId)
		if (
			!chapter ||
			!adaptationChapters(project, workId).some(
				(row) => row.chapterId === chapterId,
			)
		)
			throw new DomainProjectError('conflict', '本章已不参与制作。')
		if (
			!isStepEnabled(
				evaluateChapterPlan(project, workId, chapter),
				'chapter_review',
			)
		)
			throw new DomainProjectError('conflict', '请先启用本章的审稿步骤。')
		const script = await reviewScriptFingerprint(project, chapter)
		signal?.throwIfAborted()
		requireReviewVersion(
			project.store.getChapter(workId, chapterId),
			chapter.revision,
		)
		if (script === latest.target.revision) {
			if (latest.status === 'in_progress')
				finishItem(project, workId, itemId, 'open')
			return false
		}
		project.store.runInTransaction(() => {
			resumeIntent(project, workId)
			finishItem(
				project,
				workId,
				itemId,
				'in_progress',
				reviewResultRoute(latest, chapter),
			)
		})
		return true
	})
}

export type AppliedReview = {
	itemId: string
	chapterId: string
	revision: number
}

export function appliedReview(item: CrewItem): AppliedReview {
	const revision = item.resultRoute?.resultRef?.revision
	if (typeof revision !== 'number')
		throw new DomainProjectError(
			'invalid_document',
			'找不到本次复审使用的剧本版本。',
		)
	return { itemId: item.itemId, chapterId: item.target.id, revision }
}

export function requireReviewVersion(
	chapter: ChapterRecord | undefined,
	revision: number,
) {
	if (chapter?.revision !== revision)
		throw new DomainProjectError(
			'conflict',
			'本章剧本已变化，请核对现稿后再继续复审。',
		)
	return chapter
}

export function completeAppliedReview(
	project: DomainProject,
	review: AppliedReview,
	chapter: ChapterRecord,
	reviewer: SessionRecord,
	hashes: { writerInputHash: string; reviewInputHash: string },
) {
	const item = readItem(project, chapter.workId, review.itemId)
	if (
		item.status !== 'in_progress' ||
		item.resultRoute?.resultRef?.revision !== review.revision
	)
		throw new DomainProjectError('conflict', '本次复审已被其他操作结束。')
	project.store.runInTransaction(() => {
		finishItem(
			project,
			chapter.workId,
			item.itemId,
			'resolved',
			reviewResultRoute(item, chapter),
		)
		project.store.updateSessionStatus(reviewer.sessionId, reviewer.status, {
			progress: {
				...reviewer.progress,
				reviewedRecoveryRevision: chapter.revision,
				reviewedWriterInputHash: hashes.writerInputHash,
				reviewedReviewInputHash: hashes.reviewInputHash,
			},
		})
	})
}

export function reviewedWriter(
	project: DomainProject,
	chapter: ChapterRecord,
	writerInputHash: string,
) {
	const { workId, chapterId } = chapter
	const item = recoveryItem(project, workId, 'resolved', chapterId)
	if (!item?.sessionId) return
	const reviewer = project.store.getSession(item.sessionId)
	if (
		reviewer?.progress?.reviewedRecoveryRevision ===
			item.resultRoute?.resultRef?.revision &&
		reviewer?.progress?.reviewedWriterInputHash === writerInputHash
	)
		return reviewer
}
