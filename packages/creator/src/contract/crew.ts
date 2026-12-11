import {
	arr,
	bool,
	compile,
	int,
	lit,
	map,
	nullable,
	num,
	obj,
	oneOf,
	opt,
	type Static,
	str,
	union,
} from '@earendil-works/pi-schema'
import {
	assetRegistrySchema,
	characterSchema,
	customMarksSchema,
	entityId,
	foreshadowingEntrySchema,
	glossaryEntrySchema,
	locationSchema,
	relationSchema,
	styleSchema,
	timelineEntrySchema,
	workId,
} from '@novelive/format/model'
import { roleModelBindingSchema } from './config-schema'

const writerReplacementDtoSchema = obj({
	name: opt(str()),
	find: str({ minLength: 1 }),
	flags: opt(str()),
	replace: str(),
	enabled: opt(bool()),
})

const writerSamplingDtoSchema = obj({
	temperature: opt(nullable(num({ minimum: 0, maximum: 2 }))),
	topP: opt(nullable(num({ minimum: 0, maximum: 1 }))),
	maxOutputTokens: opt(
		nullable(int({ minimum: 1, maximum: Number.MAX_SAFE_INTEGER })),
	),
})

const nonEmptyId = str({ minLength: 1 })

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

export const sessionStatuses = [
	'idle',
	'running',
	'waiting_confirm',
	'done',
	'interrupted',
	'error',
] as const
export const sessionStatusSchema = oneOf(sessionStatuses)
export type SessionStatusDto = Static<typeof sessionStatusSchema>

export const sessionOrigins = ['pipeline', 'producer', 'user'] as const
export const sessionOriginSchema = oneOf(sessionOrigins)
export type SessionOriginDto = Static<typeof sessionOriginSchema>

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

export const workflowScopeKinds = ['work', 'volume', 'chapter'] as const
export const workflowScopeKindSchema = oneOf(workflowScopeKinds)
export type WorkflowScopeKindDto = Static<typeof workflowScopeKindSchema>

export const workflowGates = ['manual', 'auto'] as const
export const workflowGateSchema = oneOf(workflowGates)
export type WorkflowGateDto = Static<typeof workflowGateSchema>

export const proposalTiers = ['undoable', 'confirm'] as const
export const proposalTierSchema = oneOf(proposalTiers)
export type ProposalTierDto = Static<typeof proposalTierSchema>

export const proposalStatuses = [
	'pending',
	'approved',
	'rejected',
	'executed',
	'undone',
	'conflict',
	'expired',
] as const
export const proposalStatusSchema = oneOf(proposalStatuses)
export type ProposalStatusDto = Static<typeof proposalStatusSchema>

export const messageFocusKinds = [
	'chapter',
	'scene',
	'sentence',
	'paragraph',
	'asset',
	'asset_version',
	'character',
	'location',
	'cg',
	'style',
	'glossary',
	'timeline',
	'relation',
	'foreshadowing',
	'rule',
	'custom',
] as const
export const messageFocusKindSchema = oneOf(messageFocusKinds)
export type MessageFocusKindDto = Static<typeof messageFocusKindSchema>

export const messageFocusSchema = obj({
	kind: messageFocusKindSchema,
	id: nonEmptyId,
	label: opt(str()),
	chapterId: opt(str()),
	sceneId: opt(str()),
	sentenceId: opt(str()),
	assetId: opt(str()),
	versionId: opt(str()),
	field: opt(str()),
})
export type MessageFocusDto = Static<typeof messageFocusSchema>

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

export const roleSummaryStatusSchema = oneOf([
	'idle',
	'running',
	'waiting_confirm',
	'error',
	'interrupted',
])

export const roleSummarySchema = obj({
	role: crewRoleSchema,
	status: roleSummaryStatusSchema,
	activeSessionId: nullable(str()),
	activeCount: int({ minimum: 0 }),
	pendingConfirmCount: int({ minimum: 0 }),
	detail: opt(str()),
})
export type RoleSummaryDto = Static<typeof roleSummarySchema>

export const sessionSummarySchema = obj({
	sessionId: nonEmptyId,
	workId,
	role: crewRoleSchema,
	anchorKind: anchorKindSchema,
	anchorId: nonEmptyId,
	linkedSessionId: nullable(str()),
	title: str(),
	status: sessionStatusSchema,
	origin: sessionOriginSchema,
	steered: bool(),
	createdAt: int({ minimum: 0 }),
	updatedAt: int({ minimum: 0 }),
	lastTextPreview: opt(str()),
	pendingConfirmCount: opt(int({ minimum: 0 })),
})
export type SessionSummaryDto = Static<typeof sessionSummarySchema>

