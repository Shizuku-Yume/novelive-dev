import type { ImageContent } from '@earendil-works/pi-ai'
import { looksLikeScriptText, type UiCard } from '../../agent-runtime'
import {
	type CrewQueueSnapshotDto,
	formatAttachmentUrl,
	type ProposalDto,
	type RoleModelBinding,
	type RoleRuleDto,
	type SessionEntryDto,
	type SessionSummaryDto,
} from '../../contract'
import {
	CREW_ROLE_MODEL_DEFAULTS,
	type CrewProductionRoleKey,
	type CrewRoleModelBinding,
	type EffectiveWorkflowPlan,
	getRoleDefinition,
	listClearedGates,
	PAINTER_VARIANT_DEFAULT_SLOT,
	type ProductionQueueSnapshot,
	type WorkRoleModelOverrides,
} from '../../crew'
import {
	type AnchorKind,
	type AssetRecord,
	type AssetVersionRecord,
	actionKindDisplayLabel,
	CREW_ROLES,
	type CrewRole,
	createDisplayTextResolver,
	type DomainProject,
	listAssetVersionHistory,
	type MessageFocus,
	type ProposalRecord,
	type RoleRuleRecord,
	type SessionEntryRecord,
	type SessionRecord,
} from '../../domain'
import {
	CREW_TOOL_DISPLAY_OPTIONS,
	inferAssetKindFromId,
	resolveCardDisplayText,
	stripRawErrorFromCard,
} from '../services'
import type { CrewHandlerContext } from './types'

export {
	CREW_TOOL_DISPLAY_OPTIONS,
	inferAssetKindFromId,
	resolveCardDisplayText,
	stripRawErrorFromCard,
}

export const IMAGE_EXT_TO_MIME: Record<string, ImageContent['mimeType']> = {
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.webp': 'image/webp',
	'.gif': 'image/gif',
}

export const ALL_MEMBER_MODEL_ROLES: readonly CrewProductionRoleKey[] = [
	...CREW_ROLES,
	'painterVariant',
]

export function isPlainRecord(
	value: unknown,
): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function defaultBindingForMemberRole(
	role: CrewProductionRoleKey,
): RoleModelBinding {
	if (role === 'painterVariant') {
		return PAINTER_VARIANT_DEFAULT_SLOT
	}
	return CREW_ROLE_MODEL_DEFAULTS[role]
}

export function readWorkMemberOverrides(
	metadata: Record<string, unknown> | undefined,
): WorkRoleModelOverrides {
	if (!metadata || !isPlainRecord(metadata.memberModelOverrides)) {
		return {}
	}
	const raw = metadata.memberModelOverrides
	const out: WorkRoleModelOverrides = {}
	for (const role of ALL_MEMBER_MODEL_ROLES) {
		const val = raw[role]
		if (
			val === 'fast' ||
			val === 'main' ||
			val === 'writing' ||
			val === 'visual'
		) {
			out[role] = val
		} else if (
			isPlainRecord(val) &&
			typeof val.providerId === 'string' &&
			val.providerId.length > 0 &&
			typeof val.modelId === 'string' &&
			val.modelId.length > 0
		) {
			out[role] = { providerId: val.providerId, modelId: val.modelId }
		}
	}
	return out
}

export function toMemberModelBindingDto(
	role: CrewProductionRoleKey,
	workOverrides: WorkRoleModelOverrides,
	globalRoleModels?: Partial<
		Record<CrewProductionRoleKey, CrewRoleModelBinding>
	>,
) {
	const workOverride = workOverrides[role] ?? null
	const globalBinding = globalRoleModels?.[role]
	const effectiveBinding =
		workOverride ?? globalBinding ?? defaultBindingForMemberRole(role)
	return {
		role,
		binding: workOverride as RoleModelBinding | null,
		effectiveBinding: effectiveBinding as RoleModelBinding,
		overridden: workOverride !== null,
	}
}

function sanitizeFocus(focus: MessageFocus | null): SessionEntryDto['focus'] {
	if (!focus) return null
	return {
		kind: focus.kind,
		id: focus.id,
		...(focus.label !== undefined ? { label: focus.label } : {}),
		...(focus.chapterId !== undefined ? { chapterId: focus.chapterId } : {}),
		...(focus.sceneId !== undefined ? { sceneId: focus.sceneId } : {}),
		...(focus.sentenceId !== undefined ? { sentenceId: focus.sentenceId } : {}),
		...(focus.assetId !== undefined ? { assetId: focus.assetId } : {}),
		...(focus.versionId !== undefined ? { versionId: focus.versionId } : {}),
		...(focus.field !== undefined ? { field: focus.field } : {}),
	}
}

