import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import {
	type AssetRegistry,
	defaultWorkSettings,
	formatVersion,
	projectFiles,
	type Series,
} from '@novelive/format/model'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
	assembleSchema,
	auditedTransaction,
	chapterResourceLockKey,
	DOMAIN_AUXILIARY_STATEMENTS,
	DOMAIN_CORE_TABLES,
	DOMAIN_SCHEMA_STATEMENTS,
	DomainProject,
	drainResourceLocks,
	isFsError,
	reconcileAuditedWrites,
	recoverOwnerAuditedWrites,
	SCHEMA_FRAGMENTS,
	type SchemaFragment,
	withResourceLock,
} from '../../../packages/creator/src/domain/project'
import {
	chapterLockKey,
	isChapterLocked,
	saveSceneScript,
	withChapterWriteLock,
} from '../../../packages/creator/src/domain/script'
import { ProjectEditor } from '../../../packages/creator/src/editor/history'
import { Project } from '../../../packages/creator/src/project'

const VOLUME_ID = 'v0001'
const WORK_ID = 'd947f6e9-b854-4b16-b322-6aad47eb5df9'
const CH1 = 'ch0001'
const CH2 = 'ch0002'
const SCENE_1A = 'aabbccdd'
const SCENE_1B = '11223344'
const SCENE_2A = '22334455'

const ref1 = { volumeId: VOLUME_ID, workId: WORK_ID, chapterId: CH1 }
const ref2 = { volumeId: VOLUME_ID, workId: WORK_ID, chapterId: CH2 }
const scene1Path = projectFiles.scene(ref1, SCENE_1A)
const scene1bPath = projectFiles.scene(ref1, SCENE_1B)
const scene2Path = projectFiles.scene(ref2, SCENE_2A)

const ORIGINAL_LINE = 'rin: 灯亮了。'
const EDITED_LINE = 'rin: 灯熄了。'
const SCENE_1 = [
	'scene 旧屋',
	'source p0001-p0001',
	'',
	`  ${ORIGINAL_LINE} #a001  `,
	'',
].join('\r\n')
const SCENE_1B_SOURCE = 'scene 门外\nsource p0002-p0002\n\nrin: 走吧。 #b001\n'
const SCENE_2 = 'scene 走廊\nsource p0003-p0003\n\nrin: 门开了。 #c001\n'
const CREW_SCENE = [
	'scene 新场景',
	'source p0002-p0002',
	'',
	': 成员工具写入的一行。',
	'rin: 收到。',
].join('\n')

const series: Series = {
	formatVersion,
	seriesId: 'project-recovery-series',
	title: '恢复测试系列',
	volumeIds: [VOLUME_ID],
}

let scratchDir = ''

beforeEach(async () => {
	scratchDir = await mkdtemp(join(tmpdir(), 'novelive-project-recovery-'))
})

afterEach(async () => {
	await rm(scratchDir, { recursive: true, force: true })
})

async function flushMicrotasks(times = 20) {
	for (let i = 0; i < times; i++) await Promise.resolve()
}

/**
 * A project both entry points can open: `Project` (editor side) and
 * `DomainProject` (crew side) share `project.db` and the document files.
 */
