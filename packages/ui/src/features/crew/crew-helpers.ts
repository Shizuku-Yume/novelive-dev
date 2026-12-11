import {
	type AnchorKindDto,
	type BibleAssetDto,
	type BibleAssetsListOutput,
	type CanvasKindDto,
	type CrewOverviewDto,
	type CrewRoleDto,
	formatAttachmentUrl,
	type MessageFocusDto,
	type MessageFocusKindDto,
	type SessionOriginDto,
	type SessionStatusDto,
	type SessionSummaryDto,
	type StructuredRuntimeErrorDto,
	type UiCardDto,
	type WorkStatusDto,
} from '@novelive/creator/contract'
import {
	CREW_ROLE_META,
	type CrewCardKind,
	type SessionListItemTone,
	type StatusTagTone,
} from '../../components'
import { assetLabelInfoFromBible, formatAssetLabel } from '../../format/asset'
import { formatChapterLabel, formatVolumeLabel } from '../../format/chapter'
import { formatErrorText, humanizeError } from '../../format/errors'
import { msg, scoped } from '../../i18n'

const t = scoped('crew')

export type CrewChapterSummary = CrewOverviewDto['chapters'][number]

export interface TopicScopeOption {
	readonly id: string
	readonly label: string
}

export const TOPIC_SCOPE_OPTIONS: readonly TopicScopeOption[] = [
	{ id: 'rules', label: msg('规则调整') },
	{ id: 'bible', label: msg('角色与设定') },
	{ id: 'style_pacing', label: msg('文风与节奏') },
	{ id: 'visual', label: msg('视觉统一') },
	{ id: 'workflow', label: msg('工作流安排') },
]

export function getRoleLabel(role: CrewRoleDto): string {
	return CREW_ROLE_META[role]?.label ?? role
}

export function getWorkStatusMeta(status: WorkStatusDto): {
	label: string
	tone: StatusTagTone
} {
	switch (status) {
		case 'running':
			return { label: t('制作中'), tone: 'active' }
		case 'waiting_confirm':
			return { label: t('待确认'), tone: 'warning' }
		case 'queued':
			return { label: t('排队中'), tone: 'neutral' }
		case 'paused':
			return { label: t('已暂停'), tone: 'neutral' }
		case 'needs_attention':
			return { label: t('需要处理'), tone: 'error' }
		case 'done':
			return { label: t('已完成'), tone: 'success' }
		default:
			return { label: t('空闲'), tone: 'neutral' }
	}
}

export function getSessionStatusMeta(status: SessionStatusDto): {
	label: string
	tone: StatusTagTone
	itemTone: SessionListItemTone
} {
	switch (status) {
		case 'running':
			return { label: t('制作中'), tone: 'active', itemTone: 'default' }
		case 'waiting_confirm':
			return { label: t('待确认'), tone: 'warning', itemTone: 'warning' }
		case 'done':
			return { label: t('已完成'), tone: 'success', itemTone: 'default' }
		case 'interrupted':
			return { label: t('已中断'), tone: 'warning', itemTone: 'warning' }
		case 'error':
			return { label: t('需要处理'), tone: 'error', itemTone: 'error' }
		default:
			return { label: t('空闲'), tone: 'neutral', itemTone: 'default' }
	}
}

export function getOriginLabel(origin: SessionOriginDto): string {
	switch (origin) {
		case 'pipeline':
			return t('常规流程调度')
		case 'producer':
			return t('由制片调度')
		default:
			return t('由你发起')
	}
}

export function getAnchorKindLabel(kind: AnchorKindDto): string {
	switch (kind) {
		case 'work':
			return t('作品主线')
		case 'import':
			return t('导入与原文')
		case 'volume':
			return t('分卷与设定集')
		case 'bible':
			return t('设定集')
		case 'chapter':
			return t('章节')
		case 'style':
			return t('画风')
		case 'character':
			return t('角色')
		case 'location':
			return t('地点')
		case 'cg':
			return t('章节 CG')
		case 'rule_topic':
			return t('专项讨论')
	}
}

