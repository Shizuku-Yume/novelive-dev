import { projectFiles } from '@novelive/format/model'
import type { OutlineSelection, OutlineSnapshot } from '../../contract/outline'
import type { SourceAnchor } from '../../contract/source'
import { type DomainProject, DomainProjectError } from '../project'
import { paragraphCitation } from '../source'

export function outlineConflict(message: string): never {
	throw new DomainProjectError('conflict', message)
}

export function outlineRevision(project: DomainProject, workId: string) {
	const row = project.database
		.prepare('SELECT outline_revision FROM work WHERE work_id=?')
		.get(workId)
	if (!row)
		throw new DomainProjectError('not_found', '找不到此目录所属的作品。')
	return Number(row.outline_revision)
}

export function validateBases(
	project: DomainProject,
	workId: string,
	selection: OutlineSelection,
) {
	const bases = new Map(
		selection.baseRevisions.map((b) => [b.workId, b.outlineRevision]),
	)
	if (bases.size !== selection.baseRevisions.length || !bases.has(workId))
		outlineConflict('请带上当前作品的目录基版。')
	for (const [id, rev] of bases)
		if (outlineRevision(project, id) !== rev)
			outlineConflict('目录基版已改变，请对照新版重新应用草稿。')
	const all = project.store.listWorks()
	for (const edit of [
		...(selection.renames ?? []),
		...(selection.moves ?? []),
		...(selection.participation ?? []),
		...(selection.changes ?? []),
	]) {
		if (!bases.has(edit.workId)) outlineConflict('目录变动缺少对应作品的基版。')
		const owner = all.find((w) => w.workId === edit.workId)
		if (!owner) outlineConflict('找不到变动所属的作品。')
		if (!('id' in edit)) continue
		const move = 'afterId' in edit
		if (edit.kind === 'work' && edit.id !== owner.workId)
			outlineConflict('作品与目录身份不符。')
		if (
			edit.kind === 'volume' &&
			owner.volumeId !== edit.id &&
			!project.store
				.listChapters(owner.workId)
				.some((c) => c.volumeId === edit.id)
		)
			outlineConflict('分卷与目录身份不符。')
		const required =
			edit.kind === 'volume'
				? all.filter((w) => move || w.volumeId === edit.id)
				: edit.kind === 'work' && move
					? all.filter((w) => w.volumeId === owner.volumeId)
					: []
		if (required.some((w) => !bases.has(w.workId)))
			outlineConflict('共享卷名或排序变动必须带齐受影响作品的目录基版。')
	}
	return bases
}

export type Paragraph = SourceAnchor & {
	anchorId: number
	id: string
	text: string
}
export type Entry = {
	workId: string
	chapterId: string
	volumeId: string
	title: string
	seq: number
	revision: number
	published: boolean
	status: string
	participatesInAdaptation: boolean
	paragraphs: Paragraph[]
}
export function sourceRows(project: DomainProject, workId: string) {
	const locations = project.database
		.prepare(`SELECT l.anchor_id AS anchorId,l.chapter_id AS chapterId,l.volume_id AS volumeId,
 l.chapter_title AS title,l.chapter_seq AS seq,l.paragraph_id AS id,a.body AS text,a.source_work_id AS sourceWorkId,
 a.import_id AS importId,a.original_chapter_id AS originalChapterId,a.original_paragraph_id AS originalParagraphId
 FROM source_location l JOIN source_anchor a USING(anchor_id) WHERE l.work_id=? ORDER BY l.chapter_seq,l.paragraph_seq`)
		.all(workId) as unknown as Array<
		Paragraph & {
			chapterId: string
			volumeId: string
			title: string
			seq: number
		}
	>
	const groups = new Map<string, Entry>()
	for (const { chapterId, volumeId, title, seq, ...p } of locations) {
		if (!groups.has(chapterId))
			groups.set(chapterId, {
				workId,
				chapterId,
				volumeId,
				title,
				seq,
				revision: 1,
				published: false,
				status: 'pending',
				participatesInAdaptation: false,
				paragraphs: [],
			})
		groups.get(chapterId)?.paragraphs.push(p)
	}
	return groups
}

export function outlineEntries(project: DomainProject, workId: string) {
	const groups = sourceRows(project, workId)
	const sourceOnly = new Set(
		project.database
			.prepare(
				'SELECT chapter_id FROM chapter WHERE work_id=? AND participates_in_adaptation=0',
			)
			.all(workId)
			.map((row) => String(row.chapter_id)),
	)
	return project.store.listChapters(workId).map(
		(c): Entry => ({
			...c,
			participatesInAdaptation: !sourceOnly.has(c.chapterId),
			paragraphs: groups.get(c.chapterId)?.paragraphs ?? [],
		}),
	)
}

export function adaptationChapters(project: DomainProject, workId: string) {
	const priority = new Map(
		project.database
			.prepare(
				'SELECT chapter_id,priority_order FROM chapter WHERE work_id=? AND participates_in_adaptation=1',
			)
			.all(workId)
			.map((r) => [String(r.chapter_id), r.priority_order]),
	)
	return project.store
		.listChapters(workId)
		.filter((c) => priority.has(c.chapterId))
}
export function orderedChapters(
	project: DomainProject,
	workId: string,
	chapters = adaptationChapters(project, workId),
) {
	const priorities = new Map(
		project.database
			.prepare(
				'SELECT chapter_id,priority_order FROM chapter WHERE work_id=? AND priority_order IS NOT NULL',
			)
			.all(workId)
			.map((r) => [String(r.chapter_id), Number(r.priority_order)]),
	)
	return chapters.sort(
		(a, b) =>
			(priorities.get(a.chapterId) ?? Infinity) -
				(priorities.get(b.chapterId) ?? Infinity) || a.seq - b.seq,
	)
}

