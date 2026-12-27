import type { StageState } from '@novelive/format/playback'
import { visibleCast } from './presence'
import type { VisibleChange, VisibleDecision, VoiceOff } from './visible'

type Depicted = (id: string) => readonly string[] | undefined
type Image = (id: string) => string | undefined
type Decision = Pick<VisibleDecision, 'mode' | 'reason' | 'target'>

function grade({ filter }: StageState) {
	if (filter?.effect === 'brightness') return filter.value
	if (filter?.effect === 'sepia' && filter.value > 0)
		return `sepia:${Math.min(1, filter.value)}`
	return 1
}

function overlay(state: StageState, image: Image) {
	return (
		(state.foreground && image(state.foreground)) ||
		(state.cg && image(state.cg))
	)
}

function lit(state: StageState, image: Image) {
	return Boolean(
		overlay(state, image) ||
			(state.background && image(state.background.assetId)) ||
			Object.values(state.sprites).some((s) => image(s.assetId)),
	)
}

// 导演交付时可以用规划中的素材编号；成片检查则比较草稿实际使用的图片内容。
export function provesDecision(
	before: StageState | undefined,
	after: StageState,
	{ mode, target, reason }: Decision,
	depicted: Depicted,
	image: Image = (id) => id,
): boolean {
	if (mode === 'text') return Boolean(reason?.trim())
	if (mode === 'light')
		return grade(after) !== (before ? grade(before) : 1) && lit(after, image)
	if (grade(after) === 0) return false
	if (mode === 'enter' || mode === 'exit') {
		const shown = mode === 'enter' ? after : before
		const absent = mode === 'enter' ? before : after
		if (!shown) return false
		const other = absent ? visibleCast(absent, depicted) : []
		const picture = overlay(shown, image)
		return visibleCast(shown, depicted).some((id) => {
			if ((target && target !== id) || other.includes(id)) return false
			if (!absent) return true
			if (picture) return picture !== overlay(absent, image)
			// 人还在原处，单靠镜头裁切、遮盖或熄灯不算进出场。
			return !Object.values(absent.sprites).some(
				(s) => s.assetId.startsWith(`${id}/`) && image(s.assetId),
			)
		})
	}
	const top = overlay(after, image)
	if (mode === 'cg') {
		const id =
			after.foreground && image(after.foreground) ? after.foreground : after.cg
		return Boolean(
			id?.startsWith('cg-') &&
				top &&
				(!before || top !== overlay(before, image)) &&
				(!target || visibleCast(after, depicted).includes(target)),
		)
	}
	if (top) return false
	if (mode === 'background') {
		const current = after.background && image(after.background.assetId)
		return Boolean(
			current &&
				(!before?.background || current !== image(before.background.assetId)),
		)
	}
	// 人物按身份而非站位比较；只移动或重新设置同图不是换姿势。
	const cast = visibleCast(after, depicted)
	return Object.values(after.sprites).some((sprite) => {
		const id = sprite.assetId.split('/')[0]
		if (sprite.shadow || (target && id !== target) || !cast.includes(id))
			return false
		const current = image(sprite.assetId)
		const old =
			before &&
			Object.values(before.sprites).find((s) => s.assetId.startsWith(`${id}/`))
		return Boolean(current && (!old || current !== image(old.assetId)))
	})
}

type Row = { state: StageState; evidence: { sceneId: string; lineId: string } }
const key = ({ sceneId, lineId }: Row['evidence']) => `${sceneId}:${lineId}`

export function* stateFindings(
	timeline: readonly Row[],
	plan: {
		changes: VisibleChange[]
		decisions: VisibleDecision[]
		offscreen: VoiceOff[]
	},
	depicted: Depicted,
	image: Image,
) {
	if (!plan.changes.length) return
	const changes = new Map(plan.changes.map((item) => [key(item), item]))
	const decisions = new Map(plan.decisions.map((item) => [key(item), item]))
	const offscreen = new Set(
		plan.offscreen.map((item) => `${key(item)}:${item.characterId}`),
	)
	for (const [index, row] of timeline.entries()) {
		const cue = key(row.evidence)
		const fact = changes.get(cue)
		if (!fact) continue
		const decision = decisions.get(cue)
		const proves = (d: Decision) =>
			provesDecision(timeline[index - 1]?.state, row.state, d, depicted, image)
		const entrants = fact.entrants
		const arrival =
			!entrants?.length ||
			entrants.every(
				(target) =>
					offscreen.has(`${cue}:${target}`) ||
					proves({ mode: 'enter', target }),
			)
		// 尚未分镜或手动编排时，没有指定方式；只认能独立成立的可见变化。
		const changed = decision
			? proves(decision)
			: entrants?.length
				? arrival
				: (
						['background', 'cg', 'pose', 'enter', 'exit', 'light'] as const
					).some((mode) => proves({ mode }))
		if (!changed || (!arrival && decision?.mode !== 'text'))
			yield { index, subject: fact.change }
	}
}
