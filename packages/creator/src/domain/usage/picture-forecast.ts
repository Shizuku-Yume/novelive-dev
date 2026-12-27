import type { VolumeSkeleton } from '@novelive/format/model'
import type { CommandOutput } from '../../contract'
import { setupPictures } from '../../contract/import'
import { primaryStyle } from '../assets'
import { biblePage } from '../bible'
import { initialOutfits } from '../gates'
import { outlineRevision } from '../outline'
import {
	type DomainProject,
	DomainProjectError,
	privateSample,
} from '../project'
import { evaluateWorkflowPlan } from '../settings'
import {
	chapterEstimate,
	originalPictureRange,
	plannedTotal,
} from './picture-range'

type Forecast = CommandOutput<'crew.pictureForecast'>

// 旧工程保持只读，打开期间只扫一次原文，避免每次用量更新都重新解析。
const legacy = new WeakMap<DomainProject, Map<string, Forecast['initial']>>()
function legacyRange(project: DomainProject, workId: string) {
	let cache = legacy.get(project)
	if (!cache) {
		cache = new Map()
		legacy.set(project, cache)
	}
	let range = cache.get(workId)
	if (!range) {
		range = originalPictureRange(project.database, workId)
		cache.set(workId, range)
	}
	return range
}

interface ChapterPlans {
	enabled: string[]
	unplanned: string[]
	directed: boolean
	setup: boolean
}

function chapterPlans(
	project: DomainProject,
	workId: string,
	volumeId: string,
	finishing?: string,
): ChapterPlans {
	const { stepMap } = evaluateWorkflowPlan(project, { workId, volumeId })
	const byVolume = new Map([[volumeId, stepMap]])
	let directed = true
	const enabled: string[] = []
	const unplanned: string[] = []
	const rows = project.database
		.prepare(`SELECT c.chapter_id,c.volume_id,c.seq,c.published,p.scope_id,s.status,
		EXISTS(SELECT 1 FROM chapter_asset_ref r WHERE r.work_id=c.work_id
			AND r.chapter_id=c.chapter_id AND r.chapter_revision=c.revision) planned
		FROM chapter c LEFT JOIN workflow_plan p ON p.work_id=c.work_id
			AND p.scope_kind='chapter' AND p.scope_id=c.chapter_id
		LEFT JOIN workflow_step_state s ON s.work_id=c.work_id AND s.scope_id=c.chapter_id AND s.step_id='chapter_direct'
		WHERE c.work_id=? AND c.participates_in_adaptation=1`)
		.all(workId)
	for (const row of rows) {
		const chapterId = String(row.chapter_id)
		const volume = String(row.volume_id)
		// 同卷无专属计划的章节只解析一次。局部开关可以覆盖全作的任一方向。
		let steps = byVolume.get(volume)
		if (row.scope_id || !steps) {
			steps = evaluateWorkflowPlan(project, {
				workId,
				volumeId: volume,
				...(row.scope_id ? { chapterId, chapterSeq: Number(row.seq) } : {}),
			}).stepMap
			if (!row.scope_id) byVolume.set(volume, steps)
		}
		const complete =
			row.published || row.status === 'completed' || chapterId === finishing
		if (steps.chapter_direct.enabled && !complete) directed = false
		if (!steps.chapter_paint.enabled) continue
		enabled.push(chapterId)
		if (!row.planned && !complete) unplanned.push(chapterId)
	}
	return {
		enabled,
		unplanned,
		directed,
		setup: rows.length > 0 && stepMap.first_chapter_visual.enabled,
	}
}

interface OutlineBasis {
	characters: string[]
	locations: string[]
	actions?: Record<string, number>
	revision: number
}