export const sessionAttachmentDtoSchema = obj({
	relativePath: str({ minLength: 1 }),
	url: str({ minLength: 1 }),
	mimeType: str({ minLength: 1 }),
	name: opt(str()),
})

export const sessionEntrySchema = obj({
	entryId: nonEmptyId,
	sessionId: nonEmptyId,
	seq: int({ minimum: 1 }),
	kind: oneOf(['message', 'tool', 'card', 'compaction', 'sync']),
	actor: str(),
	focus: nullable(messageFocusSchema),
	createdAt: int({ minimum: 0 }),
	messageRole: opt(oneOf(['user', 'assistant', 'toolResult', 'system'])),
	text: opt(str()),
	displaySummary: opt(str()),
	thinkingDurationMs: opt(int({ minimum: 0 })),
	attachments: opt(arr(sessionAttachmentDtoSchema)),
	isError: opt(bool()),
	card: opt(uiCardSchema),
	syncKind: opt(str()),
	syncTitle: opt(str()),
	syncSummary: opt(str()),
	compactionSummary: opt(str()),
	droppedCount: opt(int({ minimum: 0 })),
})
export type SessionEntryDto = Static<typeof sessionEntrySchema>

export const proposalTargetKindSchema = oneOf([
	'work',
	'chapter',
	'asset',
	'bible',
	'workflow',
	'rule',
])

export const crewProposalSchema = obj({
	proposalId: nonEmptyId,
	workId,
	sessionId: nonEmptyId,
	entryId: nullable(str()),
	actionKind: nonEmptyId,
	tier: proposalTierSchema,
	status: proposalStatusSchema,
	targetKind: proposalTargetKindSchema,
	targetId: nonEmptyId,
	targetRevision: int({ minimum: 0 }),
	title: str(),
	summary: str(),
	fields: opt(arr(uiCardFieldSchema)),
	createdAt: int({ minimum: 0 }),
	resolvedAt: nullable(int({ minimum: 0 })),
})
export type CrewProposalDto = Static<typeof crewProposalSchema>
export type ProposalDto = CrewProposalDto

export const roleRuleSchema = obj({
	ruleId: nonEmptyId,
	workId,
	role: ruleRoleSchema,
	scopeChapterId: nullable(str()),
	text: nonEmptyId,
	enabled: bool(),
	sourceSessionId: nullable(str()),
	createdAt: int({ minimum: 0 }),
})
export type RoleRuleDto = Static<typeof roleRuleSchema>

export const workflowStepSchema = obj({
	stepId: nonEmptyId,
	role: crewRoleSchema,
	enabled: bool(),
	gate: workflowGateSchema,
	maxRetries: opt(int({ minimum: 0, maximum: 20 })),
	maxReviewRounds: opt(int({ minimum: 1, maximum: 20 })),
	batchingMode: opt(oneOf(['chapter_by_chapter', 'write_volume_then_paint'])),
})
export type WorkflowStepDto = Static<typeof workflowStepSchema>

export const resolvedWorkflowStepSchema = obj({
	stepId: nonEmptyId,
	role: crewRoleSchema,
	enabled: bool(),
	gate: workflowGateSchema,
	maxRetries: int({ minimum: 0, maximum: 20 }),
	maxReviewRounds: int({ minimum: 1, maximum: 20 }),
	batchingMode: oneOf(['chapter_by_chapter', 'write_volume_then_paint']),
	sourceScope: oneOf(['preset', 'work', 'volume', 'chapter']),
})
export type ResolvedWorkflowStepDto = Static<typeof resolvedWorkflowStepSchema>

export const workflowPlanSchema = obj({
	workId,
	volumeId: entityId,
	chapterId: opt(entityId),
	preset: oneOf(['default', 'full_auto', 'custom']),
	batchingMode: oneOf(['chapter_by_chapter', 'write_volume_then_paint']),
	steps: arr(resolvedWorkflowStepSchema),
	clearedGates: arr(str()),
})
export type WorkflowPlanDto = Static<typeof workflowPlanSchema>

export const queuedWorkStateSchema = oneOf([
	'queued',
	'running',
	'paused',
	'waiting_confirm',
	'needs_attention',
	'done',
])

