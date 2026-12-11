import type { Project } from './index'

export interface ChapterState {
	status: string
	published: boolean
}

export function chapterStates(project: Project, workId: string) {
	return new Map<string, ChapterState>(
		project.database
			.prepare(
				'SELECT chapter_id, status, published FROM chapter WHERE work_id = ?',
			)
			.all(workId)
			.map(({ chapter_id, status, published }) => [
				String(chapter_id),
				{
					status: String(status),
					published: Number(published) === 1 || String(status) === 'published',
				},
			]),
	)
}

export function isChapterPublished(
	states: Map<string, ChapterState>,
	chapterId: string,
	hasScenes: boolean,
) {
	return states.size === 0
		? hasScenes
		: (states.get(chapterId)?.published ?? false)
}
