import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { projectFiles } from '@novelive/format/model'
export type ProposedMark = {
	name: string
	css: string
	perChar: boolean
}

import type { Project } from '../project'

export const markProposalKind = 'custom-mark'
type StoredMark = ProposedMark & { chapterId: string }
type Target = { workId: string; chapterId: string }

export function pendingMarks(project: Project, { workId, chapterId }: Target) {
	return project.database
		.prepare(
			`SELECT pending_id, payload FROM pending_action WHERE work_id = ? AND kind = ?
			AND chapter_id = ? ORDER BY rowid`,
		)
		.all(workId, markProposalKind, chapterId)
		.map(({ pending_id, payload }) => {
			const { name, css, perChar } = JSON.parse(String(payload)) as StoredMark
			return { id: String(pending_id), name, css, perChar }
		})
}

export async function replaceMarkSuggestions(
	project: Project,
	volumeId: string,
	target: Target,
	marks: readonly ProposedMark[],
) {
	const prepared = await prepareMarkSuggestions(
		project,
		volumeId,
		target,
		marks,
	)
	const db = project.database
	db.exec('BEGIN')
	try {
		writeMarkSuggestions(db, target, prepared)
		db.exec('COMMIT')
	} catch (error) {
		// Roll back the partial transaction; the error itself propagates
		// unchanged to the caller below.
		db.exec('ROLLBACK')
		throw error
	}
}

export async function prepareMarkSuggestions(
	project: Project,
	volumeId: string,
	{ workId }: Target,
	marks: readonly ProposedMark[],
) {
	const customMarks = marks.length
		? (await project.read(projectFiles.work(volumeId, workId))).settings
				.customMarks
		: {}
	const names = new Set(Object.keys(customMarks))
	return marks.filter(({ name }) => {
		if (names.has(name)) return false
		names.add(name)
		return true
	})
}

export function writeMarkSuggestions(
	db: DatabaseSync,
	{ workId, chapterId }: Target,
	marks: readonly ProposedMark[],
) {
	const insert = db.prepare(
		'INSERT INTO pending_action (pending_id, work_id, kind, chapter_id, instruction, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
	)
	db.prepare(
		'DELETE FROM pending_action WHERE work_id = ? AND kind = ? AND chapter_id = ?',
	).run(workId, markProposalKind, chapterId)
	for (const mark of marks)
		insert.run(
			randomUUID(),
			workId,
			markProposalKind,
			chapterId,
			mark.name,
			JSON.stringify({ ...mark, chapterId } satisfies StoredMark),
			Date.now(),
		)
}

export function discardMark(project: Project, workId: string, id: string) {
	project.database
		.prepare(
			'DELETE FROM pending_action WHERE work_id = ? AND kind = ? AND pending_id = ?',
		)
		.run(workId, markProposalKind, id)
}

export function discardAcceptedMarks(
	project: Project,
	workId: string,
	name: string,
) {
	project.database
		.prepare(
			`DELETE FROM pending_action WHERE work_id = ? AND kind = ?
			AND json_extract(payload, '$.name') = ?`,
		)
		.run(workId, markProposalKind, name)
}
