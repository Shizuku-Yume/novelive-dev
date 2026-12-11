import { randomUUID } from 'node:crypto'
import {
	arr,
	bool,
	int,
	map,
	num,
	obj,
	oneOf,
	opt,
	type Static,
	str,
} from '@earendil-works/pi-schema'
import type { Character, ProjectScope, Style } from '@novelive/format/model'
import {
	formatScript,
	type Scene,
	type ScriptLine,
	type StageAction,
} from '@novelive/format/script'
import sharp from 'sharp'
import {
	type CrewTool,
	classifyRuntimeError,
	defineCrewTool,
	isContentPolicyMessage,
	persistUiCard,
	sanitizeCardText,
	type UiCard,
	type UiCardField,
} from '../../agent-runtime'
import {
	listAssetVersionHistory,
	registerPainterCandidate,
	resolveInheritedAssetRegistry,
	upsertWorkAssetRegistryEntry,
} from '../../domain/assets'
import { resolveInheritedBible } from '../../domain/bible'
import {
	ASSET_KINDS,
	ASSET_STATUSES,
	type AssetKind,
	type AssetRecord,
	type AssetStatus,
	type AssetVersionRecord,
	type AssetVersionStatus,
	type CrewRole,
	type DomainProject,
	DomainProjectError,
	isFsError,
	type ProposalRecord,
} from '../../domain/project'
import {
	DomainScriptError,
	readSceneScript,
	saveSceneScript,
} from '../../domain/script'
import { findOrCreateProducerSession, roleDisplayName } from './crew-sync'

export interface ArtPaintReference {
	path: string
	role: 'style' | 'base' | 'identity' | 'location'
	label: string
	bytes?: Buffer
}

export interface ArtPromptInput {
	kind:
		| 'character'
		| 'expression'
		| 'location'
		| 'variant'
		| 'cg'
		| 'main-visual'
	description: string
	style: string
	slots: {
		subject: string
		pose: string
		camera?: string
		lighting?: string
		mood: string
		expressionCue?: string
	}
	references: readonly ArtPaintReference[]
	characters?: readonly Character[]
	characterDescriptionFallback?: string
	keep?: readonly string[]
	retryNote?: string
	firstReference?: number
}

export interface ArtTechnicalCheckResult {
	ok: boolean
	png?: Buffer
	width?: number
	height?: number
	issue?: string
	unsupported?: boolean
	crownRestored?: boolean
}

export interface VisualAuditScores {
	identity: number
	anchors: number
	description: number
	style: number
	artifacts: number
}

export interface StyleAuditItems {
	lineWeight: { pass: boolean; reason: string }
	skin: { pass: boolean; reason: string }
	shadowDepth: { pass: boolean; reason: string }
	fragmentTexture: { pass: boolean; reason: string }
}

export interface ArtImageRenderRequest {
	prompt: string
	references: readonly {
		path: string
		role: ArtPaintReference['role']
		label: string
		bytes: Buffer
	}[]
	width: number
	height: number
	transparent: boolean
	quality?: 'standard' | 'hd'
	signal?: AbortSignal
}

export interface ArtImageRenderResult {
	bytes: Buffer
	mimeType?: string
	refusal?: boolean
	refusalReason?: string
}

export interface ArtImageEngine {
	renderImage(req: ArtImageRenderRequest): Promise<ArtImageRenderResult>
	upscaleImage?(input: {
		bytes: Buffer
		targetWidth: number
		targetHeight: number
		transparent: boolean
		signal?: AbortSignal
	}): Promise<Buffer>
	postprocessEnabled?: boolean
}

export interface ArtToolsContext {
	project: DomainProject
	workId: string
	volumeId: string
	role: CrewRole
	sessionId: string
	imageEngine?: ArtImageEngine
	maxStyleReferences?: number
	targetDimensions?: {
		portrait?: { width: number; height: number }
		landscape?: { width: number; height: number }
	}
	customMarks?: Iterable<string>
}

export const ART_FINISH_SENTENCE =
	'Finish this as a final, fully cleaned-up illustration: inked line art with no sketch lines, stray hairs or broken strokes. Put fine detail only on the face, eyes, hair ornaments and the main object of the scene; keep clothing folds, background and secondary areas simpler, with fewer lines. Every outline is one clean stroke, not several sketchy ones; hair strands end in clean tapered points; lines never break or wobble. Suppress micro-texture and micro-contrast: no scale-like or layered fragment patterns on clothing, hair or large surfaces, except that the hair highlights, eyes, gradients, brushwork and stroke texture of Image 1 stay exactly as in Image 1.'

export const ART_SPRITE_MARGINS =
	'Leave clear empty space above the head and on both sides of the character: the top of the head, every loose hair strand, ahoge, ponytail, twin tail and hair ornament, the shoulders, elbows and hands stay inside the canvas and never touch the top, left or right edge.'

export const ART_SPRITE_LIGHTING =
	'Light the character with even, neutral light from the front, with no strong directional shadows or colored cast, so the sprite sits naturally on any background.'

const KIND_DESCRIPTIONS: Record<ArtPromptInput['kind'], string> = {
	character: 'Draw a costume base sprite.',
	expression: '',
	location: 'Draw a location base background.',
	cg: 'Draw a full scene illustration.',
	variant: 'Edit only the specified conditions in the base background.',
	'main-visual':
		'Draw a landscape main visual that establishes the work’s art style.',
}

const DEFAULT_PORTRAIT_DIMENSIONS = { width: 1024, height: 1536 } as const
const DEFAULT_LANDSCAPE_DIMENSIONS = { width: 1920, height: 1080 } as const
const MAX_EDGE_CONTACT_RATIO = 0.012
const MIN_TRANSPARENT_RATIO = 0.005

const THREE_SEGMENT_ID_RE = /^[a-z0-9][a-z0-9_-]*(?:\/[a-z0-9][a-z0-9_-]*){2}$/
const TWO_SEGMENT_ID_RE = /^[a-z0-9][a-z0-9_-]*\/[a-z0-9][a-z0-9_-]*$/
const CG_ID_RE = /^cg-[a-z0-9][a-z0-9_-]*$/

const EXPLICIT_NEGATIVE_HEADER_RE =
	/(?:^|\n|\s)(?:negative\s*prompt\s*:|负面提示词\s*[:：]|反向提示词\s*[:：]|--no\s+)/i

const NEGATIVE_CLAUSE_RE =
	/(?:不要|避免|禁止|切勿|不能|不得|严禁|不可)[^。；，,.!！?\n]*/g

