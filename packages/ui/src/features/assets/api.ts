import type { CommandOutput } from '@novelive/creator/contract'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { bible, outline, useJob } from '../review'
import { openItems } from '../sessions'
import { call, onCreatorEvent } from '../studio'
export type Target = CommandOutput<'crew.rework.scope'>['targets'][number]
export { type Candidate, candidates, useCandidates } from '../review'

async function read(workId: string) {
	const [book, shape, scope, items] = await Promise.all([
		bible(workId),
		outline(workId),
		call('crew.rework.scope', { workId }),
		openItems(workId),
	])
	return {
		book,
		shape,
		targets: scope.targets,
		issues: items.filter(
			(i) => i.sourceKind === 'asset_failure' && i.failedAttemptId,
		),
	}
}
export type PictureData = Awaited<ReturnType<typeof read>>
export function usePictures(workId: string) {
	const [data, set] = useState<PictureData>()
	const [version, reload] = useState(0)
	const refresh = useCallback(() => reload((n) => n + 1), [])
	const { fail } = useJob()
	const [error, report] = useState(false)
	useEffect(() => {
		let live = true
		void version
		void read(workId).then(
			(snapshot) => {
				if (live) {
					set(snapshot)
					report(false)
				}
			},
			(reason) => {
				if (live) {
					fail(reason)
					report(true)
				}
			},
		)
		return () => {
			live = false
		}
	}, [workId, version, fail])
	useEffect(
		() =>
			onCreatorEvent(({ event: { type, payload } }) => {
				if (
					(type === 'crew.itemsChanged' ||
						type === 'workflow.assetChanged' ||
						type === 'asset.changed' ||
						type === 'asset.candidateCreated') &&
					payload.workId === workId
				)
					refresh()
			}),
		[refresh, workId],
	)
	return { data, refresh, error }
}
export function useLabels(data: PictureData) {
	const { t } = useTranslation('assets')
	const { book, shape, targets } = data
	const kinds: Record<string, string> = {
		style: t('画风'),
		character: t('立绘'),
		expression: t('表情'),
		location: t('背景'),
		variant: t('变体'),
		cg: t('剧情插画'),
		illustration: t('原书插图'),
	}
	function chapter(id?: string) {
		return shape.chapters.find((c) => c.chapterId === id)?.title
	}
	function label(id: string) {
		const target = targets.find((row) => row.targetId === id)
		const kind = target?.kind ?? book.assets.find((a) => a.assetId === id)?.kind
		const [base, look, pose] = id.split('/')
		const owner = book.bible.character.find((c) => c.id === base)
		const place = book.bible.location.find((c) => c.id === base)
		const detail =
			owner?.costumes?.find((c) => c.id === look)?.description ??
			place?.variants?.find((v) => v.id === look)?.description
		const expression =
			kind === 'expression'
				? owner?.expressions?.find((x) => x.id === pose)?.description
				: undefined
		const num =
			targets
				.filter((x) => x.kind === kind)
				.findIndex((x) => x.targetId === id) + 1
		return [
			owner?.name ?? place?.name,
			detail,
			expression ?? kinds[kind ?? ''] ?? t('画面'),
			num > 1 ? num : undefined,
		]
			.filter(Boolean)
			.join(' · ')
	}
	function uses(target?: Target) {
		const list = target ? [...target.uses, ...target.sharedUses] : []
		const unique = [
			...new Map(list.map((x) => [x.chapterId + ':' + x.sceneId, x])).values(),
		]
		return shape.chapters.flatMap((c) => {
			const rows = unique.filter((x) => x.chapterId === c.chapterId)
			return rows.length
				? [c.title + ' · ' + t('{{count}} 场', { count: rows.length })]
				: []
		})
	}
	return { chapter, label, uses }
}