function extractTextFromPiMessage(
	workId: string,
	rawMessage: Record<string, unknown>,
): {
	messageRole?: 'user' | 'assistant' | 'toolResult' | 'system'
	text?: string
	attachments?: SessionEntryDto['attachments']
	isError?: boolean
} {
	const role =
		rawMessage.role === 'user' ||
		rawMessage.role === 'assistant' ||
		rawMessage.role === 'toolResult' ||
		rawMessage.role === 'system'
			? rawMessage.role
			: undefined

	const textParts: string[] = []
	const attachments: NonNullable<SessionEntryDto['attachments']> = []

	if (typeof rawMessage.content === 'string') {
		textParts.push(rawMessage.content)
	} else if (isPlainRecord(rawMessage.content)) {
		if (
			rawMessage.content.type === 'text_ref' &&
			typeof rawMessage.content.preview === 'string'
		) {
			textParts.push(rawMessage.content.preview)
		} else if (
			rawMessage.content.type === 'text' &&
			typeof rawMessage.content.text === 'string'
		) {
			textParts.push(rawMessage.content.text)
		}
	} else if (Array.isArray(rawMessage.content)) {
		for (const block of rawMessage.content) {
			if (!isPlainRecord(block)) continue
			if (block.type === 'text' && typeof block.text === 'string') {
				textParts.push(block.text)
			} else if (
				block.type === 'text_ref' &&
				typeof block.preview === 'string'
			) {
				textParts.push(block.preview)
			} else if (
				block.type === 'attachment_ref' &&
				typeof (block.attachmentPath ?? block.relativePath) === 'string'
			) {
				const relPath =
					typeof block.attachmentPath === 'string'
						? block.attachmentPath
						: (block.relativePath as string)
				attachments.push({
					relativePath: relPath,
					url: formatAttachmentUrl(workId, relPath),
					mimeType:
						typeof block.mimeType === 'string' ? block.mimeType : 'image/png',
				})
			}
		}
	}

	return {
		...(role ? { messageRole: role } : {}),
		...(textParts.length > 0 ? { text: textParts.join('\n') } : {}),
		...(attachments.length > 0 ? { attachments } : {}),
		...(typeof rawMessage.isError === 'boolean'
			? { isError: rawMessage.isError }
			: {}),
	}
}

export function toSessionEntryDto(
	project: DomainProject,
	workId: string,
	entry: SessionEntryRecord,
): SessionEntryDto {
	const focus = sanitizeFocus(entry.focus)
	const resolveDisplay = createDisplayTextResolver(
		project,
		workId,
		CREW_TOOL_DISPLAY_OPTIONS,
	)
	if (focus?.label !== undefined) {
		focus.label = resolveDisplay(focus.label)
	}
	const base: SessionEntryDto = {
		entryId: entry.entryId,
		sessionId: entry.sessionId,
		seq: entry.seq,
		kind: entry.kind,
		actor: entry.actor,
		focus,
		createdAt: entry.createdAt,
	}

	if (entry.kind === 'card' && isPlainRecord(entry.content.card)) {
		return {
			...base,
			card: resolveCardDisplayText(
				stripRawErrorFromCard(entry.content.card as unknown as UiCard),
				resolveDisplay,
			),
		}
	}

	if (entry.kind === 'compaction') {
		return {
			...base,
			compactionSummary: resolveDisplay(
				typeof entry.content.summary === 'string' ? entry.content.summary : '',
			),
			...(typeof entry.content.droppedCount === 'number'
				? { droppedCount: entry.content.droppedCount }
				: {}),
		}
	}

	if (entry.kind === 'sync') {
		const syncKind =
			typeof entry.content.kind === 'string' ? entry.content.kind : 'sync'
		const syncTitle =
			typeof entry.content.title === 'string'
				? resolveDisplay(entry.content.title)
				: undefined
		const syncSummary =
			typeof entry.content.summary === 'string'
				? entry.content.summary
				: typeof entry.content.reason === 'string'
					? entry.content.reason
					: typeof entry.content.message === 'string'
						? entry.content.message
						: '同步更新'
		return {
			...base,
			syncKind,
			...(syncTitle ? { syncTitle } : {}),
			syncSummary: resolveDisplay(syncSummary),
		}
	}

	if (
		(entry.kind === 'message' || entry.kind === 'tool') &&
		isPlainRecord(entry.content.message)
	) {
		const dto: SessionEntryDto = {
			...base,
			...extractTextFromPiMessage(workId, entry.content.message),
		}
		if (entry.kind === 'tool') {
			// 工具结果原文面向模型，界面展示走工具卡；不下发以免带出英文或内部标识。
			delete dto.text
			return dto
		}
		const displaySummary =
			typeof entry.content.displaySummary === 'string'
				? resolveDisplay(entry.content.displaySummary.trim())
				: ''
		if (displaySummary.length > 0) {
			// 派发条目只把创作者摘要下发给界面，模型指令原文留在持久层。
			dto.displaySummary = displaySummary
			dto.text = displaySummary
		} else if (dto.text !== undefined) {
			const resolved = resolveDisplay(dto.text)
			// 原始 .nvs 剧本正文只面向模型与校验管线，时间线换创作者可读摘要。
			dto.text = looksLikeScriptText(resolved)
				? '剧本草稿已提交，等待校验与落盘。'
				: resolved
		}
		const thinkingDurationMs = entry.content.thinkingDurationMs
		if (typeof thinkingDurationMs === 'number' && thinkingDurationMs > 0) {
			dto.thinkingDurationMs = thinkingDurationMs
		}
		return dto
	}

	return base
}