export const crewQueueSnapshotSchema = obj({
	slotState: oneOf(['idle', 'running', 'stopped', 'waiting_confirm']),
	activeWorkId: nullable(str()),
	entries: arr(
		obj({
			workId: nonEmptyId,
			title: opt(str()),
			priority: int(),
			enqueuedAt: int({ minimum: 0 }),
			state: queuedWorkStateSchema,
			reason: opt(str()),
		}),
	),
})
export type CrewQueueSnapshotDto = Static<typeof crewQueueSnapshotSchema>

export const canvasKindSchema = oneOf([
	'outline',
	'illustrations',
	'bible',
	'visual_finalize',
])
export type CanvasKindDto = Static<typeof canvasKindSchema>

export const canvasItemSchema = obj({
	itemId: nonEmptyId,
	kind: str(),
	title: str(),
	subtitle: opt(str()),
	status: oneOf([
		'draft',
		'ready',
		'pending',
		'approved',
		'rejected',
		'stale',
		'needs_attention',
	]),
	selected: opt(bool()),
	cachePath: opt(str()),
	attachmentUrl: opt(str()),
	assetId: opt(str()),
	chapterId: opt(entityId),
	seq: opt(int({ minimum: 1 })),
	revision: opt(int({ minimum: 0 })),
	meta: opt(arr(uiCardFieldSchema)),
})
export type CanvasItemDto = Static<typeof canvasItemSchema>

export const canvasSnapshotSchema = obj({
	workId,
	kind: canvasKindSchema,
	confirmed: bool(),
	title: str(),
	summary: opt(str()),
	items: arr(canvasItemSchema),
})
export type CanvasSnapshotDto = Static<typeof canvasSnapshotSchema>

export const workSettingsV2Schema = obj({
	adaptation: oneOf(['faithful', 'balanced', 'condensed']),
	stagingDensity: oneOf(['loose', 'standard', 'aggressive']),
	requirements: str(),
	language: str({ minLength: 1 }),
	outputResolution: oneOf(['2K', '4K']),
	accent: opt(
		str({ pattern: '^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$' }),
	),
	accentSource: opt(oneOf(['main-visual', 'manual'])),
	customMarks: customMarksSchema,
	workflowPreset: oneOf(['default', 'full_auto', 'custom']),
	batchingMode: oneOf(['chapter_by_chapter', 'write_volume_then_paint']),
	fidelityReview: bool(),
	styleReview: bool(),
})
export type WorkSettingsV2 = Static<typeof workSettingsV2Schema>

export const workSettingsV2PatchSchema = obj({
	adaptation: opt(oneOf(['faithful', 'balanced', 'condensed'])),
	stagingDensity: opt(oneOf(['loose', 'standard', 'aggressive'])),
	requirements: opt(str()),
	language: opt(str({ minLength: 1 })),
	outputResolution: opt(oneOf(['2K', '4K'])),
	accent: opt(
		nullable(
			str({ pattern: '^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$' }),
		),
	),
	customMarks: opt(customMarksSchema),
	workflowPreset: opt(oneOf(['default', 'full_auto'])),
	batchingMode: opt(oneOf(['chapter_by_chapter', 'write_volume_then_paint'])),
	fidelityReview: opt(bool()),
	styleReview: opt(bool()),
})
export type WorkSettingsV2Patch = Static<typeof workSettingsV2PatchSchema>

export const assetVersionSchema = obj({
	versionId: nonEmptyId,
	workId,
	assetId: nonEmptyId,
	origin: oneOf(['painter', 'user']),
	sessionId: nullable(str()),
	entryId: nullable(str()),
	filePath: nonEmptyId,
	cachePath: opt(str()),
	status: oneOf(['candidate', 'adopted', 'rejected']),
	promptSummary: nullable(str()),
	inspectionSummary: nullable(str()),
	createdAt: int({ minimum: 0 }),
})
export type AssetVersionDto = Static<typeof assetVersionSchema>

