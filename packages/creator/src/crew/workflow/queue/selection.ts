import type { ProductionDemand } from '../../../domain/execution'
import { intent } from '../../../domain/execution'
import { orderedChapters } from '../../../domain/outline'
import type { DomainProject } from '../../../domain/project'

export function selectableChapters(
	project: DomainProject,
	workId: string,
	task?: ProductionDemand,
) {
	const chapters = orderedChapters(project, workId)
	if (task?.kind === 'repair')
		return chapters.filter((c) => c.chapterId === task.inputRef.chapterId)
	const target = intent(project, workId).resumeChapterId
	if (target)
		chapters.sort(
			(a, b) => Number(b.chapterId === target) - Number(a.chapterId === target),
		)
	return chapters
}