export function toProposalDto(
	project: DomainProject,
	proposal: ProposalRecord,
): ProposalDto {
	const resolveDisplay = createDisplayTextResolver(
		project,
		proposal.workId,
		CREW_TOOL_DISPLAY_OPTIONS,
	)
	const rawTitle =
		typeof proposal.summary.title === 'string'
			? proposal.summary.title.trim()
			: ''
	const title =
		rawTitle.length > 0
			? resolveDisplay(rawTitle)
			: actionKindDisplayLabel(proposal.actionKind)
	const rawSummary =
		typeof proposal.summary.summary === 'string'
			? proposal.summary.summary.trim()
			: ''
	const summary = rawSummary.length > 0 ? resolveDisplay(rawSummary) : title
	const fields = Array.isArray(proposal.summary.fields)
		? proposal.summary.fields
				.filter(
					(f): f is { label: string; value: string } =>
						isPlainRecord(f) &&
						typeof f.label === 'string' &&
						typeof f.value === 'string',
				)
				.map((f) => ({ ...f, value: resolveDisplay(f.value) }))
		: undefined
	return {
		proposalId: proposal.proposalId,
		workId: proposal.workId,
		sessionId: proposal.sessionId,
		entryId: proposal.entryId,
		actionKind: proposal.actionKind,
		tier: proposal.tier,
		status: proposal.status,
		targetKind: proposal.targetKind,
		targetId: proposal.targetId,
		targetRevision: proposal.targetRevision,
		title,
		summary,
		...(fields && fields.length > 0 ? { fields } : {}),
		createdAt: proposal.createdAt,
		resolvedAt: proposal.resolvedAt,
	}
}

export function toRoleRuleDto(rule: RoleRuleRecord): RoleRuleDto {
	return {
		ruleId: rule.ruleId,
		workId: rule.workId,
		role: rule.role,
		scopeChapterId: rule.scopeChapterId,
		text: rule.text,
		enabled: rule.enabled,
		sourceSessionId: rule.sourceSessionId,
		createdAt: rule.createdAt,
	}
}

export function toSessionSummaryDto(
	project: DomainProject,
	session: SessionRecord,
	pendingBySession?: Map<string, number>,
): SessionSummaryDto {
	const pendingCount =
		pendingBySession?.get(session.sessionId) ??
		project.store.listProposals(session.workId, {
			sessionId: session.sessionId,
			status: 'pending',
		}).length
	const entries = project.store.listSessionEntries(session.sessionId)
	const resolveDisplay = createDisplayTextResolver(
		project,
		session.workId,
		CREW_TOOL_DISPLAY_OPTIONS,
	)
	let lastTextPreview: string | undefined
	for (let i = entries.length - 1; i >= 0; i -= 1) {
		const dto = toSessionEntryDto(project, session.workId, entries[i])
		if (dto.messageRole === 'toolResult') {
			continue
		}
		const candidate =
			dto.text ?? dto.card?.summary ?? dto.syncSummary ?? dto.compactionSummary
		if (candidate && candidate.trim().length > 0) {
			// 会话卡预览再过一遍展示名净化：工具名与内部编号一律不落界面。
			lastTextPreview = resolveDisplay(candidate.trim()).slice(0, 140)
			break
		}
	}
	return {
		sessionId: session.sessionId,
		workId: session.workId,
		role: session.role,
		anchorKind: session.anchorKind,
		anchorId: session.anchorId,
		linkedSessionId: session.linkedSessionId,
		title: resolveDisplay(session.title),
		status: session.status,
		origin: session.origin,
		steered: session.steered,
		createdAt: session.createdAt,
		updatedAt: session.updatedAt,
		...(lastTextPreview ? { lastTextPreview } : {}),
		pendingConfirmCount: pendingCount,
	}
}