export function formatAnchorLabel(
	session: Pick<SessionSummaryDto, 'anchorKind' | 'anchorId' | 'title'>,
	chapters?: readonly CrewChapterSummary[],
	bibleAssets?: BibleAssetsListOutput | null,
): string {
	if (session.anchorKind === 'chapter' && chapters?.length) {
		const ch = chapters.find((item) => item.chapterId === session.anchorId)
		if (ch) {
			return formatChapterLabel({ index: ch.seq, title: ch.title })
		}
	}
	if (
		(session.anchorKind === 'character' ||
			session.anchorKind === 'location' ||
			session.anchorKind === 'cg' ||
			session.anchorKind === 'style') &&
		bibleAssets
	) {
		const info = assetLabelInfoFromBible({
			characters: bibleAssets.bible.character,
			locations: bibleAssets.bible.location,
		})
		const label = formatAssetLabel(session.anchorId, info)
		if (label) return label
	}
	if (session.title.trim()) return session.title
	return getAnchorKindLabel(session.anchorKind)
}

export function getDefaultAnchorForRole(
	role: CrewRoleDto,
	workId: string,
	overview?: CrewOverviewDto | null,
): {
	anchorKind: AnchorKindDto
	anchorId: string
	title: string
} {
	const firstChapter = overview?.chapters[0]
	switch (role) {
		case 'producer':
			return {
				anchorKind: 'work',
				anchorId: workId,
				title: t('作品主线'),
			}
		case 'archivist':
			return {
				anchorKind: 'volume',
				anchorId: overview?.volumeId || workId,
				title: t('分卷与设定集'),
			}
		case 'writer':
		case 'reviewer':
		case 'director':
			if (firstChapter) {
				return {
					anchorKind: 'chapter',
					anchorId: firstChapter.chapterId,
					title: formatChapterLabel({
						index: firstChapter.seq,
						title: firstChapter.title,
					}),
				}
			}
			return {
				anchorKind: 'work',
				anchorId: workId,
				title: getRoleLabel(role),
			}
		case 'painter':
		case 'art_supervisor':
			return {
				anchorKind: 'style',
				anchorId: 'style',
				title: role === 'painter' ? t('画风与视觉') : t('视觉监修'),
			}
	}
}

export interface SessionGroup {
	readonly key: string
	readonly label: string
	readonly sessions: SessionSummaryDto[]
}