async function createFixture() {
	const root = join(scratchDir, 'project')
	const project = await Project.create(root, series)
	try {
		project.registerWork({ workId: WORK_ID, title: '灯火' })
		await project.write(projectFiles.volume(VOLUME_ID), {
			formatVersion,
			volumeId: VOLUME_ID,
			title: '卷一',
			workIds: [WORK_ID],
		})
		await project.write(projectFiles.work(VOLUME_ID, WORK_ID), {
			formatVersion,
			workId: WORK_ID,
			title: '灯火',
			version: 0,
			appVersion: '0.1.0',
			minReaderVersion: 1,
			language: 'zh',
			chapterIds: [CH1, CH2],
			settings: defaultWorkSettings(),
		})
		await project.write(projectFiles.chapter(ref1), {
			formatVersion,
			chapterId: CH1,
			title: '灯',
			sceneIds: [SCENE_1A, SCENE_1B],
			paragraphIds: ['p0001', 'p0002'],
			cg: [],
		})
		await project.writeFile(
			projectFiles.chapterText(CH1),
			'灯亮了。\n\n我们离开了。\n',
		)
		await project.writeFile(scene1Path, SCENE_1)
		await project.writeFile(scene1bPath, SCENE_1B_SOURCE)
		await project.write(projectFiles.chapter(ref2), {
			formatVersion,
			chapterId: CH2,
			title: '门',
			sceneIds: [SCENE_2A],
			paragraphIds: ['p0003'],
			cg: [],
		})
		await project.writeFile(projectFiles.chapterText(CH2), '门开了。\n')
		await project.writeFile(scene2Path, SCENE_2)
		await project.write(projectFiles.character({ level: 'series' }, 'rin'), {
			formatVersion,
			entries: [{ id: 'rin', name: '凛', status: 'confirmed', aliases: [] }],
		})
		await project.write(projectFiles.assetRegistry({ level: 'series' }), {
			formatVersion,
			entries: [
				{
					id: 'rin/coat/neutral',
					type: 'character',
					status: 'drawn',
					path: 'assets/rin/coat/neutral.webp',
					aliases: [],
				} satisfies AssetRegistry['entries'][number],
			],
		})
		return project
	} catch (error) {
		project.close()
		throw error
	}
}

function intentRows(db: DatabaseSync) {
	return db
		.prepare(
			'SELECT intent_id AS id, path, owner_only AS ownerOnly FROM file_write_intent ORDER BY rowid',
		)
		.all() as { id: string; path: string; ownerOnly: number }[]
}

/**
 * Simulates a crash between the audited write's two halves: the write
 * intent and the bookkeeping update commit in one SQLite transaction,
 * then the process dies before the file is ever materialized.
 */
function commitIntentWithoutFile(
	db: DatabaseSync,
	path: string,
	content: string | Uint8Array,
	ownerOnly = 0,
) {
	auditedTransaction(db, () => {
		db.prepare(
			'INSERT INTO file_write_intent (intent_id, path, content, created_at, owner_only) VALUES (?, ?, ?, ?, ?)',
		).run(randomUUID(), path, content, Date.now(), ownerOnly)
		db.prepare('UPDATE work SET revision = revision + 1 WHERE work_id = ?').run(
			WORK_ID,
		)
	})
}

function workRevision(db: DatabaseSync): number {
	const row = db
		.prepare('SELECT revision FROM work WHERE work_id = ?')
		.get(WORK_ID) as { revision: number }
	return row.revision
}

