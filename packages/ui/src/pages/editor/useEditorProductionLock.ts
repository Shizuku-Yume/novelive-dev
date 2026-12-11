import {
	chapterChangedEvent,
	crewSummaryEvent,
} from '@novelive/creator/contract'
import { useEffect, useState } from 'react'
import { scoped } from '../../i18n'

const t = scoped('editor')

export type ProductionLock = {
	chapterId: string
	reason: string
}

/**
 * 编辑器 vs 制作流水线的冲突守卫（ED-2）：打开的章节正在制作/重做时，
 * 编辑会被中途覆盖或撞 stale_revision，编辑器在期间转入只读提示。
 * 状态来源唯一：crew.overview 快照 + crew.summary / chapter.changed 事件。
 */
export function useEditorProductionLock({
	workId,
	chapterId,
}: {
	workId: string
	chapterId: string | undefined
}): ProductionLock | null {
	const [producing, setProducing] = useState<string[]>([])
	useEffect(() => {
		if (!workId) return
		let active = true
		let revision = 0
		const apply = (
			chapters: readonly { chapterId: string; status: string }[],
		) => {
			setProducing(
				chapters
					.filter(
						(chapter) =>
							chapter.status === 'writing' ||
							chapter.status === 'reviewing' ||
							chapter.status === 'directing' ||
							chapter.status === 'illustrating',
					)
					.map((chapter) => chapter.chapterId),
			)
		}
		const load = () => {
			const current = ++revision
			void window.novelive.call('crew.overview', { workId }).promise.then(
				(overview) => {
					if (active && current === revision) apply(overview.chapters)
				},
				() => {
					// 制作状态读不到时宁可不锁：编辑本身有修订号乐观锁兜底，
					// 锁错人比没锁更糟。
				},
			)
		}
		const offEvent = window.novelive.on('event', (envelope) => {
			if (envelope.scope !== 'work' || envelope.scopeId !== workId) return
			if (
				crewSummaryEvent.check(envelope.event) ||
				chapterChangedEvent.check(envelope.event)
			) {
				load()
			}
		})
		const offReady = window.novelive.on('creator.ready', load)
		load()
		return () => {
			active = false
			offEvent()
			offReady()
		}
	}, [workId])
	if (!chapterId || !producing.includes(chapterId)) return null
	return {
		chapterId,
		reason: t('本章正在重新制作，编辑可能在制作完成时被覆盖'),
	}
}