const ENGLISH_NEGATIVE_CLAUSE_RE =
	/\b(?:no|without|avoid|never|do not|don't)\s+[^.;,\n]*/gi

const ASSET_KIND_LABELS: Record<AssetKind, string> = {
	character: '角色立绘基准',
	expression: '角色表情差分',
	location: '场景背景基准',
	variant: '场景时段/状态差分',
	cg: '事件 CG',
	style: '画风参考',
	illustration: '原作插图',
}

const ASSET_STATUS_LABELS: Record<AssetStatus, string> = {
	drawn: '已采用可用',
	pending: '待绘制',
	placeholder: '占位图',
	stale: '已过期需重绘',
	needs_attention: '需要处理',
}

const ASSET_VERSION_STATUS_LABELS: Record<AssetVersionStatus, string> = {
	candidate: '候选',
	adopted: '已采用',
	rejected: '已弃用',
}

const SCOPE_LEVEL_LABELS: Record<ProjectScope['level'], string> = {
	series: '系列',
	volume: '本卷',
	work: '本作品',
}

// 常见 slug 词的中文对照：资产键逐段翻译时使用；查不到词的段交给
// 位置通用的中文占位词，避免把 `main_visual` 这类机器键原样搬上卡片。
const CARD_SLUG_WORD_LABELS: Record<string, string> = {
	calm: '平静',
	neutral: '常态',
	happy: '开心',
	smile: '微笑',
	sad: '难过',
	worried: '担忧',
	angry: '生气',
	surprised: '惊讶',
	shy: '害羞',
	serious: '严肃',
	thinking: '思考',
	tired: '疲惫',
	fear: '害怕',
	cry: '哭泣',
	blush: '脸红',
	dusk: '黄昏',
	day: '白天',
	night: '夜晚',
	dawn: '清晨',
	evening: '傍晚',
	morning: '早晨',
	rain: '雨天',
	snow: '雪天',
	interior: '室内',
	exterior: '室外',
	base: '基础',
	default: '默认',
	casual: '日常',
	formal: '正装',
	dress: '礼服',
	uniform: '制服',
	tracksuit: '运动服',
	coat: '外套',
	armor: '铠甲',
	robe: '长袍',
	cloak: '斗篷',
}

function cardSlugLabel(id: string): string | undefined {
	const direct = CARD_SLUG_WORD_LABELS[id]
	if (direct) {
		return direct
	}
	const words = id.split(/[-_]+/).filter(Boolean)
	if (words.length > 1 && words.every((word) => CARD_SLUG_WORD_LABELS[word])) {
		return words.map((word) => CARD_SLUG_WORD_LABELS[word]).join('·')
	}
	return undefined
}

/** 设定集里查到的中文名/描述，用于把资产键翻译成卡片展示标签。 */
export interface AssetCardLabelNames {
	characters?: Readonly<Record<string, string>>
	costumes?: Readonly<Record<string, string>>
	expressions?: Readonly<Record<string, string>>
	locations?: Readonly<Record<string, string>>
	variants?: Readonly<Record<string, string>>
}

/**
 * 资产键（`main_visual`、`ada/uniform/neutral`、`school-rooftop/day`、
 * `cg-…`）→ 卡片展示标签。优先设定集名字与造型／表情／变体描述，
 * 然后 slug 词表，最后按位置的通用中文占位词；任何情况下都不把
 * 英文 slug 或 `a/b/c` 原键渲染进卡片标题／摘要／字段。
 */
export function assetCardLabel(
	assetId: string,
	names?: AssetCardLabelNames,
): string {
	const trimmed = assetId.trim()
	if (!trimmed) {
		return '美术资产'
	}
	if (
		trimmed === 'main_visual' ||
		trimmed === 'main-visual' ||
		trimmed === 'style'
	) {
		return '主视觉'
	}
	if (trimmed.startsWith('cg-')) {
		return cardSlugLabel(trimmed.slice(3)) ?? '插画'
	}
	const parts = trimmed.split('/').filter(Boolean)
	if (parts.length === 0) {
		return '美术资产'
	}
	const [first, second, third] = parts
	const headIsCharacter = names?.characters?.[first] !== undefined
	const looksLikeLocation =
		names?.locations !== undefined &&
		Object.keys(names.locations).length > 0 &&
		!headIsCharacter
	const head =
		names?.characters?.[first] ??
		names?.locations?.[first] ??
		cardSlugLabel(first) ??
		(parts.length === 3
			? '角色'
			: parts.length === 2 || looksLikeLocation
				? '场景'
				: '造型')
	const labels = [head]
	if (second) {
		labels.push(
			names?.costumes?.[`${first}/${second}`] ??
				names?.variants?.[`${first}/${second}`] ??
				cardSlugLabel(second) ??
				(headIsCharacter ? '造型' : '场景'),
		)
	}
	if (third) {
		labels.push(
			names?.expressions?.[`${first}/${third}`] ??
				cardSlugLabel(third) ??
				'表情',
		)
	}
	return labels.filter(Boolean).join(' · ')
}

/** 从继承设定集构建资产标签查找表（人物/场景名与造型/表情/变体描述）。 */
function assetCardLabelNamesFromBible(bible: {
	character: readonly {
		id: string
		name?: string
		costumes?: readonly { id: string; description?: string }[]
		expressions?: readonly { id: string; description?: string }[]
	}[]
	location: readonly {
		id: string
		name?: string
		variants?: readonly { id: string; description?: string }[]
	}[]
}): AssetCardLabelNames {
	const characters: Record<string, string> = {}
	const costumes: Record<string, string> = {}
	const expressions: Record<string, string> = {}
	const locations: Record<string, string> = {}
	const variants: Record<string, string> = {}
	for (const character of bible.character) {
		if (character.name) {
			characters[character.id] = character.name
		}
		for (const costume of character.costumes ?? []) {
			if (costume.description) {
				costumes[`${character.id}/${costume.id}`] = costume.description
			}
		}
		for (const expression of character.expressions ?? []) {
			if (expression.description) {
				expressions[`${character.id}/${expression.id}`] = expression.description
			}
		}
	}
	for (const location of bible.location) {
		if (location.name) {
			locations[location.id] = location.name
		}
		for (const variant of location.variants ?? []) {
			if (variant.description) {
				variants[`${location.id}/${variant.id}`] = variant.description
			}
		}
	}
	return { characters, costumes, expressions, locations, variants }
}

/**
 * 版本号 → 卡片展示标签（`第 N 版`）：按资产版本时间线求位次，
 * 原始 UUID 只留在机器 payload 里，不上卡片。
 */
function versionCardLabel(
	project: DomainProject,
	workId: string,
	assetId: string,
	versionId: string | undefined,
): string {
	if (!versionId) {
		return '已生成'
	}
	const history = project.store.listAssetVersions(workId, assetId)
	const index = history.findIndex((item) => item.versionId === versionId)
	if (index === -1) {
		return '已生成'
	}
	const status = history[index]
	const statusLabel = status ? ASSET_VERSION_STATUS_LABELS[status.status] : ''
	return statusLabel
		? `第 ${index + 1} 版（${statusLabel}）`
		: `第 ${index + 1} 版`
}

const CHECK_LABELS = {
	identity: '角色辨识度',
	anchors: '外观锚点一致',
	description: '画面描述契合',
	style: '画风细项一致',
	artifacts: '无崩坏瑕疵',
} as const

function artError<T>(message: string, details: T) {
	return {
		content: [{ type: 'text' as const, text: message }],
		details,
		isError: true,
	}
}

const RAW_ERROR_CODE_RE =
	/\b(?:ENOENT|EACCES|EPERM|EISDIR|EEXIST|ECONN\w+|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EPIPE|EHOSTUNREACH|ENETUNREACH|UND_ERR_\w+|E_[A-Z0-9_]+|W_[A-Z0-9_]+|SQLITE_\w+|TypeError|ReferenceError|SyntaxError|RangeError)\b/

function translateArtError(error: unknown, fallback: string): string {
	if (isFsError(error, 'ENOENT')) {
		return '未找到对应的资产或场景文件，请确认编号与工程目录是否正确。'
	}
	if (isFsError(error, 'EACCES') || isFsError(error, 'EPERM')) {
		return '当前没有读写资产文件的权限，请检查工程目录权限。'
	}
	if (error instanceof DomainScriptError) {
		switch (error.code) {
			case 'invalid_script':
				return '写入舞台指令后剧本语法校验未通过，请检查指令参数与锚点行号。'
			case 'revision_mismatch':
				return '章节剧本版本已发生变更，请先重新读取最新剧本后再试。'
			case 'chapter_not_found':
			case 'scene_not_found':
				return '找不到指定的章节或场景脚本文件，请核对编号。'
		}
	}
	if (error instanceof DomainProjectError) {
		switch (error.code) {
			case 'not_found':
				return '找不到指定的资产或工程记录，请核对编号后重试。'
			case 'invalid_document':
				return '资产或工程文档格式不符合规范，无法完成处理。'
			case 'path_escape':
				return '目标路径超出工程根目录，操作已被安全拦截。'
			default:
				return fallback
		}
	}
	const classified = classifyRuntimeError(error)
	if (classified.code !== 'unknown') {
		return classified.message
	}
	const raw =
		typeof error === 'string'
			? error.trim()
			: error instanceof Error
				? error.message.trim()
				: ''
	if (
		raw.length > 0 &&
		!RAW_ERROR_CODE_RE.test(raw) &&
		!/^\s+at\s+\S+/m.test(raw) &&
		!/\bat\s+\S+\s*\(/.test(raw) &&
		!raw.startsWith('{') &&
		!raw.startsWith('[')
	) {
		return sanitizeCardText(raw)
	}
	return fallback
}

function resolveLocationBaseAssetId(
	project: DomainProject,
	workId: string,
	locationPrefix: string,
): string {
	const prefix = `${locationPrefix}/`
	const locationAssets = project.store
		.listAssets(workId, { kind: 'location' })
		.filter((asset) => asset.assetId.startsWith(prefix))
	const dayId = `${locationPrefix}/day`
	if (locationAssets.some((asset) => asset.assetId === dayId)) {
		return dayId
	}
	const defaultId = `${locationPrefix}/default`
	if (locationAssets.some((asset) => asset.assetId === defaultId)) {
		return defaultId
	}
	return locationAssets[0]?.assetId ?? dayId
}

function stripNegativePhrasing(text: string): string {
	return text
		.replace(NEGATIVE_CLAUSE_RE, '')
		.replace(ENGLISH_NEGATIVE_CLAUSE_RE, '')
		.replace(/\s{2,}/g, ' ')
		.trim()
}

export function buildAppearanceLock(character: Character): string {
	const { appearance } = character
	const anchorList = (appearance?.anchorFeatures ?? [])
		.map((feature) => feature.trim())
		.filter(Boolean)
	const anchors = anchorList.join('；')
	const legacyDescription = [anchorList.join('; '), anchorList.join(' ; ')]
	const description = appearance?.description?.trim() || ''
	const legacy = description !== '' && legacyDescription.includes(description)
	const base = legacy
		? ''
		: description || (appearance ? '' : character.identity?.trim() || '')
	return [base, anchors].filter(Boolean).join(' ')
}

export function buildColorLock(character: Character): string {
	const color = character.appearance?.keyColors
	if (!color) {
		return ''
	}
	return [color.hair, color.eyes, color.clothing].filter(Boolean).join(', ')
}

export function compileArtPrompt(input: ArtPromptInput): string {
	const firstReference = input.firstReference ?? 1
	const characters = input.characters ?? []
	const keep = input.keep ?? []
	const spriteLight = input.kind === 'character' || input.kind === 'expression'
	const slotParts = [
		stripNegativePhrasing(input.slots.subject),
		stripNegativePhrasing(input.slots.pose),
		...(!spriteLight && input.slots.camera
			? [stripNegativePhrasing(input.slots.camera)]
			: []),
		...(!spriteLight && input.slots.lighting
			? [stripNegativePhrasing(input.slots.lighting)]
			: []),
		stripNegativePhrasing(input.slots.mood),
	].filter(Boolean)
	const content = slotParts.join(' ')
	const feedback = input.retryNote?.trim() ?? ''

	if (input.kind === 'expression') {
		const cue =
			stripNegativePhrasing(input.slots.expressionCue ?? '') ||
			input.description
		const preservation = [input.characterDescriptionFallback, ...keep]
			.filter(Boolean)
			.join('；')
		return [
			`Edit only the brows, eyes and mouth of Image ${firstReference}. Expression cue: ${cue}`,
			content,
			ART_SPRITE_LIGHTING,
			feedback,
			`Use the base as the exact canvas, including the transparent background. Keep the pose, hair, silhouette, position and scale pixel-aligned outside the face. Preserve the base colors, shading and linework; do not restyle it.${preservation ? ` Preserve: ${preservation}.` : ''}`,
		]
			.filter(Boolean)
			.join(' ')
	}

	const styleIndices = input.references.flatMap(({ role }, index) =>
		role === 'style' ? [index + firstReference] : [],
	)
	const numbered =
		styleIndices.length === 1
			? `Image ${styleIndices[0]}`
			: `Images ${styleIndices[0]}–${styleIndices.at(-1)}`
	const subjectRule =
		input.kind === 'character' &&
		input.references.some(({ role }) => role === 'identity')
			? 'Use the character description and identity reference for the subject, never the style reference. Compose a pose from the brief, not the style reference’s pose or silhouette.'
			: `Do not copy the people in ${styleIndices.length === 1 ? 'it' : 'them'}: face, hairstyle, hair and eye color, outfit and accessories come only from the description below.`
	const declaration = styleIndices.length
		? `${numbered} ${styleIndices.length === 1 ? 'is a style reference' : 'are style references'} only. Match how ${styleIndices.length === 1 ? 'it is' : 'they are'} drawn: line quality, coloring and shading method, brushwork, level of detail, lighting and overall color treatment, including whether ${styleIndices.length === 1 ? 'it is' : 'they are'} in color or monochrome. ${subjectRule}`
		: ''
	const otherRefs = input.references.flatMap(({ role, label }, index) =>
		role === 'style'
			? []
			: [`Image ${index + firstReference} is the ${label}.`],
	)
	const appearance = characters.flatMap((character) => {
		const locked = buildAppearanceLock(character)
		return locked ? [`${character.name}: ${locked}`] : []
	})
	const colors =
		input.kind === 'character' || input.kind === 'cg'
			? characters.flatMap((character) => {
					const locked = buildColorLock(character)
					return locked
						? [
								`${character.name}: ${locked}. These colors come from the description, not from the style references; in a monochrome style, show them as tones.`,
							]
						: []
				})
			: []
	const framing =
		input.kind === 'character'
			? `Center the character from the top of the head to above the knees, with the legs cut by the bottom edge above the knees. ${ART_SPRITE_MARGINS} Use a transparent background without a floor or shadow. Match semitransparent edges to adjacent clothing or skin.`
			: input.kind === 'variant'
				? `Keep everything else aligned to Image ${firstReference}: ${keep.join('；')}.`
				: `Keep the subject in the central 4:3 safe area of the 16:9 canvas; extend only the surroundings to the left and right.${input.kind === 'location' ? ' Show an empty scene without people.' : ''}`
	const suffix = styleIndices.length
		? ART_FINISH_SENTENCE.replaceAll('Image 1', numbered)
		: ART_FINISH_SENTENCE.replace(' of Image 1', '').replace(
				' exactly as in Image 1',
				' consistent with the described style',
			)

	return [
		[
			declaration,
			...otherRefs,
			input.style,
			KIND_DESCRIPTIONS[input.kind],
			content,
			...(input.kind === 'character' ? [ART_SPRITE_LIGHTING] : []),
			feedback,
			input.characterDescriptionFallback,
			...appearance,
			framing,
		]
			.filter(Boolean)
			.join(' '),
		colors.join(' '),
		suffix,
	]
		.filter(Boolean)
		.join('\n')
}

interface RasterPixels {
	width: number
	height: number
	data: Buffer
}

async function readRgbaPixels(input: Buffer): Promise<RasterPixels> {
	const { data, info } = await sharp(input)
		.toColourspace('srgb')
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true })
	return { data, width: info.width, height: info.height }
}