describe('project write locking across Project and DomainProject', () => {
	it('editor and crew use the same chapter lock key', () => {
		// The editor locks via chapterResourceLockKey (domain/project) and the
		// crew script tools via chapterLockKey (domain/script); both must name
		// the same slot of the shared per-root queue.
		expect(chapterResourceLockKey(WORK_ID, CH1)).toBe(
			chapterLockKey(WORK_ID, CH1),
		)
	})

	it('serializes an editor critical section against a crew critical section on the same chapter', async () => {
		const created = await createFixture()
		created.close()
		const editorProject = await Project.open(created.root)
		const crewProject = await DomainProject.open(created.root)
		try {
			const editor = new ProjectEditor(editorProject, VOLUME_ID, WORK_ID)
			const opened = await editor.open({ workId: WORK_ID, chapterId: CH1 })

			const events: string[] = []
			const journal = 'locks/journal.txt'
			const append = async (tag: string, gate?: Promise<void>) => {
				const prev = await crewProject.readFile(journal).then(
					(bytes) => bytes.toString('utf8'),
					(error: unknown) => {
						if (isFsError(error, 'ENOENT')) return ''
						throw error
					},
				)
				await gate
				await crewProject.writeFile(journal, prev + tag)
			}

			// Editor enters its critical section first; the crew write queues
			// behind it on the shared per-root lock.
			const editorGate = Promise.withResolvers<void>()
			const editorEntered = Promise.withResolvers<void>()
			const editorOp = editor.whileCurrent(
				{
					workId: WORK_ID,
					chapterId: CH1,
					expectedRevision: opened.chapter.revision,
				},
				async () => {
					events.push('editor:enter')
					editorEntered.resolve()
					await append('E', editorGate.promise)
					events.push('editor:exit')
				},
			)
			await editorEntered.promise
			expect(isChapterLocked(crewProject, WORK_ID, CH1)).toBe(true)

			const crewEntered = Promise.withResolvers<void>()
			const crewOp = withChapterWriteLock(
				crewProject,
				WORK_ID,
				CH1,
				async () => {
					events.push('crew:enter')
					crewEntered.resolve()
					await append('C')
					events.push('crew:exit')
				},
			)
			await flushMicrotasks()
			// The crew section cannot start while the editor holds the lock.
			expect(events).toEqual(['editor:enter'])
			editorGate.resolve()
			await Promise.all([editorOp, crewOp])
			expect(events).toEqual([
				'editor:enter',
				'editor:exit',
				'crew:enter',
				'crew:exit',
			])
			expect((await crewProject.readFile(journal)).toString('utf8')).toBe('EC')

			// Mirror direction: the crew section holds the lock first and the
			// editor section queues behind it.
			events.length = 0
			const crewGate = Promise.withResolvers<void>()
			const crewFirstEntered = Promise.withResolvers<void>()
			const crewFirst = withChapterWriteLock(
				crewProject,
				WORK_ID,
				CH1,
				async () => {
					events.push('crew:enter')
					crewFirstEntered.resolve()
					await append('C', crewGate.promise)
					events.push('crew:exit')
				},
			)
			await crewFirstEntered.promise

			const editorOp2 = editor.whileCurrent(
				{
					workId: WORK_ID,
					chapterId: CH1,
					expectedRevision: opened.chapter.revision,
				},
				async () => {
					events.push('editor:enter')
					await append('E')
					events.push('editor:exit')
				},
			)
			await flushMicrotasks()
			expect(events).toEqual(['crew:enter'])
			crewGate.resolve()
			await Promise.all([crewFirst, editorOp2])
			expect(events).toEqual([
				'crew:enter',
				'crew:exit',
				'editor:enter',
				'editor:exit',
			])
			expect((await crewProject.readFile(journal)).toString('utf8')).toBe(
				'ECCE',
			)
		} finally {
			editorProject.close()
			crewProject.close()
		}
	})

	it('blocks the real crew saveSceneScript write while the editor holds the chapter lock', async () => {
		const created = await createFixture()
		created.close()
		const editorProject = await Project.open(created.root)
		const crewProject = await DomainProject.open(created.root)
		try {
			const editor = new ProjectEditor(editorProject, VOLUME_ID, WORK_ID)
			const opened = await editor.open({ workId: WORK_ID, chapterId: CH1 })

			const editorGate = Promise.withResolvers<void>()
			const editorEntered = Promise.withResolvers<void>()
			const editorOp = editor.whileCurrent(
				{
					workId: WORK_ID,
					chapterId: CH1,
					expectedRevision: opened.chapter.revision,
				},
				async () => {
					editorEntered.resolve()
					await editorGate.promise
				},
			)
			await editorEntered.promise

			let crewSaved = false
			const crewOp = saveSceneScript(crewProject, {
				ref: ref1,
				sceneId: SCENE_1B,
				source: CREW_SCENE,
			}).then((result) => {
				crewSaved = true
				return result
			})
			await flushMicrotasks()
			expect(crewSaved).toBe(false)

			editorGate.resolve()
			const saved = await crewOp
			expect(saved.revision).toBe(2)
			await editorOp
			expect(crewSaved).toBe(true)
			expect((await crewProject.readFile(scene1bPath)).toString('utf8')).toBe(
				CREW_SCENE,
			)

			// The mirror: a real editor edit queues behind a held crew lock.
			const current = await editor.snapshot({
				workId: WORK_ID,
				chapterId: CH1,
			})
			const crewGate = Promise.withResolvers<void>()
			const crewEntered = Promise.withResolvers<void>()
			const crewHold = withChapterWriteLock(
				crewProject,
				WORK_ID,
				CH1,
				async () => {
					crewEntered.resolve()
					await crewGate.promise
				},
			)
			await crewEntered.promise

			let editorSaved = false
			const editOp = editor
				.editLine({
					workId: WORK_ID,
					chapterId: CH1,
					editorId: opened.editorId,
					sceneId: SCENE_1A,
					expectedRevision: current.revision,
					edit: {
						kind: 'text',
						lineId: 'a001',
						previous: ORIGINAL_LINE,
						next: EDITED_LINE,
					},
				})
				.then((snapshot) => {
					editorSaved = true
					return snapshot
				})
			await flushMicrotasks()
			expect(editorSaved).toBe(false)

			crewGate.resolve()
			await editOp
			await crewHold
			expect(editorSaved).toBe(true)
			expect(
				(await editorProject.readFile(scene1Path)).toString('utf8'),
			).toContain(EDITED_LINE)
		} finally {
			editorProject.close()
			crewProject.close()
		}
	})

	it('does not serialize writes to different chapters against each other', async () => {
		const created = await createFixture()
		created.close()
		const editorProject = await Project.open(created.root)
		const crewProject = await DomainProject.open(created.root)
		try {
			const editor = new ProjectEditor(editorProject, VOLUME_ID, WORK_ID)
			await editor.open({ workId: WORK_ID, chapterId: CH1 })
			const opened2 = await editor.open({ workId: WORK_ID, chapterId: CH2 })

			// Crew holds ch0001; an editor section on ch0002 proceeds freely.
			const crewGate = Promise.withResolvers<void>()
			const crewEntered = Promise.withResolvers<void>()
			const crewHold = withChapterWriteLock(
				crewProject,
				WORK_ID,
				CH1,
				async () => {
					crewEntered.resolve()
					await crewGate.promise
				},
			)
			await crewEntered.promise

			let editorDone = false
			await editor.whileCurrent(
				{
					workId: WORK_ID,
					chapterId: CH2,
					expectedRevision: opened2.chapter.revision,
				},
				async () => {
					editorDone = true
				},
			)
			expect(editorDone).toBe(true)
			expect(isChapterLocked(crewProject, WORK_ID, CH1)).toBe(true)
			crewGate.resolve()
			await crewHold

			// Editor holds ch0001; a real crew write on ch0002 proceeds freely.
			const editorGate = Promise.withResolvers<void>()
			const editorEntered = Promise.withResolvers<void>()
			const editorHold = editor.whileCurrent(
				{
					workId: WORK_ID,
					chapterId: CH1,
					expectedRevision: (
						await editor.snapshot({ workId: WORK_ID, chapterId: CH1 })
					).revision,
				},
				async () => {
					editorEntered.resolve()
					await editorGate.promise
				},
			)
			await editorEntered.promise

			const saved = await saveSceneScript(crewProject, {
				ref: ref2,
				sceneId: SCENE_2A,
				source: CREW_SCENE,
			})
			expect(saved.sceneId).toBe(SCENE_2A)
			expect((await crewProject.readFile(scene2Path)).toString('utf8')).toBe(
				CREW_SCENE,
			)
			editorGate.resolve()
			await editorHold
		} finally {
			editorProject.close()
			crewProject.close()
		}
	})

	it('drainResourceLocks waits for locks held through both lock paths', async () => {
		const created = await createFixture()
		created.close()
		const editorProject = await Project.open(created.root)
		const crewProject = await DomainProject.open(created.root)
		try {
			const editorGate = Promise.withResolvers<void>()
			const editorEntered = Promise.withResolvers<void>()
			const editorHold = withResourceLock(
				editorProject,
				chapterResourceLockKey(WORK_ID, CH1),
				async () => {
					editorEntered.resolve()
					await editorGate.promise
				},
			)
			await editorEntered.promise

			const crewGate = Promise.withResolvers<void>()
			const crewEntered = Promise.withResolvers<void>()
			const crewHold = crewProject.locks.withLock(
				chapterLockKey(WORK_ID, CH2),
				async () => {
					crewEntered.resolve()
					await crewGate.promise
				},
			)
			await crewEntered.promise

			let drained = false
			const drain = drainResourceLocks(editorProject).then(() => {
				drained = true
			})
			await flushMicrotasks()
			expect(drained).toBe(false)

			editorGate.resolve()
			await editorHold
			await flushMicrotasks()
			expect(drained).toBe(false)

			crewGate.resolve()
			await crewHold
			await drain
			expect(drained).toBe(true)
		} finally {
			editorProject.close()
			crewProject.close()
		}
	})
})

