import {
	arr,
	bool,
	int,
	map,
	obj,
	oneOf,
	opt,
	type Static,
	str,
} from '@earendil-works/pi-schema'

/**
 * 能力分片共用的基础件：实体/引用标识、角色与锚点枚举、结构化运行时错误、
 * UI 卡片与附件信息。本文件是 contract 层的叶子——只依赖
 * `@earendil-works/pi-schema`，不反向依赖任何其他分片。
 */

export const nonEmptyId = str({ minLength: 1 })

/**
 * Builds an Electron `novelive://attachment/...` URL for an attachment relative path.
 * Safely strips leading `attachments/` or `/` prefixes and rejects traversal/empty paths.
 */
export function formatAttachmentUrl(
	workIdValue: string,
	relativePath: string,
): string {
	const cleanedWorkId = workIdValue.trim()
	if (
		!cleanedWorkId ||
		cleanedWorkId === '.' ||
		cleanedWorkId === '..' ||
		cleanedWorkId.includes('/') ||
		cleanedWorkId.includes('\\') ||
		cleanedWorkId.includes('\0')
	) {
		throw new Error('附件作品标识无效')
	}
	let normalized = relativePath.trim().replace(/\\/g, '/')
	while (normalized.startsWith('/')) {
		normalized = normalized.slice(1)
	}
	if (normalized.startsWith('attachments/')) {
		normalized = normalized.slice('attachments/'.length)
	}
	const segments = normalized.split('/').filter(Boolean)
	if (
		segments.length === 0 ||
		segments.some((seg) => seg === '.' || seg === '..' || seg.includes('\0'))
	) {
		throw new Error('附件路径无效')
	}
	return `novelive://attachment/${encodeURIComponent(cleanedWorkId)}/${segments
		.map((seg) => encodeURIComponent(seg))
		.join('/')}`
}

export const crewRoles = [
	'producer',
	'archivist',
	'writer',
	'reviewer',
	'director',
	'painter',
	'art_supervisor',
] as const
export const crewRoleSchema = oneOf(crewRoles)
export type CrewRoleDto = Static<typeof crewRoleSchema>

export const ruleRoles = [...crewRoles, 'all'] as const
export const ruleRoleSchema = oneOf(ruleRoles)
export type RuleRoleDto = Static<typeof ruleRoleSchema>

export const anchorKinds = [
	'work',
	'import',
	'volume',
	'bible',
	'chapter',
	'style',
	'character',
	'location',
	'cg',
	'rule_topic',
] as const
export const anchorKindSchema = oneOf(anchorKinds)
export type AnchorKindDto = Static<typeof anchorKindSchema>

export const workStatuses = [
	'idle',
	'running',
	'waiting_confirm',
	'queued',
	'paused',
	'needs_attention',
	'done',
] as const
export const workStatusSchema = oneOf(workStatuses)
export type WorkStatusDto = Static<typeof workStatusSchema>

export const runtimeErrorCodes = [
	'tool_loop_stall',
	'model_stream_idle',
	'model_repetition_stall',
	'context_overflow',
	'auth_failed',
	'insufficient_balance',
	'content_policy',
	'model_unsupported',
	'network_error',
	'aborted',
	'invalid_state',
	'unknown',
] as const

export const runtimeErrorActions = [
	'retry',
	'switch_model',
	'open_settings',
	'desensitize_confirm',
	'none',
] as const

export const structuredRuntimeErrorSchema = obj({
	code: oneOf(runtimeErrorCodes),
	title: str(),
	message: str(),
	suggestion: str(),
	actions: arr(oneOf(runtimeErrorActions)),
	retryable: bool(),
})
export type StructuredRuntimeErrorDto = Static<
	typeof structuredRuntimeErrorSchema
>

export const uiCardFieldSchema = obj({
	label: str(),
	value: str(),
})
export type UiCardFieldDto = Static<typeof uiCardFieldSchema>

export const uiCardActionSchema = obj({
	id: str(),
	label: str(),
	kind: oneOf(['primary', 'secondary', 'danger']),
	actionType: oneOf([
		'approve_proposal',
		'reject_proposal',
		'undo_proposal',
		'retry',
		'switch_model',
		'open_settings',
		'navigate_session',
		'desensitize_confirm',
	]),
	payload: opt(map(str())),
})
export type UiCardActionDto = Static<typeof uiCardActionSchema>

export const uiCardSchema = obj({
	cardId: opt(str()),
	kind: oneOf([
		'tool_progress',
		'tool_result',
		'proposal',
		'review',
		'asset_preview',
		'sync_notice',
		'error',
		'compaction',
	]),
	status: oneOf([
		'running',
		'success',
		'warning',
		'error',
		'pending_confirm',
		'approved',
		'rejected',
		'undone',
	]),
	title: str(),
	summary: str(),
	fields: opt(arr(uiCardFieldSchema)),
	badges: opt(arr(str())),
	assetIds: opt(arr(str())),
	actions: opt(arr(uiCardActionSchema)),
	error: opt(structuredRuntimeErrorSchema),
})
export type UiCardDto = Static<typeof uiCardSchema>

export const attachmentInfoSchema = obj({
	attachmentId: nonEmptyId,
	relativePath: nonEmptyId,
	url: nonEmptyId,
	bytes: int({ minimum: 0 }),
	mimeType: nonEmptyId,
})
export type AttachmentInfoDto = Static<typeof attachmentInfoSchema>
