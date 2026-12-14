import type { DatabaseSync } from 'node:sqlite'
import { type ProjectDocument, projectFiles } from '@novelive/format/model'
import { isFsError } from '../fs-error'
import { indexOmittedSource } from './omitted'
import { readChapterParagraphs, SourceIndex } from './store'
import type { SourceIndexProject } from './types'

/**
 * Repopulate the index for every chapter of every work in the project.
 *
 * The FTS5 table is purely derived state. Projects created before the table
 * existed are migrated schema-first (synchronously, inside
 * `openProjectDatabase`); content cannot be backfilled there because reading
 * chapter files is async, so `Project.open` runs this once after upgrading.
 * It is idempotent and cheap to re-run after a crash.
 */
export async function backfillSourceIndex(
	project: SourceIndexProject,
): Promise<void> {
	const series = await project.read(projectFiles.series)
	const index = new SourceIndex(project.database)
	for (const volumeId of series.volumeIds) {
		// Series documents can reference volumes whose files do not exist yet:
		// `Project.create` stores the series exactly as given, and import writes
		// the layout afterwards. Skip anything not yet written, like the
		// chapterText handling below.
		const volume = await readOptionalDocument(
			project,
			projectFiles.volume(volumeId),
		)
		if (!volume) continue
		for (const workId of volume.workIds) {
			const work = await readOptionalDocument(
				project,
				projectFiles.work(volumeId, workId),
			)
			if (!work || work.derivedFrom) continue
			for (const chapterId of work.chapterIds) {
				const body = await readOptional(
					project,
					projectFiles.chapterText(chapterId),
				)
				if (body === undefined) continue
				const chapter = await readOptionalDocument(
					project,
					projectFiles.chapter({ volumeId, workId, chapterId }),
				)
				if (!chapter) continue
				index.updateChapter(
					workId,
					chapterId,
					readChapterParagraphs(body, chapter.paragraphIds),
				)
			}
		}
	}
	await indexOmittedSource(project)
}
async function readOptional(
	project: SourceIndexProject,
	path: string,
): Promise<string | undefined> {
	try {
		return (await project.readFile(path)).toString('utf8')
	} catch (error) {
		if (isFsError(error, 'ENOENT')) return undefined
		throw error
	}
}

async function readOptionalDocument<T>(
	project: SourceIndexProject,
	file: ProjectDocument<T>,
): Promise<T | undefined> {
	try {
		return await project.read(file)
	} catch (error) {
		if (isFsError(error, 'ENOENT')) return undefined
		throw error
	}
}

/**
 * Backfill progress is tracked in a tiny meta table the index manages by
 * itself (`CREATE TABLE IF NOT EXISTS` on first touch): fresh databases go
 * through the same path, so no migration statement is needed for it.
 * Chapters written after the backfill are indexed by their writers, so the
 * marker only gates the one-time scan of pre-existing content.
 */
function metaTable(database: DatabaseSync): void {
	database.exec(
		'CREATE TABLE IF NOT EXISTS source_index_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT',
	)
}

export function needsSourceIndexBackfill(database: DatabaseSync): boolean {
	metaTable(database)
	const marker = database
		.prepare("SELECT value FROM source_index_meta WHERE key = 'backfilled'")
		.get() as { value: string } | undefined
	return marker?.value !== '1'
}

export function markSourceIndexBackfilled(database: DatabaseSync): void {
	metaTable(database)
	database
		.prepare(
			"INSERT OR REPLACE INTO source_index_meta (key, value) VALUES ('backfilled', '1')",
		)
		.run()
}