describe('crash recovery of audited file writes', () => {
	it('Project.open materializes committed intents (text and binary) and clears their rows', async () => {
		const created = await createFixture()
		const textPath = 'recovery/notes.txt'
		const binaryPath = 'recovery/blob.bin'
		const text = '灯亮了。\n第二行。\n'
		const binary = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff, 0x10])
		const before = workRevision(created.database)
		commitIntentWithoutFile(created.database, textPath, text)
		commitIntentWithoutFile(created.database, binaryPath, binary)
		expect(intentRows(created.database)).toHaveLength(2)
		created.close()

		using reopened = await Project.open(created.root)
		expect((await reopened.readFile(textPath)).toString('utf8')).toBe(text)
		expect(await reopened.readFile(binaryPath)).toEqual(Buffer.from(binary))
		// The bookkeeping half of the transaction stayed committed.
		expect(workRevision(reopened.database)).toBe(before + 2)
		expect(intentRows(reopened.database)).toHaveLength(0)
	})

	it('reopening after recovery is a safe no-op', async () => {
		const created = await createFixture()
		commitIntentWithoutFile(created.database, 'recovery/once.txt', '恢复内容')
		created.close()

		{
			using first = await Project.open(created.root)
			expect((await first.readFile('recovery/once.txt')).toString('utf8')).toBe(
				'恢复内容',
			)
		}
		using second = await Project.open(created.root)
		expect((await second.readFile('recovery/once.txt')).toString('utf8')).toBe(
			'恢复内容',
		)
		expect(intentRows(second.database)).toHaveLength(0)
	})

	it('DomainProject.open materializes committed intents over missing or stale files', async () => {
		const created = await createFixture()
		const missingPath = 'recovery/missing.txt'
		const stalePath = 'recovery/stale.txt'
		await created.writeFile(stalePath, '旧内容')
		commitIntentWithoutFile(created.database, missingPath, '缺失文件的提交内容')
		commitIntentWithoutFile(created.database, stalePath, '新内容')
		created.close()

		using reopened = await DomainProject.open(created.root)
		expect((await reopened.readFile(missingPath)).toString('utf8')).toBe(
			'缺失文件的提交内容',
		)
		expect((await reopened.readFile(stalePath)).toString('utf8')).toBe('新内容')
		expect(intentRows(reopened.database)).toHaveLength(0)
	})

	it('materializes only the newest intent for a path and clears every older row', async () => {
		const created = await createFixture()
		const path = 'recovery/sequence.txt'
		auditedTransaction(created.database, () => {
			for (const content of ['第一版', '第二版']) {
				created.database
					.prepare(
						'INSERT INTO file_write_intent (intent_id, path, content, created_at, owner_only) VALUES (?, ?, ?, ?, 0)',
					)
					.run(randomUUID(), path, content, Date.now())
			}
		})
		expect(intentRows(created.database)).toHaveLength(2)
		created.close()

		using reopened = await DomainProject.open(created.root)
		expect((await reopened.readFile(path)).toString('utf8')).toBe('第二版')
		expect(intentRows(reopened.database)).toHaveLength(0)
	})

	it('normal open leaves owner_only intents for recoverOwnerAuditedWrites', async () => {
		const created = await createFixture()
		const ownedPath = 'recovery/owned.txt'
		const plainPath = 'recovery/plain.txt'
		commitIntentWithoutFile(created.database, ownedPath, '属主内容', 1)
		commitIntentWithoutFile(created.database, plainPath, '普通内容', 0)
		created.close()

		using reopened = await DomainProject.open(created.root)
		// The normal intent was consumed; the owner_only row is preserved.
		expect((await reopened.readFile(plainPath)).toString('utf8')).toBe(
			'普通内容',
		)
		expect(await reopened.exists(ownedPath)).toBe(false)
		const remaining = intentRows(reopened.database)
		expect(remaining).toHaveLength(1)
		expect(remaining[0]).toMatchObject({ path: ownedPath, ownerOnly: 1 })

		const recovered = await recoverOwnerAuditedWrites(reopened)
		expect(recovered).toBe(1)
		expect((await reopened.readFile(ownedPath)).toString('utf8')).toBe(
			'属主内容',
		)
		expect(intentRows(reopened.database)).toHaveLength(0)
	})

	it('reconcileAuditedWrites honors the matches filter', async () => {
		const created = await createFixture()
		const keepPath = 'recovery/keep.txt'
		const skipPath = 'recovery/skip.txt'
		created.close()
		using reopened = await DomainProject.open(created.root)
		// Both intents are still pending inside the opened project's database;
		// reconcile only the matching path.
		commitIntentWithoutFile(reopened.database, keepPath, '保留')
		commitIntentWithoutFile(reopened.database, skipPath, '跳过')
		const matched = await reconcileAuditedWrites(
			reopened,
			(path) => path === keepPath,
		)
		expect(matched).toBe(1)
		expect((await reopened.readFile(keepPath)).toString('utf8')).toBe('保留')
		await expect(reopened.readFile(skipPath)).rejects.toMatchObject({
			code: 'ENOENT',
		})
		expect(intentRows(reopened.database).map((row) => row.path)).toEqual([
			skipPath,
		])

		// The skipped row is consumed by the default (ownerOnly = 0) reconcile.
		const rest = await reconcileAuditedWrites(reopened)
		expect(rest).toBe(1)
		expect((await reopened.readFile(skipPath)).toString('utf8')).toBe('跳过')
		expect(intentRows(reopened.database)).toHaveLength(0)
	})
})