export function toCrewQueueSnapshotDto(
	snapshot: ProductionQueueSnapshot,
): CrewQueueSnapshotDto {
	return {
		slotState: snapshot.slotState,
		activeWorkId: snapshot.activeWorkId,
		entries: snapshot.entries.map((entry) => ({
			workId: entry.workId,
			...(entry.title !== undefined ? { title: entry.title } : {}),
			priority: entry.priority,
			enqueuedAt: entry.enqueuedAt,
			state: entry.state,
			...(entry.reason !== undefined ? { reason: entry.reason } : {}),
		})),
	}
}

export function toWorkflowPlanDto(
	project: DomainProject,
	workId: string,
	volumeId: string,
	plan: EffectiveWorkflowPlan,
	chapterId?: string,
) {
	return {
		workId,
		volumeId,
		...(chapterId ? { chapterId } : {}),
		preset: plan.preset,
		batchingMode: plan.batchingMode,
		steps: plan.steps.map((step) => ({
			stepId: step.stepId,
			role: step.role,
			enabled: step.enabled,
			gate: step.gate,
			maxRetries: step.maxRetries,
			maxReviewRounds: step.maxReviewRounds,
			batchingMode: step.batchingMode,
			sourceScope: step.sourceScope,
		})),
		clearedGates: [...listClearedGates(project, workId)],
	}
}

export const ANCHOR_KIND_LABELS: Record<AnchorKind, string> = {
	work: '作品',
	import: '原文导入',
	volume: '分卷',
	bible: '设定集',
	chapter: '章节',
	style: '画风',
	character: '角色',
	location: '场景',
	cg: '插画',
	rule_topic: '规则主题',
}

export function defaultSessionTitle(
	role: CrewRole,
	anchorKind: AnchorKind,
	anchorLabel: string,
): string {
	const title = getRoleDefinition(role).title
	switch (anchorKind) {
		case 'work':
		case 'import':
		case 'style':
			return title
		case 'character':
			return `${title} · 角色「${anchorLabel}」`
		case 'location':
			return `${title} · 场景「${anchorLabel}」`
		case 'cg':
			return `${title} · 插画「${anchorLabel}」`
		default:
			return `${title} · ${anchorLabel}`
	}
}

export function collectChapterRelatedAssetIds(
	project: DomainProject,
	workId: string,
	chapterId: string,
): string[] {
	const ids = new Set<string>()
	for (const asset of project.store.listAssets(workId)) {
		if (
			asset.metadata.chapterId !== chapterId &&
			!asset.assetId.includes(chapterId)
		) {
			continue
		}
		ids.add(asset.assetId)
		if (
			asset.kind === 'character' ||
			asset.kind === 'expression' ||
			asset.kind === 'location' ||
			asset.kind === 'variant'
		) {
			const entityPrefix = asset.assetId.split('/')[0]
			if (entityPrefix) ids.add(entityPrefix)
		}
	}
	return Array.from(ids)
}

export async function toAssetVersionDto(
	ctx: CrewHandlerContext,
	project: DomainProject,
	version: AssetVersionRecord,
) {
	const cachePath = await ctx.copyProjectImageToCache(project, version.filePath)
	return {
		versionId: version.versionId,
		workId: version.workId,
		assetId: version.assetId,
		origin: version.origin,
		sessionId: version.sessionId,
		entryId: version.entryId,
		filePath: version.filePath,
		...(cachePath ? { cachePath } : {}),
		status: version.status,
		promptSummary: version.promptSummary,
		inspectionSummary: version.inspectionSummary,
		createdAt: version.createdAt,
	}
}

export async function toBibleAssetDto(
	ctx: CrewHandlerContext,
	project: DomainProject,
	asset: AssetRecord,
	provenance?: 'series' | 'volume' | 'work',
) {
	const versions = listAssetVersionHistory(project, asset.workId, asset.assetId)
	const versionDtos = await Promise.all(
		versions.map((v) => toAssetVersionDto(ctx, project, v)),
	)
	const cachePath = await ctx.copyProjectImageToCache(project, asset.filePath)
	return {
		assetId: asset.assetId,
		workId: asset.workId,
		kind: asset.kind,
		scopeLevel: asset.scopeLevel,
		scopeId: asset.scopeId,
		baseAssetId: asset.baseAssetId,
		filePath: asset.filePath,
		...(cachePath ? { cachePath } : {}),
		status: asset.status,
		activeVersionId: asset.activeVersionId,
		revision: asset.revision,
		...(provenance ? { provenance } : {}),
		...(asset.depicts !== undefined ? { depicts: asset.depicts } : {}),
		versions: versionDtos,
		updatedAt: asset.updatedAt,
	}
}
