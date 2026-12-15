import { projectFiles } from '@novelive/format/model'
import { parseScript } from '@novelive/format/script'
import type { Impact, ReworkPreview } from '../../contract/rework'
import type { OutlinePlan } from '../outline'
import type { DomainProject } from '../project'
import { digest, invalid, scope } from '../rework'

type Entry = OutlinePlan['before'][number]

// 已写入的逐段出处以锚点为准。编剧的正式场次则由 NVS 的 source 范围记录。
// 仅移动尾段时，留在原章的整场及用图不因此进入重画范围。
async function affectedScenes(
	p: DomainProject,
	old: Entry,
	sceneIds: string[],
	owner: Map<number, string>,
	participation: boolean,
) {
	const moved = new Map<string, string>()
	const route = (sceneId: string, anchorId: number) => {
		const id = owner.get(anchorId)
		if (id && id !== old.chapterId && !moved.has(sceneId))
			moved.set(sceneId, id)
	}
	if (old.paragraphs.some((r) => owner.get(r.anchorId) !== old.chapterId)) {
		const indexed = p.database
			.prepare(
				'SELECT scene_id,anchor_id FROM scene_source WHERE work_id=? AND chapter_id=? ORDER BY anchor_id',
			)
			.all(old.workId, old.chapterId)
		if (indexed.length)
			for (const row of indexed)
				route(String(row.scene_id), Number(row.anchor_id))
		else {
			const positions = new Map(old.paragraphs.map((r, i) => [r.id, i]))
			for (const id of sceneIds) {
				const script = (await p.readFile(projectFiles.scene(old, id))).toString(
					'utf8',
				)
				const { source } =
					parseScript(script).scenes[0] ?? invalid('找不到场次的原段出处。')
				const start = positions.get(source.from),
					end = positions.get(source.to)
				if (start === undefined || end === undefined)
					invalid('场次出处已改变，请核对章节。')
				for (const paragraph of old.paragraphs.slice(start, end + 1))
					route(id, paragraph.anchorId)
			}
		}
	}
	if (participation)
		for (const id of sceneIds) if (!moved.has(id)) moved.set(id, old.chapterId)
	return moved
}

async function measure(p: DomainProject, impact: Impact, plan: OutlinePlan) {
	const { workId } = impact
	const used = new Map<string, unknown>()
	for (const session of p.store.listSessions(workId, {
		role: 'writer',
		anchorKind: 'chapter',
	}))
		if (session.progress?.validatedOutputRef)
			used.set(session.anchorId, session.progress.contextChapterId)
	const changed = new Set<string>()
	const stepsFor = p.database.prepare(
		"SELECT step_id FROM workflow_step_state WHERE work_id=? AND scope_id=? AND status IN ('completed','running','waiting') ORDER BY step_id",
	)
	const affected = new Map<string, Map<string, string>>()
	const owner = new Map<number, string>()
	for (const c of plan.after)
		for (const r of c.paragraphs) owner.set(r.anchorId, c.chapterId)
	for (const { old, structural, participation, predecessor } of plan.effects) {
		const { chapterId, volumeId } = old
		const continuity =
			predecessor !== undefined && used.get(chapterId) === predecessor
		if (!structural && !participation && !continuity) continue
		changed.add(chapterId)
		const steps = new Set<string>()
		if (continuity) steps.add('continuity')
		if (structural || participation) {
			for (const row of stepsFor.all(workId, chapterId))
				steps.add(String(row.step_id))
			const chapter = await p.readOptional(
				projectFiles.chapter({ workId, volumeId, chapterId }),
			)
			const scenes = chapter?.sceneIds ?? []
			if (scenes.length) steps.add('chapter_write')
			if (old.published) steps.add('chapter_publish')
			const routes = await affectedScenes(p, old, scenes, owner, participation)
			impact.sceneIds.push(...routes.keys())
			if (routes.size) affected.set(chapterId, routes)
		}
		const successors = plan.redirects.get(chapterId)?.successorIds
		for (const actualId of successors ?? [chapterId]) {
			if (successors)
				impact.successorMap.push({
					originalId: chapterId,
					successorId: actualId,
				})
			if (structural || steps.size || old.status !== 'pending')
				impact.targets.push({
					originalId: chapterId,
					actualId,
					status: old.status,
					steps: [...steps],
					inputRef: {
						chapterId,
						inputChapterRevision: old.revision,
						upstreamResultRefs: [],
					},
				})
		}
	}
	impact.sceneIds = [...new Set(impact.sceneIds)]
	if (affected.size) {
		const refs = scope(p, { workId, chapterIds: [...affected.keys()] })
		for (const t of refs.targets) {
			const hit = (u: (typeof t.uses)[number]) =>
				affected.get(u.chapterId)?.has(u.sceneId)
			const routes = t.uses.flatMap((u) => {
				const actualId = affected.get(u.chapterId)?.get(u.sceneId)
				return actualId
					? [{ originalId: u.chapterId, sceneId: u.sceneId, actualId }]
					: []
			})
			if (!routes.length) continue
			plan.assetRoutes.set(t.targetId, routes)
			impact.assetIds.push(t.targetId)
			const uses = [...t.sharedUses, ...t.uses.filter((u) => !hit(u))]
			if (uses.length) impact.sharedUses.push({ assetId: t.targetId, uses })
		}
	}
	return changed
}

// 返工范围由旧演出用图或原章归属确定；只重新冻结本次执行的输入。
// 历史批次、共享图其他使用处和已发布画面不随之改写。
function bindImages(own: OutlinePlan, batch: ReworkPreview, original?: string) {
	const { previewRef: _, ...next } = batch
	for (const t of next.frozenTargets) {
		const routes = own.assetRoutes.get(t.targetId)
		const route = routes?.find((r) => !original || r.originalId === original)
		const old = original ?? route?.originalId ?? t.inputRef.chapterId
		if (!old) continue
		const ids = route
			? [route.actualId]
			: (own.redirects.get(old)?.successorIds ?? [old])
		const current =
			own.after.find(
				(c) => c.participatesInAdaptation && ids.includes(c.chapterId),
			) ?? invalid('所选画面没有参与改编的后继章。')
		t.inputRef = {
			...t.inputRef,
			chapterId: current.chapterId,
			inputChapterRevision: current.revision,
		}
		const selected = (u: (typeof t.uses)[number]) =>
			u.chapterId === old && (!route || u.sceneId === route.sceneId)
		t.sharedUses.push(...t.uses.filter((u) => !selected(u)))
		t.uses = t.uses.filter(selected)
	}
	next.impact = [
		...new Set(
			next.frozenTargets.flatMap((t) => [
				...(t.inputRef.chapterId ? [t.inputRef.chapterId] : []),
				...t.sharedUses.map((u) => u.chapterId),
			]),
		),
	]
	return { ...next, previewRef: digest(next) }
}

export const outlineImpact = { measure, bindImages }