export function groupSessionsByRole(
	role: CrewRoleDto,
	sessions: readonly SessionSummaryDto[],
): SessionGroup[] {
	const sorted = [...sessions].sort((a, b) => {
		const aActive =
			a.status === 'running' ||
			a.status === 'waiting_confirm' ||
			a.status === 'interrupted' ||
			a.status === 'error'
		const bActive =
			b.status === 'running' ||
			b.status === 'waiting_confirm' ||
			b.status === 'interrupted' ||
			b.status === 'error'
		if (aActive !== bActive) return aActive ? -1 : 1
		return b.updatedAt - a.updatedAt
	})

	if (role === 'producer') {
		const main = sorted.filter((s) => s.anchorKind !== 'rule_topic')
		const topics = sorted.filter((s) => s.anchorKind === 'rule_topic')
		return [
			{ key: 'work', label: t('作品主线'), sessions: main },
			{ key: 'rule_topic', label: t('专项讨论'), sessions: topics },
		].filter((g) => g.sessions.length > 0)
	}

	if (role === 'archivist') {
		const imports = sorted.filter((s) => s.anchorKind === 'import')
		const volumes = sorted.filter(
			(s) => s.anchorKind !== 'import' && s.anchorKind !== 'rule_topic',
		)
		const topics = sorted.filter((s) => s.anchorKind === 'rule_topic')
		return [
			{ key: 'import', label: t('导入与原文'), sessions: imports },
			{ key: 'volume', label: t('分卷与设定集'), sessions: volumes },
			{ key: 'rule_topic', label: t('专项讨论'), sessions: topics },
		].filter((g) => g.sessions.length > 0)
	}

	if (role === 'writer' || role === 'reviewer' || role === 'director') {
		const topics = sorted.filter((s) => s.anchorKind === 'rule_topic')
		const nonTopics = sorted.filter((s) => s.anchorKind !== 'rule_topic')
		const ongoing = nonTopics.filter((s) => s.status !== 'done')
		const completed = nonTopics.filter((s) => s.status === 'done')
		return [
			{ key: 'ongoing', label: t('进行中与待处理'), sessions: ongoing },
			{ key: 'completed', label: t('已完成'), sessions: completed },
			{ key: 'rule_topic', label: t('专项讨论'), sessions: topics },
		].filter((g) => g.sessions.length > 0)
	}

	// painter / art_supervisor
	const styles = sorted.filter((s) => s.anchorKind === 'style')
	const characters = sorted.filter((s) => s.anchorKind === 'character')
	const locations = sorted.filter((s) => s.anchorKind === 'location')
	const cgs = sorted.filter(
		(s) => s.anchorKind === 'cg' || s.anchorKind === 'chapter',
	)
	const topics = sorted.filter((s) => s.anchorKind === 'rule_topic')
	const others = sorted.filter(
		(s) =>
			s.anchorKind !== 'style' &&
			s.anchorKind !== 'character' &&
			s.anchorKind !== 'location' &&
			s.anchorKind !== 'cg' &&
			s.anchorKind !== 'chapter' &&
			s.anchorKind !== 'rule_topic',
	)
	return [
		{ key: 'style', label: t('画风'), sessions: styles },
		{ key: 'character', label: t('角色'), sessions: characters },
		{ key: 'location', label: t('地点'), sessions: locations },
		{ key: 'cg', label: t('章节 CG'), sessions: cgs },
		{ key: 'other', label: t('其他素材'), sessions: others },
		{ key: 'rule_topic', label: t('专项讨论'), sessions: topics },
	].filter((g) => g.sessions.length > 0)
}

export function formatSessionSubtitle(
	session: SessionSummaryDto,
	volumeLabel?: string,
): string {
	const parts: string[] = [getOriginLabel(session.origin)]
	if (volumeLabel && session.anchorKind === 'chapter') {
		parts.push(volumeLabel)
	}
	if (session.pendingConfirmCount && session.pendingConfirmCount > 0) {
		parts.push(t('{{count}} 项待确认', { count: session.pendingConfirmCount }))
	}
	return parts.join(' · ')
}

export function resolveVolumeLabelForWork(
	volumeIndex?: number,
	volumeTitle?: string,
): string | undefined {
	if (!volumeIndex && !volumeTitle) return undefined
	return formatVolumeLabel({ index: volumeIndex, title: volumeTitle })
}

export function mapUiCardKind(kind: UiCardDto['kind']): CrewCardKind {
	switch (kind) {
		case 'proposal':
			return 'confirm'
		case 'error':
			return 'error'
		case 'tool_progress':
			return 'task'
		default:
			return 'info'
	}
}

export function mapUiCardStatus(status: UiCardDto['status']): {
	label: string
	tone: StatusTagTone
	busy?: boolean
} {
	switch (status) {
		case 'running':
			return { label: t('进行中'), tone: 'active', busy: true }
		case 'success':
			return { label: t('已完成'), tone: 'success' }
		case 'warning':
			return { label: t('需注意'), tone: 'warning' }
		case 'error':
			return { label: t('执行异常'), tone: 'error' }
		case 'pending_confirm':
			return { label: t('待确认'), tone: 'warning' }
		case 'approved':
			return { label: t('已确认'), tone: 'success' }
		case 'rejected':
			return { label: t('已拒绝'), tone: 'neutral' }
		case 'undone':
			return { label: t('已撤销'), tone: 'neutral' }
	}
}

const RAW_JSON_RE = /^\s*[[{][\s\S]*[\]}]\s*$/
const INLINE_JSON_KV_RE = /\{[^{}]*"[a-zA-Z0-9_]+"[^{}]*:[^{}]*\}/
const INLINE_JSON_ARRAY_RE =
	/\[[^[\]]*\{[^{}]*"[a-zA-Z0-9_]+"[^{}]*:[^[\]]*\][^[\]]*\]/
