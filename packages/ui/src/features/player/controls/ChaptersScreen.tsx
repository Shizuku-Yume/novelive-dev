import { scoped } from '../../../i18n'
import { ChapterNav } from '../../../kit'
import type { ControlChapter } from './control-types'
import { progressText } from './EndOverlays'

const t = scoped('player')
export function ChaptersScreen({
	chapters,
	chapterThumbs,
	onChapter,
	close,
}: {
	chapters: ControlChapter[]
	chapterThumbs: Record<string, string>
	onChapter(chapterId: string): void
	close(): void
}) {
	return (
		<ChapterNav
			height="auto"
			testId="play-chapters"
			volumes={[
				{
					volumeId: 'book',
					title: t('章节'),
					chapters: chapters.map((chapter, index) => ({
						chapterId: chapter.chapterId,
						title: chapter.title,
						numberLabel: String(index + 1),
						excluded: !chapter.published,
						status: chapter.published
							? chapter.read
								? t('已读')
								: t('已发布')
							: progressText(chapter.progress),
					})),
				},
			]}
			emptyText={t('暂无章节')}
			onSelectChapter={(id) => {
				if (chapters.some((c) => c.chapterId === id && c.published)) {
					onChapter(id)
					close()
				}
			}}
			renderExtra={({ chapterId }) =>
				chapterThumbs[chapterId] && (
					<img
						className="play-chapter-thumb"
						src={chapterThumbs[chapterId]}
						width={112}
						height={63}
						alt=""
					/>
				)
			}
		/>
	)
}