// 只在目录确认时读取全书设定和大纲，保存去重用的编号和已知动作数，不保存正文。
function outlineBasis(
	project: DomainProject,
	workId: string,
	skeleton?: VolumeSkeleton,
): OutlineBasis {
	const characters: string[] = []
	const locations: string[] = []
	for (const domain of ['character', 'location'] as const) {
		let cursor: string | null = null
		do {
			const page = biblePage(project, {
				workId,
				domain,
				...(cursor ? { cursor } : {}),
			})
			for (const person of page.resolved.character)
				if (person.major) characters.push(person.id)
			for (const place of page.resolved.location) locations.push(place.id)
			cursor = page.nextCursor
		} while (cursor)
	}
	const basis: OutlineBasis = {
		characters,
		locations,
		revision: outlineRevision(project, workId),
	}
	for (const chapter of skeleton?.chapters ?? []) {
		if (chapter.actionScenes === undefined) continue
		basis.actions ??= {}
		basis.actions[chapter.chapterId] = chapter.actionScenes
	}
	return basis
}

function currentTotal(
	project: DomainProject,
	workId: string,
	{ enabled, unplanned, setup }: ChapterPlans,
	stage?: 'outline' | 'direction',
	basis?: OutlineBasis,
) {
	const db = project.database
	// 每次实际返回只在用量账中出现一次。候选退稿、同一素材重画都不冲减。
	const drawn = Number(
		db
			.prepare(`SELECT coalesce(sum(image_count),0) n FROM usage
		WHERE work_id=? AND kind='image' AND settled=1`)
			.get(workId)?.n,
	)
	// 样片回执不等于正式定调。只认正式主视觉、首章造型和可供采用的正式候选。
	const style = setup
		? primaryStyle(
				project,
				workId,
				project.store.listAssets(workId, { kind: 'style' }),
			)
		: undefined
	const looks = setup ? initialOutfits(project, workId) : undefined
	const visualIds = looks?.outfits.map((a) => a.assetId) ?? []
	if (style) visualIds.push(style.assetId)
	const unknownSetup =
		!stage && setup && !visualIds.length && !looks?.missing.length
	for (const look of looks?.missing ?? [])
		visualIds.push(`${look.characterId}/${look.outfitId}/neutral`)
	// 人物的预留量是表情，不是已单列的首批造型。已有或已排入清单的表情、地点不再预留。
	const remaining =
		unplanned.length && stage !== 'direction' ? basis : undefined
	// 以有效分镜为准，跨章共享按图去重。已禁用章节登记的图仍可能被启用章引用。
	const [plan] = db
		.prepare(`WITH RECURSIVE
		painting(id) AS (SELECT value FROM json_each(:chapters)),
		targets(id) AS (
			SELECT value FROM json_each(:visuals)
			UNION SELECT r.asset_id FROM chapter_asset_ref r JOIN chapter c USING(work_id,chapter_id)
				WHERE r.work_id=:work AND r.chapter_revision=c.revision AND r.chapter_id IN painting
			UNION SELECT asset_id FROM asset WHERE work_id=:work AND kind NOT IN ('style','illustration')
				AND NOT coalesce(json_extract(metadata_json,'$.planned'),0) AND EXISTS(SELECT 1 FROM painting)
				AND NOT coalesce(json_extract(metadata_json,'$.initialVisual'),0)
				AND (json_extract(metadata_json,'$.chapterId') IS NULL OR json_extract(metadata_json,'$.chapterId') IN painting)
			UNION SELECT a.asset_id FROM crew_item i JOIN asset_attempt a ON a.attempt_id=i.failed_attempt_id
				WHERE i.work_id=:work AND i.source_kind='asset_failure' AND i.status='open' AND i.chapter_id IN painting
			UNION SELECT a.base_asset_id FROM asset a JOIN targets t ON a.asset_id=t.id
				WHERE a.work_id=:work AND a.base_asset_id IS NOT NULL AND (a.status<>'drawn' OR a.current_content_json IS NULL)
				AND NOT EXISTS (SELECT 1 FROM asset_candidate k WHERE k.work_id=a.work_id
					AND k.asset_id=a.asset_id AND k.target_revision=a.revision AND k.state='pending' AND NOT ${privateSample})
		), covered(kind,owner) AS (
			SELECT kind, coalesce(json_extract(metadata_json, CASE kind WHEN 'expression' THEN '$.characterId' ELSE '$.locationId' END),
				substr(asset_id,1,instr(asset_id||'/','/')-1))
			FROM asset WHERE :characters IS NOT NULL AND work_id=:work AND kind IN ('expression','location')
			AND ((status='drawn' AND current_content_json IS NOT NULL) OR asset_id IN targets)
		)
		SELECT count(*) pending,
			(SELECT count(*) FROM json_each(:characters) WHERE value NOT IN (SELECT owner FROM covered WHERE kind='expression')) characters,
			(SELECT count(*) FROM json_each(:locations) WHERE value NOT IN (SELECT owner FROM covered WHERE kind='location')) locations
		FROM targets t LEFT JOIN asset a ON a.work_id=:work AND a.asset_id=t.id
		WHERE (a.asset_id IS NULL OR (a.kind<>'illustration' AND (a.status<>'drawn' OR a.current_content_json IS NULL)))
		AND NOT EXISTS (SELECT 1 FROM asset_candidate k WHERE k.work_id=a.work_id
			AND k.asset_id=a.asset_id AND k.target_revision=a.revision AND k.state='pending' AND NOT ${privateSample})`)
		.all({
			work: workId,
			chapters: JSON.stringify(enabled),
			visuals: JSON.stringify(visualIds),
			characters: remaining ? JSON.stringify(remaining.characters) : null,
			locations: remaining ? JSON.stringify(remaining.locations) : null,
		})
	const pending =
		Number(plan.pending) + Number(setup && !style && !unknownSetup)
	let estimated = unknownSetup ? setupPictures.min : 0
	if (unplanned.length && stage !== 'direction') {
		const { source, motion } = chapterEstimate(
			project,
			workId,
			unplanned,
			remaining,
		)
		if (remaining) {
			estimated += source.outline(
				unplanned.length,
				Number(plan.characters),
				Number(plan.locations),
				motion,
			)
		} else {
			estimated += source.range(unplanned.length).min - setupPictures.min
		}
	}
	return plannedTotal(drawn, pending, estimated)
}

