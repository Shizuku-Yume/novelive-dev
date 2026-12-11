import type { AgentToolResult } from '@earendil-works/pi-agent-core'
import { arr, int, obj, oneOf, opt, str } from '@earendil-works/pi-schema'
import {
	type Chapter,
	formatVersion,
	projectFiles,
	type Work,
} from '@novelive/format/model'
import {
	defineCrewTool,
	recordUndoableProposal,
	sanitizeCardText,
	type UiCard,
	type UiCardField,
} from '../../agent-runtime'
import {
	assetCardLabel,
	assetCardLabelNamesFromBible,
	chapterDisplayLabel,
	paragraphDisplayLabel,
	volumeDisplayLabel,
} from '../../domain/assets'
import { resolveInheritedBible } from '../../domain/bible'
import {
	type ChapterRecord,
	type CrewRole,
	type DomainProject,
	DomainProjectError,
	isFsError,
} from '../../domain/project'

export interface SourceIndexPort {
	search(
		workId: string,
		query: string,
		options?: {
			chapterIds?: readonly string[]
			limit?: number
			cursor?: string
		},
	): {
		hits: Array<{
			chapterId: string
			paragraphId: string
			text: string
			snippet: string
			rank: number
		}>
		cursor?: string
	}
	read(
		workId: string,
		chapterId: string,
		from: string,
		to: string,
	): Array<{
		chapterId: string
		paragraphId: string
		text: string
		rank: number
	}>
	hasChapter(workId: string, chapterId: string): boolean
	chapterParagraphIds(workId: string, chapterId: string): string[]
	updateChapter?(
		workId: string,
		chapterId: string,
		paragraphs: readonly { id: string; text: string }[],
	): void
	removeChapter?(workId: string, chapterId: string): void
}

export interface SourceToolsContext {
	project: DomainProject
	workId: string
	volumeId: string
	sessionId: string
	role: CrewRole
	sourceIndex?: SourceIndexPort
}

export interface SourceParagraphItem {
	id: string
	text: string
}

export interface SourceReadDetails {
	ok: boolean
	chapterId?: string
	title?: string
	targetLanguage?: string
	totalParagraphs?: number
	returnedCount?: number
	hasMore?: boolean
	nextOffset?: number
	paragraphs?: SourceParagraphItem[]
	noteCount?: number
	errorMessage?: string
	availableChapterIds?: string[]
	volumeChapterIds?: string[]
	isLastChapterInVolume?: boolean
	isLastChapterInWork?: boolean
}

export interface SourceReadNotesDetails {
	ok: boolean
	chapterId: string
	title?: string
	separateReferenceOnly: true
	totalNotes?: number
	returnedCount?: number
	hasMore?: boolean
	nextOffset?: number
	notes?: string[]
	errorMessage?: string
}

export interface SourceSearchHitItem {
	chapterId: string
	paragraphId: string
	text: string
	snippet: string
	rank: number
}

export interface SourceSearchDetails {
	ok: boolean
	query: string
	hits?: SourceSearchHitItem[]
	nextCursor?: string
	totalReturned?: number
	errorMessage?: string
}

export interface SourceEditVolumesDetails {
	ok: boolean
	action: string
	proposalId?: string
	workRevision?: number
	affectedChapterIds?: string[]
	summaryText?: string
	errorMessage?: string
}

export type IllustrationDecision = 'keep' | 'reject'
export type IllustrationCategory =
	| 'character'
	| 'location'
	| 'cg'
	| 'style'
	| 'other'

export interface IllustrationScreeningEntry {
	illustrationId: string
	cachePath?: string
	decision: IllustrationDecision
	category?: IllustrationCategory
	targetEntityId?: string
	chapterId?: string
	note?: string
	updatedAt: number
}

export interface IllustrationListItem {
	id: string
	cachePath?: string
	volume?: number
	chapter?: number
	paragraph?: number
	decision: IllustrationDecision | 'pending'
	category?: IllustrationCategory
	targetEntityId?: string
	chapterId?: string
	note?: string
}

export interface SourceScreenIllustrationsDetails {
	ok: boolean
	action: 'list' | 'assign' | 'reject'
	targetEntityName?: string
	illustrations?: IllustrationListItem[]
	updatedEntry?: IllustrationScreeningEntry
	proposalId?: string
	workRevision?: number
	errorMessage?: string
}

const MAX_READ_LIMIT = 50
const DEFAULT_READ_LIMIT = 20
const MAX_SEARCH_LIMIT = 30
const DEFAULT_SEARCH_LIMIT = 20
const ENTITY_ID_RE = /^[a-z0-9][a-z0-9_-]*$/
const VOLUME_ACTION_LABELS: Record<string, string> = {
	rename_chapter: '重命名章节',
	move_chapter: '移动章节',
	split_chapter: '拆分章节',
	merge_chapters: '合并章节',
	reorder_chapters: '调整章节顺序',
}

const ILLUSTRATION_CATEGORY_LABELS: Record<IllustrationCategory, string> = {
	character: '角色参考',
	location: '地点参考',
	cg: 'CG 插画',
	style: '画风参考',
	other: '其他参考',
}

function clampInt(
	value: number | undefined,
	fallback: number,
	max: number,
): number {
	if (value === undefined || !Number.isFinite(value)) return fallback
	return Math.min(Math.max(1, Math.floor(value)), max)
}

function normalizeOffset(value: number | undefined): number {
	if (value === undefined || !Number.isFinite(value)) return 0
	return Math.max(0, Math.floor(value))
}

function makeParagraphId(index: number): string {
	return `p${String(index + 1).padStart(4, '0')}`
}

function splitChapterBody(body: string): string[] {
	const normalized = body.replace(/\r\n/g, '\n')
	if (normalized.trim() === '') return []
	return normalized.replace(/\n$/, '').split('\n\n')
}

function joinChapterParagraphs(
	paragraphs: readonly SourceParagraphItem[],
): string {
	if (paragraphs.length === 0) return ''
	return `${paragraphs.map((item) => item.text).join('\n\n')}\n`
}

function translateSourceError(error: unknown, fallback: string): string {
	if (
		(error instanceof DOMException || error instanceof Error) &&
		error.name === 'AbortError'
	) {
		return '本次操作已取消，请重新发起任务。'
	}
	if (isFsError(error, 'ENOENT')) {
		return '未找到对应的原文或配置文件，请确认章节编号与工程目录是否正确。'
	}
	if (isFsError(error, 'EACCES') || isFsError(error, 'EPERM')) {
		return '当前没有读写原文文件的权限，请检查工程目录权限。'
	}
	if (error instanceof DomainProjectError) {
		switch (error.code) {
			case 'not_found':
				return '找不到指定的作品或章节记录，请核对编号后重试。'
			case 'invalid_document':
				return '工程文档格式不符合规范，无法完成读取或保存。'
			case 'path_escape':
				return '目标路径超出工程根目录，操作已被安全拦截。'
			default:
				return fallback
		}
	}
	if (error instanceof Error) {
		const msg = error.message.trim()
		if (
			msg.length > 0 &&
			!/\b(?:ENOENT|EACCES|EPERM|EISDIR|E_[A-Z0-9_]+)\b/.test(msg) &&
			!/^\s+at\s+\S+/m.test(msg) &&
			!msg.startsWith('{')
		) {
			return msg
		}
	}
	return fallback
}

function errorResult<TDetails>(
	message: string,
	details: TDetails,
): AgentToolResult<TDetails> {
	return {
		isError: true,
		content: [{ type: 'text', text: message }],
		details,
	}
}

function errorCard(
	title: string,
	summary: string,
	fields?: UiCardField[],
): UiCard {
	return {
		kind: 'tool_result',
		status: 'error',
		title: sanitizeCardText(title),
		summary: sanitizeCardText(summary),
		...(fields && fields.length > 0
			? {
					fields: fields.map((f) => ({
						label: sanitizeCardText(f.label),
						value: sanitizeCardText(f.value),
					})),
				}
			: {}),
	}
}

async function readOptionalText(
	project: DomainProject,
	relativePath: string,
): Promise<string | undefined> {
	try {
		const raw = await project.readFile(relativePath)
		return raw.toString('utf8')
	} catch (error) {
		if (isFsError(error, 'ENOENT')) return undefined
		throw error
	}
}

async function readChapterNotesLines(
	project: DomainProject,
	chapterId: string,
): Promise<string[]> {
	const raw = await readOptionalText(
		project,
		projectFiles.chapterNotes(chapterId),
	)
	if (!raw) return []
	return raw
		.replace(/\r\n/g, '\n')
		.split('\n')
		.filter((line) => line.trim().length > 0)
}

