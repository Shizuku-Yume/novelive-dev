import type {
	AssetVersionDto,
	BibleAssetDto,
	BibleAssetsListOutput,
} from '@novelive/creator/contract'
import type { StatusTagTone } from '../../components'
import { scoped } from '../../i18n'

const t = scoped('shared-dossier')

export type DossierCharacter =
	BibleAssetsListOutput['bible']['character'][number]
export type DossierLocation = BibleAssetsListOutput['bible']['location'][number]
export type DossierStyle = BibleAssetsListOutput['bible']['style'][number]
export type DossierGlossaryEntry =
	BibleAssetsListOutput['bible']['glossary'][number]

export type DossierScopeLevel = 'series' | 'volume' | 'work'
export type DossierJumpRole = 'painter' | 'art_supervisor'

const RAW_JSON_OBJECT_RE = /^\s*[[{][\s\S]*[\]}]\s*$/
const INLINE_JSON_KV_RE = /\{[^{}]*"[a-zA-Z0-9_]+"[^{}]*:[^{}]*\}/
const INTERNAL_CODE_OR_STACK_RE =
	/(?:\b(?:tool_loop_stall|model_stream_idle|model_repetition_stall|context_overflow|auth_failed|insufficient_balance|content_policy|model_unsupported|network_error|invalid_config|invalid_state|invalid_document|image_generation_failed|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|SQLITE_[A-Z_]+|ERR_[A-Z0-9_]+|TypeError|SyntaxError|ReferenceError|RangeError)\b|^\s*at\s+\S+\s+\()/m
const ENGLISH_SCHEMA_OR_ERROR_RE =
	/^(?:Invalid|Error|Failed|Cannot|Unexpected)(?:\s+|:\s*)|(?:^|[\s:])\/[a-zA-Z_][a-zA-Z0-9_]*(?:\/[a-zA-Z0-9_]+)+/m

export function sanitizeDossierText(
	value: string | null | undefined,
	fallback = '',
): string {
	if (!value) return fallback
	const trimmed = value.trim()
	if (!trimmed) return fallback
	if (RAW_JSON_OBJECT_RE.test(trimmed)) {
		try {
			JSON.parse(trimmed)
			return fallback
		} catch {
			// continue checking
		}
	}
	if (INLINE_JSON_KV_RE.test(trimmed)) return fallback
	if (INTERNAL_CODE_OR_STACK_RE.test(trimmed)) return fallback
	if (ENGLISH_SCHEMA_OR_ERROR_RE.test(trimmed)) return fallback
	if (/^[a-z]+_[a-z0-9_]+$/i.test(trimmed)) return fallback
	return trimmed
}

export function toAssetImageUrl(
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

export function assetMatchesEntity(
	asset: BibleAssetDto,
	entityId: string,
	kinds: readonly BibleAssetDto['kind'][],
): boolean {
	if (!kinds.includes(asset.kind)) return false
	if (asset.assetId === entityId) return true
	if (asset.assetId.startsWith(`${entityId}/`)) return true
	if (asset.baseAssetId === entityId) return true
	if (asset.baseAssetId?.startsWith(`${entityId}/`)) return true
	if (asset.depicts?.characters?.includes(entityId)) return true
	if (asset.depicts?.location === entityId) return true
	return false
}

export function resolveAssetStatusMeta(status: BibleAssetDto['status']): {
	label: string
	tone: StatusTagTone
} {
	switch (status) {
		case 'drawn':
			return { label: t('已定稿'), tone: 'success' }
		case 'pending':
			return { label: t('待绘制'), tone: 'neutral' }
		case 'placeholder':
			return { label: t('占位图'), tone: 'warning' }
		case 'stale':
			return { label: t('待重绘'), tone: 'warning' }
		case 'needs_attention':
			return { label: t('需要处理'), tone: 'error' }
	}
}

export function resolveEntryStatusMeta(status?: string): {
	label: string
	tone: StatusTagTone
} {
	switch (status) {
		case 'confirmed':
		case 'approved':
			return { label: t('已确认'), tone: 'success' }
		case 'conflict':
			return { label: t('冲突'), tone: 'error' }
		default:
			return { label: t('未核对'), tone: 'neutral' }
	}
}

export function resolveScopeLabel(scope?: DossierScopeLevel): string | null {
	switch (scope) {
		case 'series':
			return t('系列继承')
		case 'volume':
			return t('分卷继承')
		case 'work':
			return t('本作品')
		default:
			return null
	}
}

export function resolveVersionOriginLabel(
	origin: AssetVersionDto['origin'],
): string {
	return origin === 'user' ? t('本地上传') : t('画师绘制')
}

export function resolveVersionStatusLabel(
	status: AssetVersionDto['status'],
): string {
	switch (status) {
		case 'adopted':
			return t('已选')
		case 'candidate':
			return t('候选')
		case 'rejected':
			return t('历史')
	}
}