export const bibleAssetSchema = obj({
	assetId: nonEmptyId,
	workId,
	kind: oneOf([
		'character',
		'location',
		'cg',
		'expression',
		'variant',
		'style',
		'illustration',
	]),
	scopeLevel: oneOf(['series', 'volume', 'work']),
	scopeId: nonEmptyId,
	baseAssetId: nullable(str()),
	filePath: nonEmptyId,
	cachePath: opt(str()),
	status: oneOf([
		'drawn',
		'pending',
		'placeholder',
		'stale',
		'needs_attention',
	]),
	activeVersionId: nullable(str()),
	revision: int({ minimum: 0 }),
	provenance: opt(oneOf(['series', 'volume', 'work'])),
	depicts: opt(
		nullable(
			obj({
				characters: opt(arr(str())),
				location: opt(str()),
			}),
		),
	),
	versions: arr(assetVersionSchema),
	updatedAt: int({ minimum: 0 }),
})
export type BibleAssetDto = Static<typeof bibleAssetSchema>

export const attachmentInfoSchema = obj({
	attachmentId: nonEmptyId,
	relativePath: nonEmptyId,
	url: nonEmptyId,
	bytes: int({ minimum: 0 }),
	mimeType: nonEmptyId,
})
export type AttachmentInfoDto = Static<typeof attachmentInfoSchema>

export const memberModelRoleKeySchema = oneOf([...crewRoles, 'painterVariant'])
export type MemberModelRoleKeyDto = Static<typeof memberModelRoleKeySchema>

export const memberModelBindingSchema = obj({
	role: memberModelRoleKeySchema,
	binding: nullable(roleModelBindingSchema),
	effectiveBinding: roleModelBindingSchema,
	overridden: bool(),
})
export type MemberModelBindingDto = Static<typeof memberModelBindingSchema>

export const crewOverviewSchema = obj({
	workId,
	volumeId: entityId,
	title: str(),
	status: workStatusSchema,
	revision: int({ minimum: 0 }),
	roles: arr(roleSummarySchema),
	chapters: arr(
		obj({
			chapterId: entityId,
			title: str(),
			seq: int({ minimum: 1 }),
			status: oneOf([
				'pending',
				'writing',
				'reviewing',
				'directing',
				'illustrating',
				'ready',
				'published',
				'needs_attention',
			]),
			published: bool(),
			revision: int({ minimum: 0 }),
		}),
	),
	pendingProposals: arr(crewProposalSchema),
	activeSessionsCount: int({ minimum: 0 }),
	queue: crewQueueSnapshotSchema,
	updatedAt: int({ minimum: 0 }),
})
export type CrewOverviewDto = Static<typeof crewOverviewSchema>

// --- Crew v2 Events ---

export const crewSummaryEventSchema = obj({
	type: lit('crew.summary'),
	payload: obj({
		workId,
		roles: arr(roleSummarySchema),
		updatedAt: int({ minimum: 0 }),
	}),
})
export type CrewSummaryEvent = Static<typeof crewSummaryEventSchema>
export const crewSummaryEvent = compile(crewSummaryEventSchema)

export const sessionDeltaEventSchema = obj({
	type: lit('session.delta'),
	payload: obj({
		sessionId: nonEmptyId,
		workId,
		role: crewRoleSchema,
		textDelta: opt(str()),
		thinkingDurationMs: opt(int({ minimum: 0 })),
		cards: opt(arr(uiCardSchema)),
		status: opt(sessionStatusSchema),
		entrySeq: opt(int({ minimum: 1 })),
		done: opt(bool()),
		updatedAt: int({ minimum: 0 }),
	}),
})
export type SessionDeltaEvent = Static<typeof sessionDeltaEventSchema>
export const sessionDeltaEvent = compile(sessionDeltaEventSchema)

export const assetChangedEventSchema = obj({
	type: lit('asset.changed'),
	payload: obj({
		workId,
		assetId: nonEmptyId,
		revision: int({ minimum: 0 }),
		kind: oneOf([
			'character',
			'location',
			'cg',
			'expression',
			'variant',
			'style',
			'illustration',
		]),
		reason: oneOf([
			'painted',
			'uploaded',
			'restored',
			'adopted',
			'placeholder',
			'stale',
		]),
		cachePath: opt(str()),
	}),
})
export type AssetChangedEvent = Static<typeof assetChangedEventSchema>
export const assetChangedEvent = compile(assetChangedEventSchema)

export const crewAlertEventSchema = obj({
	type: lit('crew.alert'),
	payload: obj({
		workId,
		title: opt(str()),
		kind: oneOf(['confirm', 'attention', 'chapter_ready', 'work_done']),
		role: opt(crewRoleSchema),
		sessionId: opt(str()),
		anchorKind: opt(anchorKindSchema),
		anchorId: opt(str()),
		cardId: opt(str()),
		proposalId: opt(str()),
		chapterId: opt(str()),
		chapterTitle: opt(str()),
		assetId: opt(str()),
		summary: opt(str()),
	}),
})
export type CrewAlertEvent = Static<typeof crewAlertEventSchema>
export const crewAlertEvent = compile(crewAlertEventSchema)

