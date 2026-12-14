import type { DatabaseSync } from 'node:sqlite'
import { AgentRuntimeError } from '../../agent-runtime'
import {
	assetCardLabel,
	DomainProjectError,
	replaceAssetWithLocalUpload,
	resolveInheritedAssetRegistry,
	resolveInheritedBible,
	restoreAssetVersion,
} from '../../domain'
import { executeManualBibleWrite } from '../manual-bible-write'
import { inferAssetKindFromId, toAssetVersionDto, toBibleAssetDto } from './dto'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'

// Inline port of the `source-index` trigram search semantics over the shared
// `source_paragraph` FTS5 index. Layered modules must not import the
// non-layer `source-index` folder (scripts/check-boundaries.mjs), so the
// query logic is mirrored here — keep it in sync with source-index/store.ts.
const SOURCE_TRIGRAM_LENGTH = 3

interface SourceParagraphMatchRow {
	chapterId: string
	paragraphId: string
	text: string
}

function escapeSourceToken(token: string): string {
	return `"${token.replaceAll('"', '""')}"`
}

function matchSourceParagraphs(
	database: DatabaseSync,
	workId: string,
	terms: readonly string[],
	chapterIds: readonly string[] | undefined,
): SourceParagraphMatchRow[] {
	const indexable = terms.filter((term) => term.length >= SOURCE_TRIGRAM_LENGTH)
	const filter = chapterIds?.length
		? ` AND chapter_id IN (${chapterIds.map(() => '?').join(',')})`
		: ''
	const candidates = (indexable.length > 0
		? database
				.prepare(
					`SELECT chapter_id AS chapterId, paragraph_id AS paragraphId, text
						FROM source_paragraph
						WHERE work_id = ? AND source_paragraph MATCH ?${filter}
						ORDER BY bm25(source_paragraph), rowid`,
				)
				.all(
					workId,
					indexable.map(escapeSourceToken).join(' '),
					...(chapterIds ?? []),
				)
		: database
				.prepare(
					`SELECT chapter_id AS chapterId, paragraph_id AS paragraphId, text
						FROM source_paragraph WHERE work_id = ?${filter}
						ORDER BY rowid`,
				)
				.all(
					workId,
					...(chapterIds ?? []),
				)) as unknown as SourceParagraphMatchRow[]
	const folded = terms.map((term) => term.toLocaleLowerCase())
	return candidates.filter((row) => {
		const text = row.text.toLocaleLowerCase()
		return folded.every((term) => text.includes(term))
	})
}

