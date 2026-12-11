import { isDeepStrictEqual } from 'node:util'
import type { AgentToolResult } from '@earendil-works/pi-agent-core'
import {
	arr,
	int,
	map,
	obj,
	oneOf,
	opt,
	str,
	unknown,
} from '@earendil-works/pi-schema'
import {
	type Character,
	type ForeshadowingEntry,
	formatVersion,
	type Location,
	type ProjectScope,
	projectFiles,
	type Relation,
	type Style,
	type TimelineEntry,
	type VolumeDigest,
	type VolumeSkeleton,
} from '@novelive/format/model'
import {
	defineCrewTool,
	recordUndoableProposal,
	sanitizeCardText,
	type UiCard,
} from '../../agent-runtime'
import {
	chapterDisplayLabel,
	createDisplayTextResolver,
	volumeDisplayLabel,
} from '../../domain/assets'
import {
	applyManualBibleEdit,
	type BibleCollectionName,
	type BibleEntryByCollection,
	BibleEntryValidationError,
	type GlossaryEntry,
	type ResolvedBible,
	resolveInheritedBible,
} from '../../domain/bible'
import {
	type CrewRole,
	type DomainProject,
	DomainProjectError,
	isFsError,
} from '../../domain/project'

export interface BibleToolsContext {
	project: DomainProject
	workId: string
	volumeId: string
	sessionId: string
	role: CrewRole
}

export type BibleReadCollection = BibleCollectionName | 'outline' | 'all'

export interface BibleEntryWithProvenance<T = unknown> {
	collection: BibleCollectionName
	provenance: ProjectScope['level']
	entry: T
}

export interface BibleReadDetails {
	ok: boolean
	collection: BibleReadCollection
	entries?: BibleEntryWithProvenance[]
	total?: number
	returnedCount?: number
	hasMore?: boolean
	nextOffset?: number
	outline?: {
		volumeId: string
		skeleton?: VolumeSkeleton
		digest?: VolumeDigest
	}
	errorMessage?: string
}

export interface BibleSearchHit {
	collection: BibleCollectionName
	id: string
	provenance: ProjectScope['level']
	label: string
	summary: string
	entry: unknown
}

export interface BibleSearchDetails {
	ok: boolean
	query: string
	totalMatches?: number
	hits?: BibleSearchHit[]
	errorMessage?: string
}

export interface BibleWriteDetails {
	ok: boolean
	collection: BibleReadCollection
	entryId?: string
	scopeLevel?: ProjectScope['level']
	workRevision?: number
	staleAssetIds?: string[]
	proposalId?: string
	summaryText?: string
	changed?: boolean
	errorMessage?: string
}

export interface BibleResolveConflictDetails {
	ok: boolean
	collection: BibleCollectionName
	entryId: string
	resolution: 'keep_existing' | 'adopt_incoming' | 'merge'
	workRevision?: number
	staleAssetIds?: string[]
	proposalId?: string
	summaryText?: string
	errorMessage?: string
}

const STANDARD_COLLECTIONS: readonly BibleCollectionName[] = [
	'character',
	'location',
	'relation',
	'timeline',
	'foreshadowing',
	'style',
	'glossary',
]

const COLLECTION_LABELS: Record<BibleReadCollection, string> = {
	character: '角色',
	location: '地点',
	relation: '关系',
	timeline: '时间线',
	foreshadowing: '伏笔',
	style: '画风',
	glossary: '术语表',
	outline: '分卷大纲',
	all: '全部设定',
}

const BIBLE_WRITE_FIELDS: Record<
	Exclude<BibleReadCollection, 'all'>,
	string
> = {
	character:
		'name；外貌填 appearance.description，视觉锚点和主色填在 appearance 内',
	location: 'name、description',
	relation: 'from、to（已保存的角色编号）、description',
	timeline: 'chapterId（目录中的章节编号）、event（单个事件的文本）',
	foreshadowing:
		'description、plantedChapter（埋设处章节编号）；可选 resolvedChapter',
	style: 'description；可选 narration',
	glossary: 'original、written、category；可选 pronunciation、note',
	outline: 'overview、chapters（每章一个 {chapterId, progress}）、summary',
}

const BIBLE_WRITE_DESCRIPTION = [
	'写入或更新设定集，每次 entry 只提交一条记录（大纲章节按章节列表填写），不把多条设定记录嵌套成列表。除分卷大纲外，entry 必须包含稳定的 id（小写字母、数字、下划线或连字符），以及下列类别对应的字段。更新已有条目可只提交 id 和修改的字段。',
	...Object.entries(BIBLE_WRITE_FIELDS).map(
		([collection, fields]) => `${collection}：${fields}。`,
	),
].join('\n')

const SCOPE_LABELS: Record<ProjectScope['level'], string> = {
	series: '系列级',
	volume: '分卷级',
	work: '作品级',
}

const MAX_BIBLE_READ_LIMIT = 100
const DEFAULT_BIBLE_READ_LIMIT = 30
const MAX_BIBLE_SEARCH_LIMIT = 30
const DEFAULT_BIBLE_SEARCH_LIMIT = 20
const ENTITY_ID_RE = /^[a-z0-9][a-z0-9_-]*$/

function isPlainRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function clampLimit(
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

function translateBibleError(error: unknown, fallback: string): string {
	if (
		(error instanceof DOMException || error instanceof Error) &&
		error.name === 'AbortError'
	) {
		return '本次操作已取消，请重新发起任务。'
	}
	if (isFsError(error, 'ENOENT')) {
		return '未找到对应的设定集或大纲文件，请先确认工程是否已完成初始化。'
	}
	if (error instanceof DomainProjectError) {
		switch (error.code) {
			case 'invalid_document':
				return '设定条目字段不完整或格式不符合规范，请补充必填字段（如编号、名称或词条译名）后重试。'
			case 'not_found':
				return '找不到指定的作品或设定条目记录，请核对编号后重试。'
			case 'path_escape':
				return '目标设定文件路径超出工程目录范围，操作已被拦截。'
			default:
				return fallback
		}
	}
	if (error instanceof Error) {
		const msg = error.message.trim()
		if (
			msg.length > 0 &&
			!/\b(?:ENOENT|EACCES|EPERM|E_[A-Z0-9_]+|invalid_document)\b/.test(msg) &&
			!/^\s+at\s+\S+/m.test(msg) &&
			!msg.startsWith('{')
		) {
			return msg
		}
	}
	return fallback
}

const BIBLE_FIELD_LABELS: Record<string, string> = {
	id: '编号',
	status: '状态',
	name: '名称',
	originalName: '原文名',
	aliases: '别名',
	identity: '身份',
	personality: '性格',
	speech: '口癖',
	figure: '人物标签',
	major: '主要角色标记',
	appearance: '外形',
	description: '描述',
	anchorFeatures: '锚点特征',
	keyColors: '主色',
	sources: '来源标注',
	hair: '发色',
	eyes: '瞳色',
	clothing: '服装色',
	costumes: '服装',
	expressions: '表情',
	references: '参考图',
	path: '路径',
	assetType: '资产类型',
	tags: '标签',
	gender: '性别',
	age: '年龄段',
	origin: '来源',
	reuse: '复用标记',
	voice: '台词样本',
	samples: '样本',
	notes: '备注',
	paragraphId: '段落',
	quote: '引文',
	evidence: '原文证据',
	knows: '已知情报',
	fact: '情报',
	changes: '变更记录',
	field: '字段',
	value: '值',
	chapterId: '所属章节',
	firstSeenChapter: '首次出现章节',
	revealedChapter: '揭示章节',
	conflict: '冲突说明',
	from: '起点角色',
	to: '终点角色',
	variants: '变体',
	event: '事件',
	storyTime: '故事时间',
	plantedChapter: '埋设章节',
	resolvedChapter: '揭示章节',
	narration: '叙述风格',
	supplement: '补充要求',
	source: '来源',
	kind: '类型',
	styleId: '画风编号',
	version: '版本',
	noReferenceImage: '无参考图标记',
	original: '原文',
	written: '译名',
	pronunciation: '注音',
	category: '分类',
	note: '备注',
	entries: '条目列表',
	speakerId: '说话人',
	text: '文本',
	label: '标签',
	title: '标题',
}

/** 校验路径段 → 中文字段名；未收录的英文段一律归为「子字段」，绝不回显英文。 */
function bibleFieldLabel(path: string): string {
	const segments = path.split('/').filter(Boolean)
	if (segments.length === 0) {
		return '条目'
	}
	return segments
		.map((seg) => {
			if (/^\d+$/.test(seg)) {
				return `第 ${Number(seg) + 1} 项`
			}
			return (
				BIBLE_FIELD_LABELS[seg] ?? (/^[\x20-\x7e]+$/.test(seg) ? '子字段' : seg)
			)
		})
		.join(' 的 ')
}

function bibleKeywordAdvice(keyword: string, message: string): string {
	if (keyword === 'required') {
		return '缺少必填字段'
	}
	if (keyword === 'type' || message.startsWith('expected ')) {
		if (message.startsWith('expected string')) {
			return '应填写文本'
		}
		if (
			message.startsWith('expected integer') ||
			message.startsWith('expected number')
		) {
			return '应填写数字'
		}
		if (message.startsWith('expected array')) {
			return '应填写列表'
		}
		if (message.startsWith('expected boolean')) {
			return '应填写是/否'
		}
		if (message.startsWith('expected object')) {
			return '应填写结构体'
		}
		return '类型不正确'
	}
	if (keyword === 'enum' || keyword === 'const' || keyword === 'oneOf') {
		return '取值不在允许范围内'
	}
	if (keyword === 'minimum' || keyword === 'maximum') {
		return '数值超出允许范围'
	}
	if (keyword === 'minLength' || keyword === 'maxLength') {
		return '长度不符合要求'
	}
	if (keyword === 'minItems' || keyword === 'maxItems') {
		return '条目数量不符合要求'
	}
	if (keyword === 'pattern' || keyword === 'format') {
		return '格式不正确'
	}
	return '不符合格式要求'
}

function describeBibleValidation(
	error: BibleEntryValidationError,
	modelFacing: boolean,
): string {
	const fields = error.issues.map(({ path, keyword, message }) => {
		const fieldPath =
			modelFacing && path ? `（entry${path.replaceAll('/', '.')}）` : ''
		return `字段「${bibleFieldLabel(path)}」${bibleKeywordAdvice(keyword, message)}${fieldPath}`
	})
	return `设定条目未保存：${fields.join('；')}。请补齐或修正上述字段，不要原样重试。`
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

function errorCard(title: string, summary: string): UiCard {
	return {
		kind: 'tool_result',
		status: 'error',
		title: sanitizeCardText(title),
		summary: sanitizeCardText(summary),
	}
}

function buildScope(
	ctx: BibleToolsContext,
	level: ProjectScope['level'] | undefined,
): ProjectScope {
	if (level === 'series') return { level: 'series' }
	if (level === 'volume') return { level: 'volume', volumeId: ctx.volumeId }
	return { level: 'work', volumeId: ctx.volumeId, workId: ctx.workId }
}

function getCollectionArray(
	resolved: ResolvedBible,
	collection: BibleCollectionName,
): BibleEntryByCollection[BibleCollectionName][] {
	switch (collection) {
		case 'character':
			return resolved.character
		case 'location':
			return resolved.location
		case 'relation':
			return resolved.relation
		case 'timeline':
			return resolved.timeline
		case 'foreshadowing':
			return resolved.foreshadowing
		case 'style':
			return resolved.style
		case 'glossary':
			return resolved.glossary
	}
}

function describeBibleWriteProgress(
	resolved: ResolvedBible,
	outlineReady: boolean,
	insertedCollection?: BibleCollectionName,
): string {
	const saved: string[] = []
	const missing: string[] = []
	;(outlineReady ? saved : missing).push(COLLECTION_LABELS.outline)
	for (const collection of STANDARD_COLLECTIONS) {
		const count =
			getCollectionArray(resolved, collection).length +
			(collection === insertedCollection ? 1 : 0)
		const label = COLLECTION_LABELS[collection]
		if (count > 0) saved.push(`${label}（${count} 条）`)
		else missing.push(label)
	}
	const next =
		missing.length > 0
			? '初次导入时，只补本轮计划中尚未保存、原文有依据的必要条目；没有适用条目就如实汇报，不必凑齐类别。'
			: '核心设定类别已齐，不要重写已保存的条目。初次导入的必要条目完成后，下一步是向制片汇报一次并结束本轮。'
	return `已保存的核心设定：${saved.join('、') || '无'}。尚缺类别：${missing.join('、') || '无'}。${next}`
}

function normalizeGlossaryView(entry: GlossaryEntry): Record<string, unknown> {
	const rec = entry as Record<string, unknown>
	const translated =
		typeof rec.translated === 'string' ? rec.translated : entry.written
	const ruby = typeof rec.ruby === 'string' ? rec.ruby : entry.pronunciation
	return {
		...entry,
		translated,
		...(ruby !== undefined ? { ruby } : {}),
	}
}

function isChapterRevealed(
	chapterId: string | undefined,
	seqMap: ReadonlyMap<string, number>,
	maxSeq: number,
): boolean {
	if (!chapterId) return true
	const seq = seqMap.get(chapterId)
	if (seq === undefined) return true
	return seq <= maxSeq
}

function filterEntryForSpoiler<C extends BibleCollectionName>(
	collection: C,
	entry: BibleEntryByCollection[C],
	seqMap: ReadonlyMap<string, number>,
	maxSeq: number,
): BibleEntryByCollection[C] | undefined {
	const gateChapter =
		collection === 'timeline'
			? (entry as TimelineEntry).chapterId
			: collection === 'foreshadowing'
				? (entry as ForeshadowingEntry).plantedChapter
				: (entry.revealedChapter ?? entry.firstSeenChapter)

	if (!isChapterRevealed(gateChapter, seqMap, maxSeq)) {
		return undefined
	}

	if (collection === 'character') {
		const charEntry = entry as Character
		return {
			...charEntry,
			...(charEntry.knows
				? {
						knows: charEntry.knows.filter((k) =>
							isChapterRevealed(k.chapterId, seqMap, maxSeq),
						),
					}
				: {}),
			...(charEntry.evidence
				? {
						evidence: charEntry.evidence.filter((e) =>
							isChapterRevealed(e.chapterId, seqMap, maxSeq),
						),
					}
				: {}),
			...(charEntry.changes
				? {
						changes: charEntry.changes.filter((c) =>
							isChapterRevealed(c.chapterId, seqMap, maxSeq),
						),
					}
				: {}),
		} as BibleEntryByCollection[C]
	}

	if (collection === 'location' || collection === 'relation') {
		const withChanges = entry as Location | Relation
		if (withChanges.changes) {
			return {
				...withChanges,
				changes: withChanges.changes.filter((c) =>
					isChapterRevealed(c.chapterId, seqMap, maxSeq),
				),
			} as BibleEntryByCollection[C]
		}
	}

	if (collection === 'foreshadowing') {
		const fEntry = entry as ForeshadowingEntry
		if (
			fEntry.resolvedChapter &&
			!isChapterRevealed(fEntry.resolvedChapter, seqMap, maxSeq)
		) {
			const { resolvedChapter: _hidden, ...rest } = fEntry
			return rest as BibleEntryByCollection[C]
		}
	}

	return entry
}

interface EntryLabelResolvers {
	chapterLabel?: (chapterId: string) => string
	entityName?: (entityId: string) => string | undefined
}

function entryLabelResolvers(
	ctx: BibleToolsContext,
	resolved: ResolvedBible,
): EntryLabelResolvers {
	const namedEntries = [...resolved.character, ...resolved.location]
	return {
		chapterLabel: (chapterId) =>
			chapterDisplayLabel(ctx.project, ctx.workId, chapterId),
		entityName: (entityId) => namedEntries.find((e) => e.id === entityId)?.name,
	}
}

function entryDisplayLabel(
	collection: BibleCollectionName,
	entry: BibleEntryByCollection[BibleCollectionName],
	resolve?: EntryLabelResolvers,
): string {
	switch (collection) {
		case 'character':
			return (entry as Character).name
		case 'location':
			return (entry as Location).name
		case 'relation': {
			const rel = entry as Relation
			const fromName = resolve?.entityName?.(rel.from)
			const toName = resolve?.entityName?.(rel.to)
			if (fromName || toName) {
				return `${fromName ?? '相关角色'}与${toName ?? '相关角色'}`
			}
			return rel.description || '角色关系条目'
		}
		case 'timeline':
			return `${
				resolve?.chapterLabel?.((entry as TimelineEntry).chapterId) ?? '时间线'
			}事件`
		case 'foreshadowing':
			return (entry as ForeshadowingEntry).description || '伏笔条目'
		case 'style':
			return (entry as Style).description || '画风条目'
		case 'glossary': {
			const g = entry as GlossaryEntry
			return `${g.original} => ${g.written}`
		}
	}
}

function entrySummaryText(
	collection: BibleCollectionName,
	entry: BibleEntryByCollection[BibleCollectionName],
): string {
	switch (collection) {
		case 'character': {
			const c = entry as Character
			return [c.identity, c.personality, c.appearance?.description]
				.filter(Boolean)
				.join('；')
		}
		case 'location':
			return (entry as Location).description
		case 'relation':
			return (entry as Relation).description
		case 'timeline':
			return (entry as TimelineEntry).event
		case 'foreshadowing':
			return (entry as ForeshadowingEntry).description
		case 'style':
			return (entry as Style).description
		case 'glossary': {
			const g = entry as GlossaryEntry
			return [
				`译名：${g.written}`,
				g.pronunciation ? `注音：${g.pronunciation}` : undefined,
				g.note ? `备注：${g.note}` : undefined,
			]
				.filter(Boolean)
				.join('；')
		}
	}
}

function collectSearchText(
	collection: BibleCollectionName,
	entry: BibleEntryByCollection[BibleCollectionName],
): string {
	const parts: string[] = [entry.id]
	switch (collection) {
		case 'character': {
			const c = entry as Character
			parts.push(
				c.name,
				c.originalName ?? '',
				...c.aliases,
				c.identity ?? '',
				c.personality ?? '',
				c.speech ?? '',
				c.appearance?.description ?? '',
				c.voice?.notes ?? '',
			)
			break
		}
		case 'location': {
			const l = entry as Location
			parts.push(
				l.name,
				l.originalName ?? '',
				l.description,
				...(l.variants?.map((v) => v.description) ?? []),
			)
			break
		}
		case 'relation': {
			const r = entry as Relation
			parts.push(r.from, r.to, r.description)
			break
		}
		case 'timeline': {
			const t = entry as TimelineEntry
			parts.push(t.chapterId, t.event, t.storyTime ?? '')
			break
		}
		case 'foreshadowing': {
			const f = entry as ForeshadowingEntry
			parts.push(f.description, f.plantedChapter, f.resolvedChapter ?? '')
			break
		}
		case 'style': {
			const s = entry as Style
			parts.push(s.description, s.narration ?? '', s.supplement ?? '')
			break
		}
		case 'glossary': {
			const g = entry as GlossaryEntry
			const rec = g as Record<string, unknown>
			parts.push(
				g.original,
				g.written,
				typeof rec.translated === 'string' ? rec.translated : '',
				g.pronunciation ?? '',
				typeof rec.ruby === 'string' ? rec.ruby : '',
				g.category,
				g.note ?? '',
			)
			break
		}
	}
	return parts.join('\n').toLocaleLowerCase()
}

function normalizeBibleEntryPayload(
	collection: BibleCollectionName,
	rawInput: Record<string, unknown>,
	existing?: BibleEntryByCollection[BibleCollectionName],
): BibleEntryByCollection[BibleCollectionName] {
	const merged: Record<string, unknown> = existing
		? { ...existing, ...rawInput }
		: { ...rawInput }

	if (merged.status !== 'candidate' && merged.status !== 'confirmed') {
		merged.status = existing?.status ?? 'confirmed'
	}

	if (collection === 'character') {
		if (!Array.isArray(merged.aliases)) {
			merged.aliases = existing ? (existing as Character).aliases : []
		}
	}

	if (collection === 'glossary') {
		const written =
			typeof rawInput.written === 'string'
				? rawInput.written
				: typeof rawInput.translated === 'string'
					? rawInput.translated
					: typeof merged.written === 'string'
						? merged.written
						: undefined
		const pronunciation =
			typeof rawInput.pronunciation === 'string'
				? rawInput.pronunciation
				: typeof rawInput.ruby === 'string'
					? rawInput.ruby
					: typeof merged.pronunciation === 'string'
						? merged.pronunciation
						: undefined
		if (written !== undefined) {
			merged.written = written
			merged.translated = written
		}
		if (pronunciation !== undefined) {
			merged.pronunciation = pronunciation
			merged.ruby = pronunciation
		}
		if (typeof merged.category !== 'string' || merged.category.length === 0) {
			merged.category = 'term'
		}
	}

	return merged as unknown as BibleEntryByCollection[BibleCollectionName]
}

export function createBibleTools(ctx: BibleToolsContext) {
	const resolveDisplayText = createDisplayTextResolver(ctx.project, ctx.workId)
	const workScope = {
		level: 'work' as const,
		volumeId: ctx.volumeId,
		workId: ctx.workId,
	}
	function isOutlineReady(
		skeleton?: VolumeSkeleton,
		digest?: VolumeDigest,
	): boolean {
		if (!skeleton?.overview.trim() || !digest?.summary.trim()) return false
		const covered = new Set(
			skeleton.chapters
				.filter(({ progress }) => progress.trim())
				.map(({ chapterId }) => chapterId),
		)
		return (
			covered.size > 0 &&
			ctx.project.store
				.listChapters(ctx.workId)
				.every(
					({ volumeId, chapterId }) =>
						volumeId !== ctx.volumeId || covered.has(chapterId),
				)
		)
	}

	const bibleReadParams = obj({
		collection: oneOf([
			'character',
			'location',
			'relation',
			'timeline',
			'foreshadowing',
			'style',
			'glossary',
			'outline',
			'all',
		]),
		id: opt(str({ minLength: 1 })),
		revealedUpToChapterSeq: opt(int({ minimum: 0 })),
		limit: opt(int({ minimum: 1, maximum: MAX_BIBLE_READ_LIMIT })),
		offset: opt(int({ minimum: 0 })),
	})

	const bibleReadTool = defineCrewTool<
		typeof bibleReadParams,
		BibleReadDetails
	>({
		name: 'bible_read',
		label: '读取设定集与大纲',
		description:
			'读取当前作品继承合并后的设定集（含系列/分卷/作品来源标注）与分卷大纲，支持按章节序号进行防剧透过滤与分页。',
		parameters: bibleReadParams,
		executionMode: 'parallel',
		replay: 'safe',
		async execute(_toolCallId, params) {
			const limit = clampLimit(
				params.limit,
				DEFAULT_BIBLE_READ_LIMIT,
				MAX_BIBLE_READ_LIMIT,
			)
			const offset = normalizeOffset(params.offset)

			try {
				if (params.collection === 'outline') {
					const [skeleton, digest] = await Promise.all([
						ctx.project.readOptional(projectFiles.skeleton(ctx.volumeId)),
						ctx.project.readOptional(projectFiles.digest(ctx.volumeId)),
					])
					const lines: string[] = [`分卷大纲（卷 ${ctx.volumeId}）：`]
					if (skeleton) {
						lines.push(`总览：${skeleton.overview}`)
						if (skeleton.chapters.length > 0) {
							lines.push(
								`分章进展：${skeleton.chapters
									.slice(offset, offset + limit)
									.map((c) => `${c.chapterId}: ${c.progress}`)
									.join('；')}`,
							)
						}
					} else {
						lines.push('（暂无分卷骨架文件 skeleton.json）')
					}
					if (digest) {
						lines.push(`分卷摘要：${digest.summary}`)
					}
					return {
						content: [{ type: 'text', text: lines.join('\n') }],
						details: {
							ok: true,
							collection: 'outline',
							outline: {
								volumeId: ctx.volumeId,
								...(skeleton ? { skeleton } : {}),
								...(digest ? { digest } : {}),
							},
						},
					}
				}

				const resolved = await resolveInheritedBible(ctx.project, {
					level: 'work',
					volumeId: ctx.volumeId,
					workId: ctx.workId,
				})
				const seqMap = new Map(
					ctx.project.store
						.listChapters(ctx.workId)
						.map((ch) => [ch.chapterId, ch.seq]),
				)

				const collectionsToRead: readonly BibleCollectionName[] =
					params.collection === 'all'
						? STANDARD_COLLECTIONS
						: [params.collection]

				const collected: BibleEntryWithProvenance[] = []
				for (const col of collectionsToRead) {
					const rawEntries = getCollectionArray(resolved, col)
					for (const item of rawEntries) {
						if (params.id !== undefined && item.id !== params.id) continue
						const filtered =
							params.revealedUpToChapterSeq !== undefined
								? filterEntryForSpoiler(
										col,
										item,
										seqMap,
										params.revealedUpToChapterSeq,
									)
								: item
						if (!filtered) continue
						const normalized =
							col === 'glossary'
								? normalizeGlossaryView(filtered as GlossaryEntry)
								: filtered
						collected.push({
							collection: col,
							provenance: resolved.provenance[col][item.id] ?? 'work',
							entry: normalized,
						})
					}
				}

				const page =
					params.id !== undefined
						? collected
						: collected.slice(offset, offset + limit)
				const hasMore =
					params.id === undefined && offset + page.length < collected.length
				const nextOffset = hasMore ? offset + page.length : undefined

				let outlineData:
					| {
							volumeId: string
							skeleton?: VolumeSkeleton
							digest?: VolumeDigest
					  }
					| undefined
				if (params.collection === 'all' && params.id === undefined) {
					const [skeleton, digest] = await Promise.all([
						ctx.project.readOptional(projectFiles.skeleton(ctx.volumeId)),
						ctx.project.readOptional(projectFiles.digest(ctx.volumeId)),
					])
					if (skeleton || digest) {
						outlineData = {
							volumeId: ctx.volumeId,
							...(skeleton ? { skeleton } : {}),
							...(digest ? { digest } : {}),
						}
					}
				}

				const summaryHeader =
					params.id !== undefined
						? page.length > 0
							? `在「${COLLECTION_LABELS[params.collection]}」中找到条目「${params.id}」：`
							: `在「${COLLECTION_LABELS[params.collection]}」中未找到编号为「${params.id}」的条目。`
						: `设定集「${COLLECTION_LABELS[params.collection]}」共 ${collected.length} 条，本次返回 ${page.length} 条${hasMore && nextOffset !== undefined ? `（下一页 offset=${nextOffset}）` : ''}：`

				const itemLines = page.map((item) => {
					const typedEntry =
						item.entry as BibleEntryByCollection[BibleCollectionName]
					const label = entryDisplayLabel(
						item.collection,
						typedEntry,
						entryLabelResolvers(ctx, resolved),
					)
					const summary = entrySummaryText(item.collection, typedEntry)
					const scopeLabel = SCOPE_LABELS[item.provenance]
					return `- [${COLLECTION_LABELS[item.collection]} | ${scopeLabel}] ${label} (${typedEntry.id})${summary ? `：${summary}` : ''}`
				})

				return {
					content: [
						{
							type: 'text',
							text: [summaryHeader, ...itemLines].join('\n'),
						},
					],
					details: {
						ok: true,
						collection: params.collection,
						entries: page,
						total: collected.length,
						returnedCount: page.length,
						hasMore,
						...(nextOffset !== undefined ? { nextOffset } : {}),
						...(outlineData ? { outline: outlineData } : {}),
					},
				}
			} catch (error) {
				const msg = translateBibleError(error, '读取设定集失败，请稍后重试。')
				return errorResult(msg, {
					ok: false,
					collection: params.collection,
					errorMessage: msg,
				})
			}
		},
		present(args, result, context) {
			if (context.status === 'running' && !result) {
				return {
					kind: 'tool_result',
					status: 'running',
					title: '读取设定集',
					summary: sanitizeCardText(
						`正在读取「${COLLECTION_LABELS[args.collection]}」…`,
					),
				}
			}
			const details = result?.details
			if (context.status === 'error' || result?.isError || !details?.ok) {
				return errorCard(
					'读取设定集失败',
					details?.errorMessage ?? '无法读取设定集内容。',
				)
			}
			if (details.collection === 'outline') {
				const hasSkeleton = Boolean(details.outline?.skeleton)
				const hasDigest = Boolean(details.outline?.digest)
				return {
					kind: 'tool_result',
					status: 'success',
					title: '读取分卷大纲',
					summary: sanitizeCardText(
						hasSkeleton || hasDigest
							? `已读取${volumeDisplayLabel(ctx.volumeId)}的大纲信息。`
							: `${volumeDisplayLabel(ctx.volumeId)}暂未建立大纲文件。`,
					),
					fields: [
						{ label: '分卷', value: volumeDisplayLabel(ctx.volumeId) },
						{
							label: '包含内容',
							value:
								[
									hasSkeleton ? '骨架大纲' : undefined,
									hasDigest ? '分卷摘要' : undefined,
								]
									.filter(Boolean)
									.join('、') || '暂无',
						},
					],
				}
			}
			return {
				kind: 'tool_result',
				status: 'success',
				title: `读取${COLLECTION_LABELS[details.collection]}`,
				summary: sanitizeCardText(
					`共 ${details.total ?? 0} 条设定，本次返回 ${details.returnedCount ?? 0} 条。`,
				),
				fields: [
					{
						label: '设定范围',
						value: COLLECTION_LABELS[details.collection],
					},
					{
						label: '返回条目',
						value: `${details.returnedCount ?? 0} / ${details.total ?? 0} 条`,
					},
				],
				badges: details.hasMore ? ['仍有更多条目'] : ['读取完成'],
			}
		},
	})

	const bibleSearchParams = obj({
		query: str({ minLength: 1 }),
		collections: opt(
			arr(
				oneOf([
					'character',
					'location',
					'relation',
					'timeline',
					'foreshadowing',
					'style',
					'glossary',
				]),
			),
		),
		limit: opt(int({ minimum: 1, maximum: MAX_BIBLE_SEARCH_LIMIT })),
	})

	const bibleSearchTool = defineCrewTool<
		typeof bibleSearchParams,
		BibleSearchDetails
	>({
		name: 'bible_search',
		label: '检索设定集与术语表',
		description:
			'跨设定集合与术语表检索角色、地点、关系、时间线、伏笔、画风及双语术语（单次最多返回 30 条）。',
		parameters: bibleSearchParams,
		executionMode: 'parallel',
		replay: 'safe',
		async execute(_toolCallId, params) {
			const limit = clampLimit(
				params.limit,
				DEFAULT_BIBLE_SEARCH_LIMIT,
				MAX_BIBLE_SEARCH_LIMIT,
			)
			try {
				const resolved = await resolveInheritedBible(ctx.project, {
					level: 'work',
					volumeId: ctx.volumeId,
					workId: ctx.workId,
				})
				const targetCollections =
					params.collections && params.collections.length > 0
						? params.collections
						: STANDARD_COLLECTIONS
				const terms = params.query
					.trim()
					.split(/\s+/)
					.filter(Boolean)
					.map((t) => t.toLocaleLowerCase())

				const allHits: BibleSearchHit[] = []
				for (const col of targetCollections) {
					const entries = getCollectionArray(resolved, col)
					for (const item of entries) {
						const haystack = collectSearchText(col, item)
						if (terms.length > 0 && !terms.every((t) => haystack.includes(t))) {
							continue
						}
						allHits.push({
							collection: col,
							id: item.id,
							provenance: resolved.provenance[col][item.id] ?? 'work',
							label: entryDisplayLabel(
								col,
								item,
								entryLabelResolvers(ctx, resolved),
							),
							summary: entrySummaryText(col, item),
							entry:
								col === 'glossary'
									? normalizeGlossaryView(item as GlossaryEntry)
									: item,
						})
					}
				}

				const hits = allHits.slice(0, limit)
				const text =
					hits.length === 0
						? `在设定集与术语表中未找到与「${params.query}」匹配的条目。`
						: [
								`检索「${params.query}」共匹配 ${allHits.length} 条，本次返回 ${hits.length} 条：`,
								...hits.map(
									(hit, idx) =>
										`${idx + 1}. [${COLLECTION_LABELS[hit.collection]} | ${SCOPE_LABELS[hit.provenance]}] ${hit.label} (${hit.id})${hit.summary ? `：${hit.summary}` : ''}`,
								),
							].join('\n')

				return {
					content: [{ type: 'text', text }],
					details: {
						ok: true,
						query: params.query,
						totalMatches: allHits.length,
						hits,
					},
				}
			} catch (error) {
				const msg = translateBibleError(error, '检索设定集失败，请重试。')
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
					title: '检索设定集',
					summary: sanitizeCardText(`正在检索与「${args.query}」相关的设定…`),
				}
			}
			const details = result?.details
			if (context.status === 'error' || result?.isError || !details?.ok) {
				return errorCard(
					'检索设定集失败',
					details?.errorMessage ?? '无法完成设定集检索。',
				)
			}
			return {
				kind: 'tool_result',
				status: 'success',
				title: '检索设定集与术语表',
				summary: sanitizeCardText(
					`关键词「${args.query}」共匹配 ${details.totalMatches ?? 0} 条设定。`,
				),
				fields: [
					{ label: '检索词', value: sanitizeCardText(args.query) },
					{
						label: '命中条目',
						value: `${details.hits?.length ?? 0} / ${details.totalMatches ?? 0} 条`,
					},
				],
			}
		},
	})

	const bibleWriteParams = obj({
		collection: oneOf([
			'character',
			'location',
			'relation',
			'timeline',
			'foreshadowing',
			'style',
			'glossary',
			'outline',
		]),
		entry: map(unknown()),
		targetScope: opt(oneOf(['work', 'volume', 'series'])),
		summary: opt(str()),
	})

	const bibleWriteTool = defineCrewTool<
		typeof bibleWriteParams,
		BibleWriteDetails
	>({
		name: 'bible_write',
		label: '写入或更新设定集',
		description: BIBLE_WRITE_DESCRIPTION,
		parameters: bibleWriteParams,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, params, signal) {
			if (ctx.role !== 'archivist' && ctx.role !== 'producer') {
				const msg =
					'仅资料员（archivist）或制片人（producer）可写入或修改设定集，当前角色无权执行此操作。'
				return errorResult<BibleWriteDetails>(msg, {
					ok: false,
					collection: params.collection,
					errorMessage: msg,
				})
			}

			try {
				if (params.collection === 'outline') {
					const raw = params.entry
					const digestText =
						typeof raw.summary === 'string'
							? raw.summary
							: typeof raw.digestSummary === 'string'
								? raw.digestSummary
								: undefined
					if (
						typeof raw.overview !== 'string' &&
						!Array.isArray(raw.chapters) &&
						digestText === undefined
					) {
						const msg = '分卷大纲未保存：请提供大纲概览、章节大纲或分卷摘要。'
						return errorResult<BibleWriteDetails>(
							`${msg} 参数 entry 使用 ${BIBLE_WRITE_FIELDS.outline}。`,
							{
								ok: false,
								collection: 'outline',
								errorMessage: msg,
							},
						)
					}
					const [previousSkeleton, previousDigest, resolved] =
						await Promise.all([
							ctx.project.readOptional(projectFiles.skeleton(ctx.volumeId)),
							ctx.project.readOptional(projectFiles.digest(ctx.volumeId)),
							resolveInheritedBible(ctx.project, workScope),
						])

					let skeleton = previousSkeleton
					if (typeof raw.overview === 'string' || Array.isArray(raw.chapters)) {
						skeleton = {
							formatVersion,
							volumeId: ctx.volumeId,
							overview:
								typeof raw.overview === 'string'
									? raw.overview
									: (previousSkeleton?.overview ?? ''),
							chapters: Array.isArray(raw.chapters)
								? (raw.chapters as VolumeSkeleton['chapters'])
								: (previousSkeleton?.chapters ?? []),
						}
					}
					const digest: VolumeDigest | undefined =
						digestText === undefined
							? previousDigest
							: { formatVersion, volumeId: ctx.volumeId, summary: digestText }
					const changedSkeleton =
						skeleton && !isDeepStrictEqual(previousSkeleton, skeleton)
							? skeleton
							: undefined
					const changedDigest =
						digest && !isDeepStrictEqual(previousDigest, digest)
							? digest
							: undefined
					const progress = describeBibleWriteProgress(
						resolved,
						isOutlineReady(skeleton, digest),
					)
					if (!changedSkeleton && !changedDigest) {
						const summaryText = `${volumeDisplayLabel(ctx.volumeId)}的大纲已保存且内容完全相同，未重复写入。`
						return {
							content: [
								{
									type: 'text',
									text: `${summaryText}无需再提交相同内容。\n${progress}`,
								},
							],
							details: {
								ok: true,
								changed: false,
								collection: 'outline',
								entryId: ctx.volumeId,
								scopeLevel: 'volume',
								summaryText,
							},
						}
					}

					const summaryText =
						(params.summary !== undefined
							? resolveDisplayText(sanitizeCardText(params.summary))
							: undefined) ??
						`已更新${volumeDisplayLabel(ctx.volumeId)}的大纲设定。`
					const { workRevision, proposal } = await ctx.project.withFileRollback(
						signal,
						async (files) => {
							if (changedSkeleton) {
								await files.write(
									projectFiles.skeleton(ctx.volumeId),
									changedSkeleton,
								)
							}
							if (changedDigest) {
								await files.write(
									projectFiles.digest(ctx.volumeId),
									changedDigest,
								)
							}
							signal?.throwIfAborted()
							return ctx.project.store.runInTransaction(() => {
								const workRevision = ctx.project.store.bumpWorkRevision(
									ctx.workId,
								)
								const { proposal } = recordUndoableProposal(ctx.project, {
									workId: ctx.workId,
									sessionId: ctx.sessionId,
									actionKind: 'bible_write:outline',
									targetKind: 'work',
									targetId: ctx.workId,
									targetRevision: workRevision,
									title: '更新分卷大纲',
									summary: summaryText,
									undoSnapshot: {
										collection: 'outline',
										volumeId: ctx.volumeId,
										previousSkeleton,
										previousDigest,
									},
								})
								return { workRevision, proposal }
							})
						},
					)

					return {
						content: [
							{
								type: 'text',
								text: `已保存分卷大纲，不要重写已保存的内容。\n${progress}`,
							},
						],
						details: {
							ok: true,
							changed: true,
							collection: 'outline',
							entryId: ctx.volumeId,
							scopeLevel: 'volume',
							workRevision,
							proposalId: proposal.proposalId,
							summaryText,
						},
					}
				}

				const collection = params.collection
				const rawEntry = params.entry
				const entryId = rawEntry.id
				if (typeof entryId !== 'string' || !ENTITY_ID_RE.test(entryId)) {
					const msg =
						'设定条目未保存：缺少有效编号，请使用小写字母、数字、下划线或连字符命名。'
					return errorResult<BibleWriteDetails>(`${msg} 请设置 entry.id。`, {
						ok: false,
						collection,
						errorMessage: msg,
					})
				}

				const [resolved, skeleton, digest] = await Promise.all([
					resolveInheritedBible(ctx.project, workScope),
					ctx.project.readOptional(projectFiles.skeleton(ctx.volumeId)),
					ctx.project.readOptional(projectFiles.digest(ctx.volumeId)),
				])
				const existing = getCollectionArray(resolved, collection).find(
					(item) => item.id === entryId,
				)
				const normalizedEntry = normalizeBibleEntryPayload(
					collection,
					rawEntry,
					existing,
				)
				const targetScope = buildScope(ctx, params.targetScope)
				signal?.throwIfAborted()
				const result = await applyManualBibleEdit(ctx.project, {
					collection,
					target: { volumeId: ctx.volumeId, workId: ctx.workId },
					entry: normalizedEntry,
					targetScope,
					actor: ctx.role,
					sessionId: ctx.sessionId,
					signal,
					skipUnchanged: true,
				} as Parameters<typeof applyManualBibleEdit>[1])

				const label = entryDisplayLabel(
					collection,
					result.entry,
					entryLabelResolvers(ctx, resolved),
				)
				const summaryText = result.changed
					? ((params.summary !== undefined
							? resolveDisplayText(sanitizeCardText(params.summary))
							: undefined) ??
						`已在${SCOPE_LABELS[result.scope.level]}写入${COLLECTION_LABELS[collection]}条目「${label}」${result.staleAssetIds.length > 0 ? `，已标记 ${result.staleAssetIds.length} 项关联美术资产待刷新` : ''}。`)
					: `「${label}」已保存且内容完全相同，未重复写入。`
				const progress = describeBibleWriteProgress(
					resolved,
					isOutlineReady(skeleton, digest),
					existing ? undefined : collection,
				)
				if (!result.changed) {
					return {
						content: [
							{
								type: 'text',
								text: `已保存的${COLLECTION_LABELS[collection]}条目（${entryId}）内容完全相同，未重复写入；无需再提交。\n${progress}`,
							},
						],
						details: {
							ok: true,
							changed: false,
							collection,
							entryId: result.entry.id,
							scopeLevel: result.scope.level,
							workRevision: result.workRevision,
							staleAssetIds: [],
							summaryText,
						},
					}
				}
				signal?.throwIfAborted()
				const { proposal } = recordUndoableProposal(ctx.project, {
					workId: ctx.workId,
					sessionId: ctx.sessionId,
					actionKind: `bible_write:${collection}`,
					targetKind: 'bible',
					targetId: `${collection}:${result.entry.id}`,
					targetRevision: result.workRevision,
					title: `更新${COLLECTION_LABELS[collection]}设定`,
					summary: summaryText,
					undoSnapshot: {
						collection,
						scope: result.scope,
						entryId: result.entry.id,
						previousEntry: result.previousEntry,
					},
				})

				return {
					content: [
						{
							type: 'text',
							text: `已保存${COLLECTION_LABELS[collection]}条目「${label}」（${entryId}），无需再次提交。\n${progress}`,
						},
					],
					details: {
						ok: true,
						changed: true,
						collection,
						entryId: result.entry.id,
						scopeLevel: result.scope.level,
						workRevision: result.workRevision,
						staleAssetIds: result.staleAssetIds,
						proposalId: proposal.proposalId,
						summaryText,
					},
				}
			} catch (error) {
				const msg = translateBibleError(
					error,
					'写入设定集条目失败，请检查字段格式后重试。',
				)
				const validation =
					error instanceof BibleEntryValidationError ? error : undefined
				return errorResult<BibleWriteDetails>(
					validation
						? `${describeBibleValidation(validation, true)} ${params.collection} 的 entry 使用 ${BIBLE_WRITE_FIELDS[params.collection]}。`
						: msg,
					{
						ok: false,
						collection: params.collection,
						errorMessage: validation
							? describeBibleValidation(validation, false)
							: msg,
					},
				)
			}
		},
		present(args, result, context) {
			if (context.status === 'running' && !result) {
				return {
					kind: 'proposal',
					status: 'running',
					title: `写入${COLLECTION_LABELS[args.collection]}`,
					summary: '正在校验设定条目并写入工程…',
				}
			}
			const details = result?.details
			if (context.status === 'error' || result?.isError || !details?.ok) {
				return errorCard(
					'写入设定集失败',
					details?.errorMessage ?? '无法写入设定条目，请核对字段后重试。',
				)
			}
			const staleCount = details.staleAssetIds?.length ?? 0
			return {
				cardId: details.proposalId,
				kind: 'proposal',
				status: staleCount > 0 ? 'warning' : 'success',
				title: `${details.changed === false ? '未改动' : '已更新'}${COLLECTION_LABELS[details.collection]}`,
				summary: sanitizeCardText(details.summaryText ?? '设定条目已保存。'),
				fields: [
					{ label: '设定类别', value: COLLECTION_LABELS[details.collection] },
					...(details.scopeLevel
						? [{ label: '写入层级', value: SCOPE_LABELS[details.scopeLevel] }]
						: []),
					...(staleCount > 0
						? [{ label: '受影响美术资产', value: `${staleCount} 项已标记过期` }]
						: []),
				],
				...(staleCount > 0 ? { badges: ['关联资产待重绘'] } : {}),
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

	const bibleResolveConflictParams = obj({
		collection: oneOf([
			'character',
			'location',
			'relation',
			'timeline',
			'foreshadowing',
			'style',
			'glossary',
		]),
		entryId: str({ minLength: 1 }),
		resolution: oneOf(['keep_existing', 'adopt_incoming', 'merge']),
		mergedEntry: opt(map(unknown())),
		incomingEntry: opt(map(unknown())),
		targetScope: opt(oneOf(['work', 'volume', 'series'])),
		reason: str({ minLength: 1 }),
	})

	const bibleResolveConflictTool = defineCrewTool<
		typeof bibleResolveConflictParams,
		BibleResolveConflictDetails
	>({
		name: 'bible_resolve_conflict',
		label: '裁决设定冲突',
		description:
			'解决继承设定或新旧设定之间的冲突（保留既有、采纳新条目或合并条目，仅资料员或制片人可用，记录可撤销提案）。',
		parameters: bibleResolveConflictParams,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, params, signal) {
			if (ctx.role !== 'archivist' && ctx.role !== 'producer') {
				const msg =
					'仅资料员（archivist）或制片人（producer）可裁决设定冲突，当前角色无权执行此操作。'
				return errorResult(msg, {
					ok: false,
					collection: params.collection,
					entryId: params.entryId,
					resolution: params.resolution,
					errorMessage: msg,
				})
			}

			try {
				const resolved = await resolveInheritedBible(ctx.project, {
					level: 'work',
					volumeId: ctx.volumeId,
					workId: ctx.workId,
				})
				const existing = getCollectionArray(resolved, params.collection).find(
					(item) => item.id === params.entryId,
				)

				if (params.resolution === 'keep_existing' && !existing) {
					const msg = `在「${COLLECTION_LABELS[params.collection]}」中找不到指定的既有条目，无法保留。`
					return errorResult(msg, {
						ok: false,
						collection: params.collection,
						entryId: params.entryId,
						resolution: params.resolution,
						errorMessage: msg,
					})
				}

				const targetScope = buildScope(ctx, params.targetScope)
				let entryToWrite: BibleEntryByCollection[BibleCollectionName]

				if (params.resolution === 'keep_existing') {
					const cleaned = { ...(existing as Record<string, unknown>) }
					cleaned.conflict = undefined
					cleaned.status = 'confirmed'
					entryToWrite = normalizeBibleEntryPayload(
						params.collection,
						cleaned,
						existing,
					)
				} else if (params.resolution === 'adopt_incoming') {
					const incoming = params.incomingEntry ?? params.mergedEntry
					if (!isPlainRecord(incoming)) {
						const msg = '采纳新条目时必须提供新条目或合并条目数据。'
						return errorResult(msg, {
							ok: false,
							collection: params.collection,
							entryId: params.entryId,
							resolution: params.resolution,
							errorMessage: msg,
						})
					}
					const payload: Record<string, unknown> = {
						...incoming,
						id: params.entryId,
						status: 'confirmed',
					}
					payload.conflict = undefined
					entryToWrite = normalizeBibleEntryPayload(params.collection, payload)
				} else {
					const patch = params.mergedEntry ?? params.incomingEntry
					if (!isPlainRecord(patch)) {
						const msg = '合并解决冲突时必须提供合并条目（或新条目）字段。'
						return errorResult(msg, {
							ok: false,
							collection: params.collection,
							entryId: params.entryId,
							resolution: params.resolution,
							errorMessage: msg,
						})
					}
					const payload: Record<string, unknown> = {
						...(existing ?? {}),
						...patch,
						id: params.entryId,
						status: 'confirmed',
					}
					payload.conflict = undefined
					entryToWrite = normalizeBibleEntryPayload(
						params.collection,
						payload,
						existing,
					)
				}

				signal?.throwIfAborted()
				const editResult = await applyManualBibleEdit(ctx.project, {
					collection: params.collection,
					target: { volumeId: ctx.volumeId, workId: ctx.workId },
					entry: entryToWrite,
					targetScope,
					actor: ctx.role,
					sessionId: ctx.sessionId,
					signal,
				} as Parameters<typeof applyManualBibleEdit>[1])

				signal?.throwIfAborted()
				const resolutionLabel =
					params.resolution === 'keep_existing'
						? '保留既有条目'
						: params.resolution === 'adopt_incoming'
							? '采纳新条目'
							: '合并条目'
				const summaryText = `已通过「${resolutionLabel}」裁决${COLLECTION_LABELS[params.collection]}条目「${entryDisplayLabel(params.collection, entryToWrite, entryLabelResolvers(ctx, resolved))}」的冲突（原因：${resolveDisplayText(sanitizeCardText(params.reason))}）。`

				const { proposal } = recordUndoableProposal(ctx.project, {
					workId: ctx.workId,
					sessionId: ctx.sessionId,
					actionKind: `bible_resolve_conflict:${params.resolution}`,
					targetKind: 'bible',
					targetId: `${params.collection}:${params.entryId}`,
					targetRevision: editResult.workRevision,
					title: '裁决设定冲突',
					summary: summaryText,
					undoSnapshot: {
						collection: params.collection,
						scope: editResult.scope,
						entryId: params.entryId,
						previousEntry: editResult.previousEntry,
						reason: params.reason,
					},
				})

				return {
					content: [{ type: 'text', text: summaryText }],
					details: {
						ok: true,
						collection: params.collection,
						entryId: params.entryId,
						resolution: params.resolution,
						workRevision: editResult.workRevision,
						staleAssetIds: editResult.staleAssetIds,
						proposalId: proposal.proposalId,
						summaryText,
					},
				}
			} catch (error) {
				const msg = translateBibleError(
					error,
					'裁决设定冲突失败，请检查条目字段。',
				)
				return errorResult(msg, {
					ok: false,
					collection: params.collection,
					entryId: params.entryId,
					resolution: params.resolution,
					errorMessage: msg,
				})
			}
		},
		present(args, result, context) {
			if (context.status === 'running' && !result) {
				return {
					kind: 'proposal',
					status: 'running',
					title: '裁决设定冲突',
					summary: sanitizeCardText('正在处理该条目的冲突裁决…'),
				}
			}
			const details = result?.details
			if (context.status === 'error' || result?.isError || !details?.ok) {
				return errorCard(
					'设定冲突裁决失败',
					details?.errorMessage ?? '无法完成设定冲突裁决。',
				)
			}
			const resolutionLabel =
				details.resolution === 'keep_existing'
					? '保留既有'
					: details.resolution === 'adopt_incoming'
						? '采纳新条目'
						: '合并条目'
			return {
				cardId: details.proposalId,
				kind: 'proposal',
				status: 'success',
				title: '已完成设定冲突裁决',
				summary: sanitizeCardText(
					details.summaryText ?? '设定冲突已裁决并保存。',
				),
				fields: [
					{ label: '设定类别', value: COLLECTION_LABELS[details.collection] },
					{ label: '裁决方式', value: resolutionLabel },
					{ label: '裁决依据', value: sanitizeCardText(args.reason) },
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
		bibleReadTool,
		bibleSearchTool,
		bibleWriteTool,
		bibleResolveConflictTool,
	]
}