// --- Bible Asset detail & entry update schemas ---

const bibleCollectionSchema = oneOf([
	'character',
	'location',
	'relation',
	'timeline',
	'foreshadowing',
	'style',
	'glossary',
])

const bibleEntryPayloadSchema = union([
	characterSchema,
	locationSchema,
	relationSchema,
	timelineEntrySchema,
	foreshadowingEntrySchema,
	styleSchema,
	glossaryEntrySchema,
])

export const bibleAssetsListOutputSchema = obj({
	workId,
	volumeId: entityId,
	bible: obj({
		character: arr(characterSchema),
		location: arr(locationSchema),
		relation: arr(relationSchema),
		timeline: arr(timelineEntrySchema),
		foreshadowing: arr(foreshadowingEntrySchema),
		style: arr(styleSchema),
		glossary: arr(glossaryEntrySchema),
	}),
	provenance: obj({
		character: map(oneOf(['series', 'volume', 'work'])),
		location: map(oneOf(['series', 'volume', 'work'])),
		relation: map(oneOf(['series', 'volume', 'work'])),
		timeline: map(oneOf(['series', 'volume', 'work'])),
		foreshadowing: map(oneOf(['series', 'volume', 'work'])),
		style: map(oneOf(['series', 'volume', 'work'])),
		glossary: map(oneOf(['series', 'volume', 'work'])),
	}),
	assets: arr(bibleAssetSchema),
	registry: assetRegistrySchema,
	registryProvenance: map(oneOf(['series', 'volume', 'work'])),
})
export type BibleAssetsListOutput = Static<typeof bibleAssetsListOutputSchema>

// --- Crew v2 Commands ---