async function hasEnoughTransparency(bytes: Buffer): Promise<boolean> {
	const image = sharp(bytes)
	const meta = await image.metadata()
	if (!meta.hasAlpha) {
		return false
	}
	const { data, info } = await image.raw().toBuffer({ resolveWithObject: true })
	let transparent = 0
	for (let i = info.channels - 1; i < data.length; i += info.channels) {
		if (data[i] === 0) {
			transparent++
		}
	}
	return transparent / (info.width * info.height) >= MIN_TRANSPARENT_RATIO
}

function measureOpaqueBounds({ data, width, height }: RasterPixels) {
	let left = width
	let right = -1
	let top = height
	let bottom = -1
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			if (data[(y * width + x) * 4 + 3] < 128) {
				continue
			}
			left = Math.min(left, x)
			right = Math.max(right, x)
			top = Math.min(top, y)
			bottom = y
		}
	}
	return { left, right, top, bottom }
}

function edgeContactCount(
	{ data, width, height }: RasterPixels,
	edge: 'top' | 'left' | 'right',
): number {
	let count = 0
	if (edge === 'top') {
		for (let x = 0; x < width; x++) {
			if (data[x * 4 + 3] >= 128) {
				count++
			}
		}
		return count
	}
	const x = edge === 'left' ? 0 : width - 1
	for (let y = 0; y < height; y++) {
		if (data[(y * width + x) * 4 + 3] >= 128) {
			count++
		}
	}
	return count
}

function crownConnects(
	raster: RasterPixels,
	base: RasterPixels,
	rows: number,
): boolean {
	const { width } = base
	const visited = new Uint8Array(rows * width)
	const connected: number[] = []
	const visit = (x: number, y: number) => {
		if (x < 0 || x >= width || y < 0 || y >= rows) {
			return
		}
		const pixel = y * width + x
		if (visited[pixel] || !base.data[pixel * 4 + 3]) {
			return
		}
		visited[pixel] = 1
		connected.push(pixel)
	}
	for (let x = 0; x < width; x++) {
		if (!raster.data[(rows * width + x) * 4 + 3]) {
			continue
		}
		for (let dx = -1; dx <= 1; dx++) {
			visit(x + dx, rows - 1)
		}
	}
	for (let i = 0; i < connected.length; i++) {
		const x = connected[i] % width
		const y = Math.floor(connected[i] / width)
		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				visit(x + dx, y + dy)
			}
		}
	}
	return visited.every((seen, pixel) => seen || !base.data[pixel * 4 + 3])
}

function restoreExpressionCrown(
	raster: RasterPixels,
	base: RasterPixels,
): boolean {
	const { width, height } = raster
	const rows = Math.ceil(height * 0.005)
	const reference = measureOpaqueBounds({ ...base, height: rows })
	const margin = Math.ceil(width * 0.01)
	if (
		reference.top === 0 ||
		reference.top >= rows ||
		reference.right - reference.left > width * 0.05
	) {
		return false
	}
	const edited = measureOpaqueBounds({ ...raster, height: rows })
	if (
		edited.left < reference.left - margin ||
		edited.right > reference.right + margin
	) {
		return false
	}
	const seamTolerance = Math.ceil(width * 0.003)
	const covers = (source: RasterPixels, x: number) =>
		source.data[(rows * width + x) * 4 + 3] >= 128
	let overlaps = false
	for (let x = 0; x < width; x++) {
		const expected = covers(base, x)
		const below = covers(raster, x)
		if (expected && below) {
			overlaps = true
		}
		if (expected === below) {
			continue
		}
		let near = false
		for (
			let neighbor = Math.max(0, x - seamTolerance);
			neighbor <= Math.min(width - 1, x + seamTolerance);
			neighbor++
		) {
			if (covers(expected ? raster : base, neighbor)) {
				near = true
				break
			}
		}
		if (!near) {
			return false
		}
	}
	if (!overlaps || !crownConnects(raster, base, rows)) {
		return false
	}
	base.data.copy(raster.data, 0, 0, rows * width * 4)
	return true
}

function hasCheckerboardBackground({
	data,
	width,
	height,
}: RasterPixels): boolean {
	const hasRuns = (length: number, at: (offset: number) => number) => {
		let previous = -1
		let start = 0
		const lengths: number[] = []
		for (let i = 0; i < length; i++) {
			const idx = at(i)
			const [red, green, blue, alpha] = data.subarray(idx, idx + 4)
			const grey = Math.max(red, green, blue) - Math.min(red, green, blue) < 9
			const shade = alpha > 245 && grey && red >= 145 ? Number(red >= 224) : -1
			if (shade === previous) {
				continue
			}
			if (shade === -1 || previous === -1) {
				lengths.length = 0
			} else {
				lengths.push(i - start)
				if (lengths.length > 6) {
					lengths.shift()
				}
				if (
					lengths.length === 6 &&
					Math.min(...lengths) >= 3 &&
					Math.max(...lengths) - Math.min(...lengths) <= 2
				) {
					return true
				}
			}
			start = i
			previous = shade
		}
		return false
	}
	return (
		[0.1, 0.25, 0.5, 0.75, 0.9].some((fraction) =>
			hasRuns(width, (x) => (Math.floor(height * fraction) * width + x) * 4),
		) &&
		[0.1, 0.25, 0.5, 0.75, 0.9].some((fraction) =>
			hasRuns(height, (y) => (y * width + Math.floor(width * fraction)) * 4),
		)
	)
}

async function passesSafeAreaCheck(input: Buffer): Promise<boolean> {
	const { data, info } = await sharp(input)
		.resize(192, 108, { fit: 'fill' })
		.removeAlpha()
		.greyscale()
		.raw()
		.toBuffer({ resolveWithObject: true })
	let total = 0
	let inside = 0
	for (let y = 1; y < info.height; y++) {
		for (let x = 1; x < info.width; x++) {
			const i = y * info.width + x
			const edge =
				Math.max(
					Math.abs(data[i] - data[i - 1]),
					Math.abs(data[i] - data[i - info.width]),
				) - 12
			if (edge <= 0) {
				continue
			}
			total += edge
			if (x >= 24 && x < 168) {
				inside += edge
			}
		}
	}
	return total === 0 || inside / total >= 0.7
}

export async function runDeterministicImageChecks(
	input: Buffer,
	target: { width: number; height: number },
	options: { transparent: boolean; base?: Buffer; variant: boolean },
): Promise<ArtTechnicalCheckResult> {
	let width: number | undefined
	let height: number | undefined
	let hasAlpha: boolean | undefined
	try {
		;({ width, height, hasAlpha } = await sharp(input).metadata())
	} catch (error) {
		if (!(error instanceof Error)) {
			throw error
		}
		return { ok: false, issue: '图片无法解码。' }
	}

	if (!width || !height) {
		return { ok: false, issue: '图片尺寸元数据缺失，无法校验。' }
	}

	if (options.transparent && !hasAlpha) {
		return {
			ok: false,
			issue: '透明底能力不支持（图片没有 alpha 通道）；请换图片模型。',
			unsupported: true,
		}
	}

	if (options.base && (width !== target.width || height !== target.height)) {
		return { ok: false, issue: '差分图尺寸与基准图不一致。' }
	}

	const fit =
		Math.abs(width / height / (target.width / target.height) - 1) <= 0.01
			? 'fill'
			: 'cover'
	let png = await sharp(input)
		.resize({ ...target, fit, kernel: 'lanczos3' })
		.png()
		.toBuffer()

	let crownRestored = false
	if (options.transparent) {
		if (!(await hasEnoughTransparency(png))) {
			return { ok: false, issue: '全透明像素不足，未能正确抠除背景。' }
		}
		const raster = await readRgbaPixels(png)
		if (hasCheckerboardBackground(raster)) {
			return { ok: false, issue: '立绘绘制了棋盘格背景。' }
		}
		let frame = measureOpaqueBounds(raster)
		const base = options.base ? await readRgbaPixels(options.base) : undefined
		if (
			base &&
			!options.variant &&
			frame.top === 0 &&
			base.width === raster.width &&
			base.height === raster.height &&
			restoreExpressionCrown(raster, base)
		) {
			crownRestored = true
			png = await sharp(raster.data, {
				raw: { width: raster.width, height: raster.height, channels: 4 },
			})
				.png()
				.toBuffer()
			if (!(await hasEnoughTransparency(png))) {
				return { ok: false, issue: '全透明像素不足，未能正确抠除背景。' }
			}
			frame = measureOpaqueBounds(raster)
		}
		if (
			frame.right < 0 ||
			(frame.top === 0 &&
				edgeContactCount(raster, 'top') >
					raster.width * MAX_EDGE_CONTACT_RATIO) ||
			(frame.left === 0 &&
				edgeContactCount(raster, 'left') >
					raster.height * MAX_EDGE_CONTACT_RATIO) ||
			(frame.right === raster.width - 1 &&
				edgeContactCount(raster, 'right') >
					raster.height * MAX_EDGE_CONTACT_RATIO)
		) {
			return { ok: false, issue: '立绘主体缺失，或头部、侧面超出画布。' }
		}
		if (base) {
			const original = measureOpaqueBounds(base)
			const misaligned = (['left', 'right', 'top', 'bottom'] as const).some(
				(key) =>
					Math.abs(frame[key] - original[key]) >
					(key === 'left' || key === 'right' ? target.width : target.height) *
						0.02,
			)
			if (misaligned) {
				return { ok: false, issue: '差分图主体外框偏离基准图。' }
			}
		}
	} else if (!options.variant && !(await passesSafeAreaCheck(png))) {
		return { ok: false, issue: '主体未达到中央 4:3 安全区的 70% 阈值。' }
	}

	return {
		ok: true,
		png,
		width: target.width,
		height: target.height,
		crownRestored,
	}
}