function sourceSnippet(text: string, terms: readonly string[]): string {
	const needle = terms[0]
	const index = needle
		? text.toLocaleLowerCase().indexOf(needle.toLocaleLowerCase())
		: -1
	if (index === -1 || !needle) {
		return text.length <= 96 ? text : `${text.slice(0, 96)}…`
	}
	const start = Math.max(0, index - 32)
	const end = Math.min(text.length, index + needle.length + 32)
	return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`
}

export const bibleAssetsHandlerModule: CapabilityHandlerModule<CrewHandlerContext> =
	{
		capability: 'bibleAssets',
		register(registry, ctx) {
			registry.register('bibleAssets.list', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const resolvedBible = await resolveInheritedBible(project, {
						level: 'work',
						volumeId: work.volumeId,
						workId: input.workId,
					})
					const resolvedRegistry = await resolveInheritedAssetRegistry(
						project,
						{
							level: 'work',
							volumeId: work.volumeId,
							workId: input.workId,
						},
					)
					const allAssets = project.store.listAssets(input.workId)
					const filteredAssets =
						input.filter && input.filter !== 'all'
							? allAssets.filter((a) => a.status === input.filter)
							: allAssets
					const assetDtos = await Promise.all(
						filteredAssets.map((a) =>
							toBibleAssetDto(
								ctx,
								project,
								a,
								resolvedRegistry.provenance[a.assetId] ?? a.scopeLevel,
							),
						),
					)
					return {
						workId: input.workId,
						volumeId: work.volumeId,
						bible: {
							character: resolvedBible.character,
							location: resolvedBible.location,
							relation: resolvedBible.relation,
							timeline: resolvedBible.timeline,
							foreshadowing: resolvedBible.foreshadowing,
							style: resolvedBible.style,
							glossary: resolvedBible.glossary,
						},
						provenance: resolvedBible.provenance,
						assets: assetDtos,
						registry: resolvedRegistry.registry,
						registryProvenance: resolvedRegistry.provenance,
					}
				}),
			)

			registry.register('bibleAssets.get', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const asset = project.store.getAsset(input.workId, input.assetId)
					if (!asset) {
						throw new DomainProjectError(
							'not_found',
							`找不到美术资产「${assetCardLabel(input.assetId)}」`,
							input.assetId,
						)
					}
					return {
						asset: await toBibleAssetDto(ctx, project, asset),
					}
				}),
			)

			registry.register('bibleAssets.replaceUpload', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const existing = project.store.getAsset(input.workId, input.assetId)
					const kind =
						existing?.kind ?? input.kind ?? inferAssetKindFromId(input.assetId)
					const imageData = Buffer.from(input.dataBase64, 'base64')
					const result = await replaceAssetWithLocalUpload(project, {
						workId: input.workId,
						volumeId: work.volumeId,
						assetId: input.assetId,
						kind,
						imageData,
						actor: 'user',
						...(input.note ? { note: input.note } : {}),
					})
					const assetDto = await toBibleAssetDto(ctx, project, result.asset)
					const versionDto = await toAssetVersionDto(
						ctx,
						project,
						result.version,
					)
					ctx.publishWorkEvent(input.workId, {
						type: 'asset.changed',
						payload: {
							workId: input.workId,
							assetId: result.asset.assetId,
							revision: result.revision,
							kind: result.asset.kind,
							reason: 'uploaded',
							...(assetDto.cachePath ? { cachePath: assetDto.cachePath } : {}),
						},
					})
					return {
						asset: assetDto,
						version: versionDto,
						staleDependentAssetIds: result.staleDependentAssetIds,
					}
				}),
			)

			registry.register('bibleAssets.restoreVersion', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const result = await restoreAssetVersion(project, {
						workId: input.workId,
						volumeId: work.volumeId,
						assetId: input.assetId,
						versionId: input.versionId,
						actor: 'user',
					})
					const assetDto = await toBibleAssetDto(ctx, project, result.asset)
					const versionDto = await toAssetVersionDto(
						ctx,
						project,
						result.version,
					)
					ctx.publishWorkEvent(input.workId, {
						type: 'asset.changed',
						payload: {
							workId: input.workId,
							assetId: result.asset.assetId,
							revision: result.revision,
							kind: result.asset.kind,
							reason: 'restored',
							...(assetDto.cachePath ? { cachePath: assetDto.cachePath } : {}),
						},
					})
					return {
						asset: assetDto,
						version: versionDto,
						staleDependentAssetIds: result.staleDependentAssetIds,
					}
				}),
			)

			registry.register('bibleAssets.adoptCandidate', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const adopted = project.store.adoptAssetVersion(
						input.workId,
						input.assetId,
						input.versionId,
					)
					const assetDto = await toBibleAssetDto(ctx, project, adopted.asset)
					const versionDto = await toAssetVersionDto(
						ctx,
						project,
						adopted.version,
					)
					ctx.publishWorkEvent(input.workId, {
						type: 'asset.changed',
						payload: {
							workId: input.workId,
							assetId: adopted.asset.assetId,
							revision: adopted.asset.revision,
							kind: adopted.asset.kind,
							reason: 'adopted',
							...(assetDto.cachePath ? { cachePath: assetDto.cachePath } : {}),
						},
					})
					return {
						asset: assetDto,
						version: versionDto,
					}
				}),
			)

			registry.register('bibleAssets.sourcePage', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const chapterRows = project.store.listChapters(input.workId)
					const chapters = chapterRows.map((ch) => ({
						chapterId: ch.chapterId,
						title: ch.title,
						seq: ch.seq,
					}))
					const titleByChapter = new Map(
						chapterRows.map((ch) => [ch.chapterId, ch.title]),
					)
					const limit = Math.min(Math.max(1, input.limit ?? 20), 50)

					let offset = 0
					if (input.cursor) {
						const invalidCursor = () =>
							new AgentRuntimeError({
								code: 'invalid_state',
								title: '无效的分页游标',
								message: '分页游标格式不正确，请从第一页重新加载列表。',
								suggestion: '刷新列表后重试。',
								actions: ['none'],
								retryable: false,
							})
						if (!/^[0-9a-z]+$/.test(input.cursor)) throw invalidCursor()
						offset = Number.parseInt(input.cursor, 36)
						if (!Number.isSafeInteger(offset)) throw invalidCursor()
					}

					// Crew v2 databases may predate the FTS source index; never let a
					// missing table surface as a raw SQLITE error.
					const indexTable = project.database
						.prepare(
							"SELECT 1 AS present FROM sqlite_master WHERE type = 'table' AND name = 'source_paragraph'",
						)
						.get()
					if (!indexTable) {
						return {
							workId: input.workId,
							chapters,
							items: [],
							nextCursor: null,
						}
					}

					const query = input.query?.trim()
					if (query) {
						const terms = query.split(/\s+/).filter(Boolean)
						const matched = matchSourceParagraphs(
							project.database,
							input.workId,
							terms,
							input.chapterId ? [input.chapterId] : undefined,
						)
						const pageRows = matched.slice(offset, offset + limit)
						const end = offset + pageRows.length
						return {
							workId: input.workId,
							chapters,
							items: pageRows.map((row) => ({
								chapterId: row.chapterId,
								chapterTitle: titleByChapter.get(row.chapterId) ?? '',
								paragraphId: row.paragraphId,
								text: row.text,
								snippet: sourceSnippet(row.text, terms),
							})),
							nextCursor: end < matched.length ? end.toString(36) : null,
						}
					}

					const chapterFilter = input.chapterId ? 'AND sp.chapter_id = ?' : ''
					const params: (string | number)[] = input.chapterId
						? [input.workId, input.chapterId, limit + 1, offset]
						: [input.workId, limit + 1, offset]
					const rows = project.database
						.prepare(
							`SELECT sp.chapter_id AS chapterId, sp.paragraph_id AS paragraphId, sp.text AS text
							FROM source_paragraph sp
							JOIN chapter c ON c.work_id = sp.work_id AND c.chapter_id = sp.chapter_id
							WHERE sp.work_id = ? ${chapterFilter}
							ORDER BY c.seq ASC, c.chapter_id ASC, sp.rowid ASC
							LIMIT ? OFFSET ?`,
						)
						.all(...params) as unknown as {
						chapterId: string
						paragraphId: string
						text: string
					}[]
					const pageRows = rows.slice(0, limit)
					return {
						workId: input.workId,
						chapters,
						items: pageRows.map((row) => ({
							chapterId: row.chapterId,
							chapterTitle: titleByChapter.get(row.chapterId) ?? '',
							paragraphId: row.paragraphId,
							text: row.text,
							snippet:
								row.text.length > 160 ? `${row.text.slice(0, 160)}…` : row.text,
						})),
						nextCursor:
							rows.length > limit ? (offset + limit).toString(36) : null,
					}
				}),
			)

			registry.register('bibleAssets.updateEntry', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					return executeManualBibleWrite({
						mode: 'entry',
						project,
						volumeId: work.volumeId,
						input,
						onChanged: (change) =>
							ctx.publishWorkEvent(input.workId, {
								type: 'bible.changed',
								payload: change,
							}),
					})
				}),
			)
		},
	}
