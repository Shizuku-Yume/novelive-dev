import type { DatabaseSync, StatementSync } from 'node:sqlite'
import { setupPictures } from '../../contract/import'
import { outlineRevision } from '../outline'
import type { DomainProject } from '../project'

// 按文字系统计量，避免把英文长词、空白、引号和换行当成同等篇幅的正文。
const eastAsian =
	/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu
const words =
	/[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Arabic}]+/gu
const dialogue = /[「『“]|^\s*[—–]/g
const quotes = /"/g
// 人物走动、视线切换与地点词是换景的弱信号，不据此推断确切的地名或角色。
const staging =
	/[行走跑飛飞來来去入進进出歸归到至轉转起落奔退跳見见望看戰战門门樓楼室堂府館馆店院屋房橋桥河海山路林園园村市鎮镇街寺城]|\b(?:saw|see|came|went|come|go|run|ran|open|opened|stood|looked|walked|took|returned|turned|heard|left|fell|jumped|moved|inside|outside|house|road|street|city|room|door|hall|kitchen|bedroom|garden|yard|window|stairs|building|gate|doorway)\b/gi

function count(text: string, pattern: RegExp) {
	let n = 0
	while (pattern.test(text)) n++
	return n
}

class PictureEstimate {
	units = 0
	turns = 0
	changes = 0

	add(text: string) {
		this.units += count(text, eastAsian) + 1.5 * count(text, words)
		this.turns += count(text, dialogue) + count(text, quotes) / 2
		this.changes += count(text, staging)
	}

	range(chapters: number) {
		// 先按章和约 750 字一场打底。密集对话增加表情与造型，频繁转场增加
		// 背景、动作和事件图，两项都按篇幅封顶，避免重复标点或词语放大估值。
		const scenes =
			chapters +
			Math.floor(this.units / 750) +
			Math.floor(Math.min(this.turns / 35, this.units / 1200)) +
			Math.floor(Math.min(this.changes / 75, this.units / 1000))
		return {
			min: setupPictures.min + Math.floor(scenes * 1.5),
			max: setupPictures.max + Math.ceil(scenes * 3.25),
		}
	}
}

// 目录重排会改变原段的章节归属。每次改版后按需缓存每章三个计数，不留正文。
const chapterStats = new WeakMap<
	DomainProject,
	Map<string, { revision: number; chapters: Map<string, PictureEstimate> }>
>()
export function unplannedPictureRange(
	project: DomainProject,
	workId: string,
	chapterIds: string[],
) {
	if (!chapterIds.length) return { min: 0, max: 0 }
	const revision = outlineRevision(project, workId)
	let works = chapterStats.get(project)
	if (!works) {
		works = new Map()
		chapterStats.set(project, works)
	}
	let cache = works.get(workId)
	if (cache?.revision !== revision) {
		cache = { revision, chapters: new Map() }
		works.set(workId, cache)
	}
	const total = new PictureEstimate()
	let read: StatementSync | undefined
	for (const id of chapterIds) {
		let chapter = cache.chapters.get(id)
		if (!chapter) {
			read ??=
				project.database.prepare(`SELECT a.body FROM source_location l JOIN source_anchor a USING(anchor_id)
				WHERE l.work_id=? AND l.chapter_id=?`)
			chapter = new PictureEstimate()
			for (const row of read.iterate(workId, id)) chapter.add(String(row.body))
			cache.chapters.set(id, chapter)
		}
		total.units += chapter.units
		total.turns += chapter.turns
		total.changes += chapter.changes
	}
	const range = total.range(chapterIds.length)
	return {
		min: range.min - setupPictures.min,
		max: range.max - setupPictures.max,
	}
}

export function inspectPictureRange(
	chapters: readonly { paragraphs: readonly { text: string }[] }[],
) {
	const estimate = new PictureEstimate()
	for (const chapter of chapters)
		for (const p of chapter.paragraphs) estimate.add(p.text)
	return estimate.range(chapters.length)
}

// 原段归属在目录重排后仍然不变。旧工程没有快照时也能恢复导入基线。
export function originalPictureRange(db: DatabaseSync, workId: string) {
	const rows = db.prepare(
		`SELECT original_chapter_id, body FROM source_anchor WHERE source_work_id=?`,
	)
	const chapters = new Set<string>()
	const estimate = new PictureEstimate()
	for (const row of rows.iterate(workId)) {
		chapters.add(String(row.original_chapter_id))
		estimate.add(String(row.body))
	}
	return estimate.range(chapters.size)
}