export function generatePlaceholderWebp(
	kind: 'character' | 'location' | 'cg',
): Promise<Buffer> {
	const portrait = kind === 'character'
	const width = portrait ? 1024 : 1920
	const height = portrait ? 1536 : 1080
	const icon =
		kind === 'character'
			? '<circle cy="-31" r="23"/><path d="M-46 36a46 46 0 0192 0z"/>'
			: kind === 'location'
				? '<path d="M-56 36l38-58 22 28 18-21 34 51z"/><circle cx="30" cy="-32" r="10"/>'
				: '<path d="M-52-37h104v74H-52z"/><path d="M-14-19l35 19-35 19z" fill="#5b5b5b"/>'
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect x="${portrait ? 80 : 0}" y="${portrait ? 80 : 0}" width="${width - (portrait ? 160 : 0)}" height="${height - (portrait ? 160 : 0)}" fill="#5b5b5b" rx="${portrait ? 40 : 0}"/><g transform="translate(${width / 2} ${height / 2 - 45})" fill="#ddd">${icon}</g><text x="50%" y="${height / 2 + 82}" text-anchor="middle" font-family="PingFang SC, Hiragino Sans GB, Microsoft YaHei, Noto Sans CJK SC, Source Han Sans SC, WenQuanYi Micro Hei, sans-serif" font-size="52" fill="#eee">需要处理</text></svg>`
	return sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer()
}

export interface DirectiveInputItem {
	afterLineId: string
	op: 'bg' | 'show' | 'hide' | 'face' | 'costume' | 'cg'
	asset?: string
	slot?: 'left' | 'center' | 'right'
	target?: string
}

export interface PlannedAssetInputItem {
	id: string
	kind: 'character' | 'expression' | 'location' | 'variant' | 'cg'
	description: string
	reason?: string
	base?: string
}

export interface ExistingAssetCandidate {
	id: string
	kind: string
	description?: string
}

const normalizeDescription = (value: string): string =>
	value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')

const assetPrefixOf = (id: string): string => id.slice(0, id.lastIndexOf('/'))

function assetFamilyOf(id: string, kind: string): string {
	if (kind === 'expression') {
		return assetPrefixOf(id)
	}
	if (kind === 'character' || kind === 'location' || kind === 'variant') {
		return id.split('/')[0] ?? id
	}
	return id
}

function assetGroupOf(kind: string): string {
	if (kind === 'character' || kind === 'expression') {
		return 'character'
	}
	if (kind === 'location' || kind === 'variant') {
		return 'location'
	}
	return kind
}

export function mergeSynonymousExpressions(input: {
	directives: readonly DirectiveInputItem[]
	newAssets: readonly PlannedAssetInputItem[]
	explicitMerges?: Readonly<Record<string, string>>
	existingAssets: readonly ExistingAssetCandidate[]
	bibleCharacters?: readonly Character[]
}): {
	directives: DirectiveInputItem[]
	newAssets: PlannedAssetInputItem[]
	appliedMerges: Record<string, string>
	errors: string[]
} {
	const appliedMerges: Record<string, string> = {}
	const errors: string[] = []
	const existingIds = new Set(input.existingAssets.map((item) => item.id))
	const declaredIds = new Set(input.newAssets.map((item) => item.id))

	const isBibleExpression = (id: string): boolean => {
		const parts = id.split('/')
		if (parts.length !== 3 || !input.bibleCharacters) {
			return false
		}
		return input.bibleCharacters.some(
			(character) =>
				character.id === parts[0] &&
				(character.expressions ?? []).some((expr) => expr.id === parts[2]),
		)
	}

	for (const [from, to] of Object.entries(input.explicitMerges ?? {})) {
		if (from.split('/').length === 3) {
			if (
				to.split('/').length !== 3 ||
				assetPrefixOf(to) !== assetPrefixOf(from)
			) {
				errors.push(
					`同义表情合并「${from} -> ${to}」无效：目标必须属于同一角色与服装前缀（${assetPrefixOf(from)}/*）。`,
				)
				continue
			}
		}
		if (
			!existingIds.has(to) &&
			!declaredIds.has(to) &&
			!isBibleExpression(to)
		) {
			errors.push(
				`同义表情合并「${from} -> ${to}」无效：目标资产「${to}」既未注册也未在本次声明。`,
			)
			continue
		}
		appliedMerges[from] = to
	}

	const pool: ExistingAssetCandidate[] = [...input.existingAssets]
	const keptNewAssets: PlannedAssetInputItem[] = []

	for (const item of input.newAssets) {
		if (appliedMerges[item.id]) {
			continue
		}
		const wanted = normalizeDescription(item.description)
		const match = pool.find((candidate) => {
			if (candidate.id === item.id) {
				return false
			}
			if (item.kind === 'character' && candidate.kind !== 'character') {
				return false
			}
			if (item.kind === 'location' && candidate.kind !== 'location') {
				return false
			}
			if (assetGroupOf(candidate.kind) !== assetGroupOf(item.kind)) {
				return false
			}
			if (
				assetFamilyOf(candidate.id, item.kind) !==
				assetFamilyOf(item.id, item.kind)
			) {
				return false
			}
			return (
				candidate.description !== undefined &&
				normalizeDescription(candidate.description) === wanted
			)
		})

		if (match) {
			appliedMerges[item.id] = match.id
			continue
		}

		if (existingIds.has(item.id)) {
			continue
		}

		keptNewAssets.push(item)
		pool.push({
			id: item.id,
			kind: item.kind,
			description: item.description,
		})
	}

	const resolveMergeTarget = (id: string): string => {
		let current = id
		const visited = new Set<string>()
		while (appliedMerges[current] && !visited.has(current)) {
			visited.add(current)
			current = appliedMerges[current]
		}
		return current
	}

	const rewrittenDirectives = input.directives.map((directive) => {
		if (!directive.asset) {
			return directive
		}
		const merged = resolveMergeTarget(directive.asset)
		return merged === directive.asset
			? directive
			: { ...directive, asset: merged }
	})

	return {
		directives: rewrittenDirectives,
		newAssets: keptNewAssets,
		appliedMerges,
		errors,
	}
}

function validatePlannedAssetId(
	id: string,
	kind: PlannedAssetInputItem['kind'],
): string | null {
	if (kind === 'character' || kind === 'expression') {
		if (!THREE_SEGMENT_ID_RE.test(id)) {
			return `资产编号「${id}」格式无效：${ASSET_KIND_LABELS[kind]}必须为「角色/服装/表情」三段式小写标识。`
		}
		return null
	}
	if (kind === 'location' || kind === 'variant') {
		if (!TWO_SEGMENT_ID_RE.test(id)) {
			return `资产编号「${id}」格式无效：${ASSET_KIND_LABELS[kind]}必须为「地点/变体」两段式小写标识。`
		}
		return null
	}
	if (!CG_ID_RE.test(id)) {
		return `资产编号「${id}」格式无效：事件 CG 必须以「cg-」开头且仅包含小写字母、数字、下划线或连字符。`
	}
	return null
}

function defaultAssetFilePath(
	volumeId: string,
	workId: string,
	assetId: string,
): string {
	return `volumes/${volumeId}/works/${workId}/assets/${assetId}.webp`
}

function applyDirectivesToScene(
	scene: Scene,
	directives: readonly DirectiveInputItem[],
): Scene {
	const anchored = new Map<string, number>()
	scene.lines.forEach((line, index) => {
		if (line.type !== 'action' && line.id) {
			anchored.set(line.id, index)
		}
	})
	const inserts = new Map<number, StageAction[]>()
	for (const directive of directives) {
		const at =
			directive.afterLineId === '' ? -1 : anchored.get(directive.afterLineId)
		if (at === undefined) {
			throw new Error(
				`锚点行号「${directive.afterLineId}」不存在于当前场景中。`,
			)
		}
		const args: Record<string, string | number> =
			directive.op === 'hide'
				? { target: directive.target ?? directive.asset ?? '' }
				: directive.op === 'show'
					? {
							asset: directive.asset ?? '',
							slot: directive.slot ?? 'center',
						}
					: { asset: directive.asset ?? '' }
		const action: StageAction = {
			type: 'action',
			line: 0,
			col: 0,
			name: directive.op,
			args,
		}
		const list = inserts.get(at) ?? []
		list.push(action)
		inserts.set(at, list)
	}
	const lines: ScriptLine[] = [...(inserts.get(-1) ?? [])]
	scene.lines.forEach((line, index) => {
		lines.push(line)
		if (line.type !== 'action' && line.id) {
			lines.push(...(inserts.get(index) ?? []))
		}
	})
	return { ...scene, lines }
}

const assetsReadSchema = obj({
	action: oneOf(['list', 'search', 'inspect_versions'] as const),
	assetId: opt(str({ minLength: 1 })),
	kind: opt(oneOf(ASSET_KINDS)),
	status: opt(oneOf(ASSET_STATUSES)),
	query: opt(str()),
	limit: opt(int({ minimum: 1, maximum: 100 })),
})

type AssetsReadArgs = Static<typeof assetsReadSchema>

interface AssetsReadDetails {
	action: AssetsReadArgs['action']
	assets: AssetRecord[]
	versions: AssetVersionRecord[]
	registryMatches: Array<{
		id: string
		type: string
		status: string
		provenance: string
	}>
}

const directiveItemSchema = obj({
	afterLineId: str(),
	op: oneOf(['bg', 'show', 'hide', 'face', 'costume', 'cg'] as const),
	asset: opt(str()),
	slot: opt(oneOf(['left', 'center', 'right'] as const)),
	target: opt(str()),
})

const plannedAssetItemSchema = obj({
	id: str({ minLength: 1 }),
	kind: oneOf([
		'character',
		'expression',
		'location',
		'variant',
		'cg',
	] as const),
	description: str({ minLength: 1 }),
	reason: opt(str()),
	base: opt(str({ minLength: 1 })),
})

const artDirectSchema = obj({
	chapterId: str({ minLength: 1 }),
	sceneId: str({ minLength: 1 }),
	directives: arr(directiveItemSchema),
	newAssets: opt(arr(plannedAssetItemSchema)),
	merges: opt(map(str({ minLength: 1 }))),
})

type ArtDirectArgs = Static<typeof artDirectSchema>

interface ArtDirectDetails {
	chapterId: string
	sceneId: string
	directivesApplied: number
	sceneUpdated: boolean
	plannedAssetIds: string[]
	mergedExpressions: Record<string, string>
}

const artPaintSchema = obj({
	assetId: str({ minLength: 1 }),
	kind: oneOf([
		'character',
		'expression',
		'location',
		'variant',
		'cg',
		'main-visual',
	] as const),
	subject: str({ minLength: 1 }),
	pose: str({ minLength: 1 }),
	camera: opt(str()),
	lighting: opt(str()),
	mood: str({ minLength: 1 }),
	expressionCue: opt(str()),
	description: opt(str()),
	baseAssetId: opt(str({ minLength: 1 })),
	characterId: opt(str({ minLength: 1 })),
	locationId: opt(str({ minLength: 1 })),
	keep: opt(arr(str())),
	retryNote: opt(str()),
	quality: opt(oneOf(['standard', 'hd'] as const)),
})

type ArtPaintArgs = Static<typeof artPaintSchema>

interface ArtPaintDetails {
	assetId: string
	assetLabel?: string
	versionId?: string
	width?: number
	height?: number
	checkPassed: boolean
	desensitizationRequired?: boolean
	unsupported?: boolean
	issue?: string
	referenceCount: number
}

const styleItemVerdictSchema = obj({
	pass: bool(),
	reason: str(),
})

const artInspectSchema = obj({
	assetId: str({ minLength: 1 }),
	versionId: opt(str({ minLength: 1 })),
	verdict: oneOf(['pass', 'reject', 'desensitize_proposal'] as const),
	scores: obj({
		identity: num({ minimum: 0, maximum: 1 }),
		anchors: num({ minimum: 0, maximum: 1 }),
		description: num({ minimum: 0, maximum: 1 }),
		style: num({ minimum: 0, maximum: 1 }),
		artifacts: num({ minimum: 0, maximum: 1 }),
	}),
	styleItems: obj({
		lineWeight: styleItemVerdictSchema,
		skin: styleItemVerdictSchema,
		shadowDepth: styleItemVerdictSchema,
		fragmentTexture: styleItemVerdictSchema,
	}),
	failedChecks: arr(
		oneOf([
			'identity',
			'anchors',
			'description',
			'style',
			'artifacts',
		] as const),
	),
	feedback: str(),
	retriesExhausted: opt(bool()),
	desensitizeProposal: opt(
		obj({
			reason: str({ minLength: 1 }),
			originalVisual: str({ minLength: 1 }),
			proposedVisual: str({ minLength: 1 }),
		}),
	),
})

type ArtInspectArgs = Static<typeof artInspectSchema>

interface ArtInspectDetails {
	assetId: string
	assetLabel?: string
	versionId?: string
	verdict: ArtInspectArgs['verdict']
	feedback: string
	placeholderGenerated?: boolean
	proposal?: ProposalRecord
	proposalTitle?: string
	proposalSummary?: string
	proposalFields?: UiCardField[]
}

function workScope(
	ctx: ArtToolsContext,
): Extract<ProjectScope, { level: 'work' }> {
	return {
		level: 'work',
		volumeId: ctx.volumeId,
		workId: ctx.workId,
	}
}

async function readOptionalProjectBytes(
	project: DomainProject,
	relativePath: string,
): Promise<Buffer | undefined> {
	try {
		if (!(await project.exists(relativePath))) {
			return undefined
		}
		return await project.readFile(relativePath)
	} catch {
		return undefined
	}
}

function selectStyleRefsForKind(
	style: Style | undefined,
	kind: ArtPromptInput['kind'],
	limit: number,
): ArtPaintReference[] {
	const refs = style?.references ?? []
	if (refs.length === 0) {
		return []
	}
	const wantedAssetType =
		kind === 'character' || kind === 'expression'
			? 'sprite'
			: kind === 'location' || kind === 'variant'
				? 'scene'
				: kind === 'cg'
					? 'cg'
					: undefined

	const matching = wantedAssetType
		? refs.filter((ref) => !ref.assetType || ref.assetType === wantedAssetType)
		: refs
	const pool = matching.length > 0 ? matching : refs

	// 主视觉优先作为第一张风格参考，其余补充风格参考紧随其后（默认最多 3 张：主视觉 + 2 张补充参考）
	const sorted = [...pool].sort((a, b) => {
		const aIsMain =
			a.path.includes('main-visual') || a.description.includes('主视觉')
		const bIsMain =
			b.path.includes('main-visual') || b.description.includes('主视觉')
		return Number(bIsMain) - Number(aIsMain)
	})

	return sorted.slice(0, limit).map((ref) => ({
		path: ref.path,
		role: 'style',
		label: ref.description,
	}))
}

export function createArtTools(ctx: ArtToolsContext): CrewTool[] {
	const assetsRead = defineCrewTool<typeof assetsReadSchema, AssetsReadDetails>(
		{
			name: 'assets_read',
			label: '查询美术资产',
			description:
				'查询当前作品及继承资产库中的立绘、背景、CG 清单、状态与候选版本历史。',
			parameters: assetsReadSchema,
			executionMode: 'parallel',
			replay: 'safe',
			async execute(_toolCallId, params: AssetsReadArgs) {
				const limit = params.limit ?? 30
				if (params.action === 'inspect_versions') {
					if (!params.assetId) {
						return artError<AssetsReadDetails>(
							'查询资产版本历史时必须指定 assetId。',
							{
								action: 'inspect_versions',
								assets: [],
								versions: [],
								registryMatches: [],
							},
						)
					}
					const asset = ctx.project.store.getAsset(ctx.workId, params.assetId)
					const versions = listAssetVersionHistory(
						ctx.project,
						ctx.workId,
						params.assetId,
					)
					const text =
						versions.length === 0
							? `资产「${params.assetId}」暂无历史版本记录。`
							: versions
									.map(
										(ver, index) =>
											`${index + 1}. 版本 ${ver.versionId}（来源：${ver.origin === 'painter' ? '原画师' : '创作者'}｜状态：${ASSET_VERSION_STATUS_LABELS[ver.status]}）`,
									)
									.join('\n')
					return {
						content: [{ type: 'text', text }],
						details: {
							action: 'inspect_versions',
							assets: asset ? [asset] : [],
							versions,
							registryMatches: [],
						},
					}
				}

				const allAssets = ctx.project.store.listAssets(ctx.workId, {
					...(params.kind ? { kind: params.kind } : {}),
					...(params.status ? { status: params.status } : {}),
				})
				const needle = params.query?.trim().toLowerCase() ?? ''
				const filtered =
					params.action === 'search' && needle.length > 0
						? allAssets
								.filter((asset) => {
									const desc =
										typeof asset.metadata.description === 'string'
											? asset.metadata.description.toLowerCase()
											: ''
									return (
										asset.assetId.toLowerCase().includes(needle) ||
										desc.includes(needle)
									)
								})
								.slice(0, limit)
						: allAssets.slice(0, limit)

				const inherited = await resolveInheritedAssetRegistry(
					ctx.project,
					workScope(ctx),
				)
				const registryMatches = inherited.registry.entries
					.filter((entry) => {
						if (params.kind && entry.type !== params.kind) {
							return false
						}
						if (params.status && entry.status !== params.status) {
							return false
						}
						if (params.action === 'search' && needle.length > 0) {
							return (
								entry.id.toLowerCase().includes(needle) ||
								entry.aliases.some((alias) =>
									alias.toLowerCase().includes(needle),
								)
							)
						}
						return true
					})
					.slice(0, limit)
					.map((entry) => ({
						id: entry.id,
						type: entry.type,
						status: entry.status,
						provenance: inherited.provenance[entry.id] ?? 'work',
					}))

				const text =
					filtered.length === 0 && registryMatches.length === 0
						? '当前筛选条件下暂无美术资产记录。'
						: filtered
								.map(
									(asset, idx) =>
										`${idx + 1}. ${asset.assetId}（${ASSET_KIND_LABELS[asset.kind]}｜${ASSET_STATUS_LABELS[asset.status]}）`,
								)
								.join('\n') ||
							registryMatches
								.map(
									(entry, idx) =>
										`${idx + 1}. ${entry.id}（继承来源：${SCOPE_LEVEL_LABELS[entry.provenance as ProjectScope['level']] ?? '本作品'}｜状态：${ASSET_STATUS_LABELS[entry.status as AssetStatus] ?? entry.status}）`,
								)
								.join('\n')

				return {
					content: [{ type: 'text', text }],
					details: {
						action: params.action,
						assets: filtered,
						versions: [],
						registryMatches,
					},
				}
			},
			present(_args, result, context) {
				if (context.status === 'error' || result?.isError) {
					return {
						kind: 'tool_result',
						status: 'error',
						title: '查询美术资产失败',
						summary: sanitizeCardText(
							result?.content[0]?.type === 'text'
								? result.content[0].text
								: '读取资产清单时发生异常。',
						),
					}
				}
				if (!result?.details) {
					return {
						kind: 'tool_result',
						status: 'running',
						title: '正在查询美术资产',
						summary: '正在检索资产登记表与版本记录…',
					}
				}
				const { action, assets, versions, registryMatches } = result.details
				if (action === 'inspect_versions') {
					return {
						kind: 'tool_result',
						status: 'success',
						title: '资产版本历史',
						summary:
							versions.length === 0
								? '该资产暂无历史版本记录。'
								: `共查询到 ${versions.length} 个历史版本。`,
						fields: [
							{ label: '版本总数', value: `${versions.length} 个` },
							...(versions[0]
								? [
										{
											label: '最新版本',
											value: (() => {
												const latest = versions[versions.length - 1]
												const statusLabel =
													ASSET_VERSION_STATUS_LABELS[latest.status]
												return `第 ${versions.length} 版（${statusLabel}）`
											})(),
										},
									]
								: []),
						],
					}
				}
				return {
					kind: 'tool_result',
					status: 'success',
					title: '美术资产清单',
					summary: `命中 ${assets.length} 条本地资产记录，继承库匹配 ${registryMatches.length} 条。`,
					fields: [
						{ label: '本地资产数', value: `${assets.length} 项` },
						{ label: '继承登记数', value: `${registryMatches.length} 项` },
						...(assets.length > 0
							? [
									{
										label: '资产示例',
										value: sanitizeCardText(
											assets
												.slice(0, 4)
												.map((item) => assetCardLabel(item.assetId))
												.join('、'),
										),
									},
								]
							: []),
					],
				}
			},
		},
	)

	const artDirect = defineCrewTool<typeof artDirectSchema, ArtDirectDetails>({
		name: 'art_direct',
		label: '舞台调度与资产规划',
		description:
			'仅限分镜导演调用：校验并写入场景舞台调度指令，自动合并同义表情并登记待绘制的美术资产清单。',
		parameters: artDirectSchema,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, params: ArtDirectArgs) {
			if (ctx.role !== 'director') {
				return artError<ArtDirectDetails>(
					`权限不足：舞台调度与资产规划仅限分镜导演执行，当前角色为「${roleDisplayName(ctx.role)}」。`,
					{
						chapterId: params.chapterId,
						sceneId: params.sceneId,
						directivesApplied: 0,
						sceneUpdated: false,
						plannedAssetIds: [],
						mergedExpressions: {},
					},
				)
			}

			const newAssets = params.newAssets ?? []
			for (const asset of newAssets) {
				const idError = validatePlannedAssetId(asset.id, asset.kind)
				if (idError) {
					return artError<ArtDirectDetails>(idError, {
						chapterId: params.chapterId,
						sceneId: params.sceneId,
						directivesApplied: 0,
						sceneUpdated: false,
						plannedAssetIds: [],
						mergedExpressions: {},
					})
				}
			}

			for (const directive of params.directives) {
				if (directive.op === 'hide' && !directive.target && !directive.asset) {
					return artError<ArtDirectDetails>(
						'舞台指令 @hide 缺少必填参数 target。',
						{
							chapterId: params.chapterId,
							sceneId: params.sceneId,
							directivesApplied: 0,
							sceneUpdated: false,
							plannedAssetIds: [],
							mergedExpressions: {},
						},
					)
				}
				if (directive.op !== 'hide' && !directive.asset) {
					return artError<ArtDirectDetails>(
						`舞台指令 @${directive.op} 缺少必填参数 asset。`,
						{
							chapterId: params.chapterId,
							sceneId: params.sceneId,
							directivesApplied: 0,
							sceneUpdated: false,
							plannedAssetIds: [],
							mergedExpressions: {},
						},
					)
				}
			}

			const existingRecords = ctx.project.store.listAssets(ctx.workId)
			const inheritedRegistry = await resolveInheritedAssetRegistry(
				ctx.project,
				workScope(ctx),
			)
			const bible = await resolveInheritedBible(ctx.project, workScope(ctx))

			const existingCandidates: ExistingAssetCandidate[] = [
				...existingRecords.map((record) => ({
					id: record.assetId,
					kind: record.kind,
					description:
						typeof record.metadata.description === 'string'
							? record.metadata.description
							: undefined,
				})),
				...inheritedRegistry.registry.entries
					.filter(
						(entry) => !existingRecords.some((r) => r.assetId === entry.id),
					)
					.map((entry) => ({
						id: entry.id,
						kind: entry.type,
					})),
			]

			const merged = mergeSynonymousExpressions({
				directives: params.directives,
				newAssets,
				explicitMerges: params.merges,
				existingAssets: existingCandidates,
				bibleCharacters: bible.character,
			})
			if (merged.errors.length > 0) {
				return artError<ArtDirectDetails>(merged.errors.join(' '), {
					chapterId: params.chapterId,
					sceneId: params.sceneId,
					directivesApplied: 0,
					sceneUpdated: false,
					plannedAssetIds: [],
					mergedExpressions: {},
				})
			}

			let sceneUpdated = false
			if (merged.directives.length > 0) {
				const ref = {
					volumeId: ctx.volumeId,
					workId: ctx.workId,
					chapterId: params.chapterId,
				}
				try {
					const sceneScript = await readSceneScript(
						ctx.project,
						ref,
						params.sceneId,
					)
					const baseScene = sceneScript.scenes[0]
					if (baseScene) {
						const nextScene = applyDirectivesToScene(
							baseScene,
							merged.directives,
						)
						const formatted = formatScript([nextScene])
						await saveSceneScript(ctx.project, {
							ref,
							sceneId: params.sceneId,
							source: formatted,
							actor: ctx.role,
							customMarks: ctx.customMarks,
						})
						sceneUpdated = true
					}
				} catch (error) {
					if (
						error instanceof DomainScriptError &&
						(error.code === 'scene_not_found' ||
							error.code === 'chapter_not_found')
					) {
						sceneUpdated = false
					} else {
						const msg = translateArtError(error, '写入场景调度指令时发生异常。')
						return artError<ArtDirectDetails>(msg, {
							chapterId: params.chapterId,
							sceneId: params.sceneId,
							directivesApplied: 0,
							sceneUpdated: false,
							plannedAssetIds: [],
							mergedExpressions: merged.appliedMerges,
						})
					}
				}
			}

			const plannedAssetIds: string[] = []
			for (const asset of merged.newAssets) {
				const inferredBase =
					asset.base ??
					(asset.kind === 'expression'
						? `${assetPrefixOf(asset.id)}/neutral`
						: asset.kind === 'variant'
							? resolveLocationBaseAssetId(
									ctx.project,
									ctx.workId,
									asset.id.split('/')[0],
								)
							: undefined)
				ctx.project.store.upsertAsset({
					workId: ctx.workId,
					assetId: asset.id,
					kind: asset.kind,
					scopeLevel: 'work',
					scopeId: ctx.workId,
					baseAssetId: inferredBase,
					filePath: defaultAssetFilePath(ctx.volumeId, ctx.workId, asset.id),
					status: 'pending',
					metadata: {
						planned: true,
						description: asset.description,
						...(asset.reason ? { reason: asset.reason } : {}),
						chapterId: params.chapterId,
						sceneId: params.sceneId,
					},
				})
				plannedAssetIds.push(asset.id)
			}

			const mergedCount = Object.keys(merged.appliedMerges).length
			const textSummary = [
				`已完成场景「${params.chapterId}/${params.sceneId}」调度规划：`,
				sceneUpdated
					? `已写入 ${merged.directives.length} 条舞台指令；`
					: `已校验 ${merged.directives.length} 条舞台指令；`,
				`登记待绘制资产 ${plannedAssetIds.length} 项；`,
				mergedCount > 0 ? `自动/显式合并同义表情 ${mergedCount} 处。` : '',
			]
				.filter(Boolean)
				.join('')

			return {
				content: [{ type: 'text', text: textSummary }],
				details: {
					chapterId: params.chapterId,
					sceneId: params.sceneId,
					directivesApplied: merged.directives.length,
					sceneUpdated,
					plannedAssetIds,
					mergedExpressions: merged.appliedMerges,
				},
			}
		},
		present(_args, result, context) {
			if (context.status === 'error' || result?.isError) {
				return {
					kind: 'tool_result',
					status: 'error',
					title: '舞台调度规划失败',
					summary: sanitizeCardText(
						result?.content[0]?.type === 'text'
							? result.content[0].text
							: '舞台指令或资产编号校验未通过。',
					),
				}
			}
			if (!result?.details) {
				return {
					kind: 'tool_result',
					status: 'running',
					title: '正在执行舞台调度规划',
					summary: '正在校验资产编号并合并同义表情…',
				}
			}
			const { details } = result
			const mergedEntries = Object.entries(details.mergedExpressions)
			const fields: UiCardField[] = [
				{
					label: '目标场景',
					value: sanitizeCardText(`${details.chapterId} / ${details.sceneId}`),
				},
				{
					label: '舞台指令',
					value: `${details.directivesApplied} 条（${details.sceneUpdated ? '已写入脚本' : '已校验'}）`,
				},
				{
					label: '待绘新资产',
					value:
						details.plannedAssetIds.length === 0
							? '无新增资产'
							: sanitizeCardText(
									details.plannedAssetIds
										.map((assetId) => assetCardLabel(assetId))
										.join('、'),
								),
				},
			]
			if (mergedEntries.length > 0) {
				fields.push({
					label: '同义表情合并',
					value: sanitizeCardText(
						mergedEntries
							.map(
								([from, to]) =>
									`${assetCardLabel(from)} → ${assetCardLabel(to)}`,
							)
							.join('；'),
					),
				})
			}
			return {
				kind: 'tool_result',
				status: 'success',
				title: '舞台调度规划完成',
				summary: `已处理 ${details.directivesApplied} 条舞台指令，登记 ${details.plannedAssetIds.length} 项待绘资产${mergedEntries.length > 0 ? `，合并 ${mergedEntries.length} 处同义表情` : ''}。`,
				fields,
			}
		},
	})

	const artPaint = defineCrewTool<typeof artPaintSchema, ArtPaintDetails>({
		name: 'art_paint',
		label: '绘制美术候选图',
		description:
			'仅限原画师调用：单次全流程执行参考图组装、设定色锁拼装、调用生图引擎、技术合规校验并写入候选版本。',
		parameters: artPaintSchema,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, params: ArtPaintArgs, signal) {
			if (ctx.role !== 'painter') {
				return artError<ArtPaintDetails>(
					`权限不足：美术出图仅限原画师执行，当前角色为「${roleDisplayName(ctx.role)}」。`,
					{
						assetId: params.assetId,
						checkPassed: false,
						referenceCount: 0,
					},
				)
			}

			if (!ctx.imageEngine) {
				return artError<ArtPaintDetails>(
					'当前会话未挂载出图引擎，无法生成美术资产。',
					{
						assetId: params.assetId,
						checkPassed: false,
						referenceCount: 0,
					},
				)
			}

			const slotInputs = [
				params.subject,
				params.pose,
				params.camera ?? '',
				params.lighting ?? '',
				params.mood,
				params.expressionCue ?? '',
			]
			if (slotInputs.some((slot) => EXPLICIT_NEGATIVE_HEADER_RE.test(slot))) {
				return artError<ArtPaintDetails>(
					'绘制槽位中不得包含负面提示词指令（如 negative prompt / 负面提示词），请改用正面画面描述。',
					{
						assetId: params.assetId,
						checkPassed: false,
						referenceCount: 0,
					},
				)
			}
			if (
				stripNegativePhrasing(params.subject).length === 0 ||
				stripNegativePhrasing(params.pose).length === 0 ||
				stripNegativePhrasing(params.mood).length === 0
			) {
				return artError<ArtPaintDetails>(
					'剔除否定表述后主体、动作或氛围槽位为空，请补充明确的正面视觉描述。',
					{
						assetId: params.assetId,
						checkPassed: false,
						referenceCount: 0,
					},
				)
			}

			const bible = await resolveInheritedBible(ctx.project, workScope(ctx))
			const styleEntry = bible.style[0]
			const styleText = styleEntry
				? [styleEntry.description, styleEntry.supplement?.trim()]
						.filter(Boolean)
						.join('\n')
				: ''

			const derived = params.kind === 'expression' || params.kind === 'variant'
			const transparent =
				params.kind === 'character' || params.kind === 'expression'
			const target = transparent
				? (ctx.targetDimensions?.portrait ?? DEFAULT_PORTRAIT_DIMENSIONS)
				: (ctx.targetDimensions?.landscape ?? DEFAULT_LANDSCAPE_DIMENSIONS)

			const entityId =
				params.characterId ??
				(params.assetId.includes('/')
					? params.assetId.split('/')[0]
					: undefined)
			const locationEntityId =
				params.locationId ??
				(params.kind === 'location' || params.kind === 'variant'
					? params.assetId.split('/')[0]
					: undefined)

			const character = entityId
				? bible.character.find((item) => item.id === entityId)
				: undefined
			const location = locationEntityId
				? bible.location.find((item) => item.id === locationEntityId)
				: undefined

			const assembledRefs: ArtPaintReference[] = []
			const styleLimit = Math.min(ctx.maxStyleReferences ?? 3, 3)

			let resolvedBaseAssetId = params.baseAssetId
			if (derived) {
				const baseAssetId =
					params.baseAssetId ??
					(params.kind === 'expression'
						? `${assetPrefixOf(params.assetId)}/neutral`
						: resolveLocationBaseAssetId(
								ctx.project,
								ctx.workId,
								params.assetId.split('/')[0],
							))
				resolvedBaseAssetId = baseAssetId
				const baseRecord = ctx.project.store.getAsset(ctx.workId, baseAssetId)
				const basePath =
					baseRecord?.filePath ??
					defaultAssetFilePath(ctx.volumeId, ctx.workId, baseAssetId)
				const baseBytes = await readOptionalProjectBytes(ctx.project, basePath)
				if (!baseBytes) {
					return artError<ArtPaintDetails>(
						`未找到基准资产「${baseAssetId}」的图像文件，请先完成基准图绘制。`,
						{
							assetId: params.assetId,
							checkPassed: false,
							referenceCount: 0,
						},
					)
				}
				assembledRefs.push({
					path: basePath,
					role: 'base',
					label: `${baseAssetId} base image`,
					bytes: baseBytes,
				})
			} else {
				const styleRefs = selectStyleRefsForKind(
					styleEntry,
					params.kind,
					styleLimit,
				)
				for (const ref of styleRefs) {
					const bytes = await readOptionalProjectBytes(ctx.project, ref.path)
					if (bytes) {
						assembledRefs.push({ ...ref, bytes })
					}
				}
				if (character?.references?.[0]) {
					const idRef = character.references[0]
					const bytes = await readOptionalProjectBytes(ctx.project, idRef.path)
					if (bytes) {
						assembledRefs.push({
							path: idRef.path,
							role: 'identity',
							label: `${character.id} character design reference`,
							bytes,
						})
					}
				}
				if (params.kind === 'cg' && location) {
					const baseLocationId = resolveLocationBaseAssetId(
						ctx.project,
						ctx.workId,
						location.id,
					)
					const baseLocationRecord = ctx.project.store.getAsset(
						ctx.workId,
						baseLocationId,
					)
					const locPath =
						location.references?.[0]?.path ??
						baseLocationRecord?.filePath ??
						defaultAssetFilePath(ctx.volumeId, ctx.workId, baseLocationId)
					const bytes = await readOptionalProjectBytes(ctx.project, locPath)
					if (bytes) {
						assembledRefs.push({
							path: locPath,
							role: 'location',
							label: `${location.name} location reference`,
							bytes,
						})
					}
				}
			}

			const compiledPrompt = compileArtPrompt({
				kind: params.kind,
				description: params.description ?? params.subject,
				style: styleText,
				slots: {
					subject: params.subject,
					pose: params.pose,
					camera: params.camera,
					lighting: params.lighting,
					mood: params.mood,
					expressionCue: params.expressionCue,
				},
				references: assembledRefs,
				characters: character ? [character] : [],
				characterDescriptionFallback: character
					? buildAppearanceLock(character)
					: undefined,
				keep: params.keep,
				retryNote: params.retryNote,
			})

			let rendered: ArtImageRenderResult
			try {
				rendered = await ctx.imageEngine.renderImage({
					prompt: compiledPrompt,
					references: assembledRefs
						.filter(
							(
								ref,
							): ref is ArtPaintReference & {
								bytes: Buffer
							} => ref.bytes !== undefined,
						)
						.map((ref) => ({
							path: ref.path,
							role: ref.role,
							label: ref.label,
							bytes: ref.bytes,
						})),
					width: target.width,
					height: target.height,
					transparent,
					quality: params.quality,
					signal,
				})
			} catch (error) {
				const rawMessage =
					error instanceof Error ? error.message : String(error)
				if (isContentPolicyMessage(rawMessage)) {
					return {
						content: [
							{
								type: 'text',
								text: `资产「${params.assetId}」触发内容安全策略拦截，需由美术总监提交降敏方案并经创作者确认后再调整，严禁静默修改画面内容。`,
							},
						],
						details: {
							assetId: params.assetId,
							checkPassed: false,
							desensitizationRequired: true,
							issue: '模型内容策略拦截，需要创作者确认降敏方案。',
							referenceCount: assembledRefs.length,
						},
						isError: true,
					}
				}
				const errMsg = translateArtError(
					error,
					'调用生图模型失败，请稍后重试或检查模型配置。',
				)
				return artError<ArtPaintDetails>(errMsg, {
					assetId: params.assetId,
					checkPassed: false,
					issue: errMsg,
					referenceCount: assembledRefs.length,
				})
			}

			if (rendered.refusal) {
				return {
					content: [
						{
							type: 'text',
							text: `资产「${params.assetId}」触发内容审核拒绝，需由美术总监提交降敏确认提案并经创作者同意后再重绘。`,
						},
					],
					details: {
						assetId: params.assetId,
						checkPassed: false,
						desensitizationRequired: true,
						issue: rendered.refusalReason
							? translateArtError(
									rendered.refusalReason,
									'触发内容审核拒绝，需要创作者确认降敏调整。',
								)
							: '触发内容审核拒绝，需要创作者确认降敏调整。',
						referenceCount: assembledRefs.length,
					},
					isError: true,
				}
			}

			let workingBytes = rendered.bytes
			if (ctx.imageEngine.postprocessEnabled && ctx.imageEngine.upscaleImage) {
				workingBytes = await ctx.imageEngine.upscaleImage({
					bytes: workingBytes,
					targetWidth: target.width,
					targetHeight: target.height,
					transparent,
					signal,
				})
			}

			const baseRefBytes = derived ? assembledRefs[0]?.bytes : undefined
			const checkResult = await runDeterministicImageChecks(
				workingBytes,
				target,
				{
					transparent,
					base: baseRefBytes,
					variant: params.kind === 'variant',
				},
			)

			if (!checkResult.ok || !checkResult.png) {
				return {
					content: [
						{
							type: 'text',
							text: `资产「${params.assetId}」技术校验未通过：${checkResult.issue ?? '图像规范检查失败。'}`,
						},
					],
					details: {
						assetId: params.assetId,
						checkPassed: false,
						unsupported: checkResult.unsupported,
						issue: checkResult.issue,
						referenceCount: assembledRefs.length,
					},
					isError: true,
				}
			}

			const dbKind: AssetKind =
				params.kind === 'main-visual' ? 'style' : params.kind
			const registered = await registerPainterCandidate(ctx.project, {
				workId: ctx.workId,
				volumeId: ctx.volumeId,
				assetId: params.assetId,
				kind: dbKind,
				imageData: checkResult.png,
				baseAssetId: resolvedBaseAssetId,
				sessionId: ctx.sessionId,
				promptSummary: sanitizeCardText(
					`${params.subject}；${params.pose}；${params.mood}`,
				),
				adopt: false,
				actor: ctx.role,
			})

			return {
				content: [
					{
						type: 'text',
						text: `已完成资产「${params.assetId}」绘制并通过技术校验，候选版本为 ${registered.version.versionId}（${checkResult.width}×${checkResult.height}）。`,
					},
				],
				details: {
					assetId: params.assetId,
					versionId: registered.version.versionId,
					width: checkResult.width,
					assetLabel: assetCardLabel(
						params.assetId,
						assetCardLabelNamesFromBible(bible),
					),
					height: checkResult.height,
					checkPassed: true,
					referenceCount: assembledRefs.length,
				},
			}
		},
		present(args, result, context): UiCard {
			if (context.status === 'error' || result?.isError) {
				const details = result?.details
				return {
					kind: 'asset_preview',
					status: details?.desensitizationRequired ? 'warning' : 'error',
					title: details?.desensitizationRequired
						? '需要降敏确认'
						: '资产绘制未通过',
					summary: sanitizeCardText(
						details?.issue
							? translateArtError(details.issue, '出图或技术校验未能完成。')
							: result?.content[0]?.type === 'text'
								? result.content[0].text
								: '出图或技术校验未能完成。',
					),
					assetIds: [args.assetId],
					fields: [
						{ label: '资产', value: assetCardLabel(args.assetId) },
						...(details?.unsupported
							? [{ label: '模型能力', value: '当前模型不支持透明底通道' }]
							: []),
					],
					...(details?.desensitizationRequired
						? {
								actions: [
									{
										id: 'desensitize_confirm',
										label: '确认降敏调整',
										kind: 'danger',
										actionType: 'desensitize_confirm',
										payload: { assetId: args.assetId },
									},
								],
							}
						: {}),
				}
			}

			if (!result?.details) {
				return {
					kind: 'asset_preview',
					status: 'running',
					title: '正在绘制美术资产',
					summary: `正在组装参考图并绘制「${assetCardLabel(args.assetId)}」…`,
					assetIds: [args.assetId],
				}
			}

			const { details } = result
			return {
				kind: 'asset_preview',
				status: 'success',
				title: '候选图绘制完成',
				summary: `资产「${details.assetLabel ?? assetCardLabel(details.assetId)}」已通过技术校验并登记候选版本。`,
				assetIds: [details.assetId],
				fields: [
					{
						label: '资产',
						value: details.assetLabel ?? assetCardLabel(details.assetId),
					},
					{
						label: '画布尺寸',
						value:
							details.width && details.height
								? `${details.width} × ${details.height}`
								: '默认尺寸',
					},
					{ label: '技术校验', value: '通过（分辨率/安全区/边缘达标）' },
					{
						label: '候选版本',
						value: versionCardLabel(
							ctx.project,
							ctx.workId,
							details.assetId,
							details.versionId,
						),
					},
				],
			}
		},
	})

	const artInspect = defineCrewTool<typeof artInspectSchema, ArtInspectDetails>(
		{
			name: 'art_inspect',
			label: '美术视觉验收',
			description:
				'仅限美术总监调用：提交视觉审核评分与画风细项核查；通过则采用版本，拒绝且耗尽重试则生成占位图，需要降敏则向总控制片提交确认提案。',
			parameters: artInspectSchema,
			executionMode: 'sequential',
			replay: 'never',
			async execute(_toolCallId, params: ArtInspectArgs) {
				if (ctx.role !== 'art_supervisor') {
					return artError<ArtInspectDetails>(
						`权限不足：美术视觉验收仅限美术总监执行，当前角色为「${roleDisplayName(ctx.role)}」。`,
						{
							assetId: params.assetId,
							versionId: params.versionId,
							verdict: params.verdict,
							feedback: params.feedback,
						},
					)
				}

				const existingAsset = ctx.project.store.getAsset(
					ctx.workId,
					params.assetId,
				)
				if (params.verdict !== 'desensitize_proposal') {
					if (!existingAsset) {
						return artError<ArtInspectDetails>(
							`未找到资产「${params.assetId}」，无法完成验收。`,
							{
								assetId: params.assetId,
								versionId: params.versionId,
								verdict: params.verdict,
								feedback: params.feedback,
							},
						)
					}
					if (!params.versionId) {
						return artError<ArtInspectDetails>(
							'执行通过或驳回验收时必须提供候选版本编号（versionId）。',
							{
								assetId: params.assetId,
								verdict: params.verdict,
								feedback: params.feedback,
							},
						)
					}
				}

				let version: AssetVersionRecord | undefined
				if (params.versionId) {
					version = ctx.project.store.getAssetVersion(params.versionId)
					if (
						!version ||
						version.workId !== ctx.workId ||
						version.assetId !== params.assetId
					) {
						return artError<ArtInspectDetails>(
							`未找到资产「${params.assetId}」对应的候选版本「${params.versionId}」。`,
							{
								assetId: params.assetId,
								versionId: params.versionId,
								verdict: params.verdict,
								feedback: params.feedback,
							},
						)
					}
				}

				if (params.verdict === 'pass') {
					const scoreValues = Object.values(params.scores)
					const allStylePass = Object.values(params.styleItems).every(
						(item) => item.pass,
					)
					if (
						scoreValues.some((score) => score < 0.5) ||
						!allStylePass ||
						params.failedChecks.length > 0
					) {
						return artError<ArtInspectDetails>(
							'验收结论不一致：存在低于 0.5 的维度评分、未通过的画风细项或失败检查项，不能判定为通过。',
							{
								assetId: params.assetId,
								versionId: params.versionId,
								verdict: params.verdict,
								feedback: params.feedback,
							},
						)
					}

					const activePath = defaultAssetFilePath(
						ctx.volumeId,
						ctx.workId,
						params.assetId,
					)
					const targetVersionId = params.versionId as string
					const targetVersion = version as AssetVersionRecord
					const versionBytes = await readOptionalProjectBytes(
						ctx.project,
						targetVersion.filePath,
					)
					if (versionBytes) {
						await ctx.project.writeFile(activePath, versionBytes)
					}
					const adopted = ctx.project.store.adoptAssetVersion(
						ctx.workId,
						params.assetId,
						targetVersionId,
						{ activeFilePath: activePath },
					)
					ctx.project.store.upsertAsset({
						workId: ctx.workId,
						assetId: params.assetId,
						kind: adopted.asset.kind,
						scopeLevel: adopted.asset.scopeLevel,
						scopeId: adopted.asset.scopeId,
						baseAssetId: adopted.asset.baseAssetId ?? undefined,
						filePath: activePath,
						status: 'drawn',
						activeVersionId: targetVersionId,
						revision: adopted.asset.revision,
						depicts: adopted.asset.depicts ?? undefined,
						metadata: {
							...adopted.asset.metadata,
							inspectionSummary: sanitizeCardText(
								params.feedback || '美术总监视觉验收通过。',
							),
							auditScores: params.scores,
							styleItems: params.styleItems,
						},
					})
					if (
						adopted.asset.kind === 'character' ||
						adopted.asset.kind === 'expression' ||
						adopted.asset.kind === 'location' ||
						adopted.asset.kind === 'variant' ||
						adopted.asset.kind === 'cg'
					) {
						await upsertWorkAssetRegistryEntry(ctx.project, workScope(ctx), {
							id: params.assetId,
							type: adopted.asset.kind,
							path: activePath,
							status: 'drawn',
							aliases: [],
						})
					}

					return {
						content: [
							{
								type: 'text',
								text: `资产「${assetCardLabel(params.assetId)}」版本「${targetVersionId}」验收通过，已设为当前可用版本。`,
							},
						],
						details: {
							assetId: params.assetId,
							versionId: params.versionId,
							verdict: 'pass',
							feedback: params.feedback,
						},
					}
				}

				if (params.verdict === 'reject') {
					const targetAsset = existingAsset as AssetRecord
					const targetVersionId = params.versionId as string
					ctx.project.store.rejectAssetVersion(targetVersionId)
					let placeholderGenerated = false
					if (params.retriesExhausted) {
						const placeholderKind =
							targetAsset.kind === 'character' ||
							targetAsset.kind === 'expression'
								? 'character'
								: targetAsset.kind === 'location' ||
										targetAsset.kind === 'variant'
									? 'location'
									: 'cg'
						const placeholderBytes =
							await generatePlaceholderWebp(placeholderKind)
						await ctx.project.writeFile(targetAsset.filePath, placeholderBytes)
						ctx.project.store.updateAssetStatus(
							ctx.workId,
							params.assetId,
							'needs_attention',
							{ bumpRevision: true },
						)
						placeholderGenerated = true
					}
					const latest = ctx.project.store.getAsset(ctx.workId, params.assetId)
					if (latest) {
						ctx.project.store.upsertAsset({
							workId: ctx.workId,
							assetId: latest.assetId,
							kind: latest.kind,
							scopeLevel: latest.scopeLevel,
							scopeId: latest.scopeId,
							baseAssetId: latest.baseAssetId ?? undefined,
							filePath: latest.filePath,
							status: latest.status,
							activeVersionId: latest.activeVersionId ?? undefined,
							revision: latest.revision,
							depicts: latest.depicts ?? undefined,
							metadata: {
								...latest.metadata,
								inspectionSummary: sanitizeCardText(params.feedback),
								failedChecks: params.failedChecks,
								auditScores: params.scores,
								styleItems: params.styleItems,
							},
						})
					}

					return {
						content: [
							{
								type: 'text',
								text: placeholderGenerated
									? `已驳回版本「${params.versionId}」，因重试次数已耗尽，已生成「需要处理」占位图并标记资产需人工关注。`
									: `已驳回资产「${params.assetId}」版本「${params.versionId}」：${sanitizeCardText(params.feedback)}`,
							},
						],
						details: {
							assetId: params.assetId,
							versionId: params.versionId,
							verdict: 'reject',
							feedback: params.feedback,
							placeholderGenerated,
						},
					}
				}

				if (!params.desensitizeProposal) {
					return artError<ArtInspectDetails>(
						'提交降敏确认提案时必须提供 desensitizeProposal（含原因、原视觉描述与降敏后方案）。',
						{
							assetId: params.assetId,
							versionId: params.versionId,
							verdict: params.verdict,
							feedback: params.feedback,
						},
					)
				}

				const producerSession = findOrCreateProducerSession(
					ctx.project,
					ctx.workId,
				)
				const proposalId = randomUUID()
				const title = `确认降敏调整「${assetCardLabel(params.assetId)}」`
				const summary = sanitizeCardText(params.desensitizeProposal.reason)
				const fields: UiCardField[] = [
					{ label: '目标资产', value: assetCardLabel(params.assetId) },
					{ label: '降敏原因', value: summary },
					{
						label: '原视觉方案',
						value: sanitizeCardText(params.desensitizeProposal.originalVisual),
					},
					{
						label: '建议调整方案',
						value: sanitizeCardText(params.desensitizeProposal.proposedVisual),
					},
				]

				const confirmCard: UiCard = {
					cardId: proposalId,
					kind: 'proposal',
					status: 'pending_confirm',
					title: sanitizeCardText(title),
					summary,
					fields,
					assetIds: [params.assetId],
					actions: [
						{
							id: 'desensitize_confirm',
							label: '确认降敏调整',
							kind: 'danger',
							actionType: 'desensitize_confirm',
							payload: { proposalId, assetId: params.assetId },
						},
						{
							id: 'approve',
							label: '确认执行',
							kind: 'primary',
							actionType: 'approve_proposal',
							payload: { proposalId },
						},
						{
							id: 'reject',
							label: '拒绝',
							kind: 'secondary',
							actionType: 'reject_proposal',
							payload: { proposalId },
						},
					],
				}
				const cardEntry = persistUiCard(
					ctx.project,
					producerSession.sessionId,
					confirmCard,
					{ actor: 'assistant' },
				)
				const proposal = ctx.project.store.createProposal({
					proposalId,
					workId: ctx.workId,
					sessionId: producerSession.sessionId,
					entryId: cardEntry.entryId,
					actionKind: 'art.desensitize',
					tier: 'confirm',
					status: 'pending',
					targetKind: 'asset',
					targetId: params.assetId,
					targetRevision: existingAsset?.revision ?? 0,
					summary: {
						title,
						summary,
						fields,
						payload: {
							assetId: params.assetId,
							...(params.versionId ? { versionId: params.versionId } : {}),
							...params.desensitizeProposal,
						},
					},
				})
				ctx.project.store.updateSessionStatus(
					producerSession.sessionId,
					'waiting_confirm',
				)
				ctx.project.store.emitSyncEntry({
					workId: ctx.workId,
					sessionId: producerSession.sessionId,
					actor: ctx.role,
					summary: {
						kind: 'art_desensitize_proposal',
						proposalId: proposal.proposalId,
						assetId: params.assetId,
						reason: summary,
					},
				})

				return {
					content: [
						{
							type: 'text',
							text: `已生成降敏确认提案「${title}」（编号 ${proposal.proposalId}），等待创作者确认后执行。`,
						},
					],
					details: {
						assetId: params.assetId,
						...(params.versionId ? { versionId: params.versionId } : {}),
						verdict: 'desensitize_proposal',
						feedback: params.feedback,
						proposal,
						proposalTitle: title,
						proposalSummary: summary,
						proposalFields: fields,
					},
				}
			},
			present(args, result, context): UiCard {
				if (context.status === 'error' || result?.isError) {
					return {
						kind: 'review',
						status: 'error',
						title: '美术验收失败',
						summary: sanitizeCardText(
							result?.content[0]?.type === 'text'
								? result.content[0].text
								: '提交美术验收结论时发生异常。',
						),
						assetIds: [args.assetId],
					}
				}
				if (!result?.details) {
					return {
						kind: 'review',
						status: 'running',
						title: '正在提交美术验收结论',
						summary: `正在处理资产「${sanitizeCardText(args.assetId)}」的验收结果…`,
						assetIds: [args.assetId],
					}
				}

				const { details } = result
				if (details.verdict === 'desensitize_proposal') {
					const proposalId = details.proposal?.proposalId
					return {
						...(proposalId ? { cardId: proposalId } : {}),
						kind: 'proposal',
						status: 'pending_confirm',
						title: sanitizeCardText(
							details.proposalTitle ??
								`确认降敏调整「${assetCardLabel(details.assetId)}」`,
						),
						summary: sanitizeCardText(
							details.proposalSummary ?? details.feedback,
						),
						fields: details.proposalFields,
						assetIds: [details.assetId],
						...(proposalId
							? {
									actions: [
										{
											id: 'desensitize_confirm',
											label: '确认降敏调整',
											kind: 'danger',
											actionType: 'desensitize_confirm',
											payload: {
												proposalId,
												assetId: details.assetId,
											},
										},
										{
											id: 'approve',
											label: '确认执行',
											kind: 'primary',
											actionType: 'approve_proposal',
											payload: { proposalId },
										},
										{
											id: 'reject',
											label: '拒绝',
											kind: 'secondary',
											actionType: 'reject_proposal',
											payload: { proposalId },
										},
									],
								}
							: {}),
					}
				}

				const passed = details.verdict === 'pass'
				const failedText = args.failedChecks
					.map((check) => CHECK_LABELS[check])
					.join('、')
				return {
					kind: 'review',
					status: passed ? 'success' : 'warning',
					title: passed ? '美术验收通过' : '美术验收驳回',
					summary: passed
						? `资产「${details.assetLabel ?? assetCardLabel(details.assetId)}」版本已通过审核并正式采用。`
						: details.placeholderGenerated
							? `版本已驳回且重试耗尽，已生成占位图并标记资产为「需要处理」。`
							: `版本已驳回：${sanitizeCardText(details.feedback)}`,
					assetIds: [details.assetId],
					fields: [
						{
							label: '资产',
							value: details.assetLabel ?? assetCardLabel(details.assetId),
						},
						...(details.versionId
							? [
									{
										label: '验收版本',
										value: versionCardLabel(
											ctx.project,
											ctx.workId,
											details.assetId,
											details.versionId,
										),
									},
								]
							: []),
						{
							label: '验收意见',
							value: sanitizeCardText(
								details.feedback || (passed ? '符合标准' : '需重绘'),
							),
						},
						...(failedText
							? [{ label: '未通过项', value: sanitizeCardText(failedText) }]
							: []),
					],
				}
			},
		},
	)

	return [assetsRead, artDirect, artPaint, artInspect] as CrewTool[]
}