const INTERNAL_ERROR_CODE_RE =
	/\b(?:tool_loop_stall|model_stream_idle|model_repetition_stall|context_overflow|auth_failed|insufficient_balance|content_policy|model_unsupported|network_error|invalid_config|invalid_state|image_generation_failed|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|ECONNRESET|SQLITE_[A-Z_]+|ERR_[A-Z0-9_]+|TypeError|SyntaxError|ReferenceError|RangeError|UnhandledPromiseRejection)\b/
const STACK_TRACE_RE =
	/(?:^\s*at\s+\S+\s+\(|^\s*(?:Error|TypeError|SyntaxError):\s+)/m

const PARENTHESIZED_UUID_RE =
	/[(（][^()（）]*[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[^()（）]*[)）]/gi
const STYLE_UUID_RE =
	/\bstyle:\s*[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi
const BARE_UUID_RE =
	/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi

function stripInternalUuidReferences(text: string): string {
	return text
		.replace(PARENTHESIZED_UUID_RE, '')
		.replace(STYLE_UUID_RE, '')
		.replace(BARE_UUID_RE, '')
		.replace(/[ \t]{2,}/g, ' ')
		.replace(/[ \t]+([，。；：！？、,.;:!?）)])/g, '$1')
}

const INLINE_CODE_TRANSLATIONS: Readonly<Record<string, string>> = {
	tool_loop_stall: msg('操作循环卡住'),
	model_stream_idle: msg('模型响应超时'),
	model_repetition_stall: msg('模型输出重复'),
	context_overflow: msg('上下文长度超限'),
	auth_failed: msg('模型鉴权失败'),
	insufficient_balance: msg('模型额度不足'),
	content_policy: msg('内容安全审核拦截'),
	model_unsupported: msg('模型不支持当前能力'),
	network_error: msg('网络连接异常'),
	invalid_config: msg('模型配置无效'),
	invalid_state: msg('当前状态暂不支持此操作'),
	image_generation_failed: msg('图像生成失败'),
}

function replaceInlineErrorCodes(text: string): string {
	return text.replace(INTERNAL_ERROR_CODE_RE, (token) => {
		const mapped = INLINE_CODE_TRANSLATIONS[token]
		return mapped ? t(mapped) : t('系统异常')
	})
}

export function isRawOrUntranslated(value: string | undefined): boolean {
	if (!value) return true
	const trimmed = value.trim()
	if (!trimmed) return true
	if (RAW_JSON_RE.test(trimmed)) return true
	if (INLINE_JSON_KV_RE.test(trimmed) || INLINE_JSON_ARRAY_RE.test(trimmed)) {
		return true
	}
	if (INTERNAL_ERROR_CODE_RE.test(trimmed) || STACK_TRACE_RE.test(trimmed)) {
		return true
	}
	// Pure ASCII snake_case or technical identifier token
	if (/^[a-z0-9_.:-]+$/i.test(trimmed)) return true
	return false
}

export function sanitizeCrewText(
	value: string | undefined,
	fallback: string,
): string {
	const safeFallback = stripInternalUuidReferences(fallback).trim()
	if (!value) return safeFallback
	const trimmed = stripInternalUuidReferences(value.trim()).trim()
	if (!trimmed) return safeFallback
	if (RAW_JSON_RE.test(trimmed)) {
		try {
			JSON.parse(trimmed)
			return safeFallback
		} catch {
			if (INLINE_JSON_KV_RE.test(trimmed)) return safeFallback
		}
	}
	if (INLINE_JSON_KV_RE.test(trimmed) || INLINE_JSON_ARRAY_RE.test(trimmed)) {
		const stripped = trimmed
			.replace(INLINE_JSON_ARRAY_RE, '')
			.replace(INLINE_JSON_KV_RE, '')
			.replace(/[:：]\s*$/, '')
			.trim()
		if (!stripped || /^[a-z0-9_.:-]+$/i.test(stripped)) return safeFallback
		return replaceInlineErrorCodes(stripped)
	}
	if (STACK_TRACE_RE.test(trimmed)) {
		return safeFallback
	}
	if (INTERNAL_ERROR_CODE_RE.test(trimmed)) {
		if (/^[a-z0-9_.:-\s]+$/i.test(trimmed)) return safeFallback
		return replaceInlineErrorCodes(trimmed)
	}
	if (/^[a-z]+_[a-z0-9_]+$/i.test(trimmed)) {
		return safeFallback
	}
	return trimmed
}

export function sanitizeStreamText(value: string): string {
	if (!value) return ''
	const trimmed = value.trim()
	if (!trimmed) return ''
	if (RAW_JSON_RE.test(trimmed)) {
		try {
			JSON.parse(trimmed)
			return ''
		} catch {
			// streaming partial JSON object check
			if (INLINE_JSON_KV_RE.test(trimmed)) return ''
		}
	}
	const withoutInlineJson = value
		.replace(INLINE_JSON_ARRAY_RE, '')
		.replace(INLINE_JSON_KV_RE, '')
	if (STACK_TRACE_RE.test(withoutInlineJson)) {
		return t('执行过程中出现异常，正在整理结果…')
	}
	return replaceInlineErrorCodes(stripInternalUuidReferences(withoutInlineJson))
}
type RuntimeErrorCode = StructuredRuntimeErrorDto['code']

function getRuntimeErrorDefaults(code: RuntimeErrorCode): {
	title: string
	message: string
	suggestion: string
} {
	switch (code) {
		case 'tool_loop_stall':
			return {
				title: t('操作循环卡住'),
				message: t('助手多次重复相同操作但未取得进展，已暂停本轮执行。'),
				suggestion: t('可以补充更明确的指示后重试，或切换模型后再试。'),
			}
		case 'model_stream_idle':
			return {
				title: t('模型响应超时'),
				message: t('模型长时间未返回新的内容，已中断本次请求。'),
				suggestion: t('请重试当前会话，或检查网络连接与模型服务状态。'),
			}
		case 'model_repetition_stall':
			return {
				title: t('模型输出陷入重复'),
				message: t('检测到模型连续输出重复内容，已自动中止本轮生成。'),
				suggestion: t('请重试或调整提示后继续，必要时可切换模型。'),
			}
		case 'context_overflow':
			return {
				title: t('上下文长度超出上限'),
				message: t('当前对话历史过长，超出了所选模型的上下文窗口。'),
				suggestion: t('可开启新的专项讨论或切换上下文更大的模型。'),
			}
		case 'auth_failed':
			return {
				title: t('模型鉴权失败'),
				message: t('当前模型服务的密钥无效或已过期。'),
				suggestion: t('请前往「设置 → 模型」检查密钥与连接配置。'),
			}
		case 'insufficient_balance':
			return {
				title: t('模型额度不足'),
				message: t('当前服务商账户余额或配额不足，无法继续调用。'),
				suggestion: t('请充值或更换可用的模型提供商后重试。'),
			}
		case 'content_policy':
			return {
				title: t('内容触发安全审核'),
				message: t('当前描述触发了模型服务商的内容安全拦截。'),
				suggestion: t('可点击确认降敏调整表述后重试，或手动修改相关描述。'),
			}
		case 'model_unsupported':
			return {
				title: t('当前模型不支持此能力'),
				message: t('所选模型不支持本步骤所需的图像或工具调用能力。'),
				suggestion: t('请在「规则与模型」中为该角色更换支持对应能力的模型。'),
			}
		case 'network_error':
			return {
				title: t('网络连接异常'),
				message: t('无法连接到模型服务，请检查网络或代理设置。'),
				suggestion: t('确认网络畅通后点击重试。'),
			}
		case 'aborted':
			return {
				title: t('本次运行已停止'),
				message: t('当前任务已被手动中止，已完成的内容已保留。'),
				suggestion: t('可以直接发送新消息继续，或点击重试。'),
			}
		case 'invalid_state':
			return {
				title: t('当前状态暂不支持此操作'),
				message: t('任务所处阶段与请求的操作不匹配，已安全拦截。'),
				suggestion: t('请刷新当前状态或回到制片主线确认进度。'),
			}
		default:
			return {
				title: t('运行遇到意外问题'),
				message: t('本次执行未能顺利完成，请稍后重试。'),
				suggestion: t('如反复出现，可尝试重试或切换模型。'),
			}
	}
}

export function resolveRuntimeErrorCopy(err: StructuredRuntimeErrorDto): {
	title: string
	message: string
	suggestion: string
} {
	const defaults = getRuntimeErrorDefaults(err.code)
	return {
		title: isRawOrUntranslated(err.title) ? defaults.title : err.title,
		message: isRawOrUntranslated(err.message) ? defaults.message : err.message,
		suggestion: isRawOrUntranslated(err.suggestion)
			? defaults.suggestion
			: err.suggestion,
	}
}

export function getFocusCategoryLabel(kind: MessageFocusKindDto): string {
	switch (kind) {
		case 'chapter':
			return t('章节')
		case 'scene':
			return t('场次')
		case 'sentence':
			return t('台词')
		case 'paragraph':
			return t('段落')
		case 'asset':
			return t('素材')
		case 'asset_version':
			return t('版本')
		case 'character':
			return t('角色')
		case 'location':
			return t('地点')
		case 'cg':
			return t('章节 CG')
		case 'style':
			return t('画风')
		case 'glossary':
			return t('术语')
		case 'timeline':
			return t('时间线')
		case 'relation':
			return t('关系')
		case 'foreshadowing':
			return t('伏笔')
		case 'rule':
			return t('规则')
		default:
			return t('定位')
	}
}

export interface FocusCandidate {
	readonly key: string
	readonly focus: MessageFocusDto
	readonly category: string
	readonly label: string
	readonly subtitle?: string
	readonly thumbnailSrc?: string
}

export function toAssetResourceUrl(
	cachePath: string | null | undefined,
	revision?: number,
): string | undefined {
	if (!cachePath) return undefined
	if (
		typeof window === 'undefined' ||
		typeof window.novelive?.resourceUrl !== 'function'
	) {
		return undefined
	}
	const base = window.novelive.resourceUrl(cachePath)
	if (!revision || revision <= 0) return base
	return `${base}${base.includes('?') ? '&' : '?'}v=${revision}`
}

export function toAttachmentUrl(
	workId: string,
	relativePath: string,
	fallbackUrl?: string,
): string {
	if (
		typeof window !== 'undefined' &&
		typeof window.novelive?.attachmentUrl === 'function'
	) {
		return window.novelive.attachmentUrl(workId, relativePath)
	}
	if (relativePath) {
		return formatAttachmentUrl(workId, relativePath)
	}
	return fallbackUrl ?? ''
}

export function buildFocusCandidates(
	overview: CrewOverviewDto | null,
	bibleAssets: BibleAssetsListOutput | null,
): FocusCandidate[] {
	const candidates: FocusCandidate[] = []

	for (const ch of overview?.chapters ?? []) {
		const label = formatChapterLabel({ index: ch.seq, title: ch.title })
		candidates.push({
			key: `chapter:${ch.chapterId}`,
			category: getFocusCategoryLabel('chapter'),
			label,
			focus: {
				kind: 'chapter',
				id: ch.chapterId,
				label,
				chapterId: ch.chapterId,
			},
		})
	}

	const assetsById = new Map<string, BibleAssetDto>()
	for (const asset of bibleAssets?.assets ?? []) {
		assetsById.set(asset.assetId, asset)
	}

	const assetInfo = bibleAssets
		? assetLabelInfoFromBible({
				characters: bibleAssets.bible.character,
				locations: bibleAssets.bible.location,
			})
		: undefined

	if (bibleAssets) {
		for (const char of bibleAssets.bible.character) {
			const charAsset = bibleAssets.assets.find(
				(a) =>
					a.kind === 'character' &&
					(a.assetId === char.id || a.assetId.startsWith(`${char.id}/`)),
			)
			const label = char.name || t('未命名角色')
			candidates.push({
				key: `character:${char.id}`,
				category: getFocusCategoryLabel('character'),
				label,
				subtitle: char.identity || undefined,
				thumbnailSrc: toAssetResourceUrl(
					charAsset?.cachePath,
					charAsset?.revision,
				),
				focus: {
					kind: 'character',
					id: char.id,
					label,
					...(charAsset ? { assetId: charAsset.assetId } : {}),
				},
			})
		}

		for (const loc of bibleAssets.bible.location) {
			const locAsset = bibleAssets.assets.find(
				(a) =>
					a.kind === 'location' &&
					(a.assetId === loc.id || a.assetId.startsWith(`${loc.id}/`)),
			)
			const label = loc.name || t('未命名地点')
			candidates.push({
				key: `location:${loc.id}`,
				category: getFocusCategoryLabel('location'),
				label,
				subtitle: loc.description?.slice(0, 36) || undefined,
				thumbnailSrc: toAssetResourceUrl(
					locAsset?.cachePath,
					locAsset?.revision,
				),
				focus: {
					kind: 'location',
					id: loc.id,
					label,
					...(locAsset ? { assetId: locAsset.assetId } : {}),
				},
			})
		}

		for (const style of bibleAssets.bible.style) {
			const styleAsset = bibleAssets.assets.find((a) => a.kind === 'style')
			const label = style.description?.slice(0, 28) || t('画风基准')
			candidates.push({
				key: `style:${style.id}`,
				category: getFocusCategoryLabel('style'),
				label,
				thumbnailSrc: toAssetResourceUrl(
					styleAsset?.cachePath,
					styleAsset?.revision,
				),
				focus: {
					kind: 'style',
					id: style.id,
					label,
					...(styleAsset ? { assetId: styleAsset.assetId } : {}),
				},
			})
		}

		for (const asset of bibleAssets.assets) {
			if (asset.kind !== 'cg' && asset.kind !== 'illustration') continue
			const label = formatAssetLabel(asset.assetId, assetInfo)
			candidates.push({
				key: `asset:${asset.assetId}`,
				category: getFocusCategoryLabel(asset.kind === 'cg' ? 'cg' : 'asset'),
				label,
				thumbnailSrc: toAssetResourceUrl(asset.cachePath, asset.revision),
				focus: {
					kind: asset.kind === 'cg' ? 'cg' : 'asset',
					id: asset.assetId,
					label,
					assetId: asset.assetId,
				},
			})
		}

		for (const term of bibleAssets.bible.glossary.slice(0, 24)) {
			const label = term.written || term.original
			if (!label) continue
			candidates.push({
				key: `glossary:${term.id}`,
				category: getFocusCategoryLabel('glossary'),
				label,
				subtitle: term.original !== label ? term.original : undefined,
				focus: {
					kind: 'glossary',
					id: term.id,
					label,
				},
			})
		}

		for (const item of bibleAssets.bible.timeline.slice(0, 16)) {
			if (!item.event) continue
			candidates.push({
				key: `timeline:${item.id}`,
				category: getFocusCategoryLabel('timeline'),
				label: item.event.slice(0, 32),
				focus: {
					kind: 'timeline',
					id: item.id,
					label: item.event.slice(0, 32),
					chapterId: item.chapterId,
				},
			})
		}

		for (const fs of bibleAssets.bible.foreshadowing.slice(0, 16)) {
			if (!fs.description) continue
			candidates.push({
				key: `foreshadowing:${fs.id}`,
				category: getFocusCategoryLabel('foreshadowing'),
				label: fs.description.slice(0, 32),
				focus: {
					kind: 'foreshadowing',
					id: fs.id,
					label: fs.description.slice(0, 32),
					chapterId: fs.plantedChapter,
				},
			})
		}
	}

	candidates.push({
		key: 'rule:role-rules',
		category: getFocusCategoryLabel('rule'),
		label: t('当前角色长期规则'),
		focus: {
			kind: 'rule',
			id: 'role-rules',
			label: t('当前角色长期规则'),
		},
	})

	return candidates
}

export function assetAnchorKindFromAssetKind(kind: string): AnchorKindDto {
	switch (kind) {
		case 'style':
			return 'style'
		case 'character':
		case 'expression':
		case 'variant':
			return 'character'
		case 'location':
			return 'location'
		default:
			return 'cg'
	}
}

const BASE64_CHUNK = 32 * 1024

export async function fileToBase64(file: File): Promise<string> {
	const buffer = await file.arrayBuffer()
	const bytes = new Uint8Array(buffer)
	let binary = ''
	for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK) {
		binary += String.fromCharCode(
			...bytes.subarray(offset, offset + BASE64_CHUNK),
		)
	}
	return btoa(binary)
}

export function humanizeCrewActionError(cause: unknown): string {
	const formatted = formatErrorText(humanizeError(cause))
	return sanitizeCrewText(formatted, t('操作未能完成，请稍后重试。'))
}

export function isCanvasKind(
	value: string | null | undefined,
): value is CanvasKindDto {
	return (
		value === 'outline' ||
		value === 'illustrations' ||
		value === 'bible' ||
		value === 'visual_finalize'
	)
}

export function inferCanvasKind(card: UiCardDto): CanvasKindDto | null {
	for (const action of card.actions ?? []) {
		const explicit = action.payload?.canvasKind ?? action.payload?.canvas
		if (isCanvasKind(explicit)) return explicit
		const gateKey = action.payload?.gateKey
		if (gateKey === 'first_chapter_visual') return 'visual_finalize'
		if (isCanvasKind(gateKey)) return gateKey
	}

	const cardId = card.cardId ?? ''
	if (isCanvasKind(cardId)) return cardId
	const prefixMatch =
		/^(?:canvas[:_])?(outline|illustrations|bible|visual_finalize)(?:[:_].*)?$/.exec(
			cardId,
		)
	if (prefixMatch && isCanvasKind(prefixMatch[1])) {
		return prefixMatch[1]
	}

	if (card.kind !== 'error' && card.kind !== 'tool_progress') {
		const title = card.title ?? ''
		if (
			title.includes(msg('分卷与章节')) ||
			title.includes(msg('章节目录')) ||
			title.includes(msg('目录核对'))
		) {
			return 'outline'
		}
		if (title.includes(msg('原作插图')) || title.includes(msg('插图筛选'))) {
			return 'illustrations'
		}
		if (
			title.includes(msg('设定集核对')) ||
			title.includes(msg('作品设定集'))
		) {
			return 'bible'
		}
		if (
			title.includes(msg('首章视觉')) ||
			title.includes(msg('画风定稿')) ||
			title.includes(msg('首章角色定稿'))
		) {
			return 'visual_finalize'
		}
	}
	return null
}

export function getCanvasCardMeta(kind: CanvasKindDto): {
	title: string
	subtitle: string
} {
	switch (kind) {
		case 'outline':
			return {
				title: t('分卷与章节目录'),
				subtitle: t('在右侧画布核对分卷与章节标题，确认后开始读取'),
			}
		case 'illustrations':
			return {
				title: t('原作插图筛选'),
				subtitle: t('在右侧画布挑选要纳入参考的原作插图'),
			}
		case 'bible':
			return {
				title: t('作品设定集'),
				subtitle: t('在右侧画布检查角色、地点、画风与术语'),
			}
		case 'visual_finalize':
			return {
				title: t('首章视觉与画风定稿'),
				subtitle: t('在右侧画布选定画风样张与第一章角色立绘'),
			}
	}
}

export function formatEntryTimestamp(ms: number): string {
	if (!Number.isFinite(ms) || ms <= 0) return ''
	try {
		return new Intl.DateTimeFormat(undefined, {
			hour: '2-digit',
			minute: '2-digit',
		}).format(ms)
	} catch {
		return ''
	}
}