// 只由交付事件写入，不在看板查询时推断历史。整书最后一章交付前，
// 其他章可能只有部分场次登记了图，不能凭已有引用认定分镜全部完成。
export function savePictureForecast(
	project: DomainProject,
	workId: string,
	stage: 'outline' | 'direction',
	delivery?: VolumeSkeleton | string,
) {
	const work = project.store.getWork(workId)
	if (!work) throw new DomainProjectError('not_found', '找不到作品。')
	const key = stage === 'outline' ? 'outlinePictures' : 'directionPictures'
	if (work.metadata[key]) return
	const plans = chapterPlans(
		project,
		workId,
		work.volumeId,
		typeof delivery === 'string' ? delivery : undefined,
	)
	if (stage === 'direction' && !plans.directed) return
	const basis =
		stage === 'outline' && plans.unplanned.length
			? outlineBasis(
					project,
					workId,
					typeof delivery === 'object' ? delivery : undefined,
				)
			: undefined
	const snapshot = currentTotal(project, workId, plans, stage, basis)
	project.database
		.prepare(
			'UPDATE work SET metadata_json=json_patch(metadata_json,?) WHERE work_id=? AND json_type(metadata_json,?) IS NULL',
		)
		.run(
			JSON.stringify({ [key]: snapshot, outlinePictureBasis: basis }),
			workId,
			`$.${key}`,
		)
}

export function pictureForecast(
	project: DomainProject,
	workId: string,
): Forecast {
	const work = project.store.getWork(workId)
	if (!work) throw new DomainProjectError('not_found', '找不到作品。')
	const { initialPictures, initialDrawn, outlinePictures, directionPictures } =
		work.metadata
	const initial =
		(initialPictures as Forecast['initial'] | undefined) ??
		legacyRange(project, workId)
	const current = currentTotal(
		project,
		workId,
		chapterPlans(project, workId, work.volumeId),
		outlinePictures ? 'outline' : undefined,
		work.metadata.outlinePictureBasis as OutlineBasis | undefined,
	)
	return {
		...current,
		initial,
		...(typeof initialDrawn === 'number' ? { initialDrawn } : {}),
		...(outlinePictures
			? { outline: outlinePictures as NonNullable<Forecast['outline']> }
			: {}),
		...(directionPictures
			? { direction: directionPictures as NonNullable<Forecast['direction']> }
			: {}),
		overrun:
			current.drawn >= initial.max + Math.max(3, Math.ceil(initial.max / 5)),
	}
}