async function resolveWorkTargetLanguage(
	project: DomainProject,
	volumeId: string,
	workId: string,
): Promise<string | undefined> {
	const workDoc = await project.readOptional(
		projectFiles.work(volumeId, workId),
	)
	if (workDoc?.language) return workDoc.language
	const workRecord = project.store.getWork(workId)
	const meta = workRecord?.metadata
	if (meta && typeof meta.targetLanguage === 'string' && meta.targetLanguage) {
		return meta.targetLanguage
	}
	if (meta && typeof meta.language === 'string' && meta.language) {
		return meta.language
	}
	return undefined
}

async function loadChapterParagraphsFromDisk(
	project: DomainProject,
	volumeId: string,
	workId: string,
	chapterId: string,
): Promise<{
	paragraphs: SourceParagraphItem[]
	chapterDoc: Chapter | undefined
	bodyText: string
}> {
	const bodyText = await readOptionalText(
		project,
		projectFiles.chapterText(chapterId),
	)
	if (bodyText === undefined) {
		throw new DomainProjectError(
			'not_found',
			`找不到章节「${chapterId}」的原文文件`,
			chapterId,
		)
	}
	const chapterDoc = await project.readOptional(
		projectFiles.chapter({ volumeId, workId, chapterId }),
	)
	const texts = splitChapterBody(bodyText)
	const hasMatchingIds =
		chapterDoc !== undefined && chapterDoc.paragraphIds.length === texts.length
	const paragraphs = texts.map((text, index) => ({
		id: hasMatchingIds
			? (chapterDoc.paragraphIds[index] ?? makeParagraphId(index))
			: makeParagraphId(index),
		text,
	}))
	return { paragraphs, chapterDoc, bodyText }
}