export const crewCommands = {
	'crew.overview': {
		input: obj({ workId }),
		output: crewOverviewSchema,
	},
	'crew.start': {
		input: obj({
			workId,
			priority: opt(int()),
			autoStart: opt(bool()),
		}),
		output: obj({
			queued: bool(),
			workStatus: workStatusSchema,
			queue: crewQueueSnapshotSchema,
		}),
	},
	'crew.stop': {
		input: obj({
			workId,
			reason: opt(str()),
		}),
		output: obj({
			stopped: bool(),
			workStatus: workStatusSchema,
			queue: crewQueueSnapshotSchema,
		}),
	},
	'crew.resume': {
		input: obj({ workId }),
		output: obj({
			resumed: bool(),
			workStatus: workStatusSchema,
			queue: crewQueueSnapshotSchema,
		}),
	},
	'crew.queue': {
		input: obj({}),
		output: crewQueueSnapshotSchema,
	},
	'crew.prioritize': {
		input: obj({
			workId,
			preemptActive: opt(bool()),
		}),
		output: crewQueueSnapshotSchema,
	},
	'crew.rules.list': {
		input: obj({
			workId,
			role: opt(crewRoleSchema),
			chapterId: opt(entityId),
			enabledOnly: opt(bool()),
		}),
		output: obj({
			rules: arr(roleRuleSchema),
			writerConfig: opt(
				obj({
					style: str(),
					constraints: str(),
					sampling: opt(writerSamplingDtoSchema),
					replacements: arr(writerReplacementDtoSchema),
				}),
			),
		}),
	},
	'crew.rules.add': {
		input: obj({
			workId,
			role: ruleRoleSchema,
			scopeChapterId: opt(nullable(entityId)),
			text: str({ minLength: 1 }),
			enabled: opt(bool()),
		}),
		output: obj({ rule: roleRuleSchema }),
	},
	'crew.rules.update': {
		input: obj({
			workId,
			ruleId: nonEmptyId,
			role: opt(ruleRoleSchema),
			scopeChapterId: opt(nullable(entityId)),
			text: opt(str({ minLength: 1 })),
			enabled: opt(bool()),
		}),
		output: obj({ rule: roleRuleSchema }),
	},
	'crew.rules.remove': {
		input: obj({
			workId,
			ruleId: nonEmptyId,
		}),
		output: obj({ removed: bool() }),
	},
	'crew.memberModel.list': {
		input: obj({ workId }),
		output: obj({
			bindings: arr(memberModelBindingSchema),
		}),
	},
	'crew.memberModel.set': {
		input: obj({
			workId,
			role: memberModelRoleKeySchema,
			binding: nullable(roleModelBindingSchema),
		}),
		output: obj({
			binding: memberModelBindingSchema,
			bindings: arr(memberModelBindingSchema),
		}),
	},
	'session.list': {
		input: obj({
			workId,
			role: opt(crewRoleSchema),
			status: opt(sessionStatusSchema),
			anchorKind: opt(anchorKindSchema),
			anchorId: opt(str()),
		}),
		output: obj({
			sessions: arr(sessionSummarySchema),
		}),
	},
	'session.get': {
		input: obj({
			workId,
			sessionId: nonEmptyId,
		}),
		output: obj({
			session: sessionSummarySchema,
			entries: arr(sessionEntrySchema),
			proposals: arr(crewProposalSchema),
		}),
	},
	'session.open': {
		input: obj({
			workId,
			role: crewRoleSchema,
			anchorKind: anchorKindSchema,
			anchorId: nonEmptyId,
			title: opt(str()),
			origin: opt(sessionOriginSchema),
			linkedSessionId: opt(nullable(str())),
		}),
		output: obj({
			session: sessionSummarySchema,
			created: bool(),
		}),
	},
	'session.send': {
		input: obj({
			workId,
			sessionId: nonEmptyId,
			text: str({ minLength: 1 }),
			focus: opt(nullable(messageFocusSchema)),
			attachmentPaths: opt(arr(nonEmptyId)),
			mode: opt(oneOf(['auto', 'steer', 'follow_up'])),
		}),
		output: obj({
			sessionId: nonEmptyId,
			mode: oneOf(['steered', 'follow_up', 'started', 'queued']),
			entry: sessionEntrySchema,
		}),
	},
	'session.retry': {
		input: obj({
			workId,
			sessionId: nonEmptyId,
		}),
		output: obj({
			session: sessionSummarySchema,
			recovered: bool(),
			mode: oneOf(['restarted', 'recovered']),
		}),
	},
	'session.abort': {
		input: obj({
			workId,
			sessionId: nonEmptyId,
		}),
		output: obj({
			aborted: bool(),
			session: sessionSummarySchema,
		}),
	},
	'session.subscribe': {
		input: obj({
			workId,
			sessionId: nonEmptyId,
		}),
		output: obj({
			subscribed: lit(true),
			sessionId: nonEmptyId,
		}),
	},
	'session.unsubscribe': {
		input: obj({
			workId,
			sessionId: nonEmptyId,
		}),
		output: obj({
			unsubscribed: lit(true),
			sessionId: nonEmptyId,
		}),
	},
	'session.proposal.resolve': {
		input: obj({
			workId,
			proposalId: nonEmptyId,
			decision: oneOf(['approve', 'reject']),
			reason: opt(str()),
		}),
		output: obj({
			proposal: crewProposalSchema,
		}),
	},
	'session.proposal.undo': {
		input: obj({
			workId,
			proposalId: nonEmptyId,
		}),
		output: obj({
			proposal: crewProposalSchema,
			summary: str(),
		}),
	},
	'session.attachment.upload': {
		input: obj({
			workId,
			filename: nonEmptyId,
			mimeType: opt(str({ minLength: 1 })),
			dataBase64: str({ minLength: 1 }),
		}),
		output: attachmentInfoSchema,
	},
	'workflow.get': {
		input: obj({
			workId,
			volumeId: opt(entityId),
			chapterId: opt(entityId),
		}),
		output: workflowPlanSchema,
	},
	'workflow.update': {
		input: obj({
			workId,
			scopeKind: workflowScopeKindSchema,
			scopeId: opt(nonEmptyId),
			steps: arr(workflowStepSchema, { minItems: 1 }),
		}),
		output: workflowPlanSchema,
	},
	'workflow.applyPreset': {
		input: obj({
			workId,
			preset: oneOf(['default', 'full_auto']),
			scopeKind: opt(workflowScopeKindSchema),
			scopeId: opt(nonEmptyId),
			batchingMode: opt(
				oneOf(['chapter_by_chapter', 'write_volume_then_paint']),
			),
		}),
		output: workflowPlanSchema,
	},
	'workflow.chapter.retry': {
		input: obj({
			workId,
			chapterId: entityId,
			startProduction: opt(bool()),
		}),
		output: obj({
			workId,
			chapterId: entityId,
			status: oneOf([
				'pending',
				'writing',
				'reviewing',
				'directing',
				'illustrating',
				'ready',
				'published',
				'needs_attention',
			]),
			queued: bool(),
		}),
	},
	'workflow.chapter.chain': {
		input: obj({
			workId,
			chapterId: entityId,
		}),
		output: obj({
			workId,
			chapterId: entityId,
			writer: nullable(sessionSummarySchema),
			reviewer: nullable(sessionSummarySchema),
			director: nullable(sessionSummarySchema),
			assets: arr(
				obj({
					assetId: nonEmptyId,
					kind: str(),
					status: str(),
					painter: nullable(sessionSummarySchema),
					artSupervisor: nullable(sessionSummarySchema),
				}),
			),
		}),
	},
	'canvas.get': {
		input: obj({
			workId,
			kind: canvasKindSchema,
		}),
		output: canvasSnapshotSchema,
	},
	'canvas.confirm': {
		input: obj({
			workId,
			kind: canvasKindSchema,
			selectedIds: opt(arr(nonEmptyId)),
			note: opt(str()),
		}),
		output: canvasSnapshotSchema,
	},
	'workSettings.get': {
		input: obj({ workId }),
		output: obj({
			revision: nonEmptyId,
			settings: workSettingsV2Schema,
		}),
	},
	'workSettings.save': {
		input: obj({
			workId,
			revision: nonEmptyId,
			patch: workSettingsV2PatchSchema,
		}),
		output: obj({
			revision: nonEmptyId,
			settings: workSettingsV2Schema,
		}),
	},
	'bibleAssets.list': {
		input: obj({
			workId,
			filter: opt(oneOf(['all', 'stale', 'placeholder', 'needs_attention'])),
		}),
		output: bibleAssetsListOutputSchema,
	},
	'bibleAssets.get': {
		input: obj({
			workId,
			assetId: nonEmptyId,
		}),
		output: obj({
			asset: bibleAssetSchema,
		}),
	},
	'bibleAssets.replaceUpload': {
		input: obj({
			workId,
			assetId: nonEmptyId,
			kind: opt(
				oneOf([
					'character',
					'location',
					'cg',
					'expression',
					'variant',
					'style',
					'illustration',
				]),
			),
			filename: opt(str({ minLength: 1 })),
			dataBase64: str({ minLength: 1 }),
			note: opt(str()),
		}),
		output: obj({
			asset: bibleAssetSchema,
			version: assetVersionSchema,
			staleDependentAssetIds: arr(str()),
		}),
	},
	'bibleAssets.restoreVersion': {
		input: obj({
			workId,
			assetId: nonEmptyId,
			versionId: nonEmptyId,
		}),
		output: obj({
			asset: bibleAssetSchema,
			version: assetVersionSchema,
			staleDependentAssetIds: arr(str()),
		}),
	},
	'bibleAssets.adoptCandidate': {
		input: obj({
			workId,
			assetId: nonEmptyId,
			versionId: nonEmptyId,
		}),
		output: obj({
			asset: bibleAssetSchema,
			version: assetVersionSchema,
		}),
	},
	'bibleAssets.sourcePage': {
		input: obj({
			workId,
			chapterId: opt(entityId),
			query: opt(str()),
			cursor: opt(str()),
			limit: opt(int({ minimum: 1, maximum: 50 })),
		}),
		output: obj({
			workId,
			chapters: arr(
				obj({
					chapterId: entityId,
					title: str(),
					seq: int({ minimum: 1 }),
				}),
			),
			items: arr(
				obj({
					chapterId: entityId,
					chapterTitle: str(),
					paragraphId: nonEmptyId,
					text: str(),
					snippet: str(),
				}),
			),
			nextCursor: nullable(str()),
		}),
	},
	'bibleAssets.updateEntry': {
		input: obj({
			workId,
			collection: bibleCollectionSchema,
			entry: bibleEntryPayloadSchema,
			targetScope: opt(oneOf(['series', 'volume', 'work'])),
		}),
		output: obj({
			collection: bibleCollectionSchema,
			entry: bibleEntryPayloadSchema,
			scopeLevel: oneOf(['series', 'volume', 'work']),
			workRevision: int({ minimum: 0 }),
			staleAssetIds: arr(str()),
		}),
	},
}