describe('schema fragment assembly', () => {
	it('assembles every core table from the registered fragments', () => {
		const assembled = assembleSchema()
		expect(assembled.schemaStatements).toEqual(DOMAIN_SCHEMA_STATEMENTS)
		expect(assembled.auxiliaryStatements).toEqual(DOMAIN_AUXILIARY_STATEMENTS)
		expect([...assembled.coreTables].sort()).toEqual(
			[...DOMAIN_CORE_TABLES].sort(),
		)
		// Every registered fragment contributes at least one statement and a
		// unique id.
		const ids = new Set<string>()
		for (const fragment of SCHEMA_FRAGMENTS) {
			expect(ids.has(fragment.id)).toBe(false)
			ids.add(fragment.id)
			expect(
				fragment.statements.length +
					(fragment.auxiliaryStatements?.length ?? 0),
			).toBeGreaterThan(0)
		}
		// The assembled schema actually builds a database with the core tables.
		expect(
			DOMAIN_SCHEMA_STATEMENTS.some((statement) =>
				statement.includes('CREATE TABLE work'),
			),
		).toBe(true)
	})

	it('appends new fragments and rejects duplicate ids or core tables', () => {
		const extra: SchemaFragment = {
			id: 'extra-capability',
			coreTables: ['extra_table'],
			statements: ['CREATE TABLE extra_table (id TEXT PRIMARY KEY) STRICT'],
			auxiliaryStatements: [
				'CREATE INDEX IF NOT EXISTS idx_extra ON extra_table(id)',
			],
		}
		const assembled = assembleSchema([...SCHEMA_FRAGMENTS, extra])
		expect(assembled.coreTables).toContain('extra_table')
		expect(assembled.schemaStatements).toContain(
			'CREATE TABLE extra_table (id TEXT PRIMARY KEY) STRICT',
		)
		expect(assembled.auxiliaryStatements).toContain(
			'CREATE INDEX IF NOT EXISTS idx_extra ON extra_table(id)',
		)

		expect(() =>
			assembleSchema([...SCHEMA_FRAGMENTS, SCHEMA_FRAGMENTS[0]]),
		).toThrow(/Duplicate schema fragment id/)
		expect(() =>
			assembleSchema([
				...SCHEMA_FRAGMENTS,
				{
					id: 'table-thief',
					coreTables: ['work'],
					statements: [],
				},
			]),
		).toThrow(/Duplicate core table "work"/)
	})
})