export function originalDivision(entries: Entry[]) {
	return entries.map(
		({ workId, chapterId, title, volumeId, seq, paragraphs }) => ({
			workId,
			chapterId,
			title,
			volumeId,
			seq,
			anchors: paragraphs.map((p) => p.anchorId),
		}),
	)
}
export function initialDivision(
	project: DomainProject,
	workId: string,
	entries: Entry[],
) {
	const row = project.database
		.prepare('SELECT original_outline FROM work WHERE work_id=?')
		.get(workId)
	return row?.original_outline
		? (JSON.parse(String(row.original_outline)) as ReturnType<
				typeof originalDivision
			>)
		: originalDivision(entries)
}

export function readOutlineDraft(project: DomainProject, workId: string) {
	const row = project.database
		.prepare('SELECT outline_draft FROM work WHERE work_id=?')
		.get(workId)
	return row?.outline_draft
		? (JSON.parse(String(row.outline_draft)) as OutlineSelection)
		: null
}
export function saveOutlineDraft(
	project: DomainProject,
	workId: string,
	itemId: string,
	selection: OutlineSelection | null,
) {
	const item = project.database
		.prepare(`SELECT 1 FROM crew_item i JOIN proposal p ON i.work_id=p.work_id AND i.item_id=p.item_id
 WHERE i.work_id=? AND i.item_id=? AND i.status='open' AND p.status='pending' AND p.decision_kind='outline'`)
		.get(workId, itemId)
	if (!item) outlineConflict('该目录已处理，不能改写当前草稿。')
	project.database
		.prepare('UPDATE work SET outline_draft=? WHERE work_id=?')
		.run(selection ? JSON.stringify(selection) : null, workId)
}

export async function catalog(project: DomainProject) {
	const works = project.store.listWorks()
	const series = await project.readOptional(projectFiles.series)
	const ids = new Set([
		...(series?.volumeIds ?? []),
		...works.map((w) => w.volumeId),
	])
	const volumes: OutlineSnapshot['volumes'] = []
	for (const volumeId of ids) {
		const doc = await project.readOptional(projectFiles.volume(volumeId))
		const inVolume = works.filter((w) => w.volumeId === volumeId)
		const workIds = [
			...new Set([...(doc?.workIds ?? []), ...inVolume.map((w) => w.workId)]),
		]
		if (inVolume.length)
			volumes.push({ volumeId, title: doc?.title ?? '未命名卷', workIds })
	}
	const rows = project.database
		.prepare(
			'SELECT outline_sections FROM work WHERE outline_sections IS NOT NULL',
		)
		.all()
	for (const row of rows) {
		const sections = JSON.parse(
			String(row.outline_sections),
		) as OutlineSnapshot['volumes']
		for (const section of sections)
			if (!volumes.some((v) => v.volumeId === section.volumeId))
				volumes.push(section)
	}
	const order = [...new Set(volumes.flatMap((v) => v.workIds))]
	return {
		volumes,
		works: works
			.sort((a, b) => order.indexOf(a.workId) - order.indexOf(b.workId))
			.map(({ workId, volumeId, title }) => ({ workId, volumeId, title })),
	}
}

export async function readOutline(
	project: DomainProject,
	input: { workId: string; cursor?: string; limit?: number },
): Promise<OutlineSnapshot> {
	const { workId } = input
	const entries = outlineEntries(project, workId)
	const adapts = entries.filter((e) => e.participatesInAdaptation)
	const start = Number(input.cursor ?? 0),
		end = input.limit ? start + input.limit : entries.length
	if (!Number.isSafeInteger(start) || start < 0)
		outlineConflict('请选择有效的目录位置。')
	const shape = await catalog(project)
	return {
		workId,
		...shape,
		baseRevisions: shape.works.map((w) => ({
			workId: w.workId,
			outlineRevision: outlineRevision(project, w.workId),
		})),
		total: entries.length,
		nextCursor: end < entries.length ? String(end) : null,
		chapters: entries
			.slice(start, end)
			.map(
				({
					chapterId,
					volumeId,
					seq,
					title,
					revision,
					published,
					participatesInAdaptation,
					paragraphs,
				}) => ({
					workId,
					chapterId,
					volumeId,
					seq,
					title,
					revision,
					published,
					participatesInAdaptation,
					paragraphCount: paragraphs.length,
					...(paragraphs.length
						? {
								citation: paragraphCitation(
									project.database,
									workId,
									chapterId,
									paragraphs[0].id,
								),
							}
						: {}),
				}),
			),
		original: initialDivision(project, workId, entries).map(
			({ workId, chapterId, title, volumeId, seq }) => ({
				workId,
				chapterId,
				title,
				volumeId,
				seq,
			}),
		),
		adaptationCount: adapts.length,
		firstChapterId: adapts[0]?.chapterId ?? null,
		playerChapterIds: adapts.map((c) => c.chapterId),
		draft: readOutlineDraft(project, workId),
	}
}
