import { projectFiles } from '@novelive/format/model'
import type { Impact } from '../../contract/rework'
import type { outlineEntries } from '../outline'
import type { DomainProject } from '../project'
import { scope } from '../rework'

type Chapters = ReturnType<typeof outlineEntries>
function previous(entries: Chapters) {
	const result = new Map<string, string | undefined>()
	let prior: string | undefined
	for (const entry of entries) {
		if (!entry.participatesInAdaptation) continue
		result.set(entry.chapterId, prior)
		prior = entry.chapterId
	}
	return result
}

// A reordered chapter alone isn't proof that a script consumed the old
// predecessor. Use the writer's saved input, not a guessed whole-volume cascade.
export async function outlineImpact(
	p: DomainProject,
	impact: Impact,
	before: Chapters,
	after: Chapters,
) {
	const { workId } = impact
	const was = previous(before),
		now = previous(after)
	const used = new Map<string, unknown>()
	for (const session of p.store.listSessions(workId, {
		role: 'writer',
		anchorKind: 'chapter',
	})) {
		if (session.progress?.validatedOutputRef)
			used.set(session.anchorId, session.progress.contextChapterId)
	}
	const changed = new Set<string>()
	const stepsFor = p.database.prepare(
		"SELECT step_id FROM workflow_step_state WHERE work_id=? AND scope_id=? AND status IN ('completed','running','waiting') ORDER BY step_id",
	)
	const kept = new Set(after.map((c) => c.chapterId))
	for (const c of before) {
		const { chapterId, volumeId } = c
		if (!kept.has(chapterId)) continue
		const participation = was.has(chapterId) !== now.has(chapterId)
		const predecessor = was.get(chapterId)
		const continuity =
			predecessor !== undefined &&
			predecessor !== now.get(chapterId) &&
			used.get(chapterId) === predecessor
		if (!participation && !continuity) continue
		changed.add(chapterId)
		const steps = new Set<string>()
		if (continuity) steps.add('continuity')
		if (participation) {
			for (const row of stepsFor.all(workId, chapterId))
				steps.add(String(row.step_id))
			const chapter = await p.readOptional(
				projectFiles.chapter({ workId, volumeId, chapterId }),
			)
			if (chapter?.sceneIds.length) {
				steps.add('chapter_write')
				impact.sceneIds.push(...chapter.sceneIds)
			}
			if (c.published) steps.add('chapter_publish')
		}
		if (steps.size || c.status !== 'pending')
			impact.targets.push({
				originalId: chapterId,
				actualId: chapterId,
				status: c.status,
				steps: [...steps],
				inputRef: {
					chapterId,
					inputChapterRevision: c.revision,
					upstreamResultRefs: [],
				},
			})
	}
	impact.sceneIds = [...new Set(impact.sceneIds)]
	const chapters = before.filter(
		(c) =>
			changed.has(c.chapterId) && was.has(c.chapterId) !== now.has(c.chapterId),
	)
	if (chapters.length) {
		const refs = scope(p, {
			workId,
			chapterIds: chapters.map((c) => c.chapterId),
		})
		for (const target of refs.targets) {
			impact.assetIds.push(target.targetId)
			if (target.sharedUses.length)
				impact.sharedUses.push({
					assetId: target.targetId,
					uses: target.sharedUses,
				})
		}
	}
	return changed
}