function buildSnippet(text: string, terms: readonly string[]): string {
	const needle = terms[0]
	const index = needle
		? text.toLocaleLowerCase().indexOf(needle.toLocaleLowerCase())
		: -1
	if (index === -1) return text.length <= 96 ? text : `${text.slice(0, 96)}…`
	const start = Math.max(0, index - 32)
	const end = Math.min(text.length, index + needle.length + 32)
	return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`
}

function decodeSearchCursor(cursor: string | undefined): number {
	if (!cursor) return 0
	if (!/^[0-9a-z]+$/.test(cursor)) {
		throw new Error('检索游标格式无效，请从第一页重新检索。')
	}
	const offset = Number.parseInt(cursor, 36)
	if (!Number.isSafeInteger(offset) || offset < 0) {
		throw new Error('检索游标格式无效，请从第一页重新检索。')
	}
	return offset
}

function screeningFilePath(volumeId: string, workId: string): string {
	return `volumes/${volumeId}/works/${workId}/illustrations-screening.json`
}

interface ScreeningStoreDocument {
	formatVersion: number
	entries: Record<string, IllustrationScreeningEntry>
}

async function readScreeningStore(
	project: DomainProject,
	volumeId: string,
	workId: string,
): Promise<ScreeningStoreDocument> {
	const raw = await readOptionalText(
		project,
		screeningFilePath(volumeId, workId),
	)
	if (!raw) {
		return { formatVersion, entries: {} }
	}
	try {
		const parsed = JSON.parse(raw) as Partial<ScreeningStoreDocument>
		if (
			parsed &&
			typeof parsed === 'object' &&
			parsed.entries &&
			typeof parsed.entries === 'object' &&
			!Array.isArray(parsed.entries)
		) {
			return {
				formatVersion:
					typeof parsed.formatVersion === 'number'
						? parsed.formatVersion
						: formatVersion,
				entries: parsed.entries as Record<string, IllustrationScreeningEntry>,
			}
		}
	} catch {
		// Fall through to clean default if malformed
	}
	return { formatVersion, entries: {} }
}

interface ReportIllustrationMeta {
	id: string
	cachePath?: string
	volume?: number
	chapter?: number
	paragraph?: number
}

async function collectReportIllustrations(
	project: DomainProject,
): Promise<ReportIllustrationMeta[]> {
	const result: ReportIllustrationMeta[] = []
	const seen = new Set<string>()
	const report = await project.readOptional(projectFiles.importReport)
	if (report && typeof report === 'object') {
		const rawList = (report as Record<string, unknown>).illustrations
		if (Array.isArray(rawList)) {
			for (const item of rawList) {
				if (!item || typeof item !== 'object') continue
				const rec = item as Record<string, unknown>
				if (typeof rec.id !== 'string' || rec.id.length === 0) continue
				seen.add(rec.id)
				result.push({
					id: rec.id,
					...(typeof rec.cachePath === 'string'
						? { cachePath: rec.cachePath }
						: {}),
					...(typeof rec.volume === 'number' ? { volume: rec.volume } : {}),
					...(typeof rec.chapter === 'number' ? { chapter: rec.chapter } : {}),
					...(typeof rec.paragraph === 'number'
						? { paragraph: rec.paragraph }
						: {}),
				})
			}
		}
	}

	try {
		const names = await project.listDirectory('source/imports/illustrations')
		for (const name of names.sort()) {
			if (!/\.(?:png|jpe?g|webp)$/i.test(name)) continue
			const id = name.replace(/\.[^.]+$/, '')
			if (seen.has(id)) continue
			seen.add(id)
			result.push({
				id,
				cachePath: `source/imports/illustrations/${name}`,
			})
		}
	} catch (error) {
		if (!isFsError(error, 'ENOENT')) throw error
	}

	return result
}

async function updateWorkChapterIdsIfPresent(
	project: DomainProject,
	volumeId: string,
	workId: string,
	updater: (current: readonly string[], work: Work) => string[],
	signal?: AbortSignal,
	fileWriter: Pick<DomainProject, 'write'> = project,
): Promise<Work | undefined> {
	const workDoc = await project.readOptional(
		projectFiles.work(volumeId, workId),
	)
	if (!workDoc) return undefined
	const nextIds = updater(workDoc.chapterIds, workDoc)
	signal?.throwIfAborted()
	await fileWriter.write(
		projectFiles.work(volumeId, workId),
		{
			...workDoc,
			chapterIds: nextIds,
		},
		signal,
	)
	return workDoc
}

function resequenceChapters(
	project: DomainProject,
	workId: string,
	orderedChapters: readonly ChapterRecord[],
	signal?: AbortSignal,
): void {
	signal?.throwIfAborted()
	orderedChapters.forEach((chapter, index) => {
		project.store.upsertChapter({
			workId,
			chapterId: chapter.chapterId,
			volumeId: chapter.volumeId,
			title: chapter.title,
			seq: index + 1,
			status: chapter.status,
			published: chapter.published,
			revision: chapter.revision,
		})
	})
}

export function createSourceTools(ctx: SourceToolsContext) {
	const sourceReadParams = obj({
		chapterId: opt(str({ minLength: 1 })),
		fromParagraph: opt(str({ minLength: 1 })),
		toParagraph: opt(str({ minLength: 1 })),
		offset: opt(int({ minimum: 0 })),
		limit: opt(int({ minimum: 1, maximum: MAX_READ_LIMIT })),
	})

	const sourceReadTool = defineCrewTool<
		typeof sourceReadParams,
		SourceReadDetails
	>({
		name: 'source_read',
		label: '读取章节原文或章节清单',
		description:
			'不传 chapterId 时返回本卷与全书的现有章节清单；传 chapterId 时分页读取正文。',
		parameters: sourceReadParams,
		executionMode: 'parallel',
		replay: 'safe',
		async execute(_toolCallId, params) {
			const limit = clampInt(params.limit, DEFAULT_READ_LIMIT, MAX_READ_LIMIT)
			const offset = normalizeOffset(params.offset)

			try {
				const chapters = ctx.project.store.listChapters(ctx.workId)
				const chapterRecord = chapters.find(
					(chapter) => chapter.chapterId === params.chapterId,
				)
				const volumeId = chapterRecord?.volumeId ?? ctx.volumeId
				const availableChapterIds: string[] = []
				const volumeChapterIds: string[] = []
				for (const chapter of chapters) {
					availableChapterIds.push(chapter.chapterId)
					if (chapter.volumeId === volumeId)
						volumeChapterIds.push(chapter.chapterId)
				}
				if (!params.chapterId) {
					const lastVolumeChapterId = volumeChapterIds.at(-1)
					const lastWorkChapterId = availableChapterIds.at(-1)
					const text = [
						`本卷章节清单：${volumeChapterIds.join('、') || '无'}`,
						`全书章节清单：${availableChapterIds.join('、') || '无'}`,
						lastVolumeChapterId
							? `已到末章（本卷清单）：${lastVolumeChapterId}，正文尚未读取`
							: undefined,
						lastWorkChapterId
							? `已到末章（全书清单）：${lastWorkChapterId}，正文尚未读取`
							: undefined,
					]
						.filter(Boolean)
						.join('；')
					return {
						content: [{ type: 'text', text }],
						details: {
							ok: true,
							availableChapterIds,
							volumeChapterIds,
						},
					}
				}
				if (!chapterRecord) {
					const msg = availableChapterIds.length
						? `章节「${params.chapterId}」不存在。全书现有章节：${availableChapterIds.join('、')}。请从清单中选择章节后重试。`
						: '作品尚无可读取的章节。请先核对原文目录。'
					return errorResult<SourceReadDetails>(msg, {
						ok: false,
						chapterId: params.chapterId,
						errorMessage: availableChapterIds.length
							? '找不到指定章节，请核对章节清单后重试。'
							: msg,
						availableChapterIds,
						volumeChapterIds,
					})
				}
				const title = chapterRecord.title
				const targetLanguage = await resolveWorkTargetLanguage(
					ctx.project,
					volumeId,
					ctx.workId,
				)
				const noteLines = await readChapterNotesLines(
					ctx.project,
					params.chapterId,
				)

				let totalParagraphs = 0
				let selected: SourceParagraphItem[] = []
				let hasMore = false
				let nextOffset: number | undefined

				if (ctx.sourceIndex?.hasChapter(ctx.workId, params.chapterId)) {
					const allIds = ctx.sourceIndex.chapterParagraphIds(
						ctx.workId,
						params.chapterId,
					)
					let startIdx = 0
					let endIdx = allIds.length - 1

					if (params.fromParagraph !== undefined) {
						startIdx = allIds.indexOf(params.fromParagraph)
						if (startIdx === -1) {
							return errorResult(
								`章节「${params.chapterId}」中不存在起始段落「${params.fromParagraph}」。`,
								{
									ok: false,
									chapterId: params.chapterId,
									errorMessage: `章节「${title}」中不存在起始段落「${paragraphDisplayLabel(params.fromParagraph)}」。`,
								},
							)
						}
					}
					if (params.toParagraph !== undefined) {
						endIdx = allIds.indexOf(params.toParagraph)
						if (endIdx === -1) {
							return errorResult(
								`章节「${params.chapterId}」中不存在结束段落「${params.toParagraph}」。`,
								{
									ok: false,
									chapterId: params.chapterId,
									errorMessage: `章节「${title}」中不存在结束段落「${paragraphDisplayLabel(params.toParagraph)}」。`,
								},
							)
						}
					}
					if (allIds.length > 0 && endIdx < startIdx) {
						return errorResult(
							`段落范围顺序有误：起始段「${params.fromParagraph}」位于结束段「${params.toParagraph}」之后。`,
							{
								ok: false,
								chapterId: params.chapterId,
								errorMessage: '段落范围起止顺序有误，请检查后重试。',
							},
						)
					}

					const rangedIds =
						allIds.length === 0 ? [] : allIds.slice(startIdx, endIdx + 1)
					totalParagraphs = rangedIds.length
					const pageIds = rangedIds.slice(offset, offset + limit)
					if (pageIds.length > 0) {
						const rows = ctx.sourceIndex.read(
							ctx.workId,
							params.chapterId,
							pageIds[0],
							pageIds[pageIds.length - 1],
						)
						selected = rows.map((row) => ({
							id: row.paragraphId,
							text: row.text,
						}))
					}
					hasMore = offset + pageIds.length < totalParagraphs
					nextOffset = hasMore ? offset + pageIds.length : undefined
				} else {
					const loaded = await loadChapterParagraphsFromDisk(
						ctx.project,
						volumeId,
						ctx.workId,
						params.chapterId,
					)
					const allParagraphs = loaded.paragraphs
					let startIdx = 0
					let endIdx = allParagraphs.length - 1

					if (params.fromParagraph !== undefined) {
						startIdx = allParagraphs.findIndex(
							(p) => p.id === params.fromParagraph,
						)
						if (startIdx === -1) {
							return errorResult(
								`章节「${params.chapterId}」中不存在起始段落「${params.fromParagraph}」。`,
								{
									ok: false,
									chapterId: params.chapterId,
									errorMessage: `章节「${title}」中不存在起始段落「${paragraphDisplayLabel(params.fromParagraph)}」。`,
								},
							)
						}
					}
					if (params.toParagraph !== undefined) {
						endIdx = allParagraphs.findIndex((p) => p.id === params.toParagraph)
						if (endIdx === -1) {
							return errorResult(
								`章节「${params.chapterId}」中不存在结束段落「${params.toParagraph}」。`,
								{
									ok: false,
									chapterId: params.chapterId,
									errorMessage: `章节「${title}」中不存在结束段落「${paragraphDisplayLabel(params.toParagraph)}」。`,
								},
							)
						}
					}
					if (allParagraphs.length > 0 && endIdx < startIdx) {
						return errorResult(
							`段落范围顺序有误：起始段「${params.fromParagraph}」位于结束段「${params.toParagraph}」之后。`,
							{
								ok: false,
								chapterId: params.chapterId,
								errorMessage: '段落范围起止顺序有误，请检查后重试。',
							},
						)
					}

					const ranged =
						allParagraphs.length === 0
							? []
							: allParagraphs.slice(startIdx, endIdx + 1)
					totalParagraphs = ranged.length
					selected = ranged.slice(offset, offset + limit)
					hasMore = offset + selected.length < totalParagraphs
					nextOffset = hasMore ? offset + selected.length : undefined
				}

				const isLastChapterInVolume =
					params.chapterId === volumeChapterIds.at(-1)
				const isLastChapterInWork =
					params.chapterId === availableChapterIds.at(-1)
				const header = [
					`章节：${title}（${params.chapterId}）`,
					targetLanguage ? `目标语言：${targetLanguage}` : undefined,
					`共 ${totalParagraphs} 段，本次返回 ${selected.length} 段${hasMore && nextOffset !== undefined ? `（下一页 offset=${nextOffset}）` : '（已读至末尾）'}`,
					`本卷章节清单：${volumeChapterIds.join('、') || '无'}`,
					`全书章节清单：${availableChapterIds.join('、') || '无'}`,
					isLastChapterInVolume ? '已到末章（本卷）' : undefined,
					isLastChapterInWork ? '已到末章（全书）' : undefined,
					ctx.role === 'archivist' &&
					isLastChapterInVolume &&
					!hasMore &&
					params.fromParagraph === undefined &&
					params.toParagraph === undefined
						? '本卷末章正文已到末尾；如清单中的章节均已读完，下一步保存分卷大纲，不要读取清单外章节。'
						: undefined,
					noteLines.length > 0
						? `另有 ${noteLines.length} 条独立批注未混入正文（如需查看请调用 source_read_notes）`
						: undefined,
				]
					.filter(Boolean)
					.join(' | ')
				const body =
					selected.length > 0
						? selected.map((item) => `[${item.id}] ${item.text}`).join('\n\n')
						: '（当前范围内无正文段落）'

				return {
					content: [{ type: 'text', text: `${header}\n\n${body}` }],
					details: {
						ok: true,
						chapterId: params.chapterId,
						title,
						...(targetLanguage ? { targetLanguage } : {}),
						totalParagraphs,
						returnedCount: selected.length,
						hasMore,
						...(nextOffset !== undefined ? { nextOffset } : {}),
						paragraphs: selected,
						noteCount: noteLines.length,
						availableChapterIds,
						volumeChapterIds,
						isLastChapterInVolume,
						isLastChapterInWork,
					},
				}
			} catch (error) {
				const msg = translateSourceError(
					error,
					'读取本章原文失败，请确认章节是否存在。',
				)
				return errorResult(msg, {
					ok: false,
					chapterId: params.chapterId,
					errorMessage: msg,
				})
			}
		},
		present(args, result, context) {
			if (context.status === 'running' && !result) {
				return {
					kind: 'tool_result',
					status: 'running',
					title: args.chapterId ? '读取章节原文' : '读取章节清单',
					summary: args.chapterId ? '正在读取原文段落…' : '正在读取作品目录…',
				}
			}
			const details = result?.details
			if (context.status === 'error' || result?.isError || !details?.ok) {
				return errorCard(
					'读取章节原文失败',
					details?.errorMessage ?? '无法读取本章的正文内容。',
				)
			}
			if (!args.chapterId) {
				return {
					kind: 'tool_result',
					status: 'success',
					title: '读取章节清单',
					summary: `本卷共 ${details.volumeChapterIds?.length ?? 0} 章，全书共 ${details.availableChapterIds?.length ?? 0} 章。`,
				}
			}
			const fields: UiCardField[] = [
				{
					label: '章节',
					value: chapterDisplayLabel(ctx.project, ctx.workId, args.chapterId),
				},
				{
					label: '返回段数',
					value: `${details.returnedCount ?? 0} / ${details.totalParagraphs ?? 0} 段`,
				},
			]
			if (details.targetLanguage) {
				fields.push({
					label: '目标语言',
					value: sanitizeCardText(details.targetLanguage),
				})
			}
			if ((details.noteCount ?? 0) > 0) {
				fields.push({
					label: '独立批注',
					value: `${details.noteCount} 条（未混入正文）`,
				})
			}
			return {
				kind: 'tool_result',
				status: 'success',
				title: '读取章节原文',
				summary: sanitizeCardText(
					`已读取${chapterDisplayLabel(ctx.project, ctx.workId, args.chapterId)}共 ${details.returnedCount ?? 0} 段原文。`,
				),
				fields,
				badges: details.hasMore ? ['仍有后续段落'] : ['已读至末尾'],
			}
		},
	})

	const sourceReadNotesParams = obj({
		chapterId: str({ minLength: 1 }),
		offset: opt(int({ minimum: 0 })),
		limit: opt(int({ minimum: 1, maximum: MAX_READ_LIMIT })),
	})

	const sourceReadNotesTool = defineCrewTool<
		typeof sourceReadNotesParams,
		SourceReadNotesDetails
	>({
		name: 'source_read_notes',
		label: '读取章节批注',
		description:
			'分页读取与章节正文分离存放的译注/校注文件（.notes.txt），仅作参考，不进入脚本与正文。',
		parameters: sourceReadNotesParams,
		executionMode: 'parallel',
		replay: 'safe',
		async execute(_toolCallId, params) {
			const limit = clampInt(params.limit, DEFAULT_READ_LIMIT, MAX_READ_LIMIT)
			const offset = normalizeOffset(params.offset)

			try {
				const chapterRecord = ctx.project.store.getChapter(
					ctx.workId,
					params.chapterId,
				)
				const title = chapterRecord?.title ?? '未登记章节'
				const allNotes = await readChapterNotesLines(
					ctx.project,
					params.chapterId,
				)
				const page = allNotes.slice(offset, offset + limit)
				const hasMore = offset + page.length < allNotes.length
				const nextOffset = hasMore ? offset + page.length : undefined

				const text =
					allNotes.length === 0
						? `章节「${title}」（${params.chapterId}）暂无独立批注（.notes.txt 为独立参考资料，不进入剧本正文）。`
						: [
								`章节：${title}（${params.chapterId}）独立批注（共 ${allNotes.length} 条，仅作参考，不进入剧本正文）`,
								...page.map((line, i) => `${offset + i + 1}. ${line}`),
							].join('\n')

				return {
					content: [{ type: 'text', text }],
					details: {
						ok: true,
						chapterId: params.chapterId,
						title,
						separateReferenceOnly: true,
						totalNotes: allNotes.length,
						returnedCount: page.length,
						hasMore,
						...(nextOffset !== undefined ? { nextOffset } : {}),
						notes: page,
					},
				}
			} catch (error) {
				const msg = translateSourceError(error, '读取本章批注失败。')
				return errorResult<SourceReadNotesDetails>(msg, {
					ok: false,
					chapterId: params.chapterId,
					separateReferenceOnly: true,
					errorMessage: msg,
				})
			}
		},
		present(args, result, context) {
			if (context.status === 'running' && !result) {
				return {
					kind: 'tool_result',
					status: 'running',
					title: '读取章节批注',
					summary: sanitizeCardText('正在读取本章的独立批注…'),
				}
			}
			const details = result?.details
			if (context.status === 'error' || result?.isError || !details?.ok) {
				return errorCard(
					'读取章节批注失败',
					details?.errorMessage ?? '无法读取本章的批注内容。',
				)
			}
			return {
				kind: 'tool_result',
				status: 'success',
				title: '读取章节批注',
				summary: sanitizeCardText(
					`「${details.title ?? '对应章节'}」共 ${details.totalNotes ?? 0} 条独立批注，本次返回 ${details.returnedCount ?? 0} 条（仅作参考，不进入正文）。`,
				),
				fields: [
					{
						label: '章节',
						value: chapterDisplayLabel(ctx.project, ctx.workId, args.chapterId),
					},
					{
						label: '批注数量',
						value: `${details.returnedCount ?? 0} / ${details.totalNotes ?? 0} 条`,
					},
				],
				badges: ['独立参考资料'],
			}
		},
	})

	const sourceSearchParams = obj({
		query: str({ minLength: 1 }),
		chapterIds: opt(arr(str({ minLength: 1 }))),
		limit: opt(int({ minimum: 1, maximum: MAX_SEARCH_LIMIT })),
		cursor: opt(str({ minLength: 1 })),
	})

	const sourceSearchTool = defineCrewTool<
		typeof sourceSearchParams,
		SourceSearchDetails
	>({
		name: 'source_search',
		label: '检索原作段落',
		description:
			'按关键词检索原作正文段落（支持分章过滤与游标分页，单次最多返回 30 条命中）。',
		parameters: sourceSearchParams,
		executionMode: 'parallel',
		replay: 'safe',
		async execute(_toolCallId, params) {
			const limit = clampInt(
				params.limit,
				DEFAULT_SEARCH_LIMIT,
				MAX_SEARCH_LIMIT,
			)
			const chapterFilter =
				params.chapterIds && params.chapterIds.length > 0
					? params.chapterIds
					: undefined

			try {
				let hits: SourceSearchHitItem[] = []
				let nextCursor: string | undefined

				if (ctx.sourceIndex) {
					const page = ctx.sourceIndex.search(ctx.workId, params.query, {
						chapterIds: chapterFilter,
						limit,
						cursor: params.cursor,
					})
					hits = page.hits
					nextCursor = page.cursor
				} else {
					const offset = decodeSearchCursor(params.cursor)
					const terms = params.query.trim().split(/\s+/).filter(Boolean)
					const folded = terms.map((t) => t.toLocaleLowerCase())
					const chapters = ctx.project.store
						.listChapters(ctx.workId)
						.filter(
							(ch) => !chapterFilter || chapterFilter.includes(ch.chapterId),
						)
					const allMatches: SourceSearchHitItem[] = []
					for (const chapter of chapters) {
						const body = await readOptionalText(
							ctx.project,
							projectFiles.chapterText(chapter.chapterId),
						)
						if (!body) continue
						const chapterDoc = await ctx.project.readOptional(
							projectFiles.chapter({
								volumeId: chapter.volumeId,
								workId: ctx.workId,
								chapterId: chapter.chapterId,
							}),
						)
						const texts = splitChapterBody(body)
						const hasIds =
							chapterDoc !== undefined &&
							chapterDoc.paragraphIds.length === texts.length
						for (let i = 0; i < texts.length; i += 1) {
							const text = texts[i]
							const lower = text.toLocaleLowerCase()
							if (folded.every((term) => lower.includes(term))) {
								const paragraphId = hasIds
									? (chapterDoc.paragraphIds[i] ?? makeParagraphId(i))
									: makeParagraphId(i)
								allMatches.push({
									chapterId: chapter.chapterId,
									paragraphId,
									text,
									snippet: buildSnippet(text, terms),
									rank: 0,
								})
							}
						}
					}
					hits = allMatches.slice(offset, offset + limit)
					const end = offset + hits.length
					if (end < allMatches.length) {
						nextCursor = end.toString(36)
					}
				}

				const text =
					hits.length === 0
						? `未检索到包含「${params.query}」的原作段落。`
						: [
								`检索「${params.query}」命中 ${hits.length} 条${nextCursor ? `（下一页 cursor=${nextCursor}）` : ''}：`,
								...hits.map(
									(hit, idx) =>
										`${idx + 1}. [${hit.chapterId}/${hit.paragraphId}] ${hit.snippet}`,
								),
							].join('\n')

				return {
					content: [{ type: 'text', text }],
					details: {
						ok: true,
						query: params.query,
						hits,
						...(nextCursor ? { nextCursor } : {}),
						totalReturned: hits.length,
					},
				}
			} catch (error) {
				const msg = translateSourceError(
					error,
					'检索原作段落失败，请检查关键词或分页游标。',
				)
				return errorResult(msg, {
					ok: false,
					query: params.query,
					errorMessage: msg,
				})
			}
		},
		present(args, result, context) {
			if (context.status === 'running' && !result) {
				return {
					kind: 'tool_result',
					status: 'running',
					title: '检索原作段落',
					summary: sanitizeCardText(`正在检索包含「${args.query}」的原文段落…`),
				}
			}
			const details = result?.details
			if (context.status === 'error' || result?.isError || !details?.ok) {
				return errorCard(
					'检索原作段落失败',
					details?.errorMessage ?? '无法检索原作段落，请检查检索条件。',
				)
			}
			return {
				kind: 'tool_result',
				status: 'success',
				title: '检索原作段落',
				summary: sanitizeCardText(
					`关键词「${args.query}」本次命中 ${details.totalReturned ?? 0} 条段落。`,
				),
				fields: [
					{ label: '关键词', value: sanitizeCardText(args.query) },
					{ label: '命中数量', value: `${details.totalReturned ?? 0} 条` },
				],
				badges: details.nextCursor ? ['存在下一页'] : ['检索完毕'],
			}
		},
	})

	const sourceEditVolumesParams = obj({
		action: oneOf([
			'rename_chapter',
			'move_chapter',
			'split_chapter',
			'merge_chapters',
			'reorder_chapters',
		]),
		chapterId: opt(str({ minLength: 1 })),
		title: opt(str({ minLength: 1 })),
		targetVolumeId: opt(str({ minLength: 1 })),
		targetSeq: opt(int({ minimum: 1 })),
		splitBeforeParagraphId: opt(str({ minLength: 1 })),
		newChapterId: opt(str({ minLength: 1 })),
		newChapterTitle: opt(str({ minLength: 1 })),
		primaryChapterId: opt(str({ minLength: 1 })),
		secondaryChapterId: opt(str({ minLength: 1 })),
		mergedTitle: opt(str({ minLength: 1 })),
		chapterOrder: opt(arr(str({ minLength: 1 }))),
	})

	const sourceEditVolumesTool = defineCrewTool<
		typeof sourceEditVolumesParams,
		SourceEditVolumesDetails
	>({
		name: 'source_edit_volumes',
		label: '调整分卷与分章结构',
		description:
			'执行章节重命名、跨卷移动、按段落拆分章节、合并相邻章节或重排章节顺序（仅资料员或制片人可用，记录可撤销提案）。',
		parameters: sourceEditVolumesParams,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, params, signal) {
			if (ctx.role !== 'archivist' && ctx.role !== 'producer') {
				const msg =
					'仅资料员（archivist）或制片人（producer）可执行分卷与分章调整操作，当前角色无权修改原文结构。'
				return errorResult(msg, {
					ok: false,
					action: params.action,
					errorMessage: msg,
				})
			}

			try {
				return await ctx.project.locks.withLock(
					`source:${ctx.workId}`,
					async () => {
						signal?.throwIfAborted()
						const allChapters = ctx.project.store.listChapters(ctx.workId)
						const findChapter = (id: string) =>
							allChapters.find((item) => item.chapterId === id)

						if (params.action === 'rename_chapter') {
							if (!params.chapterId || !params.title) {
								const msg = '重命名章节需要提供章节与新标题。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							const target = findChapter(params.chapterId)
							if (!target) {
								const msg = `找不到章节「${params.chapterId}」，无法重命名。`
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: '找不到指定章节，无法重命名。',
								})
							}
							const previousTitle = target.title
							const chapterPath = projectFiles.chapter({
								volumeId: target.volumeId,
								workId: ctx.workId,
								chapterId: target.chapterId,
							})
							const chapterDoc = await ctx.project.readOptional(chapterPath)
							signal?.throwIfAborted()
							// 先写章节文件（可中止的异步写），随后一次性完成同步数据库变更；
							// 若中止发生在文件写入之后，先还原文件内容再抛出，避免半成品状态。
							let chapterDocWritten = false
							try {
								if (chapterDoc) {
									await ctx.project.write(
										chapterPath,
										{ ...chapterDoc, title: params.title },
										signal,
									)
									chapterDocWritten = true
								}
								signal?.throwIfAborted()
							} catch (error) {
								if (chapterDocWritten && chapterDoc) {
									await ctx.project
										.write(chapterPath, chapterDoc)
										.catch(() => {})
								}
								throw error
							}
							ctx.project.store.upsertChapter({
								workId: ctx.workId,
								chapterId: target.chapterId,
								volumeId: target.volumeId,
								title: params.title,
								seq: target.seq,
								status: target.status,
								published: target.published,
								revision: target.revision,
							})
							const workRevision = ctx.project.store.bumpWorkRevision(
								ctx.workId,
							)
							const summaryText = `已将章节「${previousTitle}」重命名为「${params.title}」。`
							const { proposal } = recordUndoableProposal(ctx.project, {
								workId: ctx.workId,
								sessionId: ctx.sessionId,
								actionKind: 'source_edit_volumes:rename_chapter',
								targetKind: 'work',
								targetId: ctx.workId,
								targetRevision: workRevision,
								title: '章节重命名',
								summary: summaryText,
								undoSnapshot: {
									action: 'rename_chapter',
									chapterId: target.chapterId,
									volumeId: target.volumeId,
									previousTitle,
									previousChapterDoc: chapterDoc,
								},
							})
							return {
								content: [{ type: 'text', text: summaryText }],
								details: {
									ok: true,
									action: params.action,
									proposalId: proposal.proposalId,
									workRevision,
									affectedChapterIds: [target.chapterId],
									summaryText,
								},
							}
						}

						if (params.action === 'move_chapter') {
							if (!params.chapterId || !params.targetVolumeId) {
								const msg = '移动章节需要提供章节与目标分卷。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							if (!ENTITY_ID_RE.test(params.targetVolumeId)) {
								const msg =
									'目标卷编号格式不合法，请使用小写字母、数字、下划线或连字符。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							const target = findChapter(params.chapterId)
							if (!target) {
								const msg = `找不到章节「${params.chapterId}」，无法移动。`
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: '找不到指定章节，无法移动。',
								})
							}
							const { targetVolumeId } = params
							const previousVolumeId = target.volumeId
							const previousOrder = allChapters.map((c) => ({
								chapterId: c.chapterId,
								volumeId: c.volumeId,
								seq: c.seq,
							}))

							const remaining = allChapters.filter(
								(c) => c.chapterId !== target.chapterId,
							)
							const insertAt =
								params.targetSeq !== undefined
									? Math.min(
											Math.max(0, params.targetSeq - 1),
											remaining.length,
										)
									: allChapters.indexOf(target)
							const updatedTarget: ChapterRecord = {
								...target,
								volumeId: targetVolumeId,
							}
							const nextOrdered = [...remaining]
							nextOrdered.splice(
								Math.min(insertAt, remaining.length),
								0,
								updatedTarget,
							)
							const summaryText = `已将章节「${target.title}」移动至${volumeDisplayLabel(targetVolumeId)}。`
							const { proposal, workRevision } =
								await ctx.project.withFileRollback(signal, async (files) => {
									if (previousVolumeId !== targetVolumeId) {
										const oldDoc = await ctx.project.readOptional(
											projectFiles.chapter({
												volumeId: previousVolumeId,
												workId: ctx.workId,
												chapterId: target.chapterId,
											}),
										)
										if (oldDoc) {
											await files.write(
												projectFiles.chapter({
													volumeId: targetVolumeId,
													workId: ctx.workId,
													chapterId: target.chapterId,
												}),
												oldDoc,
											)
											for (const sceneId of oldDoc.sceneIds) {
												const oldScenePath = projectFiles.scene(
													{
														volumeId: previousVolumeId,
														workId: ctx.workId,
														chapterId: target.chapterId,
													},
													sceneId,
												)
												const sceneText = await readOptionalText(
													ctx.project,
													oldScenePath,
												)
												if (sceneText !== undefined) {
													await files.writeFile(
														projectFiles.scene(
															{
																volumeId: targetVolumeId,
																workId: ctx.workId,
																chapterId: target.chapterId,
															},
															sceneId,
														),
														sceneText,
													)
													await files.removeFile(oldScenePath)
												}
											}
											await files.removeFile(
												projectFiles.chapter({
													volumeId: previousVolumeId,
													workId: ctx.workId,
													chapterId: target.chapterId,
												}).path,
											)
										}
										await updateWorkChapterIdsIfPresent(
											ctx.project,
											previousVolumeId,
											ctx.workId,
											(ids) => ids.filter((id) => id !== target.chapterId),
											signal,
											files,
										)
										await updateWorkChapterIdsIfPresent(
											ctx.project,
											targetVolumeId,
											ctx.workId,
											(ids) =>
												ids.includes(target.chapterId)
													? [...ids]
													: [...ids, target.chapterId],
											signal,
											files,
										)
									}
									return ctx.project.store.runInTransaction(() => {
										signal?.throwIfAborted()
										resequenceChapters(ctx.project, ctx.workId, nextOrdered)
										const workRevision = ctx.project.store.bumpWorkRevision(
											ctx.workId,
										)
										const { proposal } = recordUndoableProposal(ctx.project, {
											workId: ctx.workId,
											sessionId: ctx.sessionId,
											actionKind: 'source_edit_volumes:move_chapter',
											targetKind: 'work',
											targetId: ctx.workId,
											targetRevision: workRevision,
											title: '移动章节位置',
											summary: summaryText,
											undoSnapshot: {
												action: 'move_chapter',
												chapterId: target.chapterId,
												previousVolumeId,
												targetVolumeId: params.targetVolumeId,
												previousOrder,
											},
										})
										return { proposal, workRevision }
									})
								})
							return {
								content: [{ type: 'text', text: summaryText }],
								details: {
									ok: true,
									action: params.action,
									proposalId: proposal.proposalId,
									workRevision,
									affectedChapterIds: [target.chapterId],
									summaryText,
								},
							}
						}

						if (params.action === 'split_chapter') {
							if (
								!params.chapterId ||
								!params.splitBeforeParagraphId ||
								!params.newChapterTitle
							) {
								const msg = '拆分章节需要提供原章节、拆分点段落与新章节标题。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							const target = findChapter(params.chapterId)
							if (!target) {
								const msg = `找不到章节「${params.chapterId}」，无法执行拆分。`
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: '找不到指定章节，无法执行拆分。',
								})
							}
							const newChapterId =
								params.newChapterId ??
								`${params.chapterId}_split_${Date.now().toString(36)}`
							if (!ENTITY_ID_RE.test(newChapterId)) {
								const msg =
									'新章节编号格式不合法，请使用小写字母、数字、下划线或连字符。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							if (findChapter(newChapterId)) {
								const msg = `章节编号「${newChapterId}」已存在，请换一个新章节编号。`
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: '新章节编号已被占用，请更换后重试。',
								})
							}

							const loaded = await loadChapterParagraphsFromDisk(
								ctx.project,
								target.volumeId,
								ctx.workId,
								target.chapterId,
							)
							const splitIndex = loaded.paragraphs.findIndex(
								(p) => p.id === params.splitBeforeParagraphId,
							)
							if (splitIndex <= 0 || splitIndex >= loaded.paragraphs.length) {
								const msg = `拆分点段落「${params.splitBeforeParagraphId}」无效：不能在首段之前或末段之后拆分，请指定正文中间的段落。`
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: `拆分点${paragraphDisplayLabel(params.splitBeforeParagraphId)}无效：不能在首段之前或末段之后拆分，请指定正文中间的段落。`,
								})
							}

							const firstHalf = loaded.paragraphs.slice(0, splitIndex)
							const secondHalf = loaded.paragraphs
								.slice(splitIndex)
								.map((item, idx) => ({
									id: makeParagraphId(idx),
									text: item.text,
								}))

							const previousChapterDoc = loaded.chapterDoc
							const targetIndex = allChapters.findIndex(
								(c) => c.chapterId === target.chapterId,
							)
							const createdRecord: ChapterRecord = {
								workId: ctx.workId,
								chapterId: newChapterId,
								volumeId: target.volumeId,
								title: params.newChapterTitle,
								seq: target.seq + 1,
								status: 'pending',
								published: false,
								revision: 1,
								createdAt: Date.now(),
								updatedAt: Date.now(),
							}
							const nextOrdered = [...allChapters]
							nextOrdered.splice(targetIndex + 1, 0, createdRecord)
							const summaryText = `已将章节「${target.title}」在${paragraphDisplayLabel(params.splitBeforeParagraphId)}处拆分为「${target.title}」（${firstHalf.length} 段）与「${params.newChapterTitle}」（${secondHalf.length} 段），原批注已保留在原章节。`
							const { proposal, workRevision } =
								await ctx.project.withFileRollback(signal, async (files) => {
									await files.writeFile(
										projectFiles.chapterText(target.chapterId),
										joinChapterParagraphs(firstHalf),
									)
									await files.writeFile(
										projectFiles.chapterText(newChapterId),
										joinChapterParagraphs(secondHalf),
									)
									await files.writeFile(
										projectFiles.chapterNotes(newChapterId),
										'',
									)
									if (previousChapterDoc) {
										await files.write(
											projectFiles.chapter({
												volumeId: target.volumeId,
												workId: ctx.workId,
												chapterId: target.chapterId,
											}),
											{
												...previousChapterDoc,
												paragraphIds: firstHalf.map((p) => p.id),
											},
										)
										await files.write(
											projectFiles.chapter({
												volumeId: target.volumeId,
												workId: ctx.workId,
												chapterId: newChapterId,
											}),
											{
												formatVersion,
												chapterId: newChapterId,
												title: createdRecord.title,
												sceneIds: [],
												paragraphIds: secondHalf.map((p) => p.id),
												cg: [],
											},
										)
									}
									await updateWorkChapterIdsIfPresent(
										ctx.project,
										target.volumeId,
										ctx.workId,
										(ids) => {
											const idx = ids.indexOf(target.chapterId)
											if (idx === -1) return [...ids, newChapterId]
											const copy = [...ids]
											copy.splice(idx + 1, 0, newChapterId)
											return copy
										},
										signal,
										files,
									)
									return ctx.project.store.runInTransaction(() => {
										signal?.throwIfAborted()
										resequenceChapters(ctx.project, ctx.workId, nextOrdered)
										ctx.sourceIndex?.updateChapter?.(
											ctx.workId,
											target.chapterId,
											firstHalf,
										)
										ctx.sourceIndex?.updateChapter?.(
											ctx.workId,
											newChapterId,
											secondHalf,
										)
										const workRevision = ctx.project.store.bumpWorkRevision(
											ctx.workId,
										)
										const { proposal } = recordUndoableProposal(ctx.project, {
											workId: ctx.workId,
											sessionId: ctx.sessionId,
											actionKind: 'source_edit_volumes:split_chapter',
											targetKind: 'work',
											targetId: ctx.workId,
											targetRevision: workRevision,
											title: '拆分章节',
											summary: summaryText,
											undoSnapshot: {
												action: 'split_chapter',
												originalChapterId: target.chapterId,
												newChapterId,
												volumeId: target.volumeId,
												previousBodyText: loaded.bodyText,
												previousChapterDoc,
											},
										})
										return { proposal, workRevision }
									})
								})
							return {
								content: [{ type: 'text', text: summaryText }],
								details: {
									ok: true,
									action: params.action,
									proposalId: proposal.proposalId,
									workRevision,
									affectedChapterIds: [target.chapterId, newChapterId],
									summaryText,
								},
							}
						}

						if (params.action === 'merge_chapters') {
							if (!params.primaryChapterId || !params.secondaryChapterId) {
								const msg = '合并章节需要提供保留的主章节与待并入章节。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							if (params.primaryChapterId === params.secondaryChapterId) {
								const msg = '不能将同一章节与自身合并。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							const primaryIdx = allChapters.findIndex(
								(c) => c.chapterId === params.primaryChapterId,
							)
							const secondaryIdx = allChapters.findIndex(
								(c) => c.chapterId === params.secondaryChapterId,
							)
							if (primaryIdx === -1 || secondaryIdx === -1) {
								const msg = '找不到指定的待合并章节，请核对章节编号后重试。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							if (Math.abs(primaryIdx - secondaryIdx) !== 1) {
								const msg = '只能合并相邻的两个章节，请先调整章节顺序后再合并。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}

							const primary = allChapters[primaryIdx]
							const secondary = allChapters[secondaryIdx]
							const firstLoaded = await loadChapterParagraphsFromDisk(
								ctx.project,
								primary.volumeId,
								ctx.workId,
								primary.chapterId,
							)
							const secondLoaded = await loadChapterParagraphsFromDisk(
								ctx.project,
								secondary.volumeId,
								ctx.workId,
								secondary.chapterId,
							)
							const primaryNotes =
								(await readOptionalText(
									ctx.project,
									projectFiles.chapterNotes(primary.chapterId),
								)) ?? ''
							const secondaryNotes =
								(await readOptionalText(
									ctx.project,
									projectFiles.chapterNotes(secondary.chapterId),
								)) ?? ''

							const orderedPair =
								primaryIdx < secondaryIdx
									? [...firstLoaded.paragraphs, ...secondLoaded.paragraphs]
									: [...secondLoaded.paragraphs, ...firstLoaded.paragraphs]
							const mergedParagraphs = orderedPair.map((item, idx) => ({
								id: makeParagraphId(idx),
								text: item.text,
							}))
							const mergedTitle = params.mergedTitle ?? primary.title
							const mergedNotes = [
								primaryNotes.trimEnd(),
								secondaryNotes.trim(),
							]
								.filter((part) => part.length > 0)
								.join('\n')
							const mergedNotesBody =
								mergedNotes.length > 0 ? `${mergedNotes}\n` : ''

							const remaining = allChapters
								.filter((c) => c.chapterId !== secondary.chapterId)
								.map((c) =>
									c.chapterId === primary.chapterId
										? { ...c, title: mergedTitle }
										: c,
								)
							const summaryText = `已将「${secondary.title}」并入「${mergedTitle}」，合并后共 ${mergedParagraphs.length} 段。`
							const { proposal, workRevision } =
								await ctx.project.withFileRollback(signal, async (files) => {
									await files.writeFile(
										projectFiles.chapterText(primary.chapterId),
										joinChapterParagraphs(mergedParagraphs),
									)
									await files.writeFile(
										projectFiles.chapterNotes(primary.chapterId),
										mergedNotesBody,
									)
									if (firstLoaded.chapterDoc) {
										await files.write(
											projectFiles.chapter({
												volumeId: primary.volumeId,
												workId: ctx.workId,
												chapterId: primary.chapterId,
											}),
											{
												...firstLoaded.chapterDoc,
												title: mergedTitle,
												paragraphIds: mergedParagraphs.map((p) => p.id),
											},
										)
									}
									await files.removeFile(
										projectFiles.chapterText(secondary.chapterId),
									)
									await files.removeFile(
										projectFiles.chapterNotes(secondary.chapterId),
									)
									if (secondLoaded.chapterDoc) {
										await files.removeFile(
											projectFiles.chapter({
												volumeId: secondary.volumeId,
												workId: ctx.workId,
												chapterId: secondary.chapterId,
											}).path,
										)
									}
									await updateWorkChapterIdsIfPresent(
										ctx.project,
										secondary.volumeId,
										ctx.workId,
										(ids) => ids.filter((id) => id !== secondary.chapterId),
										signal,
										files,
									)
									return ctx.project.store.runInTransaction(() => {
										signal?.throwIfAborted()
										ctx.project.database
											.prepare(
												'DELETE FROM chapter WHERE work_id = ? AND chapter_id = ?',
											)
											.run(ctx.workId, secondary.chapterId)
										resequenceChapters(ctx.project, ctx.workId, remaining)
										ctx.sourceIndex?.updateChapter?.(
											ctx.workId,
											primary.chapterId,
											mergedParagraphs,
										)
										ctx.sourceIndex?.removeChapter?.(
											ctx.workId,
											secondary.chapterId,
										)
										const workRevision = ctx.project.store.bumpWorkRevision(
											ctx.workId,
										)
										const { proposal } = recordUndoableProposal(ctx.project, {
											workId: ctx.workId,
											sessionId: ctx.sessionId,
											actionKind: 'source_edit_volumes:merge_chapters',
											targetKind: 'work',
											targetId: ctx.workId,
											targetRevision: workRevision,
											title: '合并章节',
											summary: summaryText,
											undoSnapshot: {
												action: 'merge_chapters',
												primaryChapter: primary,
												secondaryChapter: secondary,
												primaryBodyText: firstLoaded.bodyText,
												secondaryBodyText: secondLoaded.bodyText,
												primaryNotes,
												secondaryNotes,
												primaryChapterDoc: firstLoaded.chapterDoc,
												secondaryChapterDoc: secondLoaded.chapterDoc,
											},
										})
										return { proposal, workRevision }
									})
								})
							return {
								content: [{ type: 'text', text: summaryText }],
								details: {
									ok: true,
									action: params.action,
									proposalId: proposal.proposalId,
									workRevision,
									affectedChapterIds: [primary.chapterId, secondary.chapterId],
									summaryText,
								},
							}
						}

						// reorder_chapters
						const chapterOrder = params.chapterOrder
						if (!chapterOrder || chapterOrder.length === 0) {
							const msg = '重排章节顺序需要提供完整的章节列表。'
							return errorResult(msg, {
								ok: false,
								action: params.action,
								errorMessage: msg,
							})
						}
						const uniqueIds = new Set(chapterOrder)
						if (
							uniqueIds.size !== allChapters.length ||
							allChapters.some((c) => !uniqueIds.has(c.chapterId))
						) {
							const msg =
								'章节排序列表必须完整包含当前作品的全部章节，且不能重复或遗漏。'
							return errorResult(msg, {
								ok: false,
								action: params.action,
								errorMessage: msg,
							})
						}
						const previousOrder = allChapters.map((c) => c.chapterId)
						const byId = new Map(allChapters.map((c) => [c.chapterId, c]))
						const nextOrdered = chapterOrder
							.map((id) => byId.get(id))
							.filter((item): item is ChapterRecord => item !== undefined)
						signal?.throwIfAborted()
						// 先更新工作文档（可中止的异步写），再一次性完成同步数据库排序；
						// 若中止发生在文档写入之后，先还原文档内容再抛出，避免半成品状态。
						let previousWorkDoc: Work | undefined
						try {
							previousWorkDoc = await updateWorkChapterIdsIfPresent(
								ctx.project,
								ctx.volumeId,
								ctx.workId,
								(ids) => {
									const inVolume = new Set(ids)
									const orderedInVolume = chapterOrder.filter((id) =>
										inVolume.has(id),
									)
									return orderedInVolume.length === ids.length
										? orderedInVolume
										: [...ids]
								},
								signal,
							)
							signal?.throwIfAborted()
						} catch (error) {
							if (previousWorkDoc) {
								await ctx.project
									.write(
										projectFiles.work(ctx.volumeId, ctx.workId),
										previousWorkDoc,
									)
									.catch(() => {})
							}
							throw error
						}
						resequenceChapters(ctx.project, ctx.workId, nextOrdered, signal)

						const workRevision = ctx.project.store.bumpWorkRevision(ctx.workId)
						const summaryText = `已完成全书 ${nextOrdered.length} 个章节的顺序重排。`
						const { proposal } = recordUndoableProposal(ctx.project, {
							workId: ctx.workId,
							sessionId: ctx.sessionId,
							actionKind: 'source_edit_volumes:reorder_chapters',
							targetKind: 'work',
							targetId: ctx.workId,
							targetRevision: workRevision,
							title: '重排章节顺序',
							summary: summaryText,
							undoSnapshot: {
								action: 'reorder_chapters',
								previousOrder,
							},
						})
						return {
							content: [{ type: 'text', text: summaryText }],
							details: {
								ok: true,
								action: params.action,
								proposalId: proposal.proposalId,
								workRevision,
								affectedChapterIds: chapterOrder,
								summaryText,
							},
						}
					},
				)
			} catch (error) {
				const msg = translateSourceError(
					error,
					'调整分卷或章节结构失败，请检查参数后重试。',
				)
				return errorResult(msg, {
					ok: false,
					action: params.action,
					errorMessage: msg,
				})
			}
		},
		present(args, result, context) {
			if (context.status === 'running' && !result) {
				return {
					kind: 'proposal',
					status: 'running',
					title: '调整分卷与分章结构',
					summary: '正在更新章节结构并保存可撤销记录…',
				}
			}
			const details = result?.details
			if (context.status === 'error' || result?.isError || !details?.ok) {
				return errorCard(
					'分卷分章调整失败',
					details?.errorMessage ??
						`无法完成「${VOLUME_ACTION_LABELS[args.action] ?? '调整结构'}」操作，请核对章节信息。`,
				)
			}
			return {
				cardId: details.proposalId,
				kind: 'proposal',
				status: 'success',
				title: '已调整分卷与分章结构',
				summary: sanitizeCardText(
					details.summaryText ?? '已完成章节结构调整。',
				),
				fields: [
					{
						label: '涉及章节',
						value: sanitizeCardText(
							(details.affectedChapterIds ?? [])
								.map((id) => chapterDisplayLabel(ctx.project, ctx.workId, id))
								.join('、') || '无',
						),
					},
					...(details.workRevision !== undefined
						? [{ label: '作品版本', value: `v${details.workRevision}` }]
						: []),
				],
				actions: details.proposalId
					? [
							{
								id: 'undo',
								label: '撤销',
								kind: 'secondary',
								actionType: 'undo_proposal',
								payload: { proposalId: details.proposalId },
							},
						]
					: undefined,
			}
		},
	})

	const sourceScreenIllustrationsParams = obj({
		action: oneOf(['list', 'assign', 'reject']),
		illustrationId: opt(str({ minLength: 1 })),
		decision: opt(oneOf(['keep', 'reject'])),
		category: opt(oneOf(['character', 'location', 'cg', 'style', 'other'])),
		targetEntityId: opt(str({ minLength: 1 })),
		chapterId: opt(str({ minLength: 1 })),
		note: opt(str()),
	})

	const sourceScreenIllustrationsTool = defineCrewTool<
		typeof sourceScreenIllustrationsParams,
		SourceScreenIllustrationsDetails
	>({
		name: 'source_screen_illustrations',
		label: '筛选原作插图',
		description:
			'查看导入的原作插图清单，或决定保留/淘汰并关联到角色、场景、CG 或画风参考（写操作会记录可撤销提案）。',
		parameters: sourceScreenIllustrationsParams,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, params, signal) {
			try {
				const reportIllustrations = await collectReportIllustrations(
					ctx.project,
				)
				const storeDoc = await readScreeningStore(
					ctx.project,
					ctx.volumeId,
					ctx.workId,
				)

				if (params.action === 'list') {
					const items: IllustrationListItem[] = reportIllustrations.map(
						(meta) => {
							const saved = storeDoc.entries[meta.id]
							return {
								id: meta.id,
								cachePath: saved?.cachePath ?? meta.cachePath,
								...(meta.volume !== undefined ? { volume: meta.volume } : {}),
								...(meta.chapter !== undefined
									? { chapter: meta.chapter }
									: {}),
								...(meta.paragraph !== undefined
									? { paragraph: meta.paragraph }
									: {}),
								decision: saved?.decision ?? 'pending',
								...(saved?.category ? { category: saved.category } : {}),
								...(saved?.targetEntityId
									? { targetEntityId: saved.targetEntityId }
									: {}),
								...(saved?.chapterId ? { chapterId: saved.chapterId } : {}),
								...(saved?.note ? { note: saved.note } : {}),
							}
						},
					)
					for (const [id, saved] of Object.entries(storeDoc.entries)) {
						if (items.some((item) => item.id === id)) continue
						items.push({
							id,
							...(saved.cachePath ? { cachePath: saved.cachePath } : {}),
							decision: saved.decision,
							...(saved.category ? { category: saved.category } : {}),
							...(saved.targetEntityId
								? { targetEntityId: saved.targetEntityId }
								: {}),
							...(saved.chapterId ? { chapterId: saved.chapterId } : {}),
							...(saved.note ? { note: saved.note } : {}),
						})
					}

					const text =
						items.length === 0
							? '当前作品暂无已导入的原作插图。'
							: [
									`共找到 ${items.length} 张原作插图：`,
									...items.map((item) => {
										const statusLabel =
											item.decision === 'keep'
												? '已保留'
												: item.decision === 'reject'
													? '已淘汰'
													: '待筛选'
										const extra = [
											item.category
												? `分类=${ILLUSTRATION_CATEGORY_LABELS[item.category] ?? item.category}`
												: undefined,
											item.targetEntityId
												? `关联=${item.targetEntityId}`
												: undefined,
											item.chapterId ? `章节=${item.chapterId}` : undefined,
										]
											.filter(Boolean)
											.join('，')
										return `- ${item.id}（${statusLabel}${extra ? `，${extra}` : ''}）`
									}),
								].join('\n')

					return {
						content: [{ type: 'text', text }],
						details: {
							ok: true,
							action: 'list',
							illustrations: items,
						},
					}
				}

				if (!params.illustrationId) {
					const msg = '筛选或指派插图时必须提供插图编号。'
					return errorResult(msg, {
						ok: false,
						action: params.action,
						errorMessage: msg,
					})
				}

				const knownMeta = reportIllustrations.find(
					(item) => item.id === params.illustrationId,
				)
				if (
					reportIllustrations.length > 0 &&
					!knownMeta &&
					!storeDoc.entries[params.illustrationId]
				) {
					const msg = '找不到指定的原作插图，请先使用列表操作核对编号。'
					return errorResult(msg, {
						ok: false,
						action: params.action,
						errorMessage: msg,
					})
				}

				const decision: IllustrationDecision =
					params.decision ?? (params.action === 'reject' ? 'reject' : 'keep')
				const previousStore: ScreeningStoreDocument = {
					formatVersion: storeDoc.formatVersion,
					entries: { ...storeDoc.entries },
				}
				const nextEntry: IllustrationScreeningEntry = {
					illustrationId: params.illustrationId,
					...(knownMeta?.cachePath ? { cachePath: knownMeta.cachePath } : {}),
					decision,
					...(params.category ? { category: params.category } : {}),
					...(params.targetEntityId
						? { targetEntityId: params.targetEntityId }
						: {}),
					...(params.chapterId ? { chapterId: params.chapterId } : {}),
					...(params.note ? { note: params.note } : {}),
					updatedAt: Date.now(),
				}
				const nextStore: ScreeningStoreDocument = {
					formatVersion,
					entries: {
						...storeDoc.entries,
						[params.illustrationId]: nextEntry,
					},
				}

				const targetEntityId = params.targetEntityId
				const targetEntityName = targetEntityId
					? await resolveInheritedBible(ctx.project, {
							level: 'work',
							volumeId: ctx.volumeId,
							workId: ctx.workId,
						}).then(
							(bible) =>
								bible.character.find((e) => e.id === targetEntityId)?.name ??
								bible.location.find((e) => e.id === targetEntityId)?.name ??
								assetCardLabel(
									targetEntityId,
									assetCardLabelNamesFromBible(bible),
								),
						)
					: undefined

				signal?.throwIfAborted()
				// 先写筛选文件（可中止的异步写），再一次性完成同步数据库变更；
				// 若中止发生在文件写入之后，先还原文件内容再抛出，避免半成品状态。
				let storeWritten = false
				try {
					await ctx.project.writeFile(
						screeningFilePath(ctx.volumeId, ctx.workId),
						`${JSON.stringify(nextStore, null, 2)}\n`,
						signal,
					)
					storeWritten = true
					signal?.throwIfAborted()
				} catch (error) {
					if (storeWritten) {
						await ctx.project
							.writeFile(
								screeningFilePath(ctx.volumeId, ctx.workId),
								`${JSON.stringify(previousStore, null, 2)}\n`,
							)
							.catch(() => {})
					}
					throw error
				}

				const workRevision = ctx.project.store.bumpWorkRevision(ctx.workId)
				const actionLabel = decision === 'keep' ? '保留并归类' : '淘汰'
				const summaryText = `已将 1 张原作插图标记为${actionLabel}${targetEntityName ? `（关联对象：${targetEntityName}）` : ''}。`
				const { proposal } = recordUndoableProposal(ctx.project, {
					workId: ctx.workId,
					sessionId: ctx.sessionId,
					actionKind: `source_screen_illustrations:${params.action}`,
					targetKind: 'work',
					targetId: ctx.workId,
					targetRevision: workRevision,
					title: '筛选原作插图',
					summary: summaryText,
					undoSnapshot: {
						action: 'screen_illustrations',
						path: screeningFilePath(ctx.volumeId, ctx.workId),
						previousStore,
					},
				})

				return {
					content: [{ type: 'text', text: summaryText }],
					details: {
						ok: true,
						action: params.action,
						updatedEntry: nextEntry,
						...(targetEntityName ? { targetEntityName } : {}),
						proposalId: proposal.proposalId,
						workRevision,
					},
				}
			} catch (error) {
				const msg = translateSourceError(
					error,
					'处理原作插图筛选请求失败，请重试。',
				)
				return errorResult(msg, {
					ok: false,
					action: params.action,
					errorMessage: msg,
				})
			}
		},
		present(_args, result, context) {
			if (context.status === 'running' && !result) {
				return {
					kind: 'tool_result',
					status: 'running',
					title: '筛选原作插图',
					summary: '正在读取或更新原作插图筛选状态…',
				}
			}
			const details = result?.details
			if (context.status === 'error' || result?.isError || !details?.ok) {
				return errorCard(
					'插图筛选失败',
					details?.errorMessage ?? '无法处理原作插图筛选操作。',
				)
			}
			if (details.action === 'list') {
				const list = details.illustrations ?? []
				const kept = list.filter((i) => i.decision === 'keep').length
				const rejected = list.filter((i) => i.decision === 'reject').length
				const pending = list.filter((i) => i.decision === 'pending').length
				return {
					kind: 'tool_result',
					status: 'success',
					title: '原作插图清单',
					summary: `共 ${list.length} 张原作插图（保留 ${kept} / 淘汰 ${rejected} / 待筛选 ${pending}）。`,
					fields: [
						{ label: '总数', value: `${list.length} 张` },
						{
							label: '状态分布',
							value: `保留 ${kept} / 淘汰 ${rejected} / 待定 ${pending}`,
						},
					],
				}
			}
			const updated = details.updatedEntry
			return {
				cardId: details.proposalId,
				kind: 'proposal',
				status: 'success',
				title: '已更新插图筛选结果',
				summary: sanitizeCardText(
					`该原作插图已标记为${updated?.decision === 'reject' ? '淘汰' : '保留'}。`,
				),
				fields: [
					{
						label: '筛选结论',
						value: updated?.decision === 'reject' ? '淘汰' : '保留',
					},
					...(updated?.category
						? [
								{
									label: '用途分类',
									value: sanitizeCardText(
										ILLUSTRATION_CATEGORY_LABELS[updated.category] ??
											'其他参考',
									),
								},
							]
						: []),
					...(details.targetEntityName
						? [
								{
									label: '关联设定',
									value: sanitizeCardText(details.targetEntityName),
								},
							]
						: []),
				],
				actions: details.proposalId
					? [
							{
								id: 'undo',
								label: '撤销',
								kind: 'secondary',
								actionType: 'undo_proposal',
								payload: { proposalId: details.proposalId },
							},
						]
					: undefined,
			}
		},
	})

	return [
		sourceReadTool,
		sourceReadNotesTool,
		sourceSearchTool,
		sourceEditVolumesTool,
		sourceScreenIllustrationsTool,
	]
}
