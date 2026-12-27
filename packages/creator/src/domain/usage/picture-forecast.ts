import type { CommandOutput } from '../../contract'
import { setupPictures } from '../../contract/import'
import { primaryStyle } from '../assets'
import { initialOutfits } from '../gates'
import {
	type DomainProject,
	DomainProjectError,
	privateSample,
} from '../project'
import { evaluateWorkflowPlan } from '../settings'
import { originalPictureRange, unplannedPictureRange } from './picture-range'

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

function chapterPlans(
	project: DomainProject,
	workId: string,
	volumeId: string,
) {
	const { stepMap } = evaluateWorkflowPlan(project, { workId, volumeId })
	const byVolume = new Map([[volumeId, stepMap.chapter_paint.enabled]])
	const enabled: string[] = []
	const unplanned: string[] = []
	const rows = project.database
		.prepare(`SELECT c.chapter_id,c.volume_id,c.seq,c.published,p.scope_id,
		EXISTS(SELECT 1 FROM chapter_asset_ref r WHERE r.work_id=c.work_id
			AND r.chapter_id=c.chapter_id AND r.chapter_revision=c.revision) planned
		FROM chapter c LEFT JOIN workflow_plan p ON p.work_id=c.work_id
			AND p.scope_kind='chapter' AND p.scope_id=c.chapter_id
		WHERE c.work_id=? AND c.participates_in_adaptation=1`)
		.all(workId)
	for (const row of rows) {
		const chapterId = String(row.chapter_id)
		const volume = String(row.volume_id)
		// 同卷无专属计划的章节只解析一次。局部开关可以覆盖全作的任一方向。
		let paint = byVolume.get(volume)
		if (row.scope_id || paint === undefined) {
			paint = evaluateWorkflowPlan(project, {
				workId,
				volumeId: volume,
				...(row.scope_id ? { chapterId, chapterSeq: Number(row.seq) } : {}),
			}).stepMap.chapter_paint.enabled
			if (!row.scope_id) byVolume.set(volume, paint)
		}
		if (!paint) continue
		enabled.push(chapterId)
		if (!row.planned && !row.published) unplanned.push(chapterId)
	}
	return {
		enabled,
		unplanned,
		setup: rows.length > 0 && stepMap.first_chapter_visual.enabled,
	}
}

export function pictureForecast(
	project: DomainProject,
	workId: string,
): Forecast {
	const work = project.store.getWork(workId)
	if (!work) throw new DomainProjectError('not_found', '找不到作品。')
	const db = project.database
	const initial =
		(work.metadata.initialPictures as Forecast['initial'] | undefined) ??
		legacyRange(project, workId)
	// 每次实际返回只在用量账中出现一次。候选退稿、同一素材重画都不冲减。
	const drawn = Number(
		db
			.prepare(`SELECT coalesce(sum(image_count),0) n FROM usage
		WHERE work_id=? AND kind='image' AND settled=1`)
			.get(workId)?.n,
	)
	const { enabled, unplanned, setup } = chapterPlans(
		project,
		workId,
		work.volumeId,
	)
	const remaining = unplannedPictureRange(project, workId, unplanned)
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
	const unknownSetup = setup && !visualIds.length && !looks?.missing.length
	for (const look of looks?.missing ?? [])
		visualIds.push(`${look.characterId}/${look.outfitId}/neutral`)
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
				WHERE a.work_id=:work AND a.base_asset_id IS NOT NULL AND a.status<>'drawn'
		)
		SELECT count(*) pending FROM targets t LEFT JOIN asset a ON a.work_id=:work AND a.asset_id=t.id
		WHERE (a.asset_id IS NULL OR (a.kind<>'illustration' AND (a.status<>'drawn' OR a.current_content_json IS NULL)))
		AND NOT EXISTS (SELECT 1 FROM asset_candidate k WHERE k.work_id=a.work_id
			AND k.asset_id=a.asset_id AND k.target_revision=a.revision AND k.state='pending' AND NOT ${privateSample})`)
		.all({
			work: workId,
			chapters: JSON.stringify(enabled),
			visuals: JSON.stringify(visualIds),
		})
	const pending =
		Number(plan.pending) + Number(setup && !style && !unknownSetup)
	return {
		drawn,
		initial,
		min:
			drawn + pending + (unknownSetup ? setupPictures.min : 0) + remaining.min,
		max:
			drawn +
			Math.ceil(pending * 1.5) +
			(unknownSetup ? setupPictures.max : 0) +
			remaining.max,
		overrun: drawn >= initial.max + Math.max(3, Math.ceil(initial.max / 5)),
	}
}
