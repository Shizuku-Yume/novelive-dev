import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AgentToolResult } from '@earendil-works/pi-agent-core'
import {
	type Chapter,
	formatVersion,
	projectFiles,
	type Series,
	type Work,
} from '@novelive/format/model'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAllCrewTools } from '../../packages/creator/src/crew'
import {
	type AnchorKind,
	type CrewRole,
	DomainProject,
} from '../../packages/creator/src/domain'

const VOLUME_ID = 'v1'
const WORK_ID = '2c5944d1-f965-4db5-bfd9-ffb3863f041b'
const CHAPTER_1 = 'ch1'
const CHAPTER_2 = 'ch2'

const baseSeries: Series = {
	formatVersion,
	seriesId: 'agent-crew-stop-tools-series',
	title: '硬停止工具测试系列',
	volumeIds: [VOLUME_ID],
}

const tempRoots: string[] = []

afterEach(async () => {
	while (tempRoots.length > 0) {
		const dir = tempRoots.pop()
		if (dir) {
			await rm(dir, { recursive: true, force: true })
		}
	}
})

async function makeTempProject(
	prefix: string,
): Promise<{ root: string; project: DomainProject }> {
	const tempParent = await mkdtemp(join(tmpdir(), `novelive-${prefix}-`))
	tempRoots.push(tempParent)
	const root = join(tempParent, 'project')
	const project = await DomainProject.create(root, baseSeries)

	const chapters = [
		{ id: CHAPTER_1, title: '第一章：初遇', seq: 1 },
		{ id: CHAPTER_2, title: '第二章：重逢', seq: 2 },
	]

	await project.write(projectFiles.volume(VOLUME_ID), {
		formatVersion,
		volumeId: VOLUME_ID,
		title: '第一卷',
		workIds: [WORK_ID],
	})

	const workDoc: Work = {
		formatVersion,
		workId: WORK_ID,
		title: '星海测试作品',
		chapterIds: chapters.map((c) => c.id),
		version: 1,
		minReaderVersion: formatVersion,
		appVersion: '0.1.0',
		language: '简体中文',
		settings: {
			adaptation: 'balanced',
			stagingDensity: 'standard',
			requirements: '',
			rules: [],
			chapterRules: {},
			fidelityReview: true,
			styleReview: true,
			autoFinalize: false,
			confirmFirstChapter: true,
			customMarks: {},
			outputResolution: '2K',
		},
	}
	await project.write(projectFiles.work(VOLUME_ID, WORK_ID), workDoc)
	project.store.upsertWork({
		workId: WORK_ID,
		volumeId: VOLUME_ID,
		title: '星海测试作品',
		status: 'running',
	})

	for (const ch of chapters) {
		const chDoc: Chapter = {
			formatVersion,
			chapterId: ch.id,
			title: ch.title,
			sceneIds: [],
			paragraphIds: [],
			cg: [],
		}
		await project.write(
			projectFiles.chapter({
				volumeId: VOLUME_ID,
				workId: WORK_ID,
				chapterId: ch.id,
			}),
			chDoc,
		)
		project.store.upsertChapter({
			workId: WORK_ID,
			chapterId: ch.id,
			volumeId: VOLUME_ID,
			title: ch.title,
			seq: ch.seq,
			status: 'writing',
			revision: 1,
		})
	}

	return { root, project }
}

function createRoleSession(
	project: DomainProject,
	role: CrewRole,
	anchorKind: AnchorKind,
	anchorId: string,
) {
	return project.store.createSession({
		workId: WORK_ID,
		role,
		anchorKind,
		anchorId,
		title: `${role}-${anchorKind}-${anchorId}`,
		origin: 'user',
	})
}

function makeToolbox(
	project: DomainProject,
	sessionId: string,
	role: CrewRole,
) {
	const tools = createAllCrewTools({
		project,
		workId: WORK_ID,
		volumeId: VOLUME_ID,
		sessionId,
		role,
	})
	const byName = new Map(tools.map((tool) => [tool.name, tool]))
	return {
		exec(
			name: string,
			callId: string,
			args: Record<string, unknown>,
			signal?: AbortSignal,
		) {
			const tool = byName.get(name)
			if (!tool) throw new Error(`tool ${name} not found`)
			return tool.execute(callId, args, signal)
		},
	}
}

function getDetails<T>(result: AgentToolResult<unknown>): T {
	return result.details as T
}

