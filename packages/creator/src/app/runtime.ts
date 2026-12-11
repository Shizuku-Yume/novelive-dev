import { createHash, randomUUID } from 'node:crypto'
import { mkdir, stat, writeFile } from 'node:fs/promises'
import { dirname, extname, join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { ImageContent } from '@earendil-works/pi-ai'
import {
	type Chapter,
	defaultWorkSettings,
	formatVersion,
	migrateWorkSettings,
	type ProjectDocument,
	type ProjectScope,
	projectFiles,
	type VolumeDigest,
	type VolumeSkeleton,
	type Work,
	type WorkSettings,
} from '@novelive/format/model'
import {
	AgentRuntimeError,
	CrewStreamBus,
	createEmptyRoleSummaries,
	crewToolDisplayLabel,
	type GlobalCrewSummaryEvent,
	loadSessionTimeline,
	looksLikeScriptText,
	persistUiCard,
	RoleSessionRuntime,
	recoverInterruptedSession,
	type SessionDeltaPayload,
	sanitizeCardText,
	type UiCard,
} from '../agent-runtime'
import {
	type CommandInput,
	type CommandOutput,
	type CrewAlertEvent,
	type CrewQueueSnapshotDto,
	type CrewSummaryEvent,
	type EventEnvelope,
	formatAttachmentUrl,
	type ProposalDto,
	type RoleModelBinding,
	type RoleRuleDto,
	type RoleSummaryDto,
	type SessionDeltaEvent,
	type SessionEntryDto,
	type SessionSummaryDto,
	type StructuredRuntimeErrorDto,
	toCrewCommandError,
	type WriterSettings,
} from '../contract'
import {
	ALL_CREW_TOOL_NAMES,
	applyWorkflowPreset,
	assembleRoleSession,
	CREW_ROLE_MODEL_DEFAULTS,
	type CrewConfigLike,
	type CrewProductionRoleKey,
	type CrewRoleModelBinding,
	CrewWorkflowScheduler,
	type CrewWorkflowSchedulerOptions,
	createPresetWorkflowSteps,
	type EffectiveWorkflowPlan,
	evaluateWorkflowPlan,
	findOrCreateAnchoredSession,
	gateDisplayLabel,
	getRoleDefinition,
	isAnchorAllowedForRole,
	listClearedGates,
	PAINTER_VARIANT_DEFAULT_SLOT,
	type ProductionQueueSnapshot,
	RoleBoundaryError,
	type SchedulerEvent,
	type WorkRoleModelOverrides,
	type WriterConfigSnapshot,
} from '../crew'
import {
	type AnchorKind,
	type AssetKind,
	type AssetRecord,
	type AssetVersionRecord,
	actionKindDisplayLabel,
	anchorDisplayLabel,
	applyManualBibleEdit,
	assetCardLabel,
	type BibleCollectionName,
	type BibleEntryByCollection,
	type ChapterRecord,
	CREW_ROLES,
	type CrewRole,
	chapterDisplayLabel,
	createDisplayTextResolver,
	DomainProject,
	DomainProjectError,
	detectActiveDownstream,
	isFsError,
	listAssetVersionHistory,
	type MessageFocus,
	type ProposalRecord,
	type RoleRuleRecord,
	readAttachment,
	replaceAssetWithLocalUpload,
	resolveInheritedAssetRegistry,
	resolveInheritedBible,
	restoreAssetVersion,
	type SessionEntryRecord,
	type SessionRecord,
	saveAttachment,
	saveSceneScript,
	type WorkflowScopeKind,
	type WorkflowStep,
	type WorkStatus,
} from '../domain'

export interface CrewResolvedModelTarget {
	model: Parameters<RoleSessionRuntime['runSession']>[0]['model']
	apiKey?: string
}

export interface CrewAppDependencies {
	cacheDir: string
	resolveProjectDir: (workId: string) => Promise<string | null>
	publishEvent: (envelope: EventEnvelope) => void
	readCrewConfig?: () => Promise<CrewConfigLike>
	resolveModel?: (
		role: CrewRole,
		context: {
			workId: string
			sessionId: string
			isPainterVariant?: boolean
			workOverrides?: WorkRoleModelOverrides
		},
	) => Promise<CrewResolvedModelTarget>
	toolContextFactory?: CrewWorkflowSchedulerOptions['toolContextFactory']
	streamFn?: CrewWorkflowSchedulerOptions['streamFn']
	fetch?: CrewWorkflowSchedulerOptions['fetch']
	paintAsset?: CrewWorkflowSchedulerOptions['paintAsset']
	inspectAsset?: CrewWorkflowSchedulerOptions['inspectAsset']
	readWriterConfig?: () => Promise<WriterSettings>
	onRestoreWriterConfig?: (
		workId: string,
		snapshot: WriterConfigSnapshot,
		signal?: AbortSignal,
	) => Promise<void> | void
	onActiveChange?: (workId: string, active: boolean) => void
	onSettingsSaved?: (workId: string) => void
}

export type CrewCommandRegistryLike = {
	register<K extends keyof CrewCommandHandlers>(
		name: K,
		handler: CrewCommandHandlers[K],
	): void
}

type CrewCommandName =
	| 'crew.overview'
	| 'crew.start'
	| 'crew.stop'
	| 'crew.resume'
	| 'crew.queue'
	| 'crew.prioritize'
	| 'crew.rules.list'
	| 'crew.rules.add'
	| 'crew.rules.update'
	| 'crew.rules.remove'
	| 'crew.memberModel.list'
	| 'crew.memberModel.set'
	| 'session.list'
	| 'session.get'
	| 'session.open'
	| 'session.send'
	| 'session.retry'
	| 'session.abort'
	| 'session.subscribe'
	| 'session.unsubscribe'
	| 'session.proposal.resolve'
	| 'session.proposal.undo'
	| 'session.attachment.upload'
	| 'workflow.get'
	| 'workflow.update'
	| 'workflow.applyPreset'
	| 'workflow.chapter.retry'
	| 'workflow.chapter.chain'
	| 'canvas.get'
	| 'canvas.confirm'
	| 'workSettings.get'
	| 'workSettings.save'
	| 'bibleAssets.list'
	| 'bibleAssets.get'
	| 'bibleAssets.replaceUpload'
	| 'bibleAssets.restoreVersion'
	| 'bibleAssets.adoptCandidate'
	| 'bibleAssets.sourcePage'
	| 'bibleAssets.updateEntry'

export type CrewCommandHandlers = {
	[K in CrewCommandName]: (
		input: CommandInput<K>,
		signal: AbortSignal,
	) => Promise<CommandOutput<K>>
}

const IMAGE_EXT_TO_MIME: Record<string, ImageContent['mimeType']> = {
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.webp': 'image/webp',
	'.gif': 'image/gif',
}

const ALL_MEMBER_MODEL_ROLES: readonly CrewProductionRoleKey[] = [
	...CREW_ROLES,
	'painterVariant',
]

function isPlainRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function defaultBindingForMemberRole(
	role: CrewProductionRoleKey,
): RoleModelBinding {
	if (role === 'painterVariant') {
		return PAINTER_VARIANT_DEFAULT_SLOT
	}
	return CREW_ROLE_MODEL_DEFAULTS[role]
}

function readWorkMemberOverrides(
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

function toMemberModelBindingDto(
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

/**
 * 共用展示名净化选项：模型生成文本中出现的工具名一律投影为中文展示名，
 * 查不到展示名的内部词退回通用中文表述。实时与持久化 DTO 共用同一净化函数。
 */
const CREW_TOOL_DISPLAY_OPTIONS = {
	toolNames: ALL_CREW_TOOL_NAMES,
	toolLabel: crewToolDisplayLabel,
} as const

function stripRawErrorFromCard(card: UiCard): UiCard {
	const sanitizedError: StructuredRuntimeErrorDto | undefined = card.error
		? {
				code: card.error.code,
				title: card.error.title,
				message: card.error.message,
				suggestion: card.error.suggestion,
				actions: [...card.error.actions],
				retryable: card.error.retryable,
			}
		: undefined
	return {
		...(card.cardId !== undefined ? { cardId: card.cardId } : {}),
		kind: card.kind,
		status: card.status,
		title: card.title,
		summary: card.summary,
		...(card.fields ? { fields: card.fields } : {}),
		...(card.badges ? { badges: card.badges } : {}),
		...(card.assetIds ? { assetIds: card.assetIds } : {}),
		...(card.actions ? { actions: card.actions } : {}),
		...(sanitizedError ? { error: sanitizedError } : {}),
	}
}

/** 卡片标题/摘要/字段值与内嵌错误文案统一过一遍展示名净化，兜底落库文案里残留的内部标识。 */
function resolveCardDisplayText(
	card: UiCard,
	resolve: (text: string) => string,
): UiCard {
	return {
		...card,
		title: resolve(card.title),
		summary: resolve(card.summary),
		...(card.fields
			? {
					fields: card.fields.map((field) => ({
						...field,
						value: resolve(field.value),
					})),
				}
			: {}),
		...(card.error
			? {
					error: {
						...card.error,
						title: resolve(card.error.title),
						message: resolve(card.error.message),
						suggestion: resolve(card.error.suggestion),
					},
				}
			: {}),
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

function toSessionEntryDto(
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

function toProposalDto(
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

function toRoleRuleDto(rule: RoleRuleRecord): RoleRuleDto {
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

function toSessionSummaryDto(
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

function toCrewQueueSnapshotDto(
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

function toWorkflowPlanDto(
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

function computeSettingsRevision(
	workDoc: Work,
	plan: EffectiveWorkflowPlan,
): string {
	return createHash('sha256')
		.update(
			JSON.stringify({
				language: workDoc.language,
				settings: workDoc.settings,
				preset: plan.preset,
				batchingMode: plan.batchingMode,
				steps: plan.steps,
			}),
		)
		.digest('hex')
		.slice(0, 16)
}

function buildWorkSettingsV2(workDoc: Work, plan: EffectiveWorkflowPlan) {
	const migrated = migrateWorkSettings(workDoc.settings)
	return {
		adaptation: migrated.adaptation,
		stagingDensity: migrated.stagingDensity,
		requirements: migrated.requirements,
		language: workDoc.language,
		outputResolution: migrated.outputResolution,
		...(migrated.accent ? { accent: migrated.accent } : {}),
		...(migrated.accentSource ? { accentSource: migrated.accentSource } : {}),
		customMarks: migrated.customMarks,
		workflowPreset: plan.preset,
		batchingMode: plan.batchingMode,
		fidelityReview: migrated.fidelityReview,
		styleReview: migrated.styleReview,
	}
}

const ANCHOR_KIND_LABELS: Record<AnchorKind, string> = {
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

function defaultSessionTitle(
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

function inferAssetKindFromId(assetId: string): AssetKind {
	if (assetId.startsWith('cg-')) return 'cg'
	if (assetId === 'style' || assetId === 'main-visual') return 'style'
	const parts = assetId.split('/').filter(Boolean)
	if (parts.length >= 3) return 'expression'
	if (parts.length === 2) return 'character'
	return 'location'
}

function collectChapterRelatedAssetIds(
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

async function readOptionalProjectText(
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

type UndoFileWriter = Pick<DomainProject, 'write' | 'writeFile' | 'removeFile'>

async function updateWorkChapterIdsIfPresent(
	project: DomainProject,
	files: UndoFileWriter,
	volumeId: string,
	workId: string,
	updater: (current: readonly string[], work: Work) => string[],
): Promise<Work | undefined> {
	const workDoc = await project.readOptional(
		projectFiles.work(volumeId, workId),
	)
	if (!workDoc) return undefined
	const nextIds = updater(workDoc.chapterIds, workDoc)
	await files.write(projectFiles.work(volumeId, workId), {
		...workDoc,
		chapterIds: nextIds,
	})
	return workDoc
}

function resequenceWorkChapters(
	project: DomainProject,
	workId: string,
	orderedChapters: readonly ChapterRecord[],
): void {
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

async function removeBibleEntryFromScopeDoc<T extends { id: string }>(
	project: DomainProject,
	files: UndoFileWriter,
	doc: ProjectDocument<{ formatVersion: typeof formatVersion; entries: T[] }>,
	entryId: string,
): Promise<void> {
	const existing = await project.readOptional(doc)
	if (!existing) return
	const filtered = existing.entries.filter((item) => item.id !== entryId)
	if (filtered.length === 0) {
		await files.removeFile(doc.path)
		return
	}
	await files.write(doc, {
		formatVersion,
		entries: filtered,
	})
}

async function removeBibleEntryAtScope(
	project: DomainProject,
	files: UndoFileWriter,
	collection: BibleCollectionName,
	scope: ProjectScope,
	entryId: string,
): Promise<void> {
	switch (collection) {
		case 'character':
			await files.removeFile(projectFiles.character(scope, entryId).path)
			return
		case 'location':
			await files.removeFile(projectFiles.location(scope, entryId).path)
			return
		case 'relation':
			await removeBibleEntryFromScopeDoc(
				project,
				files,
				projectFiles.relations(scope),
				entryId,
			)
			return
		case 'timeline':
			await removeBibleEntryFromScopeDoc(
				project,
				files,
				projectFiles.timeline(scope),
				entryId,
			)
			return
		case 'foreshadowing':
			await removeBibleEntryFromScopeDoc(
				project,
				files,
				projectFiles.foreshadowing(scope),
				entryId,
			)
			return
		case 'style':
			await removeBibleEntryFromScopeDoc(
				project,
				files,
				projectFiles.style(scope),
				entryId,
			)
			return
		case 'glossary':
			await removeBibleEntryFromScopeDoc(
				project,
				files,
				projectFiles.glossary(scope),
				entryId,
			)
			return
	}
}

interface WorkTurn {
	controller: AbortController
	settled: Promise<void>
	sessionId?: string
	run?: Promise<void>
}

export class CrewAppRuntime {
	private readonly deps: CrewAppDependencies
	private readonly streamBus: CrewStreamBus
	private readonly projects = new Map<string, Promise<DomainProject>>()
	private readonly openProjects = new Set<DomainProject>()
	private readonly openProjectsByWork = new Map<string, DomainProject>()
	private readonly runtimes = new Map<string, RoleSessionRuntime>()
	private readonly subscribedSessions = new Map<
		string,
		{ workId: string; unsubscribe: () => void }
	>()
	private readonly activeSessionTurns = new Map<string, AbortController>()
	/** 各会话尚未拼完的内部标识尾部；下一个 textDelta 或正文收尾边界到达时再下发。 */
	private readonly sessionDeltaTail = new Map<string, string>()
	private readonly cacheCopyMemo = new Map<string, string>()
	private scheduler: CrewWorkflowScheduler | null = null
	private readonly schedulerAssetSnapshots = new Map<
		string,
		Map<
			string,
			{
				revision: number
				status: string
				activeVersionId: string | null
				filePath: string
			}
		>
	>()
	private readonly manuallyStoppedWorks = new Set<string>()
	private readonly workTurns = new Map<string, Set<WorkTurn>>()
	private readonly workStops = new Map<
		string,
		Promise<CommandOutput<'crew.stop'>>
	>()
	private unsubSummary: (() => void) | null = null
	private closed = false

	constructor(deps: CrewAppDependencies) {
		this.deps = deps
		this.streamBus = new CrewStreamBus({
			summaryIntervalMs: 200,
			deltaIntervalMs: 50,
		})
		this.unsubSummary = this.streamBus.subscribeSummary((event) => {
			this.publishSummaryEvent(event)
		})
	}

	private publishWorkEvent(
		workId: string,
		event: EventEnvelope['event'],
	): void {
		this.deps.publishEvent({
			scope: 'work',
			scopeId: workId,
			seq: 0,
			at: new Date().toISOString(),
			event,
		})
	}

	private publishSummaryEvent(event: GlobalCrewSummaryEvent): void {
		const roles: RoleSummaryDto[] = CREW_ROLES.map((role) => event.roles[role])
		const payload: CrewSummaryEvent = {
			type: 'crew.summary',
			payload: {
				workId: event.workId,
				roles,
				updatedAt: event.updatedAt,
			},
		}
		this.publishWorkEvent(event.workId, payload)
	}

	private publishSessionDeltaEvent(delta: SessionDeltaPayload): void {
		const project = this.openProjectsByWork.get(delta.workId)
		const resolveDisplay = project
			? createDisplayTextResolver(
					project,
					delta.workId,
					CREW_TOOL_DISPLAY_OPTIONS,
				)
			: undefined
		const cards = delta.cards?.map((card) => {
			const stripped = stripRawErrorFromCard(card)
			return resolveDisplay
				? resolveCardDisplayText(stripped, resolveDisplay)
				: stripped
		})

		// 内部标识可能被拆到相邻 delta 里（如 source_ + read）。
		// 逐 delta 净化前先拼回上次保留的尾部，再把本轮末尾可能未拼完的
		// 标识前缀留下，待下一个 delta 或正文收尾边界到达后再下发；
		// 卡片穿插不清尾（工具卡可能插在正文流中间）。
		let textDelta = delta.textDelta
		const pendingTail = this.sessionDeltaTail.get(delta.sessionId) ?? ''
		// 只有产生端显式标记的正文收尾（消息开始/结束、工具调用开始、中止、
		// 出错、回合完成）才能冲刷尾部；entrySeq/status 由合帧而来，可能是
		// 与正文无关的条目序号，不能当作文本边界，否则会把未拼完的标识片段
		// 原样下发。
		const closesTextRun = delta.textEnd === true
		if (textDelta !== undefined || pendingTail.length > 0) {
			const combined = pendingTail + (textDelta ?? '')
			let emit: string
			if (closesTextRun) {
				this.sessionDeltaTail.delete(delta.sessionId)
				emit = combined
			} else {
				const boundary = combined.search(/[0-9A-Za-z_/-]+$/)
				if (boundary >= 0) {
					emit = combined.slice(0, boundary)
					this.sessionDeltaTail.set(delta.sessionId, combined.slice(boundary))
				} else {
					emit = combined
					this.sessionDeltaTail.delete(delta.sessionId)
				}
			}
			const resolved = resolveDisplay ? resolveDisplay(emit) : emit
			textDelta = resolved.length > 0 ? resolved : undefined
		}

		const payload: SessionDeltaEvent = {
			type: 'session.delta',
			payload: {
				sessionId: delta.sessionId,
				workId: delta.workId,
				role: delta.role,
				...(textDelta !== undefined ? { textDelta } : {}),
				...(delta.thinkingDurationMs !== undefined
					? { thinkingDurationMs: delta.thinkingDurationMs }
					: {}),
				...(cards && cards.length > 0 ? { cards } : {}),
				...(delta.status !== undefined ? { status: delta.status } : {}),
				...(delta.entrySeq !== undefined ? { entrySeq: delta.entrySeq } : {}),
				...(delta.done !== undefined ? { done: delta.done } : {}),
				updatedAt: delta.updatedAt,
			},
		}
		this.publishWorkEvent(delta.workId, payload)
	}

	private publishAlert(
		workId: string,
		payload: Omit<CrewAlertEvent['payload'], 'workId'>,
	): void {
		const event: CrewAlertEvent = {
			type: 'crew.alert',
			payload: {
				...payload,
				workId,
			},
		}
		this.publishWorkEvent(workId, event)
	}

	private async openProjectForWork(workId: string): Promise<DomainProject> {
		if (this.closed) {
			throw new AgentRuntimeError({
				code: 'aborted',
				title: '服务正在关闭',
				message: '创作端正在关闭，无法打开工程。',
				suggestion: '请稍后重试。',
				actions: ['none'],
				retryable: false,
			})
		}
		const existing = this.projects.get(workId)
		if (existing) {
			return existing
		}
		const opening = (async () => {
			const dir = await this.deps.resolveProjectDir(workId)
			if (!dir) {
				throw new DomainProjectError(
					'not_found',
					`找不到作品对应的本地工程目录`,
					workId,
				)
			}
			const project = await DomainProject.open(dir)
			this.openProjects.add(project)
			this.openProjectsByWork.set(workId, project)
			// Ensure the work row exists if format metadata exists on disk
			if (!project.store.getWork(workId)) {
				try {
					const series = await project.readOptional(projectFiles.series)
					if (series) {
						for (const volumeId of series.volumeIds) {
							const volume = await project.readOptional(
								projectFiles.volume(volumeId),
							)
							if (!volume?.workIds.includes(workId)) continue
							const workDoc = await project.readOptional(
								projectFiles.work(volumeId, workId),
							)
							if (workDoc) {
								project.store.upsertWork({
									workId,
									volumeId,
									title: workDoc.title,
									status: 'idle',
								})
								for (let idx = 0; idx < workDoc.chapterIds.length; idx += 1) {
									const chapterId = workDoc.chapterIds[idx]
									const chapterDoc = await project.readOptional(
										projectFiles.chapter({ workId, volumeId, chapterId }),
									)
									if (
										chapterDoc &&
										!project.store.getChapter(workId, chapterId)
									) {
										project.store.upsertChapter({
											workId,
											chapterId,
											volumeId,
											title: chapterDoc.title,
											seq: idx + 1,
											status: chapterDoc.published ? 'published' : 'pending',
											published: Boolean(chapterDoc.published),
										})
									}
								}
								break
							}
						}
					}
				} catch {
					// If format metadata is partial, let caller handle missing work record explicitly
				}
			}
			return project
		})().catch((error) => {
			this.projects.delete(workId)
			throw error
		})
		this.projects.set(workId, opening)
		return opening
	}

	private getRoleRuntime(
		workId: string,
		project: DomainProject,
	): RoleSessionRuntime {
		let runtime = this.runtimes.get(workId)
		if (!runtime) {
			runtime = new RoleSessionRuntime({
				project,
				streamBus: this.streamBus,
			})
			this.runtimes.set(workId, runtime)
		}
		return runtime
	}

	private resolveProject(targetWorkId: string): DomainProject {
		const project =
			this.openProjectsByWork.get(targetWorkId) ??
			this.runtimes.get(targetWorkId)?.project
		if (!project) {
			throw new DomainProjectError(
				'not_found',
				'未找到对应的作品工程',
				targetWorkId,
			)
		}
		return project
	}

	private ensureScheduler(
		workId: string,
		project: DomainProject,
	): CrewWorkflowScheduler {
		this.openProjectsByWork.set(workId, project)
		this.getRoleRuntime(workId, project)
		if (this.scheduler) {
			const snapshot = this.scheduler.getQueueSnapshot()
			if (
				!this.openProjects.has(this.scheduler.project) &&
				snapshot.entries.length === 0 &&
				snapshot.activeWorkId === null
			) {
				this.scheduler = null
			} else {
				return this.scheduler
			}
		}
		const customPaintAsset = this.deps.paintAsset
		this.scheduler = new CrewWorkflowScheduler({
			project,
			resolveProject: (targetWorkId) => this.resolveProject(targetWorkId),
			resolveRuntime: (targetWorkId, targetProject) =>
				this.getRoleRuntime(targetWorkId, targetProject),
			resolveModel: async (role, context) => {
				if (!this.deps.resolveModel) {
					throw new AgentRuntimeError({
						code: 'invalid_state',
						title: '模型解析未就绪',
						message: '当前运行时尚未配置模型解析器，请在设置中完成模型配置。',
						suggestion: '前往设置页配置文本与图像模型。',
						actions: ['open_settings'],
						retryable: false,
					})
				}
				const proj = this.resolveProject(context.workId)
				const work = proj.store.getWork(context.workId)
				const overrides = readWorkMemberOverrides(work?.metadata)
				const resolved = await this.deps.resolveModel(role, {
					...context,
					workOverrides: overrides,
				})
				return resolved.model
			},
			resolveApiKey: async (role, context) => {
				if (!this.deps.resolveModel) return undefined
				const proj = this.resolveProject(context.workId)
				const work = proj.store.getWork(context.workId)
				const overrides = readWorkMemberOverrides(work?.metadata)
				const resolved = await this.deps.resolveModel(role, {
					workId: context.workId,
					sessionId: context.sessionId,
					isPainterVariant: context.isPainterVariant,
					workOverrides: overrides,
				})
				return resolved.apiKey
			},
			toolContextFactory: async (ctxInput) => {
				const base = this.deps.toolContextFactory
					? await this.deps.toolContextFactory(ctxInput)
					: {
							project: ctxInput.project,
							workId: ctxInput.workId,
							volumeId: ctxInput.volumeId,
						}
				return {
					...base,
					controlHooks: {
						...base.controlHooks,
						onUndoProposal:
							base.controlHooks?.onUndoProposal ??
							((proposal, snapshot, signal) =>
								this.undoProposalAction(
									ctxInput.project,
									proposal,
									snapshot,
									signal,
								)),
					},
				}
			},
			streamFn: this.deps.streamFn,
			fetch: this.deps.fetch,
			paintAsset: customPaintAsset
				? async (paintInput) => {
						paintInput.signal?.throwIfAborted()
						const outcome = await customPaintAsset(paintInput)
						paintInput.signal?.throwIfAborted()
						if (outcome.ok) {
							const proj = this.openProjectsByWork.get(
								paintInput.painterSession.workId,
							)
							if (proj) {
								const asset = proj.store.getAsset(
									paintInput.painterSession.workId,
									paintInput.task.assetId,
								)
								const cachePath = await this.copyProjectImageToCache(
									proj,
									outcome.filePath || asset?.filePath || '',
								)
								this.publishWorkEvent(paintInput.painterSession.workId, {
									type: 'asset.changed',
									payload: {
										workId: paintInput.painterSession.workId,
										assetId: paintInput.task.assetId,
										revision: asset?.revision ?? 1,
										kind:
											asset?.kind ??
											inferAssetKindFromId(paintInput.task.assetId),
										reason: 'painted',
										...(cachePath ? { cachePath } : {}),
									},
								})
							}
						}
						return outcome
					}
				: undefined,
			inspectAsset: this.deps.inspectAsset,
			onEvent: (event) => this.handleSchedulerEvent(event),
		})
		return this.scheduler
	}

	private captureSchedulerAssetSnapshot(
		project: DomainProject,
		workId: string,
	): void {
		const map = new Map<
			string,
			{
				revision: number
				status: string
				activeVersionId: string | null
				filePath: string
			}
		>()
		for (const asset of project.store.listAssets(workId)) {
			map.set(asset.assetId, {
				revision: asset.revision,
				status: asset.status,
				activeVersionId: asset.activeVersionId,
				filePath: asset.filePath,
			})
		}
		this.schedulerAssetSnapshots.set(workId, map)
	}

	private async flushSchedulerAssetChanges(
		project: DomainProject,
		workId: string,
	): Promise<void> {
		const previous = this.schedulerAssetSnapshots.get(workId)
		const currentAssets = project.store.listAssets(workId)
		for (const asset of currentAssets) {
			const prev = previous?.get(asset.assetId)
			const changed =
				!prev ||
				prev.revision !== asset.revision ||
				prev.activeVersionId !== asset.activeVersionId ||
				(prev.status !== asset.status &&
					(asset.status === 'drawn' ||
						asset.status === 'needs_attention' ||
						asset.status === 'stale'))
			if (!changed) continue
			const reason =
				asset.status === 'needs_attention'
					? 'placeholder'
					: asset.status === 'stale'
						? 'stale'
						: asset.activeVersionId
							? 'adopted'
							: 'painted'
			const cachePath = await this.copyProjectImageToCache(
				project,
				asset.filePath,
			)
			this.publishWorkEvent(workId, {
				type: 'asset.changed',
				payload: {
					workId,
					assetId: asset.assetId,
					revision: asset.revision,
					kind: asset.kind,
					reason,
					...(cachePath ? { cachePath } : {}),
				},
			})
		}
		this.captureSchedulerAssetSnapshot(project, workId)
	}

	private handleSchedulerEvent(event: SchedulerEvent): void {
		const runtime = this.runtimes.get(event.workId)
		runtime?.publishWorkRoleSummary(event.workId)
		const proj = runtime?.project ?? this.openProjectsByWork.get(event.workId)
		switch (event.type) {
			case 'step_started':
				if (proj && !this.schedulerAssetSnapshots.has(event.workId)) {
					this.captureSchedulerAssetSnapshot(proj, event.workId)
				}
				break
			case 'step_completed':
				if (
					proj &&
					(event.role === 'painter' || event.role === 'art_supervisor')
				) {
					void this.flushSchedulerAssetChanges(proj, event.workId)
				}
				break
			case 'gate_paused': {
				const resolveGateText = proj
					? createDisplayTextResolver(
							proj,
							event.workId,
							CREW_TOOL_DISPLAY_OPTIONS,
						)
					: undefined
				this.publishAlert(event.workId, {
					kind: 'confirm',
					title: resolveGateText
						? resolveGateText(event.card.title)
						: event.card.title,
					role: 'producer',
					anchorKind: 'work',
					anchorId: event.workId,
					cardId: event.card.cardId,
					...(event.card.cardId ? { proposalId: event.card.cardId } : {}),
					...(event.chapterId ? { chapterId: event.chapterId } : {}),
					summary: resolveGateText
						? resolveGateText(event.card.summary)
						: event.card.summary,
				})
				break
			}
			case 'chapter_published': {
				const chapter = proj?.store.getChapter(event.workId, event.chapterId)
				this.publishWorkEvent(event.workId, {
					type: 'chapter.changed',
					payload: {
						workId: event.workId,
						chapterId: event.chapterId,
						...(chapter ? { chapterRevision: chapter.revision } : {}),
						reason: 'republish',
					},
				})
				this.publishAlert(event.workId, {
					kind: 'chapter_ready',
					chapterId: event.chapterId,
					...(chapter ? { chapterTitle: chapter.title } : {}),
					summary: chapter
						? `第 ${chapter.seq} 章「${chapter.title}」已发布，可以前往游玩。`
						: '新章节已发布，可以前往游玩。',
				})
				break
			}
			case 'work_needs_attention':
				this.publishAlert(event.workId, {
					kind: 'attention',
					role: 'producer',
					summary: event.detail,
				})
				break
			case 'work_completed':
				if (proj) {
					void this.flushSchedulerAssetChanges(proj, event.workId)
				}
				this.publishAlert(event.workId, {
					kind: event.needsAttention ? 'attention' : 'work_done',
					summary: event.needsAttention
						? '制作已完成，部分内容需要人工确认或处理。'
						: '全部章节制作完成。',
				})
				break
			default:
				break
		}
	}

	private async copyProjectImageToCache(
		project: DomainProject,
		relativePath: string,
	): Promise<string | undefined> {
		if (!relativePath) return undefined
		try {
			if (!(await project.exists(relativePath))) return undefined
			const stats = await stat(join(project.root, relativePath))
			const cacheKey = `${project.root}:${relativePath}:${stats.mtimeMs}:${stats.size}`
			const cached = this.cacheCopyMemo.get(cacheKey)
			if (cached) return cached
			const bytes = await project.readFile(relativePath)
			const ext = extname(relativePath) || '.webp'
			const cachePath = `crew/${createHash('sha256').update(bytes).digest('hex')}${ext}`
			const destination = join(this.deps.cacheDir, cachePath)
			await mkdir(dirname(destination), { recursive: true })
			await writeFile(destination, bytes)
			this.cacheCopyMemo.set(cacheKey, cachePath)
			return cachePath
		} catch {
			return undefined
		}
	}

	private async toAssetVersionDto(
		project: DomainProject,
		version: AssetVersionRecord,
	) {
		const cachePath = await this.copyProjectImageToCache(
			project,
			version.filePath,
		)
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

	private async toBibleAssetDto(
		project: DomainProject,
		asset: AssetRecord,
		provenance?: 'series' | 'volume' | 'work',
	) {
		const versions = listAssetVersionHistory(
			project,
			asset.workId,
			asset.assetId,
		)
		const versionDtos = await Promise.all(
			versions.map((v) => this.toAssetVersionDto(project, v)),
		)
		const cachePath = await this.copyProjectImageToCache(
			project,
			asset.filePath,
		)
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

	private computeRoleSummaries(
		project: DomainProject,
		workId: string,
	): RoleSummaryDto[] {
		const runtime = this.getRoleRuntime(workId, project)
		const sessions = project.store.listSessions(workId)
		const pendingProposals = project.store.listProposals(workId, {
			status: 'pending',
		})
		const liveActive = runtime.registry.listActive(workId)
		const sessionById = new Map<string, SessionRecord>()
		for (const s of sessions) sessionById.set(s.sessionId, s)
		const pendingByRole = new Map<CrewRole, number>()
		for (const p of pendingProposals) {
			const owner = sessionById.get(p.sessionId)
			if (!owner) continue
			pendingByRole.set(owner.role, (pendingByRole.get(owner.role) ?? 0) + 1)
		}
		const empty = createEmptyRoleSummaries()
		return CREW_ROLES.map((role) => {
			const roleSessions = sessions.filter((s) => s.role === role)
			const liveForRole = liveActive.filter((e) => e.role === role)
			const runningDb = roleSessions.filter((s) => s.status === 'running')
			const waitingDb = roleSessions.filter(
				(s) => s.status === 'waiting_confirm',
			)
			const errorDb = roleSessions.filter((s) => s.status === 'error')
			const interruptedDb = roleSessions.filter(
				(s) => s.status === 'interrupted',
			)
			const pendingConfirmCount = pendingByRole.get(role) ?? 0
			let status = empty[role].status
			let activeSessionId: string | null = null
			let activeCount = 0
			if (liveForRole.length > 0 || runningDb.length > 0) {
				status = 'running'
				activeSessionId =
					liveForRole[0]?.sessionId ?? runningDb.at(-1)?.sessionId ?? null
				activeCount = Math.max(liveForRole.length, runningDb.length)
			} else if (pendingConfirmCount > 0 || waitingDb.length > 0) {
				status = 'waiting_confirm'
				activeSessionId = waitingDb.at(-1)?.sessionId ?? null
				activeCount = waitingDb.length
			} else if (errorDb.length > 0) {
				status = 'error'
				activeSessionId = errorDb.at(-1)?.sessionId ?? null
			} else if (interruptedDb.length > 0) {
				status = 'interrupted'
				activeSessionId = interruptedDb.at(-1)?.sessionId ?? null
			}
			return {
				role,
				status,
				activeSessionId,
				activeCount,
				pendingConfirmCount,
			}
		})
	}

	private async loadAttachmentImages(
		project: DomainProject,
		attachmentPaths: readonly string[] | undefined,
	): Promise<ImageContent[]> {
		if (!attachmentPaths || attachmentPaths.length === 0) return []
		const images: ImageContent[] = []
		for (const relPath of attachmentPaths) {
			const ext = extname(relPath).toLowerCase()
			const mimeType = IMAGE_EXT_TO_MIME[ext]
			if (!mimeType) {
				throw new DomainProjectError(
					'invalid_attachment',
					`不支持的附件图片格式：${relPath}`,
					relPath,
				)
			}
			const buf = await readAttachment(project, relPath)
			images.push({
				type: 'image',
				mimeType,
				data: buf.toString('base64'),
			})
		}
		return images
	}

	private async executeProposalAction(
		project: DomainProject,
		proposal: ProposalRecord,
	): Promise<string> {
		const scheduler = this.ensureScheduler(proposal.workId, project)
		if (proposal.actionKind === 'redo_chapter') {
			const chapter = project.store.getChapter(
				proposal.workId,
				proposal.targetId,
			)
			if (!chapter) {
				throw new DomainProjectError(
					'not_found',
					'找不到待重做的章节。',
					proposal.targetId,
				)
			}
			project.store.updateChapterStatus(
				proposal.workId,
				chapter.chapterId,
				'pending',
				{ published: false, bumpRevision: true },
			)
			scheduler.enqueueWork(proposal.workId, { autoStart: true })
			return `已重置章节「${chapter.title}」状态并重新加入制作队列。`
		}
		if (proposal.actionKind === 'resynthesize_volume') {
			project.store.bumpWorkRevision(proposal.workId)
			scheduler.enqueueWork(proposal.workId, { autoStart: true })
			return '已重新触发卷级设定整理与制作队列调度。'
		}
		if (proposal.actionKind === 'batch_redraw') {
			const asset = project.store.getAsset(proposal.workId, proposal.targetId)
			if (asset) {
				project.store.updateAssetStatus(
					proposal.workId,
					asset.assetId,
					'stale',
					{ bumpRevision: true },
				)
			}
			scheduler.enqueueWork(proposal.workId, { autoStart: true })
			return `已将「${assetCardLabel(proposal.targetId)}」标记待重绘并入队调度。`
		}
		if (proposal.actionKind === 'art.desensitize') {
			const asset = project.store.getAsset(proposal.workId, proposal.targetId)
			const payload = isPlainRecord(proposal.summary.payload)
				? proposal.summary.payload
				: undefined
			const proposedVisual =
				typeof payload?.proposedVisual === 'string' &&
				payload.proposedVisual.trim().length > 0
					? payload.proposedVisual.trim()
					: undefined
			const desensitizedReason =
				typeof payload?.reason === 'string' && payload.reason.trim().length > 0
					? payload.reason.trim()
					: typeof proposal.summary.summary === 'string' &&
							proposal.summary.summary.trim().length > 0
						? proposal.summary.summary.trim()
						: undefined
			if (asset) {
				project.store.upsertAsset({
					workId: proposal.workId,
					assetId: asset.assetId,
					kind: asset.kind,
					scopeLevel: asset.scopeLevel,
					scopeId: asset.scopeId,
					baseAssetId: asset.baseAssetId ?? undefined,
					filePath: asset.filePath,
					status: 'pending',
					activeVersionId: asset.activeVersionId ?? undefined,
					revision: asset.revision + 1,
					depicts: asset.depicts ?? undefined,
					metadata: {
						...asset.metadata,
						...(proposedVisual
							? {
									description: proposedVisual,
									promptSummary: proposedVisual,
									desensitizedGuidance: proposedVisual,
								}
							: {}),
						...(desensitizedReason ? { desensitizedReason } : {}),
						desensitizedAt: Date.now(),
					},
				})
			}
			const work = project.store.getWork(proposal.workId)
			const isManuallyStopped =
				this.manuallyStoppedWorks.has(proposal.workId) ||
				work?.status === 'paused'
			if (!isManuallyStopped) {
				scheduler.enqueueWork(proposal.workId, {
					title: work?.title,
					autoStart: true,
				})
			}
			return `已确认降敏调整方案，资产「${assetCardLabel(proposal.targetId)}」已重置待重绘${isManuallyStopped ? '（当前作品已手动停止，恢复后将按新方案重绘）' : '并已重新加入制作队列'}。`
		}
		if (proposal.actionKind === 'workflow.gate_approve') {
			const payload = isPlainRecord(proposal.summary.payload)
				? proposal.summary.payload
				: undefined
			const gateKey =
				typeof proposal.summary.gateKey === 'string' &&
				proposal.summary.gateKey.length > 0
					? proposal.summary.gateKey
					: typeof payload?.gateKey === 'string' && payload.gateKey.length > 0
						? payload.gateKey
						: proposal.targetId
			const stepLabel =
				typeof proposal.summary.stepLabel === 'string' &&
				proposal.summary.stepLabel.length > 0
					? proposal.summary.stepLabel
					: typeof payload?.stepLabel === 'string' &&
							payload.stepLabel.length > 0
						? payload.stepLabel
						: gateDisplayLabel(gateKey)
			scheduler.approveGate(proposal.workId, gateKey)
			const work = project.store.getWork(proposal.workId)
			scheduler.enqueueWork(proposal.workId, {
				title: work?.title,
				autoStart: !this.manuallyStoppedWorks.has(proposal.workId),
			})
			return `已确认「${stepLabel}」，制作流程继续推进。`
		}
		if (proposal.actionKind === 'downstream_chapter_rework') {
			const runtime = this.getRoleRuntime(proposal.workId, project)
			const payload = isPlainRecord(proposal.summary.payload)
				? proposal.summary.payload
				: undefined
			const targetIds = new Set<string>()
			if (Array.isArray(payload?.activeSessionIds)) {
				for (const sid of payload.activeSessionIds) {
					if (typeof sid === 'string' && sid.length > 0) {
						targetIds.add(sid)
					}
				}
			}
			const relatedAssetIds = collectChapterRelatedAssetIds(
				project,
				proposal.workId,
				proposal.targetId,
			)
			const currentConflict = detectActiveDownstream(
				project,
				proposal.workId,
				proposal.targetId,
				{ relatedAssetIds },
			)
			for (const active of currentConflict.activeSessions) {
				targetIds.add(active.sessionId)
			}
			let abortedCount = 0
			for (const sessionId of targetIds) {
				const controller = this.activeSessionTurns.get(sessionId)
				controller?.abort()
				const aborted = runtime.abort(sessionId)
				const currentSession = project.store.getSession(sessionId)
				if (!aborted && currentSession?.status === 'running') {
					project.store.updateSessionStatus(sessionId, 'interrupted')
					abortedCount += 1
				} else if (aborted || controller) {
					abortedCount += 1
				}
			}
			const chapter = project.store.getChapter(
				proposal.workId,
				proposal.targetId,
			)
			let nextRevision = proposal.targetRevision
			if (chapter) {
				const updated = project.store.updateChapterStatus(
					proposal.workId,
					chapter.chapterId,
					'pending',
					{ published: false, bumpRevision: true },
				)
				nextRevision = updated.revision
			}
			scheduler.enqueueWork(proposal.workId, {
				autoStart: Boolean(this.deps.resolveModel),
			})
			runtime.publishWorkRoleSummary(proposal.workId)
			const chapterLabel = chapterDisplayLabel(
				project,
				proposal.workId,
				proposal.targetId,
			)
			return `已中止旧版下游任务（${abortedCount} 个会话），并按第 ${nextRevision} 版将${chapterLabel}重新加入制作队列。`
		}
		// Downstream proposal or generic confirm proposal: enqueue work if needed
		if (proposal.targetKind === 'chapter') {
			project.store.updateChapterStatus(
				proposal.workId,
				proposal.targetId,
				'pending',
				{ bumpRevision: true },
			)
		}
		return `已确认执行「${actionKindDisplayLabel(proposal.actionKind)}」。`
	}

	private async undoProposalAction(
		project: DomainProject,
		proposal: ProposalRecord,
		snapshot: unknown,
		signal?: AbortSignal,
	): Promise<string> {
		return project.withFileRollback(signal, (files) =>
			this.applyUndoProposal(project, files, proposal, snapshot, signal),
		)
	}

	private async applyUndoProposal(
		project: DomainProject,
		files: UndoFileWriter,
		proposal: ProposalRecord,
		snapshot: unknown,
		signal?: AbortSignal,
	): Promise<string> {
		signal?.throwIfAborted()
		if (!isPlainRecord(snapshot)) {
			throw new DomainProjectError(
				'conflict',
				'提案缺少可撤销的快照数据。',
				proposal.proposalId,
			)
		}
		if (
			proposal.actionKind === 'workflow.update_plan' &&
			typeof snapshot.scopeKind === 'string' &&
			typeof snapshot.scopeId === 'string' &&
			'previousSteps' in snapshot
		) {
			const scopeKind = snapshot.scopeKind as WorkflowScopeKind
			const scopeId = snapshot.scopeId
			const previousSteps = snapshot.previousSteps as WorkflowStep[] | null
			if (previousSteps) {
				project.store.upsertWorkflowPlan({
					workId: proposal.workId,
					scopeKind,
					scopeId,
					steps: previousSteps,
					updatedBy: 'user',
				})
				return '已恢复修改前的工作流计划。'
			}
			project.store.deleteWorkflowPlan(proposal.workId, scopeKind, scopeId)
			return '已删除新建的工作流计划并恢复初始状态。'
		}
		if (
			proposal.actionKind === 'workflow.update_work_settings' &&
			isPlainRecord(snapshot.previousDoc) &&
			typeof snapshot.volumeId === 'string' &&
			typeof snapshot.workId === 'string'
		) {
			await files.write(
				projectFiles.work(snapshot.volumeId, snapshot.workId),
				snapshot.previousDoc as Work,
			)
			signal?.throwIfAborted()
			project.store.bumpWorkRevision(snapshot.workId)
			return '已恢复修改前的作品设置。'
		}
		if (
			proposal.actionKind === 'workflow.finalize_canvas' &&
			typeof snapshot.previousStatus === 'string'
		) {
			project.store.updateWorkStatus(
				proposal.workId,
				snapshot.previousStatus as WorkStatus,
			)
			return '已恢复封版前的作品状态。'
		}
		if (
			proposal.actionKind === 'rules.write' &&
			typeof snapshot.op === 'string'
		) {
			if (snapshot.op === 'add' && typeof snapshot.createdRuleId === 'string') {
				project.store.deleteRoleRule(snapshot.createdRuleId)
				return '已删除新增的角色规则。'
			}
			if (
				snapshot.op === 'toggle' &&
				typeof snapshot.ruleId === 'string' &&
				typeof snapshot.previousEnabled === 'boolean'
			) {
				project.store.toggleRoleRule(snapshot.ruleId, snapshot.previousEnabled)
				return '已恢复切换前的角色规则状态。'
			}
			if (
				(snapshot.op === 'update' || snapshot.op === 'remove') &&
				isPlainRecord(snapshot.previous)
			) {
				const prev = snapshot.previous as unknown as RoleRuleRecord
				if (snapshot.op === 'update') {
					project.store.deleteRoleRule(prev.ruleId)
				}
				project.store.addRoleRule({
					ruleId: prev.ruleId,
					workId: prev.workId,
					role: prev.role,
					scopeChapterId: prev.scopeChapterId ?? undefined,
					text: prev.text,
					enabled: prev.enabled,
					sourceSessionId: prev.sourceSessionId ?? undefined,
					now: prev.createdAt,
				})
				return snapshot.op === 'update'
					? '已恢复更新前的角色规则内容。'
					: '已恢复被删除的角色规则。'
			}
		}
		if (
			proposal.actionKind.startsWith('edit_scene:') &&
			typeof snapshot.chapterId === 'string' &&
			typeof snapshot.volumeId === 'string' &&
			typeof snapshot.sceneId === 'string' &&
			typeof snapshot.previousSource === 'string'
		) {
			const workDoc = await project.readOptional(
				projectFiles.work(snapshot.volumeId, proposal.workId),
			)
			signal?.throwIfAborted()
			const customMarks = workDoc?.settings.customMarks
				? Object.keys(workDoc.settings.customMarks)
				: undefined
			await saveSceneScript(project, {
				ref: {
					workId: proposal.workId,
					volumeId: snapshot.volumeId,
					chapterId: snapshot.chapterId,
				},
				sceneId: snapshot.sceneId,
				source: snapshot.previousSource,
				actor: 'user',
				customMarks,
				signal,
			})
			return '已恢复修改前的剧本场景内容。'
		}
		if (
			proposal.actionKind === 'bible_write:outline' &&
			typeof snapshot.volumeId === 'string'
		) {
			const volumeId = snapshot.volumeId
			if (isPlainRecord(snapshot.previousSkeleton)) {
				await files.write(
					projectFiles.skeleton(volumeId),
					snapshot.previousSkeleton as unknown as VolumeSkeleton,
				)
			} else {
				await files.removeFile(projectFiles.skeleton(volumeId).path)
			}
			if (isPlainRecord(snapshot.previousDigest)) {
				await files.write(
					projectFiles.digest(volumeId),
					snapshot.previousDigest as unknown as VolumeDigest,
				)
			} else {
				await files.removeFile(projectFiles.digest(volumeId).path)
			}
			signal?.throwIfAborted()
			project.store.bumpWorkRevision(proposal.workId)
			this.publishWorkEvent(proposal.workId, {
				type: 'bible.changed',
				payload: {
					workId: proposal.workId,
					volumeId,
					reason: 'patch',
				},
			})
			return '已恢复修改前的分卷大纲设定。'
		}
		if (
			(proposal.actionKind.startsWith('bible_write:') ||
				proposal.actionKind.startsWith('bible_resolve_conflict:')) &&
			typeof snapshot.collection === 'string' &&
			snapshot.collection !== 'outline' &&
			isPlainRecord(snapshot.scope) &&
			typeof snapshot.entryId === 'string'
		) {
			const collection = snapshot.collection as BibleCollectionName
			const scope = snapshot.scope as unknown as ProjectScope
			const work = project.store.getWork(proposal.workId)
			const volumeId =
				scope.level === 'volume' || scope.level === 'work'
					? scope.volumeId
					: (work?.volumeId ?? 'vol-1')
			if (isPlainRecord(snapshot.previousEntry)) {
				await applyManualBibleEdit(project, {
					collection,
					target: { volumeId, workId: proposal.workId },
					entry:
						snapshot.previousEntry as BibleEntryByCollection[typeof collection],
					targetScope: scope,
					actor: 'user',
					emitSync: false,
					signal,
				} as Parameters<typeof applyManualBibleEdit>[1])
			} else {
				await removeBibleEntryAtScope(
					project,
					files,
					collection,
					scope,
					snapshot.entryId,
				)
				signal?.throwIfAborted()
				project.store.bumpWorkRevision(proposal.workId)
			}
			signal?.throwIfAborted()
			this.publishWorkEvent(proposal.workId, {
				type: 'bible.changed',
				payload: {
					workId: proposal.workId,
					volumeId,
					reason: 'patch',
				},
			})
			return proposal.actionKind.startsWith('bible_resolve_conflict:')
				? '已撤销设定冲突裁决并恢复条目状态。'
				: '已恢复修改前的设定集条目。'
		}
		if (
			proposal.actionKind.startsWith('source_edit_volumes:') &&
			typeof snapshot.action === 'string'
		) {
			if (
				snapshot.action === 'rename_chapter' &&
				typeof snapshot.chapterId === 'string' &&
				typeof snapshot.volumeId === 'string' &&
				typeof snapshot.previousTitle === 'string'
			) {
				const existing = project.store.getChapter(
					proposal.workId,
					snapshot.chapterId,
				)
				if (isPlainRecord(snapshot.previousChapterDoc)) {
					await files.write(
						projectFiles.chapter({
							volumeId: snapshot.volumeId,
							workId: proposal.workId,
							chapterId: snapshot.chapterId,
						}),
						snapshot.previousChapterDoc as unknown as Chapter,
					)
				} else {
					const currentDoc = await project.readOptional(
						projectFiles.chapter({
							volumeId: snapshot.volumeId,
							workId: proposal.workId,
							chapterId: snapshot.chapterId,
						}),
					)
					if (currentDoc) {
						await files.write(
							projectFiles.chapter({
								volumeId: snapshot.volumeId,
								workId: proposal.workId,
								chapterId: snapshot.chapterId,
							}),
							{ ...currentDoc, title: snapshot.previousTitle },
						)
					}
				}
				signal?.throwIfAborted()
				if (existing) {
					project.store.upsertChapter({
						workId: proposal.workId,
						chapterId: existing.chapterId,
						volumeId: existing.volumeId,
						title: snapshot.previousTitle,
						seq: existing.seq,
						status: existing.status,
						published: existing.published,
						revision: existing.revision,
					})
				}
				project.store.bumpWorkRevision(proposal.workId)
				return '已恢复重命名之前的章节标题。'
			}
			if (
				snapshot.action === 'move_chapter' &&
				typeof snapshot.chapterId === 'string' &&
				typeof snapshot.previousVolumeId === 'string' &&
				typeof snapshot.targetVolumeId === 'string' &&
				Array.isArray(snapshot.previousOrder)
			) {
				const chapterId = snapshot.chapterId
				const previousVolumeId = snapshot.previousVolumeId
				const targetVolumeId = snapshot.targetVolumeId
				const previousOrder = snapshot.previousOrder.filter(
					(
						item,
					): item is { chapterId: string; volumeId: string; seq: number } =>
						isPlainRecord(item) &&
						typeof item.chapterId === 'string' &&
						typeof item.volumeId === 'string' &&
						typeof item.seq === 'number',
				)
				if (previousVolumeId !== targetVolumeId) {
					const movedDoc = await project.readOptional(
						projectFiles.chapter({
							volumeId: targetVolumeId,
							workId: proposal.workId,
							chapterId,
						}),
					)
					if (movedDoc) {
						await files.write(
							projectFiles.chapter({
								volumeId: previousVolumeId,
								workId: proposal.workId,
								chapterId,
							}),
							movedDoc,
						)
						for (const sceneId of movedDoc.sceneIds) {
							const movedScenePath = projectFiles.scene(
								{
									volumeId: targetVolumeId,
									workId: proposal.workId,
									chapterId,
								},
								sceneId,
							)
							const sceneText = await readOptionalProjectText(
								project,
								movedScenePath,
							)
							if (sceneText !== undefined) {
								await files.writeFile(
									projectFiles.scene(
										{
											volumeId: previousVolumeId,
											workId: proposal.workId,
											chapterId,
										},
										sceneId,
									),
									sceneText,
								)
								await files.removeFile(movedScenePath)
							}
						}
						await files.removeFile(
							projectFiles.chapter({
								volumeId: targetVolumeId,
								workId: proposal.workId,
								chapterId,
							}).path,
						)
					}
					await updateWorkChapterIdsIfPresent(
						project,
						files,
						targetVolumeId,
						proposal.workId,
						(ids) => ids.filter((id) => id !== chapterId),
					)
					const prevIdsOrder = previousOrder
						.filter((item) => item.volumeId === previousVolumeId)
						.sort((a, b) => a.seq - b.seq)
						.map((item) => item.chapterId)
					await updateWorkChapterIdsIfPresent(
						project,
						files,
						previousVolumeId,
						proposal.workId,
						(ids) => {
							const merged = new Set([...ids, chapterId])
							const ordered = prevIdsOrder.filter((id) => merged.has(id))
							for (const id of merged) {
								if (!ordered.includes(id)) ordered.push(id)
							}
							return ordered
						},
					)
				}
				signal?.throwIfAborted()
				for (const item of previousOrder) {
					const existing = project.store.getChapter(
						proposal.workId,
						item.chapterId,
					)
					if (existing) {
						project.store.upsertChapter({
							workId: proposal.workId,
							chapterId: existing.chapterId,
							volumeId: item.volumeId,
							title: existing.title,
							seq: item.seq,
							status: existing.status,
							published: existing.published,
							revision: existing.revision,
						})
					}
				}
				project.store.bumpWorkRevision(proposal.workId)
				return '已恢复移动之前的章节分卷位置与顺序。'
			}
			if (
				snapshot.action === 'split_chapter' &&
				typeof snapshot.originalChapterId === 'string' &&
				typeof snapshot.newChapterId === 'string' &&
				typeof snapshot.volumeId === 'string' &&
				typeof snapshot.previousBodyText === 'string'
			) {
				await files.writeFile(
					projectFiles.chapterText(snapshot.originalChapterId),
					snapshot.previousBodyText,
				)
				if (isPlainRecord(snapshot.previousChapterDoc)) {
					await files.write(
						projectFiles.chapter({
							volumeId: snapshot.volumeId,
							workId: proposal.workId,
							chapterId: snapshot.originalChapterId,
						}),
						snapshot.previousChapterDoc as unknown as Chapter,
					)
				}
				await files.removeFile(projectFiles.chapterText(snapshot.newChapterId))
				await files.removeFile(projectFiles.chapterNotes(snapshot.newChapterId))
				await files.removeFile(
					projectFiles.chapter({
						volumeId: snapshot.volumeId,
						workId: proposal.workId,
						chapterId: snapshot.newChapterId,
					}).path,
				)
				await updateWorkChapterIdsIfPresent(
					project,
					files,
					snapshot.volumeId,
					proposal.workId,
					(ids) => ids.filter((id) => id !== snapshot.newChapterId),
				)
				signal?.throwIfAborted()
				project.database
					.prepare('DELETE FROM chapter WHERE work_id = ? AND chapter_id = ?')
					.run(proposal.workId, snapshot.newChapterId)
				resequenceWorkChapters(
					project,
					proposal.workId,
					project.store.listChapters(proposal.workId),
				)
				project.store.bumpWorkRevision(proposal.workId)
				return '已撤销章节拆分并恢复原章节正文。'
			}
			if (
				snapshot.action === 'merge_chapters' &&
				isPlainRecord(snapshot.primaryChapter) &&
				isPlainRecord(snapshot.secondaryChapter) &&
				typeof snapshot.primaryBodyText === 'string' &&
				typeof snapshot.secondaryBodyText === 'string'
			) {
				const primaryChapter =
					snapshot.primaryChapter as unknown as ChapterRecord
				const secondaryChapter =
					snapshot.secondaryChapter as unknown as ChapterRecord
				const primaryNotes =
					typeof snapshot.primaryNotes === 'string' ? snapshot.primaryNotes : ''
				const secondaryNotes =
					typeof snapshot.secondaryNotes === 'string'
						? snapshot.secondaryNotes
						: ''
				await files.writeFile(
					projectFiles.chapterText(primaryChapter.chapterId),
					snapshot.primaryBodyText,
				)
				await files.writeFile(
					projectFiles.chapterNotes(primaryChapter.chapterId),
					primaryNotes,
				)
				await files.writeFile(
					projectFiles.chapterText(secondaryChapter.chapterId),
					snapshot.secondaryBodyText,
				)
				await files.writeFile(
					projectFiles.chapterNotes(secondaryChapter.chapterId),
					secondaryNotes,
				)
				if (isPlainRecord(snapshot.primaryChapterDoc)) {
					await files.write(
						projectFiles.chapter({
							volumeId: primaryChapter.volumeId,
							workId: proposal.workId,
							chapterId: primaryChapter.chapterId,
						}),
						snapshot.primaryChapterDoc as unknown as Chapter,
					)
				}
				if (isPlainRecord(snapshot.secondaryChapterDoc)) {
					await files.write(
						projectFiles.chapter({
							volumeId: secondaryChapter.volumeId,
							workId: proposal.workId,
							chapterId: secondaryChapter.chapterId,
						}),
						snapshot.secondaryChapterDoc as unknown as Chapter,
					)
				}
				await updateWorkChapterIdsIfPresent(
					project,
					files,
					secondaryChapter.volumeId,
					proposal.workId,
					(ids) => {
						if (ids.includes(secondaryChapter.chapterId)) return [...ids]
						const primaryIdx = ids.indexOf(primaryChapter.chapterId)
						if (primaryIdx === -1) {
							return [...ids, secondaryChapter.chapterId]
						}
						const copy = [...ids]
						const insertAt =
							secondaryChapter.seq < primaryChapter.seq
								? primaryIdx
								: primaryIdx + 1
						copy.splice(insertAt, 0, secondaryChapter.chapterId)
						return copy
					},
				)
				signal?.throwIfAborted()
				project.store.upsertChapter({
					workId: proposal.workId,
					chapterId: primaryChapter.chapterId,
					volumeId: primaryChapter.volumeId,
					title: primaryChapter.title,
					seq: primaryChapter.seq,
					status: primaryChapter.status,
					published: primaryChapter.published,
					revision: primaryChapter.revision,
				})
				project.store.upsertChapter({
					workId: proposal.workId,
					chapterId: secondaryChapter.chapterId,
					volumeId: secondaryChapter.volumeId,
					title: secondaryChapter.title,
					seq: secondaryChapter.seq,
					status: secondaryChapter.status,
					published: secondaryChapter.published,
					revision: secondaryChapter.revision,
				})
				const ordered = project.store
					.listChapters(proposal.workId)
					.sort((a, b) => a.seq - b.seq)
				resequenceWorkChapters(project, proposal.workId, ordered)
				project.store.bumpWorkRevision(proposal.workId)
				return '已撤销章节合并并恢复两个原章节内容。'
			}
			if (
				snapshot.action === 'reorder_chapters' &&
				Array.isArray(snapshot.previousOrder)
			) {
				const previousOrder = snapshot.previousOrder.filter(
					(id): id is string => typeof id === 'string',
				)
				const chapters = project.store.listChapters(proposal.workId)
				const byId = new Map(chapters.map((c) => [c.chapterId, c]))
				const ordered = previousOrder
					.map((id) => byId.get(id))
					.filter((item): item is ChapterRecord => item !== undefined)
				for (const chapter of chapters) {
					if (!ordered.some((item) => item.chapterId === chapter.chapterId)) {
						ordered.push(chapter)
					}
				}
				const volumeIds = new Set(ordered.map((c) => c.volumeId))
				for (const volumeId of volumeIds) {
					await updateWorkChapterIdsIfPresent(
						project,
						files,
						volumeId,
						proposal.workId,
						(ids) => {
							const inVolume = new Set(ids)
							const orderedInVolume = previousOrder.filter((id) =>
								inVolume.has(id),
							)
							return orderedInVolume.length === ids.length
								? orderedInVolume
								: [...ids]
						},
					)
				}
				signal?.throwIfAborted()
				resequenceWorkChapters(project, proposal.workId, ordered)
				project.store.bumpWorkRevision(proposal.workId)
				return '已恢复重排之前的章节顺序。'
			}
		}
		if (
			proposal.actionKind.startsWith('source_screen_illustrations:') &&
			typeof snapshot.path === 'string' &&
			isPlainRecord(snapshot.previousStore)
		) {
			await files.writeFile(
				snapshot.path,
				`${JSON.stringify(snapshot.previousStore, null, 2)}\n`,
			)
			signal?.throwIfAborted()
			project.store.bumpWorkRevision(proposal.workId)
			return '已恢复筛选之前的原作插图状态。'
		}
		if (
			proposal.actionKind === 'writer.config.write' &&
			typeof snapshot.style === 'string' &&
			typeof snapshot.constraints === 'string' &&
			Array.isArray(snapshot.replacements)
		) {
			const previousConfig = snapshot as unknown as WriterConfigSnapshot
			if (this.deps.onRestoreWriterConfig) {
				await this.deps.onRestoreWriterConfig(
					proposal.workId,
					previousConfig,
					signal,
				)
				return '已恢复修改前的编剧配置。'
			}
			if (this.deps.toolContextFactory) {
				const work = project.store.getWork(proposal.workId)
				const baseToolCtx = await this.deps.toolContextFactory({
					project,
					workId: proposal.workId,
					volumeId: work?.volumeId ?? 'vol-1',
					role: 'writer',
					sessionId: proposal.sessionId,
				})
				signal?.throwIfAborted()
				if (baseToolCtx.writerConfigStore) {
					await baseToolCtx.writerConfigStore.update(() => previousConfig, {
						signal,
					})
					return '已恢复修改前的编剧配置。'
				}
			}
			throw new DomainProjectError(
				'conflict',
				'当前环境未配置编剧配置存储，无法自动撤销编剧配置修改。',
				proposal.proposalId,
			)
		}
		throw new DomainProjectError(
			'conflict',
			'当前提案类型不支持自动撤销。',
			proposal.proposalId,
		)
	}

	private async buildCanvasSnapshot(
		project: DomainProject,
		workId: string,
		kind: CommandInput<'canvas.get'>['kind'],
	): Promise<CommandOutput<'canvas.get'>> {
		const work = project.store.getWork(workId)
		if (!work) {
			throw new DomainProjectError('not_found', '找不到作品', workId)
		}
		const clearedGates = listClearedGates(project, workId)
		if (kind === 'outline') {
			const chapters = project.store.listChapters(workId)
			return {
				workId,
				kind,
				confirmed: clearedGates.has('outline'),
				title: '分卷与章节大纲',
				summary: `共 ${chapters.length} 章，请核对章节顺序与范围。`,
				items: chapters.map((ch) => ({
					itemId: ch.chapterId,
					kind: 'chapter',
					title: ch.title,
					subtitle: `第 ${ch.seq} 章`,
					status: ch.published ? 'approved' : 'ready',
					chapterId: ch.chapterId,
					seq: ch.seq,
					revision: ch.revision,
				})),
			}
		}
		if (kind === 'illustrations') {
			const assets = project.store.listAssets(workId, {
				kind: 'illustration',
			})
			const items = await Promise.all(
				assets.map(async (asset) => {
					const cachePath = await this.copyProjectImageToCache(
						project,
						asset.filePath,
					)
					return {
						itemId: asset.assetId,
						kind: 'illustration',
						title:
							typeof asset.metadata.label === 'string'
								? asset.metadata.label
								: assetCardLabel(asset.assetId),
						status:
							asset.status === 'drawn'
								? ('approved' as const)
								: asset.status === 'needs_attention'
									? ('needs_attention' as const)
									: ('ready' as const),
						selected: asset.metadata.selected !== false,
						...(cachePath ? { cachePath } : {}),
						assetId: asset.assetId,
						revision: asset.revision,
					}
				}),
			)
			return {
				workId,
				kind,
				confirmed: clearedGates.has('illustrations'),
				title: '原作插图筛选',
				summary:
					items.length > 0
						? `共发现 ${items.length} 张原作插图。`
						: '当前工程无待筛选的原作插图。',
				items,
			}
		}
		if (kind === 'bible') {
			const bible = await resolveInheritedBible(project, {
				level: 'work',
				volumeId: work.volumeId,
				workId,
			})
			const items: CommandOutput<'canvas.get'>['items'] = [
				...bible.character.map((c) => ({
					itemId: `character:${c.id}`,
					kind: 'character',
					title: c.name,
					subtitle: '角色设定',
					status: 'ready' as const,
				})),
				...bible.location.map((l) => ({
					itemId: `location:${l.id}`,
					kind: 'location',
					title: l.name,
					subtitle: '场景设定',
					status: 'ready' as const,
				})),
				...bible.style.map((s) => ({
					itemId: `style:${s.id}`,
					kind: 'style',
					title:
						s.description.trim().length > 0
							? s.description.trim().slice(0, 40)
							: '画风设定',
					subtitle: '画风设定',
					status: 'ready' as const,
				})),
			]
			return {
				workId,
				kind,
				confirmed: clearedGates.has('bible'),
				title: '作品设定集核对',
				summary: `共 ${items.length} 项核心设定条目。`,
				items,
			}
		}
		// visual_finalize
		const assets = project.store
			.listAssets(workId)
			.filter(
				(a) =>
					a.kind === 'style' || a.kind === 'character' || a.kind === 'location',
			)
		const items = await Promise.all(
			assets.map(async (asset) => {
				const cachePath = await this.copyProjectImageToCache(
					project,
					asset.filePath,
				)
				return {
					itemId: asset.assetId,
					kind: asset.kind,
					title: assetCardLabel(asset.assetId),
					status:
						asset.status === 'drawn'
							? ('approved' as const)
							: asset.status === 'stale'
								? ('stale' as const)
								: asset.status === 'needs_attention'
									? ('needs_attention' as const)
									: ('draft' as const),
					...(cachePath ? { cachePath } : {}),
					assetId: asset.assetId,
					revision: asset.revision,
				}
			}),
		)
		return {
			workId,
			kind,
			confirmed: clearedGates.has('first_chapter_visual'),
			title: '首章视觉与画风定稿',
			summary: '确认画风基准与首章主要角色立绘定稿后即可推进后续章节制作。',
			items,
		}
	}

	private async withWorkTurn<T>(
		workId: string,
		fn: (turn: WorkTurn) => Promise<T>,
	): Promise<T> {
		return this.runWrapped(async () => {
			if (this.workStops.has(workId)) {
				throw new AgentRuntimeError({
					code: 'aborted',
					title: '会话已取消',
					message: '作品已停止制作，当前启动已取消。',
					suggestion: '如需继续，请重新发起执行。',
					actions: ['retry'],
					retryable: true,
				})
			}
			const controller = new AbortController()
			const { promise: settled, resolve } = Promise.withResolvers<void>()
			const turn: WorkTurn = { controller, settled }
			let turns = this.workTurns.get(workId)
			if (!turns) {
				turns = new Set()
				this.workTurns.set(workId, turns)
			}
			turns.add(turn)
			const finish = () => {
				turns.delete(turn)
				if (turns.size === 0) this.workTurns.delete(workId)
				resolve()
			}
			try {
				return await fn(turn)
			} catch (error) {
				if (turn.controller.signal.aborted) {
					throw new AgentRuntimeError(
						{
							code: 'aborted',
							title: '会话已取消',
							message: '作品已停止制作，当前启动已取消。',
							suggestion: '如需继续，请重新发起执行。',
							actions: ['retry'],
							retryable: true,
						},
						error,
					)
				}
				throw error
			} finally {
				if (turn.run) void turn.run.then(finish, finish)
				else finish()
			}
		})
	}

	private async prepareSessionTurn(
		project: DomainProject,
		workId: string,
		session: SessionRecord,
		turn: WorkTurn,
		promptInput: {
			text: string
			focus?: MessageFocus | null
			images?: ImageContent[]
		},
	): Promise<(skipUserPersist?: boolean) => void> {
		const { signal } = turn.controller
		if (!this.deps.resolveModel) {
			throw new AgentRuntimeError({
				code: 'invalid_state',
				title: '模型配置未就绪',
				message: '当前尚未配置可用的对话模型，请前往设置页完成模型配置。',
				suggestion: '打开设置配置对应角色模型后重试。',
				actions: ['open_settings'],
				retryable: false,
			})
		}
		const work = project.store.getWork(workId)
		const volumeId = work?.volumeId ?? 'vol-1'
		const overrides = readWorkMemberOverrides(work?.metadata)
		const runtime = this.getRoleRuntime(workId, project)
		const scheduler = this.ensureScheduler(workId, project)

		const resolvedModel = await this.deps.resolveModel(session.role, {
			workId,
			sessionId: session.sessionId,
			workOverrides: overrides,
		})
		signal.throwIfAborted()
		const baseToolCtx = this.deps.toolContextFactory
			? await this.deps.toolContextFactory({
					project,
					workId,
					volumeId,
					role: session.role,
					sessionId: session.sessionId,
				})
			: { project, workId, volumeId }
		signal.throwIfAborted()
		const workDoc = await project.readOptional(
			projectFiles.work(volumeId, workId),
		)
		signal.throwIfAborted()
		const assembled = assembleRoleSession({
			role: session.role,
			anchorKind: session.anchorKind,
			anchorId: session.anchorId,
			context: {
				...baseToolCtx,
				project,
				workId,
				volumeId,
				sessionId: session.sessionId,
				controlHooks: {
					...('controlHooks' in baseToolCtx
						? baseToolCtx.controlHooks
						: undefined),
					onPause: (w) => {
						// The tool cannot await settlement of the run it belongs to.
						void scheduler.hardStopWork(w).catch(() => {})
					},
					onResume: async (w) => {
						await scheduler.resumeWork(w)
					},
					onPriorityChange: async (w, priority) => {
						scheduler.queue.setPriority(w, priority)
					},
					onUndoProposal:
						('controlHooks' in baseToolCtx
							? baseToolCtx.controlHooks?.onUndoProposal
							: undefined) ??
						((proposal, snapshot, signal) =>
							this.undoProposalAction(project, proposal, snapshot, signal)),
				},
			},
			promptVars: {
				targetLanguage: workDoc?.language ?? 'zh-CN',
			},
			focus: promptInput?.focus,
		})

		const wrappedTools = assembled.tools.map((tool) => {
			if (tool.name !== 'art_paint' && tool.name !== 'art_inspect') {
				return tool
			}
			return {
				...tool,
				execute: async (
					toolCallId: string,
					params: unknown,
					signal?: AbortSignal,
					onUpdate?: Parameters<typeof tool.execute>[3],
				) => {
					signal?.throwIfAborted()
					const result = await tool.execute(
						toolCallId,
						params,
						signal,
						onUpdate,
					)
					signal?.throwIfAborted()
					const details = isPlainRecord(result?.details)
						? result.details
						: undefined
					const assetId =
						typeof details?.assetId === 'string'
							? details.assetId
							: isPlainRecord(params) && typeof params.assetId === 'string'
								? params.assetId
								: undefined
					if (assetId) {
						const asset = project.store.getAsset(workId, assetId)
						if (
							tool.name === 'art_paint' &&
							result?.isError !== true &&
							details?.checkPassed === true
						) {
							const versionId =
								typeof details.versionId === 'string'
									? details.versionId
									: undefined
							const version = versionId
								? project.store.getAssetVersion(versionId)
								: undefined
							const filePath = version?.filePath ?? asset?.filePath ?? ''
							const cachePath = await this.copyProjectImageToCache(
								project,
								filePath,
							)
							signal?.throwIfAborted()
							this.publishWorkEvent(workId, {
								type: 'asset.changed',
								payload: {
									workId,
									assetId,
									revision: asset?.revision ?? 1,
									kind: asset?.kind ?? inferAssetKindFromId(assetId),
									reason: 'painted',
									...(cachePath ? { cachePath } : {}),
								},
							})
						} else if (tool.name === 'art_inspect' && asset) {
							const verdict =
								typeof details?.verdict === 'string'
									? details.verdict
									: undefined
							if (
								verdict === 'pass' ||
								(verdict === 'reject' && asset.status === 'needs_attention')
							) {
								const cachePath = await this.copyProjectImageToCache(
									project,
									asset.filePath,
								)
								signal?.throwIfAborted()
								this.publishWorkEvent(workId, {
									type: 'asset.changed',
									payload: {
										workId,
										assetId,
										revision: asset.revision,
										kind: asset.kind,
										reason: verdict === 'pass' ? 'adopted' : 'placeholder',
										...(cachePath ? { cachePath } : {}),
									},
								})
							}
						}
					}
					return result
				},
			}
		})

		return (skipUserPersist) => {
			signal.throwIfAborted()
			this.activeSessionTurns.set(session.sessionId, turn.controller)
			this.deps.onActiveChange?.(workId, true)
			turn.run = runtime
				.runSession({
					sessionId: session.sessionId,
					model: resolvedModel.model,
					apiKey: resolvedModel.apiKey,
					systemPrompt: assembled.systemPrompt,
					tools: wrappedTools,
					...(skipUserPersist
						? { continueExisting: true }
						: { prompt: promptInput }),
					streamFn: this.deps.streamFn,
					fetch: this.deps.fetch,
					chapterId:
						promptInput?.focus?.chapterId ??
						(session.anchorKind === 'chapter' ? session.anchorId : undefined),
					signal,
				})
				.then(
					() => undefined,
					() => undefined,
				)
				.finally(() => {
					this.activeSessionTurns.delete(session.sessionId)
					const anyRunning = runtime.registry.listActive(workId).length > 0
					if (!anyRunning) this.deps.onActiveChange?.(workId, false)
				})
		}
	}

	private async runWrapped<T>(fn: () => Promise<T>): Promise<T> {
		try {
			return await fn()
		} catch (error) {
			throw toCrewCommandError(error)
		}
	}

	getHandlers(): CrewCommandHandlers {
		return {
			'crew.overview': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const scheduler = this.ensureScheduler(input.workId, project)
					const roles = this.computeRoleSummaries(project, input.workId)
					const chapters = project.store.listChapters(input.workId)
					const pendingProposals = project.store
						.listProposals(input.workId, { status: 'pending' })
						.map((p) => toProposalDto(project, p))
					const runtime = this.getRoleRuntime(input.workId, project)
					return {
						workId: work.workId,
						volumeId: work.volumeId,
						title: work.title,
						status: work.status,
						revision: work.revision,
						roles,
						chapters: chapters.map((c) => ({
							chapterId: c.chapterId,
							title: c.title,
							seq: c.seq,
							status: c.status,
							published: c.published,
							revision: c.revision,
						})),
						pendingProposals,
						activeSessionsCount: runtime.registry.listActive(input.workId)
							.length,
						queue: toCrewQueueSnapshotDto(scheduler.getQueueSnapshot()),
						updatedAt: work.updatedAt,
					}
				}),

			'crew.start': async (input) =>
				this.withWorkTurn(input.workId, async ({ controller }) => {
					const project = await this.openProjectForWork(input.workId)
					controller.signal.throwIfAborted()
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					this.manuallyStoppedWorks.delete(input.workId)
					const scheduler = this.ensureScheduler(input.workId, project)
					scheduler.enqueueWork(input.workId, {
						title: work.title,
						...(input.priority !== undefined
							? { priority: input.priority }
							: {}),
						...(input.autoStart !== undefined
							? { autoStart: input.autoStart }
							: {}),
					})
					const updated = project.store.getWork(input.workId) ?? work
					this.getRoleRuntime(input.workId, project).publishWorkRoleSummary(
						input.workId,
					)
					return {
						queued: true,
						workStatus: updated.status,
						queue: toCrewQueueSnapshotDto(scheduler.getQueueSnapshot()),
					}
				}),

			'crew.stop': async (input) =>
				this.runWrapped(async () => {
					const { workId, reason } = input
					const inProgress = this.workStops.get(workId)
					if (inProgress) return inProgress
					this.manuallyStoppedWorks.add(workId)
					// Invalidate every turn in this work generation, including turns
					// awaiting model, tool context, attachments or history setup.
					const turns = [...(this.workTurns.get(workId) ?? [])]
					const existingRuntime = this.runtimes.get(workId)
					const activeRuns = existingRuntime?.registry.listActive(workId) ?? []
					const stop = (async () => {
						const project = await this.openProjectForWork(workId)
						const scheduler = this.ensureScheduler(workId, project)
						const runtime = this.getRoleRuntime(workId, project)
						const [stoppedQueue] = await Promise.all([
							scheduler.hardStopWork(workId, reason),
							Promise.allSettled([
								...turns.map((turn) => turn.settled),
								...activeRuns.map((entry) => entry.runPromise),
							]),
						])
						for (const turn of turns) {
							if (!turn.sessionId) continue
							const session = project.store.getSession(turn.sessionId)
							if (session?.status === 'running' || session?.status === 'idle') {
								project.store.updateSessionStatus(turn.sessionId, 'interrupted')
							}
						}
						runtime.publishWorkRoleSummary(workId)
						return {
							stopped:
								stoppedQueue || turns.length > 0 || activeRuns.length > 0,
							workStatus: project.store.getWork(workId)?.status ?? 'paused',
							queue: toCrewQueueSnapshotDto(scheduler.getQueueSnapshot()),
						} satisfies CommandOutput<'crew.stop'>
					})()
					this.workStops.set(workId, stop)
					for (const turn of turns) turn.controller.abort()
					existingRuntime?.abortWork(workId)
					try {
						return await stop
					} finally {
						this.workStops.delete(workId)
					}
				}),

			'crew.resume': async (input) =>
				this.withWorkTurn(input.workId, async ({ controller }) => {
					const project = await this.openProjectForWork(input.workId)
					controller.signal.throwIfAborted()
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					this.manuallyStoppedWorks.delete(input.workId)
					const scheduler = this.ensureScheduler(input.workId, project)
					const snapshotBefore = scheduler.getQueueSnapshot()
					const inQueue = snapshotBefore.entries.some(
						(e) => e.workId === input.workId,
					)
					if (inQueue) {
						await scheduler.resumeWork(input.workId)
					} else {
						scheduler.enqueueWork(input.workId, {
							title: work.title,
							autoStart: true,
						})
					}
					const updated = project.store.getWork(input.workId) ?? work
					this.getRoleRuntime(input.workId, project).publishWorkRoleSummary(
						input.workId,
					)
					return {
						resumed: true,
						workStatus: updated.status,
						queue: toCrewQueueSnapshotDto(scheduler.getQueueSnapshot()),
					}
				}),

			'crew.queue': async () =>
				this.runWrapped(async () => {
					if (!this.scheduler) {
						return {
							slotState: 'idle' as const,
							activeWorkId: null,
							entries: [],
						}
					}
					return toCrewQueueSnapshotDto(this.scheduler.getQueueSnapshot())
				}),

			'crew.prioritize': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					const scheduler = this.ensureScheduler(input.workId, project)
					await scheduler.switchPriorityWork(input.workId, {
						...(work ? { title: work.title } : {}),
						...(input.preemptActive !== undefined
							? { preemptActive: input.preemptActive }
							: {}),
					})
					return toCrewQueueSnapshotDto(scheduler.getQueueSnapshot())
				}),

			'crew.rules.list': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const rules = project.store
						.listRoleRules(input.workId, {
							...(input.role ? { role: input.role } : {}),
							...(input.chapterId ? { chapterId: input.chapterId } : {}),
							...(input.enabledOnly ? { enabledOnly: input.enabledOnly } : {}),
						})
						.map(toRoleRuleDto)
					const writerConfig = this.deps.readWriterConfig
						? await this.deps.readWriterConfig()
						: undefined
					return {
						rules,
						...(writerConfig ? { writerConfig } : {}),
					}
				}),

			'crew.rules.add': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const rule = project.store.addRoleRule({
						workId: input.workId,
						role: input.role,
						...(input.scopeChapterId
							? { scopeChapterId: input.scopeChapterId }
							: {}),
						text: input.text,
						...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
					})
					return { rule: toRoleRuleDto(rule) }
				}),

			'crew.rules.update': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const allRules = project.store.listRoleRules(input.workId)
					const existing = allRules.find((r) => r.ruleId === input.ruleId)
					if (!existing) {
						throw new DomainProjectError(
							'not_found',
							'找不到规则',
							input.ruleId,
						)
					}
					if (
						input.role === undefined &&
						input.scopeChapterId === undefined &&
						input.text === undefined &&
						input.enabled !== undefined
					) {
						const toggled = project.store.toggleRoleRule(
							input.ruleId,
							input.enabled,
						)
						return { rule: toRoleRuleDto(toggled) }
					}
					project.store.deleteRoleRule(existing.ruleId)
					const next = project.store.addRoleRule({
						ruleId: existing.ruleId,
						workId: existing.workId,
						role: input.role ?? existing.role,
						scopeChapterId:
							input.scopeChapterId !== undefined
								? (input.scopeChapterId ?? undefined)
								: (existing.scopeChapterId ?? undefined),
						text: input.text ?? existing.text,
						enabled: input.enabled ?? existing.enabled,
						sourceSessionId: existing.sourceSessionId ?? undefined,
						now: existing.createdAt,
					})
					return { rule: toRoleRuleDto(next) }
				}),

			'crew.rules.remove': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const removed = project.store.deleteRoleRule(input.ruleId)
					return { removed }
				}),

			'crew.memberModel.list': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const workOverrides = readWorkMemberOverrides(work.metadata)
					const config = this.deps.readCrewConfig
						? await this.deps.readCrewConfig()
						: undefined
					const bindings = ALL_MEMBER_MODEL_ROLES.map((role) =>
						toMemberModelBindingDto(
							role,
							workOverrides,
							config?.production?.roleModels,
						),
					)
					return { bindings }
				}),

			'crew.memberModel.set': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const currentOverrides = readWorkMemberOverrides(work.metadata)
					const nextOverrides: Record<string, unknown> = { ...currentOverrides }
					if (input.binding === null) {
						delete nextOverrides[input.role]
					} else {
						nextOverrides[input.role] = input.binding
					}
					project.store.upsertWork({
						workId: work.workId,
						volumeId: work.volumeId,
						title: work.title,
						status: work.status,
						revision: work.revision,
						metadata: {
							...work.metadata,
							memberModelOverrides: nextOverrides,
						},
					})

					// Hot-swap model for any active live session of this role
					const runtime = this.getRoleRuntime(input.workId, project)
					const targetRole: CrewRole =
						input.role === 'painterVariant' ? 'painter' : input.role
					const parsedOverrides = readWorkMemberOverrides({
						memberModelOverrides: nextOverrides,
					})
					if (this.deps.resolveModel) {
						const liveSessions = runtime.registry
							.listActive(input.workId)
							.filter((entry) => entry.role === targetRole)
						for (const entry of liveSessions) {
							try {
								const resolved = await this.deps.resolveModel(targetRole, {
									workId: input.workId,
									sessionId: entry.sessionId,
									isPainterVariant: input.role === 'painterVariant',
									workOverrides: parsedOverrides,
								})
								runtime.swapModel(entry.sessionId, {
									model: resolved.model,
									apiKey: resolved.apiKey,
								})
							} catch {
								// Hot swap is best-effort for active turns; new turns always resolve fresh
							}
						}
					}

					const config = this.deps.readCrewConfig
						? await this.deps.readCrewConfig()
						: undefined
					const bindings = ALL_MEMBER_MODEL_ROLES.map((role) =>
						toMemberModelBindingDto(
							role,
							parsedOverrides,
							config?.production?.roleModels,
						),
					)
					const updatedBinding = bindings.find((b) => b.role === input.role)
					if (!updatedBinding) {
						throw new DomainProjectError('not_found', '找不到指定角色模型配置')
					}
					return { binding: updatedBinding, bindings }
				}),

			'session.list': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const sessions = project.store.listSessions(input.workId, {
						...(input.role ? { role: input.role } : {}),
						...(input.status ? { status: input.status } : {}),
						...(input.anchorKind ? { anchorKind: input.anchorKind } : {}),
						...(input.anchorId ? { anchorId: input.anchorId } : {}),
					})
					const pendingProposals = project.store.listProposals(input.workId, {
						status: 'pending',
					})
					const pendingBySession = new Map<string, number>()
					for (const p of pendingProposals) {
						pendingBySession.set(
							p.sessionId,
							(pendingBySession.get(p.sessionId) ?? 0) + 1,
						)
					}
					return {
						sessions: sessions.map((s) =>
							toSessionSummaryDto(project, s, pendingBySession),
						),
					}
				}),

			'session.get': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const session = project.store.getSession(input.sessionId)
					if (!session || session.workId !== input.workId) {
						throw new DomainProjectError(
							'not_found',
							'找不到会话',
							input.sessionId,
						)
					}
					const entries = loadSessionTimeline(project, input.sessionId).map(
						(entry) => toSessionEntryDto(project, input.workId, entry),
					)
					const proposals = project.store
						.listProposals(input.workId, { sessionId: input.sessionId })
						.map((p) => toProposalDto(project, p))
					return {
						session: toSessionSummaryDto(project, session),
						entries,
						proposals,
					}
				}),

			'session.open': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					if (!isAnchorAllowedForRole(input.role, input.anchorKind)) {
						const def = getRoleDefinition(input.role)
						const err = new RoleBoundaryError(
							input.role,
							'write_domain',
							`anchor:${input.anchorKind}`,
						)
						err.message = `角色「${def.title}」不支持锚点类型「${ANCHOR_KIND_LABELS[input.anchorKind]}」（允许：${def.anchors.map((kind) => ANCHOR_KIND_LABELS[kind]).join('、')}）`
						throw err
					}
					const existing = project.store.findSessionByAnchor(
						input.workId,
						input.role,
						input.anchorKind,
						input.anchorId,
					)
					if (existing) {
						return {
							session: toSessionSummaryDto(project, existing),
							created: false,
						}
					}
					const created = findOrCreateAnchoredSession(project, {
						workId: input.workId,
						role: input.role,
						anchorKind: input.anchorKind,
						anchorId: input.anchorId,
						origin: input.origin ?? 'user',
						title:
							input.title ??
							defaultSessionTitle(
								input.role,
								input.anchorKind,
								await anchorDisplayLabel(
									project,
									input.workId,
									input.anchorKind,
									input.anchorId,
								),
							),
						...(input.linkedSessionId !== undefined
							? { linkedSessionId: input.linkedSessionId }
							: {}),
					})
					return {
						session: toSessionSummaryDto(project, created),
						created: true,
					}
				}),

			'session.send': async (input) =>
				this.withWorkTurn(input.workId, async (turn) => {
					const { signal } = turn.controller
					const project = await this.openProjectForWork(input.workId)
					signal.throwIfAborted()
					const session = project.store.getSession(input.sessionId)
					turn.sessionId = input.sessionId
					if (!session || session.workId !== input.workId) {
						throw new DomainProjectError(
							'not_found',
							'找不到会话',
							input.sessionId,
						)
					}
					const runtime = this.getRoleRuntime(input.workId, project)
					const images = await this.loadAttachmentImages(
						project,
						input.attachmentPaths,
					)
					signal.throwIfAborted()
					const promptPayload = {
						text: input.text,
						focus: (input.focus ?? null) as MessageFocus | null,
						...(images.length > 0 ? { images } : {}),
					}

					if (runtime.registry.isRunning(input.sessionId)) {
						const requestedMode = input.mode ?? 'auto'
						if (requestedMode === 'follow_up') {
							await runtime.followUp(input.sessionId, promptPayload, signal)
							const entries = project.store.listSessionEntries(input.sessionId)
							const latest = entries.at(-1)
							if (!latest) {
								throw new DomainProjectError('not_found', '无法写入追问消息')
							}
							return {
								sessionId: input.sessionId,
								mode: 'follow_up' as const,
								entry: toSessionEntryDto(project, input.workId, latest),
							}
						}
						await runtime.steer(input.sessionId, promptPayload, signal)
						const entries = project.store.listSessionEntries(input.sessionId)
						const latest = entries.at(-1)
						if (!latest) {
							throw new DomainProjectError('not_found', '无法写入插话消息')
						}
						return {
							sessionId: input.sessionId,
							mode: 'steered' as const,
							entry: toSessionEntryDto(project, input.workId, latest),
						}
					}

					const start = this.deps.resolveModel
						? await this.prepareSessionTurn(
								project,
								input.workId,
								session,
								turn,
								promptPayload,
							)
						: undefined
					signal.throwIfAborted()
					const entry = project.store.appendSessionEntry({
						sessionId: input.sessionId,
						kind: 'message',
						actor: 'user',
						focus: promptPayload.focus,
						content: {
							format: 'pi-message-v1',
							message: {
								role: 'user',
								content: [
									{ type: 'text', text: input.text },
									...(input.attachmentPaths ?? []).map((attachmentPath) => ({
										type: 'attachment_ref',
										attachmentPath,
										mimeType:
											IMAGE_EXT_TO_MIME[
												extname(attachmentPath).toLowerCase()
											] ?? 'image/png',
									})),
								],
								timestamp: Date.now(),
							},
						},
					})
					start?.(true)
					return {
						sessionId: input.sessionId,
						mode: start ? ('started' as const) : ('queued' as const),
						entry: toSessionEntryDto(project, input.workId, entry),
					}
				}),

			'session.retry': async (input) =>
				this.withWorkTurn(input.workId, async (turn) => {
					const { signal } = turn.controller
					const project = await this.openProjectForWork(input.workId)
					signal.throwIfAborted()
					const session = project.store.getSession(input.sessionId)
					turn.sessionId = input.sessionId
					if (!session || session.workId !== input.workId) {
						throw new DomainProjectError(
							'not_found',
							'找不到会话',
							input.sessionId,
						)
					}
					const runtime = this.getRoleRuntime(input.workId, project)
					const isRunning =
						runtime.registry.isRunning(input.sessionId) ||
						this.activeSessionTurns.has(input.sessionId)
					const start =
						!isRunning && this.deps.resolveModel
							? await this.prepareSessionTurn(
									project,
									input.workId,
									session,
									turn,
									{
										text: '请从上次中断处继续执行未完成的任务。',
									},
								)
							: undefined
					signal.throwIfAborted()
					const recovered =
						runtime.registry.isRunning(input.sessionId) ||
						this.activeSessionTurns.has(input.sessionId)
							? null
							: await recoverInterruptedSession(
									project,
									input.sessionId,
									undefined,
									signal,
								)
					signal.throwIfAborted()
					const shouldRestart = Boolean(
						start &&
							!runtime.registry.isRunning(input.sessionId) &&
							!this.activeSessionTurns.has(input.sessionId),
					)
					if (shouldRestart) start?.()
					const updated = project.store.getSession(input.sessionId) ?? session
					runtime.publishWorkRoleSummary(input.workId)
					return {
						session: toSessionSummaryDto(project, updated),
						recovered: recovered !== null,
						mode: shouldRestart
							? ('restarted' as const)
							: ('recovered' as const),
					}
				}),

			'session.abort': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const session = project.store.getSession(input.sessionId)
					if (!session || session.workId !== input.workId) {
						throw new DomainProjectError(
							'not_found',
							'找不到会话',
							input.sessionId,
						)
					}
					const turnController = this.activeSessionTurns.get(input.sessionId)
					turnController?.abort()
					const runtime = this.getRoleRuntime(input.workId, project)
					const aborted = runtime.abort(input.sessionId)
					if (!aborted && session.status === 'running') {
						project.store.updateSessionStatus(input.sessionId, 'interrupted')
					}
					runtime.publishWorkRoleSummary(input.workId)
					const updated = project.store.getSession(input.sessionId) ?? session
					return {
						aborted: aborted || turnController !== undefined,
						session: toSessionSummaryDto(project, updated),
					}
				}),

			'session.subscribe': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const session = project.store.getSession(input.sessionId)
					if (!session || session.workId !== input.workId) {
						throw new DomainProjectError(
							'not_found',
							'找不到会话',
							input.sessionId,
						)
					}
					// Only one active stream subscription per sessionId; unsubscribe previous if re-subscribing
					const existing = this.subscribedSessions.get(input.sessionId)
					if (existing) {
						existing.unsubscribe()
						this.sessionDeltaTail.delete(input.sessionId)
					}
					const unsubscribe = this.streamBus.subscribeSession(
						input.sessionId,
						(delta) => this.publishSessionDeltaEvent(delta),
					)
					this.subscribedSessions.set(input.sessionId, {
						workId: input.workId,
						unsubscribe,
					})
					return {
						subscribed: true as const,
						sessionId: input.sessionId,
					}
				}),

			'session.unsubscribe': async (input) =>
				this.runWrapped(async () => {
					const existing = this.subscribedSessions.get(input.sessionId)
					if (existing) {
						existing.unsubscribe()
						this.subscribedSessions.delete(input.sessionId)
						// 退订即丢弃未拼完的尾部，重订阅后的新文本不得接上旧片段
						this.sessionDeltaTail.delete(input.sessionId)
					}
					return {
						unsubscribed: true as const,
						sessionId: input.sessionId,
					}
				}),

			'session.proposal.resolve': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const runtime = this.getRoleRuntime(input.workId, project)
					const target = project.store.getProposal(input.proposalId)
					if (!target || target.workId !== input.workId) {
						throw new DomainProjectError(
							'not_found',
							'找不到提案',
							input.proposalId,
						)
					}
					if (input.decision === 'approve') {
						const res = await runtime.approveProposal(input.proposalId, {
							execute: (proposal) =>
								this.executeProposalAction(project, proposal),
							formatResultSummary: (summary) => summary,
						})
						if (!res.ok) {
							throw new DomainProjectError(
								res.reason === 'not_found' ? 'not_found' : 'conflict',
								res.reason === 'not_found'
									? '找不到提案'
									: '该提案已被处理，无法重复批准。',
								input.proposalId,
							)
						}
						runtime.publishWorkRoleSummary(input.workId)
						if (this.subscribedSessions.has(res.proposal.sessionId)) {
							this.streamBus.publishSessionDelta({
								sessionId: res.proposal.sessionId,
								workId: input.workId,
								role:
									project.store.getSession(res.proposal.sessionId)?.role ??
									'producer',
								done: true,
								updatedAt: Date.now(),
							})
							this.streamBus.flushNow()
						}
						return { proposal: toProposalDto(project, res.proposal) }
					}
					const rejectReason =
						input.reason ??
						(target.actionKind === 'downstream_chapter_rework'
							? '先让当前批次跑完，暂不中止运行中的下游任务。'
							: undefined)
					const res = runtime.rejectProposal(input.proposalId, rejectReason)
					if (!res.ok) {
						throw new DomainProjectError(
							res.reason === 'not_found' ? 'not_found' : 'conflict',
							res.reason === 'not_found'
								? '找不到提案'
								: '该提案已被处理，无法重复拒绝。',
							input.proposalId,
						)
					}
					runtime.publishWorkRoleSummary(input.workId)
					if (this.subscribedSessions.has(res.proposal.sessionId)) {
						this.streamBus.publishSessionDelta({
							sessionId: res.proposal.sessionId,
							workId: input.workId,
							role:
								project.store.getSession(res.proposal.sessionId)?.role ??
								'producer',
							done: true,
							updatedAt: Date.now(),
						})
						this.streamBus.flushNow()
					}
					return { proposal: toProposalDto(project, res.proposal) }
				}),

			'session.proposal.undo': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const runtime = this.getRoleRuntime(input.workId, project)
					const target = project.store.getProposal(input.proposalId)
					if (!target || target.workId !== input.workId) {
						throw new DomainProjectError(
							'not_found',
							'找不到提案',
							input.proposalId,
						)
					}
					const res = await runtime.undoProposal(input.proposalId, {
						getCurrentRevision: (proposal) => {
							if (
								proposal.targetKind === 'workflow' ||
								proposal.targetKind === 'rule'
							) {
								return proposal.targetRevision
							}
							if (proposal.targetKind === 'bible') {
								return project.store.getTargetRevision(
									proposal.workId,
									'work',
									proposal.workId,
								)
							}
							return project.store.getTargetRevision(
								proposal.workId,
								proposal.targetKind,
								proposal.targetId,
							)
						},
						applyRollback: (snapshot, proposal) =>
							this.undoProposalAction(project, proposal, snapshot),
					})
					if (!res.ok) {
						const msg =
							res.reason === 'revision_conflict'
								? '目标内容之后已有新修改，无法直接撤销，请手动调整。'
								: res.reason === 'not_undoable'
									? '该提案属于不可直接撤销类型。'
									: res.reason === 'missing_snapshot'
										? '该提案缺少撤销快照，无法回滚。'
										: res.reason === 'target_not_found'
											? '找不到提案对应的目标记录，无法撤销。'
											: '当前提案状态不支持撤销。'
						throw new DomainProjectError(
							res.reason === 'not_found' ? 'not_found' : 'conflict',
							msg,
							input.proposalId,
						)
					}
					return {
						proposal: toProposalDto(project, res.proposal),
						summary: res.result,
					}
				}),

			'session.attachment.upload': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const bytes = Buffer.from(input.dataBase64, 'base64')
					const saved = await saveAttachment(project, {
						data: bytes,
						filename: input.filename,
						...(input.mimeType ? { mimeType: input.mimeType } : {}),
					})
					return {
						attachmentId: saved.attachmentId,
						relativePath: saved.relativePath,
						url: formatAttachmentUrl(input.workId, saved.relativePath),
						bytes: saved.bytes,
						mimeType: saved.mimeType,
					}
				}),

			'workflow.get': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const volumeId = input.volumeId ?? work.volumeId
					const chapter = input.chapterId
						? project.store.getChapter(input.workId, input.chapterId)
						: undefined
					const plan = evaluateWorkflowPlan(project, {
						workId: input.workId,
						volumeId,
						...(input.chapterId ? { chapterId: input.chapterId } : {}),
						...(chapter ? { chapterSeq: chapter.seq } : {}),
					})
					return toWorkflowPlanDto(
						project,
						input.workId,
						volumeId,
						plan,
						input.chapterId,
					)
				}),

			'workflow.update': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const scopeId =
						input.scopeId ??
						(input.scopeKind === 'volume' ? work.volumeId : input.workId)
					const normalizedSteps: WorkflowStep[] = input.steps.map((s) => ({
						stepId: s.stepId,
						role: s.role,
						enabled: s.enabled,
						gate: s.gate,
						...(s.maxRetries !== undefined ? { maxRetries: s.maxRetries } : {}),
						options: {
							...(s.maxReviewRounds !== undefined
								? { maxReviewRounds: s.maxReviewRounds }
								: {}),
							...(s.batchingMode !== undefined
								? { batchingMode: s.batchingMode }
								: {}),
						},
					}))
					project.store.upsertWorkflowPlan({
						workId: input.workId,
						scopeKind: input.scopeKind,
						scopeId,
						steps: normalizedSteps,
						updatedBy: 'user',
					})
					const chapterId = input.scopeKind === 'chapter' ? scopeId : undefined
					const chapter = chapterId
						? project.store.getChapter(input.workId, chapterId)
						: undefined
					const plan = evaluateWorkflowPlan(project, {
						workId: input.workId,
						volumeId: work.volumeId,
						...(chapterId ? { chapterId } : {}),
						...(chapter ? { chapterSeq: chapter.seq } : {}),
					})
					return toWorkflowPlanDto(
						project,
						input.workId,
						work.volumeId,
						plan,
						chapterId,
					)
				}),

			'workflow.applyPreset': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const scopeKind = input.scopeKind ?? 'work'
					const scopeId =
						input.scopeId ??
						(scopeKind === 'volume' ? work.volumeId : input.workId)
					applyWorkflowPreset(project, input.workId, input.preset, {
						scopeKind,
						scopeId,
						updatedBy: 'user',
						...(input.batchingMode ? { batchingMode: input.batchingMode } : {}),
					})
					const chapterId = scopeKind === 'chapter' ? scopeId : undefined
					const plan = evaluateWorkflowPlan(project, {
						workId: input.workId,
						volumeId: work.volumeId,
						...(chapterId ? { chapterId } : {}),
					})
					return toWorkflowPlanDto(
						project,
						input.workId,
						work.volumeId,
						plan,
						chapterId,
					)
				}),

			'workflow.chapter.retry': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const chapter = project.store.getChapter(
						input.workId,
						input.chapterId,
					)
					if (!chapter) {
						throw new DomainProjectError(
							'not_found',
							`找不到${chapterDisplayLabel(project, input.workId, input.chapterId)}`,
							input.chapterId,
						)
					}
					const updated = project.store.updateChapterStatus(
						input.workId,
						input.chapterId,
						'pending',
						{ published: false, bumpRevision: true },
					)
					let queued = false
					if (input.startProduction !== false) {
						const scheduler = this.ensureScheduler(input.workId, project)
						scheduler.enqueueWork(input.workId, { autoStart: true })
						queued = true
					}
					return {
						workId: input.workId,
						chapterId: input.chapterId,
						status: updated.status,
						queued,
					}
				}),

			'workflow.chapter.chain': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const chapter = project.store.getChapter(
						input.workId,
						input.chapterId,
					)
					if (!chapter) {
						throw new DomainProjectError(
							'not_found',
							`找不到${chapterDisplayLabel(project, input.workId, input.chapterId)}`,
							input.chapterId,
						)
					}
					const writerSession = project.store.findSessionByAnchor(
						input.workId,
						'writer',
						'chapter',
						input.chapterId,
					)
					const reviewerSession = project.store.findSessionByAnchor(
						input.workId,
						'reviewer',
						'chapter',
						input.chapterId,
					)
					const directorSession = project.store.findSessionByAnchor(
						input.workId,
						'director',
						'chapter',
						input.chapterId,
					)
					const chapterAssets = project.store
						.listAssets(input.workId)
						.filter((asset) => {
							const meta = asset.metadata
							if (meta.chapterId === input.chapterId) return true
							return asset.assetId.includes(input.chapterId)
						})
					const assetEntries = chapterAssets.map((asset) => {
						const anchorKind: AnchorKind =
							asset.kind === 'character' || asset.kind === 'expression'
								? 'character'
								: asset.kind === 'location' || asset.kind === 'variant'
									? 'location'
									: asset.kind === 'cg'
										? 'cg'
										: 'style'
						const anchorId =
							anchorKind === 'character' || anchorKind === 'location'
								? (asset.assetId.split('/')[0] ?? asset.assetId)
								: asset.assetId
						const painter = project.store.findSessionByAnchor(
							input.workId,
							'painter',
							anchorKind,
							anchorId,
						)
						const supervisor = project.store.findSessionByAnchor(
							input.workId,
							'art_supervisor',
							anchorKind,
							anchorId,
						)
						return {
							assetId: asset.assetId,
							kind: asset.kind,
							status: asset.status,
							painter: painter ? toSessionSummaryDto(project, painter) : null,
							artSupervisor: supervisor
								? toSessionSummaryDto(project, supervisor)
								: null,
						}
					})
					return {
						workId: input.workId,
						chapterId: input.chapterId,
						writer: writerSession
							? toSessionSummaryDto(project, writerSession)
							: null,
						reviewer: reviewerSession
							? toSessionSummaryDto(project, reviewerSession)
							: null,
						director: directorSession
							? toSessionSummaryDto(project, directorSession)
							: null,
						assets: assetEntries,
					}
				}),

			'canvas.get': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					return this.buildCanvasSnapshot(project, input.workId, input.kind)
				}),

			'canvas.confirm': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const scheduler = this.ensureScheduler(input.workId, project)
					const gateKey =
						input.kind === 'visual_finalize'
							? 'first_chapter_visual'
							: input.kind
					scheduler.approveGate(input.workId, gateKey)
					const pendingGateProposals = project.store
						.listProposals(input.workId, { status: 'pending' })
						.filter(
							(proposal) =>
								proposal.actionKind === 'workflow.gate_approve' &&
								(proposal.targetId === gateKey ||
									(isPlainRecord(proposal.summary.payload) &&
										proposal.summary.payload.gateKey === gateKey)),
						)
					for (const pending of pendingGateProposals) {
						const claimed = project.store.claimPendingProposal(
							pending.proposalId,
						)
						if (!claimed.claimed) continue
						const title =
							typeof claimed.proposal.summary.title === 'string' &&
							claimed.proposal.summary.title.length > 0
								? claimed.proposal.summary.title
								: `已确认：${gateDisplayLabel(gateKey)}`
						const approvedCard: UiCard = {
							cardId: claimed.proposal.proposalId,
							kind: 'proposal',
							status: 'approved',
							title: sanitizeCardText(title),
							summary: sanitizeCardText(
								`已在画布确认「${gateDisplayLabel(gateKey)}」，继续后续制作。`,
							),
						}
						persistUiCard(project, claimed.proposal.sessionId, approvedCard, {
							actor: 'user',
						})
					}
					if (pendingGateProposals.length > 0) {
						const affectedSessions = new Set(
							pendingGateProposals.map((proposal) => proposal.sessionId),
						)
						for (const sessionId of affectedSessions) {
							const remaining = project.store.listProposals(input.workId, {
								sessionId,
								status: 'pending',
							})
							if (remaining.length === 0) {
								const sess = project.store.getSession(sessionId)
								if (sess?.status === 'waiting_confirm') {
									project.store.updateSessionStatus(sessionId, 'idle')
								}
							}
						}
						this.getRoleRuntime(input.workId, project).publishWorkRoleSummary(
							input.workId,
						)
					}
					if (input.kind === 'illustrations' && input.selectedIds) {
						const selectedSet = new Set(input.selectedIds)
						for (const asset of project.store.listAssets(input.workId, {
							kind: 'illustration',
						})) {
							project.store.upsertAsset({
								workId: asset.workId,
								assetId: asset.assetId,
								kind: asset.kind,
								scopeLevel: asset.scopeLevel,
								scopeId: asset.scopeId,
								baseAssetId: asset.baseAssetId,
								filePath: asset.filePath,
								status: asset.status,
								activeVersionId: asset.activeVersionId,
								depicts: asset.depicts,
								metadata: {
									...asset.metadata,
									selected: selectedSet.has(asset.assetId),
								},
							})
						}
					}
					return this.buildCanvasSnapshot(project, input.workId, input.kind)
				}),

			'workSettings.get': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const workDoc = await project.read(
						projectFiles.work(work.volumeId, input.workId),
					)
					const plan = evaluateWorkflowPlan(project, {
						workId: input.workId,
						volumeId: work.volumeId,
					})
					return {
						revision: computeSettingsRevision(workDoc, plan),
						settings: buildWorkSettingsV2(workDoc, plan),
					}
				}),

			'workSettings.save': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					return project.locks.withLock(
						`settings:${input.workId}`,
						async () => {
							const workFile = projectFiles.work(work.volumeId, input.workId)
							const currentDoc = await project.read(workFile)
							const currentPlan = evaluateWorkflowPlan(project, {
								workId: input.workId,
								volumeId: work.volumeId,
							})
							const currentRevision = computeSettingsRevision(
								currentDoc,
								currentPlan,
							)
							if (input.revision !== currentRevision) {
								throw {
									code: 'stale_revision',
									message: '作品设置刚在别处更新过，请刷新后重试。',
								}
							}

							const migrated = migrateWorkSettings(currentDoc.settings)
							const nextSettings: WorkSettings = {
								...defaultWorkSettings(),
								...migrated,
							}
							if (input.patch.adaptation !== undefined) {
								nextSettings.adaptation = input.patch.adaptation
							}
							if (input.patch.stagingDensity !== undefined) {
								nextSettings.stagingDensity = input.patch.stagingDensity
							}
							if (input.patch.requirements !== undefined) {
								nextSettings.requirements = input.patch.requirements
							}
							if (input.patch.outputResolution !== undefined) {
								nextSettings.outputResolution = input.patch.outputResolution
							}
							if (input.patch.customMarks !== undefined) {
								nextSettings.customMarks = input.patch.customMarks
							}
							if (input.patch.fidelityReview !== undefined) {
								nextSettings.fidelityReview = input.patch.fidelityReview
							}
							if (input.patch.styleReview !== undefined) {
								nextSettings.styleReview = input.patch.styleReview
							}
							if (input.patch.accent !== undefined) {
								if (input.patch.accent === null) {
									delete nextSettings.accent
									delete nextSettings.accentSource
								} else {
									nextSettings.accent = input.patch.accent
									nextSettings.accentSource = 'manual'
								}
							}

							const nextDoc: Work = {
								...currentDoc,
								language: input.patch.language ?? currentDoc.language,
								settings: nextSettings,
							}
							await project.write(workFile, nextDoc)
							project.store.bumpWorkRevision(input.workId)

							if (
								input.patch.workflowPreset !== undefined ||
								input.patch.batchingMode !== undefined
							) {
								const targetPreset =
									input.patch.workflowPreset ??
									(currentPlan.preset === 'custom'
										? 'default'
										: currentPlan.preset)
								const targetBatching =
									input.patch.batchingMode ?? currentPlan.batchingMode
								const existingWorkPlan = project.store.getWorkflowPlan(
									input.workId,
									'work',
									input.workId,
								)
								const steps =
									input.patch.workflowPreset !== undefined || !existingWorkPlan
										? createPresetWorkflowSteps(targetPreset, {
												batchingMode: targetBatching,
											})
										: existingWorkPlan.steps.map((step) => ({
												...step,
												options: {
													...step.options,
													batchingMode: targetBatching,
												},
											}))
								project.store.upsertWorkflowPlan({
									workId: input.workId,
									scopeKind: 'work',
									scopeId: input.workId,
									steps,
									updatedBy: 'user',
								})
							}

							const nextPlan = evaluateWorkflowPlan(project, {
								workId: input.workId,
								volumeId: work.volumeId,
							})
							this.deps.onSettingsSaved?.(input.workId)
							return {
								revision: computeSettingsRevision(nextDoc, nextPlan),
								settings: buildWorkSettingsV2(nextDoc, nextPlan),
							}
						},
					)
				}),

			'bibleAssets.list': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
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
							this.toBibleAssetDto(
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

			'bibleAssets.get': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const asset = project.store.getAsset(input.workId, input.assetId)
					if (!asset) {
						throw new DomainProjectError(
							'not_found',
							`找不到美术资产「${assetCardLabel(input.assetId)}」`,
							input.assetId,
						)
					}
					return {
						asset: await this.toBibleAssetDto(project, asset),
					}
				}),

			'bibleAssets.replaceUpload': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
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
					const assetDto = await this.toBibleAssetDto(project, result.asset)
					const versionDto = await this.toAssetVersionDto(
						project,
						result.version,
					)
					this.publishWorkEvent(input.workId, {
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

			'bibleAssets.restoreVersion': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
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
					const assetDto = await this.toBibleAssetDto(project, result.asset)
					const versionDto = await this.toAssetVersionDto(
						project,
						result.version,
					)
					this.publishWorkEvent(input.workId, {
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

			'bibleAssets.adoptCandidate': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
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
					const assetDto = await this.toBibleAssetDto(project, adopted.asset)
					const versionDto = await this.toAssetVersionDto(
						project,
						adopted.version,
					)
					this.publishWorkEvent(input.workId, {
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

			'bibleAssets.sourcePage': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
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

			'bibleAssets.updateEntry': async (input) =>
				this.runWrapped(async () => {
					const project = await this.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const targetScope =
						input.targetScope === 'series'
							? ({ level: 'series' } as const)
							: input.targetScope === 'volume'
								? ({ level: 'volume', volumeId: work.volumeId } as const)
								: ({
										level: 'work',
										volumeId: work.volumeId,
										workId: input.workId,
									} as const)
					const editResult = await applyManualBibleEdit(project, {
						collection: input.collection as BibleCollectionName,
						target: { volumeId: work.volumeId, workId: input.workId },
						entry: input.entry,
						targetScope,
						actor: 'user',
					} as Parameters<typeof applyManualBibleEdit>[1])
					this.publishWorkEvent(input.workId, {
						type: 'bible.changed',
						payload: {
							workId: input.workId,
							volumeId: work.volumeId,
							reason: 'patch',
						},
					})
					return {
						collection: input.collection,
						entry:
							editResult.entry as CommandOutput<'bibleAssets.updateEntry'>['entry'],
						scopeLevel: editResult.scope.level,
						workRevision: editResult.workRevision,
						staleAssetIds: editResult.staleAssetIds,
					}
				}),
		}
	}

	register(registry: CrewCommandRegistryLike): void {
		const handlers = this.getHandlers()
		for (const [name, handler] of Object.entries(handlers)) {
			registry.register(
				name as CrewCommandName,
				handler as CrewCommandHandlers[CrewCommandName],
			)
		}
	}

	async recordManualChapterSave(input: {
		workId: string
		chapterId: string
		reason: 'edit' | 'undo' | 'rewrite' | 'history'
		sceneId?: string
		summaryText?: string
	}): Promise<{
		chapterRevision?: number
		syncEntryIds: string[]
		conflictProposalId?: string
	}> {
		if (this.closed) {
			return { syncEntryIds: [] }
		}
		const dir = await this.deps.resolveProjectDir(input.workId)
		if (!dir) {
			return { syncEntryIds: [] }
		}
		let project: DomainProject
		try {
			project = await this.openProjectForWork(input.workId)
		} catch (error) {
			if (
				error instanceof DomainProjectError &&
				(error.code === 'unsupported_database' || error.code === 'not_found')
			) {
				return { syncEntryIds: [] }
			}
			throw error
		}

		let work = project.store.getWork(input.workId)
		if (!work) {
			const series = await project.readOptional(projectFiles.series)
			for (const volumeId of series?.volumeIds ?? []) {
				const volume = await project.readOptional(projectFiles.volume(volumeId))
				if (!volume?.workIds.includes(input.workId)) continue
				const workDoc = await project.readOptional(
					projectFiles.work(volumeId, input.workId),
				)
				if (workDoc) {
					work = project.store.upsertWork({
						workId: input.workId,
						volumeId,
						title: workDoc.title,
						status: 'idle',
					})
				}
				break
			}
		}
		if (!work) {
			return { syncEntryIds: [] }
		}

		if (!project.store.getChapter(input.workId, input.chapterId)) {
			const workDoc = await project.readOptional(
				projectFiles.work(work.volumeId, input.workId),
			)
			const chapterDoc = await project.readOptional(
				projectFiles.chapter({
					workId: input.workId,
					volumeId: work.volumeId,
					chapterId: input.chapterId,
				}),
			)
			const seq = (workDoc?.chapterIds.indexOf(input.chapterId) ?? -1) + 1
			project.store.upsertChapter({
				workId: input.workId,
				chapterId: input.chapterId,
				volumeId: work.volumeId,
				title:
					chapterDoc?.title ??
					chapterDisplayLabel(project, input.workId, input.chapterId),
				seq: seq > 0 ? seq : 1,
				status: chapterDoc?.published ? 'published' : 'pending',
				published: Boolean(chapterDoc?.published),
				revision: 1,
			})
		}

		const chapterRevision = project.store.bumpChapterRevision(
			input.workId,
			input.chapterId,
		)
		const chapter = project.store.getChapter(input.workId, input.chapterId)
		const chapterLabel = chapter
			? chapter.seq > 0
				? `第 ${chapter.seq} 章「${chapter.title}」`
				: chapter.title
			: chapterDisplayLabel(project, input.workId, input.chapterId)

		const writerSession = findOrCreateAnchoredSession(project, {
			workId: input.workId,
			role: 'writer',
			anchorKind: 'chapter',
			anchorId: input.chapterId,
			origin: 'pipeline',
			title: defaultSessionTitle(
				'writer',
				'chapter',
				await anchorDisplayLabel(
					project,
					input.workId,
					'chapter',
					input.chapterId,
				),
			),
		})
		const producerSession = findOrCreateAnchoredSession(project, {
			workId: input.workId,
			role: 'producer',
			anchorKind: 'work',
			anchorId: input.workId,
			origin: 'user',
			title: defaultSessionTitle('producer', 'work', ''),
		})

		const reasonLabels: Record<
			'edit' | 'undo' | 'rewrite' | 'history',
			string
		> = {
			edit: '手动编辑剧本',
			undo: '撤销剧本编辑',
			rewrite: '应用局部改写',
			history: '恢复历史版本',
		}
		const summaryText =
			input.summaryText ??
			`${chapterLabel}（第 ${chapterRevision} 版）：${reasonLabels[input.reason]}`

		const syncEntries = project.store.emitSyncEntry({
			workId: input.workId,
			targetRole: 'writer',
			anchorKind: 'chapter',
			anchorId: input.chapterId,
			actor: 'user',
			focus: {
				kind: 'chapter',
				id: input.chapterId,
				label: chapterLabel,
				chapterId: input.chapterId,
				...(input.sceneId ? { sceneId: input.sceneId } : {}),
			},
			summary: {
				kind: 'editor_manual_save',
				title: '编辑器手动保存',
				summary: summaryText,
				chapterId: input.chapterId,
				...(input.sceneId ? { sceneId: input.sceneId } : {}),
				reason: input.reason,
				revision: chapterRevision,
				message: summaryText,
			},
			alsoNotifyProducer: true,
		})

		const runtime = this.getRoleRuntime(input.workId, project)
		const relatedAssetIds = collectChapterRelatedAssetIds(
			project,
			input.workId,
			input.chapterId,
		)
		const downstreamConflict = detectActiveDownstream(
			project,
			input.workId,
			input.chapterId,
			{ relatedAssetIds },
		)

		if (downstreamConflict.requiresProducerDecision) {
			const roleNames = Array.from(
				new Set(
					downstreamConflict.activeSessions.map(
						(s) => getRoleDefinition(s.role).title,
					),
				),
			).join('、')
			const proposalId = randomUUID()
			const card: UiCard = {
				cardId: proposalId,
				kind: 'proposal',
				status: 'pending_confirm',
				title: '章节剧本已手动修改，是否按新版重做下游任务',
				summary: sanitizeCardText(
					`${chapterLabel}（第 ${chapterRevision} 版）已保存，当前仍有${roleNames}在基于旧版剧本执行。`,
				),
				fields: [
					{ label: '目标章节', value: sanitizeCardText(chapterLabel) },
					{ label: '新版本号', value: `第 ${chapterRevision} 版` },
					{ label: '运行中下游', value: sanitizeCardText(roleNames) },
				],
				actions: [
					{
						id: 'approve',
						label: '中止旧出图按新版重来',
						kind: 'primary',
						actionType: 'approve_proposal',
						payload: { proposalId },
					},
					{
						id: 'reject',
						label: '先让当前批次跑完',
						kind: 'secondary',
						actionType: 'reject_proposal',
						payload: { proposalId },
					},
				],
			}
			const cardEntry = persistUiCard(
				project,
				producerSession.sessionId,
				card,
				{
					actor: 'system',
					focus: {
						kind: 'chapter',
						id: input.chapterId,
						label: chapterLabel,
						chapterId: input.chapterId,
					},
				},
			)
			project.store.createProposal({
				proposalId,
				workId: input.workId,
				sessionId: producerSession.sessionId,
				entryId: cardEntry.entryId,
				actionKind: 'downstream_chapter_rework',
				tier: 'confirm',
				status: 'pending',
				targetKind: 'chapter',
				targetId: input.chapterId,
				targetRevision: chapterRevision,
				summary: {
					title: card.title,
					summary: card.summary,
					fields: card.fields,
					payload: {
						chapterId: input.chapterId,
						chapterRevision,
						activeSessionIds: downstreamConflict.activeSessions.map(
							(s) => s.sessionId,
						),
					},
				},
			})
			if (producerSession.status === 'idle') {
				project.store.updateSessionStatus(
					producerSession.sessionId,
					'waiting_confirm',
				)
			}
			if (this.subscribedSessions.has(producerSession.sessionId)) {
				this.streamBus.publishSessionDelta({
					sessionId: producerSession.sessionId,
					workId: input.workId,
					role: 'producer',
					status: 'waiting_confirm',
					entrySeq: cardEntry.seq,
					done: true,
					updatedAt: Date.now(),
				})
				this.streamBus.flushNow()
			}
			runtime.publishWorkRoleSummary(input.workId)
			this.publishAlert(input.workId, {
				kind: 'confirm',
				title: card.title,
				role: 'producer',
				sessionId: producerSession.sessionId,
				anchorKind: 'work',
				anchorId: input.workId,
				cardId: card.cardId,
				proposalId,
				chapterId: input.chapterId,
				...(chapter ? { chapterTitle: chapter.title } : {}),
				summary: card.summary,
			})
			return {
				chapterRevision,
				syncEntryIds: syncEntries.map((e) => e.entryId),
				conflictProposalId: proposalId,
			}
		}

		const producerSyncEntry = syncEntries.find(
			(e) => e.sessionId === producerSession.sessionId,
		)
		const writerSyncEntry = syncEntries.find(
			(e) => e.sessionId === writerSession.sessionId,
		)
		if (this.subscribedSessions.has(producerSession.sessionId)) {
			this.streamBus.publishSessionDelta({
				sessionId: producerSession.sessionId,
				workId: input.workId,
				role: 'producer',
				...(producerSyncEntry ? { entrySeq: producerSyncEntry.seq } : {}),
				done: true,
				updatedAt: Date.now(),
			})
			this.streamBus.flushNow()
		}
		if (this.subscribedSessions.has(writerSession.sessionId)) {
			this.streamBus.publishSessionDelta({
				sessionId: writerSession.sessionId,
				workId: input.workId,
				role: 'writer',
				...(writerSyncEntry ? { entrySeq: writerSyncEntry.seq } : {}),
				done: true,
				updatedAt: Date.now(),
			})
			this.streamBus.flushNow()
		}
		runtime.publishWorkRoleSummary(input.workId)
		return {
			chapterRevision,
			syncEntryIds: syncEntries.map((e) => e.entryId),
		}
	}

	async recordExternalAssetReplaced(
		workId: string,
		assetId: string,
	): Promise<{ revision?: number; cachePath?: string }> {
		if (this.closed) {
			return {}
		}
		const dir = await this.deps.resolveProjectDir(workId)
		if (!dir) {
			return {}
		}
		let project: DomainProject
		try {
			project = await this.openProjectForWork(workId)
		} catch (error) {
			if (
				error instanceof DomainProjectError &&
				(error.code === 'unsupported_database' || error.code === 'not_found')
			) {
				return {}
			}
			throw error
		}
		let asset = project.store.getAsset(workId, assetId)
		let revision: number
		if (asset) {
			revision = project.store.bumpAssetRevision(workId, assetId)
			asset = project.store.getAsset(workId, assetId) ?? asset
		} else {
			const work = project.store.getWork(workId)
			const volumeId = work?.volumeId ?? 'vol-1'
			const resolved = await resolveInheritedAssetRegistry(project, {
				level: 'work',
				volumeId,
				workId,
			})
			const regEntry = resolved.registry.entries.find((e) => e.id === assetId)
			const kind =
				(regEntry?.type as AssetKind | undefined) ??
				inferAssetKindFromId(assetId)
			const filePath =
				regEntry?.path ?? `assets/${volumeId}/${workId}/${assetId}.webp`
			asset = project.store.upsertAsset({
				workId,
				assetId,
				kind,
				scopeLevel: 'work',
				scopeId: workId,
				filePath,
				status: 'drawn',
				revision: 1,
			})
			revision = asset.revision
		}
		const cachePath = await this.copyProjectImageToCache(
			project,
			asset.filePath,
		)
		this.publishWorkEvent(workId, {
			type: 'asset.changed',
			payload: {
				workId,
				assetId,
				revision,
				kind: asset.kind,
				reason: 'adopted',
				...(cachePath ? { cachePath } : {}),
			},
		})
		return { revision, ...(cachePath ? { cachePath } : {}) }
	}
	async evictWork(workId: string): Promise<void> {
		this.manuallyStoppedWorks.delete(workId)
		for (const [sessionId, sub] of this.subscribedSessions) {
			if (sub.workId === workId) {
				sub.unsubscribe()
				this.sessionDeltaTail.delete(sessionId)
				this.subscribedSessions.delete(sessionId)
			}
		}
		for (const [sessionId, controller] of this.activeSessionTurns) {
			const runtime = this.runtimes.get(workId)
			if (runtime?.registry.get(sessionId)) {
				controller.abort()
			}
		}
		if (this.scheduler) {
			if (this.openProjectsByWork.has(workId) || this.runtimes.has(workId)) {
				await this.scheduler.hardStopWork(workId, '作品工程已释放')
			}
			await this.scheduler.queue.remove(workId)
		}
		const runtime = this.runtimes.get(workId)
		if (runtime) {
			runtime.abortWork(workId)
			this.runtimes.delete(workId)
		}
		const opening = this.projects.get(workId)
		this.projects.delete(workId)
		const opened = this.openProjectsByWork.get(workId)
		this.openProjectsByWork.delete(workId)
		if (opening) {
			try {
				const project = await opening
				this.openProjects.delete(project)
				if (this.openProjectsByWork.get(workId) === project) {
					this.openProjectsByWork.delete(workId)
				}
				project.close()
			} catch {
				// Ignore open errors during eviction
			}
		} else if (opened) {
			this.openProjects.delete(opened)
			opened.close()
		}
		if (this.scheduler) {
			const snapshot = this.scheduler.getQueueSnapshot()
			if (
				!this.openProjects.has(this.scheduler.project) &&
				snapshot.entries.length === 0 &&
				snapshot.activeWorkId === null
			) {
				this.scheduler = null
			}
		}
	}

	async shutdown(): Promise<void> {
		if (this.closed) return
		this.closed = true
		this.manuallyStoppedWorks.clear()
		for (const sub of this.subscribedSessions.values()) {
			sub.unsubscribe()
		}
		this.subscribedSessions.clear()
		for (const controller of this.activeSessionTurns.values()) {
			controller.abort()
		}
		this.activeSessionTurns.clear()
		for (const [workId, runtime] of this.runtimes) {
			runtime.abortWork(workId)
		}
		this.streamBus.flushNow()
		this.unsubSummary?.()
		this.unsubSummary = null
		this.streamBus.dispose()
		this.sessionDeltaTail.clear()

		if (this.scheduler) {
			const snapshot = this.scheduler.getQueueSnapshot()
			await Promise.allSettled(
				snapshot.entries.map((entry) =>
					this.scheduler?.hardStopWork(entry.workId, '创作端正在关闭'),
				),
			)
			this.scheduler = null
		}

		const pendingProjects = [...this.projects.values()]
		this.projects.clear()
		this.runtimes.clear()
		this.openProjectsByWork.clear()
		const settled = await Promise.allSettled(pendingProjects)
		for (const res of settled) {
			if (res.status === 'fulfilled') {
				this.openProjects.delete(res.value)
				res.value.close()
			}
		}
		for (const project of this.openProjects) {
			project.close()
		}
		this.openProjects.clear()
	}
}

export function createCrewAppRuntime(
	deps: CrewAppDependencies,
): CrewAppRuntime {
	return new CrewAppRuntime(deps)
}