function expectCancelledResult(result: AgentToolResult<unknown>) {
	expect(result.isError).toBe(true)
	const details = getDetails<{ ok: boolean; errorMessage?: string }>(result)
	expect(details.ok).toBe(false)
	expect(details.errorMessage ?? '').toContain('已取消')
	expect(details.errorMessage ?? '').not.toMatch(/[a-zA-Z]{4,}\s+[a-zA-Z]{4,}/)
}

const screeningFilePath = `volumes/${VOLUME_ID}/works/${WORK_ID}/illustrations-screening.json`

describe('crew.stop 工具写入栅栏', () => {
	it('rename_chapter：已中止的 signal 不写库也不改文件', async () => {
		const { project } = await makeTempProject('stop-rename-pre')
		const session = createRoleSession(project, 'archivist', 'work', WORK_ID)
		const box = makeToolbox(project, session.sessionId, 'archivist')
		const revisionBefore = project.store.getWork(WORK_ID)?.revision

		const controller = new AbortController()
		controller.abort()
		const result = await box.exec(
			'source_edit_volumes',
			'tc-rename-aborted',
			{ action: 'rename_chapter', chapterId: CHAPTER_1, title: '改名后标题' },
			controller.signal,
		)

		expectCancelledResult(result)
		const chapters = project.store.listChapters(WORK_ID)
		expect(chapters.find((c) => c.chapterId === CHAPTER_1)?.title).toBe(
			'第一章：初遇',
		)
		const chapterDoc = await project.readOptional(
			projectFiles.chapter({
				volumeId: VOLUME_ID,
				workId: WORK_ID,
				chapterId: CHAPTER_1,
			}),
		)
		expect(chapterDoc?.title).toBe('第一章：初遇')
		expect(project.store.getWork(WORK_ID)?.revision).toBe(revisionBefore)
		expect(project.store.listProposals(WORK_ID)).toHaveLength(0)
	})

	it('rename_chapter：文件写入完成后才中止时回滚文件且不写库', async () => {
		const { project } = await makeTempProject('stop-rename-mid')
		const session = createRoleSession(project, 'archivist', 'work', WORK_ID)
		const box = makeToolbox(project, session.sessionId, 'archivist')
		const revisionBefore = project.store.getWork(WORK_ID)?.revision

		// 文件写入真正落盘后才触发中止，模拟「写已开始、取消随后到达」的时序。
		const controller = new AbortController()
		const originalWriteFile = project.writeFile.bind(project)
		vi.spyOn(project, 'writeFile').mockImplementation(
			async (relative, value) => {
				const result = await originalWriteFile(relative, value)
				controller.abort()
				return result
			},
		)

		const result = await box.exec(
			'source_edit_volumes',
			'tc-rename-mid-abort',
			{ action: 'rename_chapter', chapterId: CHAPTER_1, title: '改名后标题' },
			controller.signal,
		)

		expectCancelledResult(result)
		const chapterDoc = await project.readOptional(
			projectFiles.chapter({
				volumeId: VOLUME_ID,
				workId: WORK_ID,
				chapterId: CHAPTER_1,
			}),
		)
		expect(chapterDoc?.title).toBe('第一章：初遇')
		expect(
			project.store.listChapters(WORK_ID).find((c) => c.chapterId === CHAPTER_1)
				?.title,
		).toBe('第一章：初遇')
		expect(project.store.getWork(WORK_ID)?.revision).toBe(revisionBefore)
		expect(project.store.listProposals(WORK_ID)).toHaveLength(0)
	})

	it('reorder_chapters：已中止的 signal 不改库内顺序也不改工作文档', async () => {
		const { project } = await makeTempProject('stop-reorder-pre')
		const session = createRoleSession(project, 'archivist', 'work', WORK_ID)
		const box = makeToolbox(project, session.sessionId, 'archivist')
		const revisionBefore = project.store.getWork(WORK_ID)?.revision

		const controller = new AbortController()
		controller.abort()
		const result = await box.exec(
			'source_edit_volumes',
			'tc-reorder-aborted',
			{
				action: 'reorder_chapters',
				chapterOrder: [CHAPTER_2, CHAPTER_1],
			},
			controller.signal,
		)

		expectCancelledResult(result)
		expect(project.store.listChapters(WORK_ID).map((c) => c.chapterId)).toEqual(
			[CHAPTER_1, CHAPTER_2],
		)
		const workDoc = await project.readOptional(
			projectFiles.work(VOLUME_ID, WORK_ID),
		)
		expect(workDoc?.chapterIds).toEqual([CHAPTER_1, CHAPTER_2])
		expect(project.store.getWork(WORK_ID)?.revision).toBe(revisionBefore)
		expect(project.store.listProposals(WORK_ID)).toHaveLength(0)
	})

	it('reorder_chapters：工作文档写入完成后才中止时回滚文档且不改库', async () => {
		const { project } = await makeTempProject('stop-reorder-mid')
		const session = createRoleSession(project, 'archivist', 'work', WORK_ID)
		const box = makeToolbox(project, session.sessionId, 'archivist')
		const revisionBefore = project.store.getWork(WORK_ID)?.revision

		const controller = new AbortController()
		const originalWriteFile = project.writeFile.bind(project)
		vi.spyOn(project, 'writeFile').mockImplementation(
			async (relative, value) => {
				const result = await originalWriteFile(relative, value)
				controller.abort()
				return result
			},
		)

		const result = await box.exec(
			'source_edit_volumes',
			'tc-reorder-mid-abort',
			{
				action: 'reorder_chapters',
				chapterOrder: [CHAPTER_2, CHAPTER_1],
			},
			controller.signal,
		)

		expectCancelledResult(result)
		expect(project.store.listChapters(WORK_ID).map((c) => c.chapterId)).toEqual(
			[CHAPTER_1, CHAPTER_2],
		)
		const workDoc = await project.readOptional(
			projectFiles.work(VOLUME_ID, WORK_ID),
		)
		expect(workDoc?.chapterIds).toEqual([CHAPTER_1, CHAPTER_2])
		expect(project.store.getWork(WORK_ID)?.revision).toBe(revisionBefore)
		expect(project.store.listProposals(WORK_ID)).toHaveLength(0)
	})

	it('source_screen_illustrations：已中止的 signal 不写筛选文件也不写库', async () => {
		const { root, project } = await makeTempProject('stop-screen-pre')
		const session = createRoleSession(project, 'archivist', 'work', WORK_ID)
		const box = makeToolbox(project, session.sessionId, 'archivist')
		const revisionBefore = project.store.getWork(WORK_ID)?.revision

		const controller = new AbortController()
		controller.abort()
		const result = await box.exec(
			'source_screen_illustrations',
			'tc-screen-aborted',
			{ action: 'assign', illustrationId: 'illu_1', decision: 'keep' },
			controller.signal,
		)

		expectCancelledResult(result)
		expect(existsSync(join(root, screeningFilePath))).toBe(false)
		expect(project.store.getWork(WORK_ID)?.revision).toBe(revisionBefore)
		expect(project.store.listProposals(WORK_ID)).toHaveLength(0)
	})

	it('source_screen_illustrations：筛选文件写入完成后才中止时还原文件且不写库', async () => {
		const { root, project } = await makeTempProject('stop-screen-mid')
		const session = createRoleSession(project, 'archivist', 'work', WORK_ID)
		const box = makeToolbox(project, session.sessionId, 'archivist')
		const revisionBefore = project.store.getWork(WORK_ID)?.revision

		const controller = new AbortController()
		const originalWriteFile = project.writeFile.bind(project)
		vi.spyOn(project, 'writeFile').mockImplementation(
			async (relative, value) => {
				const result = await originalWriteFile(relative, value)
				controller.abort()
				return result
			},
		)

		const result = await box.exec(
			'source_screen_illustrations',
			'tc-screen-mid-abort',
			{ action: 'assign', illustrationId: 'illu_1', decision: 'keep' },
			controller.signal,
		)

		expectCancelledResult(result)
		const storePath = join(root, screeningFilePath)
		if (existsSync(storePath)) {
			const saved = JSON.parse(await readFile(storePath, 'utf8')) as {
				entries: Record<string, unknown>
			}
			expect(saved.entries.illu_1).toBeUndefined()
		}
		expect(project.store.getWork(WORK_ID)?.revision).toBe(revisionBefore)
		expect(project.store.listProposals(WORK_ID)).toHaveLength(0)
	})

	it('bible_resolve_conflict：已中止的 signal 不写设定文件也不写库', async () => {
		const { project } = await makeTempProject('stop-bible-pre')
		const session = createRoleSession(project, 'archivist', 'work', WORK_ID)
		const box = makeToolbox(project, session.sessionId, 'archivist')
		const revisionBefore = project.store.getWork(WORK_ID)?.revision

		const controller = new AbortController()
		controller.abort()
		const result = await box.exec(
			'bible_resolve_conflict',
			'tc-bible-aborted',
			{
				collection: 'glossary',
				entryId: 'term_moon',
				resolution: 'adopt_incoming',
				incomingEntry: {
					id: 'term_moon',
					original: 'Moonstone',
					written: '月之石',
					category: 'term',
				},
				reason: '与既有条目冲突，采纳新条目。',
			},
			controller.signal,
		)

		expectCancelledResult(result)
		const glossaryDoc = await project.readOptional(
			projectFiles.glossary({
				level: 'work',
				volumeId: VOLUME_ID,
				workId: WORK_ID,
			}),
		)
		expect(glossaryDoc).toBeUndefined()
		expect(project.store.getWork(WORK_ID)?.revision).toBe(revisionBefore)
		expect(project.store.listProposals(WORK_ID)).toHaveLength(0)
	})

	it('bible_resolve_conflict：中止落在编辑内部时不再推进版本与提案', async () => {
		const { project } = await makeTempProject('stop-bible-mid')
		const session = createRoleSession(project, 'archivist', 'work', WORK_ID)
		const box = makeToolbox(project, session.sessionId, 'archivist')
		const revisionBefore = project.store.getWork(WORK_ID)?.revision

		// 中止在进入 applyManualBibleEdit 的写入途中触发：其内部 throwIfAborted
		// 必须拦住 bumpWorkRevision / emitSyncEntry，提案也不得再落库。
		const controller = new AbortController()
		const originalWriteFile = project.writeFile.bind(project)
		vi.spyOn(project, 'writeFile').mockImplementation(
			async (relative, value) => {
				const result = await originalWriteFile(relative, value)
				controller.abort()
				return result
			},
		)

		const result = await box.exec(
			'bible_resolve_conflict',
			'tc-bible-mid-abort',
			{
				collection: 'glossary',
				entryId: 'term_moon',
				resolution: 'adopt_incoming',
				incomingEntry: {
					id: 'term_moon',
					original: 'Moonstone',
					written: '月之石',
					category: 'term',
				},
				reason: '与既有条目冲突，采纳新条目。',
			},
			controller.signal,
		)

		expectCancelledResult(result)
		expect(project.store.getWork(WORK_ID)?.revision).toBe(revisionBefore)
		expect(project.store.listProposals(WORK_ID)).toHaveLength(0)
	})

	it('未中止时 rename_chapter 正常完成（对照组）', async () => {
		const { project } = await makeTempProject('stop-rename-ok')
		const session = createRoleSession(project, 'archivist', 'work', WORK_ID)
		const box = makeToolbox(project, session.sessionId, 'archivist')

		const result = await box.exec(
			'source_edit_volumes',
			'tc-rename-ok',
			{ action: 'rename_chapter', chapterId: CHAPTER_1, title: '改名后标题' },
			new AbortController().signal,
		)

		const details = getDetails<{ ok: boolean }>(result)
		expect(details.ok).toBe(true)
		expect(
			project.store.listChapters(WORK_ID).find((c) => c.chapterId === CHAPTER_1)
				?.title,
		).toBe('改名后标题')
		const chapterDoc = await project.readOptional(
			projectFiles.chapter({
				volumeId: VOLUME_ID,
				workId: WORK_ID,
				chapterId: CHAPTER_1,
			}),
		)
		expect(chapterDoc?.title).toBe('改名后标题')
		expect(project.store.listProposals(WORK_ID)).toHaveLength(1)
	})

	it('未中止时 reorder_chapters 正常完成（对照组）', async () => {
		const { project } = await makeTempProject('stop-reorder-ok')
		const session = createRoleSession(project, 'archivist', 'work', WORK_ID)
		const box = makeToolbox(project, session.sessionId, 'archivist')

		const result = await box.exec(
			'source_edit_volumes',
			'tc-reorder-ok',
			{
				action: 'reorder_chapters',
				chapterOrder: [CHAPTER_2, CHAPTER_1],
			},
			new AbortController().signal,
		)

		const details = getDetails<{ ok: boolean }>(result)
		expect(details.ok).toBe(true)
		expect(project.store.listChapters(WORK_ID).map((c) => c.chapterId)).toEqual(
			[CHAPTER_2, CHAPTER_1],
		)
		const workDoc = await project.readOptional(
			projectFiles.work(VOLUME_ID, WORK_ID),
		)
		expect(workDoc?.chapterIds).toEqual([CHAPTER_2, CHAPTER_1])
		expect(project.store.listProposals(WORK_ID)).toHaveLength(1)
	})
})
