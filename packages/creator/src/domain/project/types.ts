export const CREW_ROLES = [
	'producer',
	'archivist',
	'writer',
	'reviewer',
	'director',
	'painter',
	'art_supervisor',
] as const

export type CrewRole = (typeof CREW_ROLES)[number]
export type RuleRole = CrewRole | 'all'

export const ANCHOR_KINDS = [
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

export type AnchorKind = (typeof ANCHOR_KINDS)[number]

export const WORK_STATUSES = [
	'idle',
	'running',
	'waiting_confirm',
	'queued',
	'paused',
	'needs_attention',
	'done',
] as const

export type WorkStatus = (typeof WORK_STATUSES)[number]

export const CHAPTER_STATUSES = [
	'pending',
	'writing',
	'reviewing',
	'directing',
	'illustrating',
	'ready',
	'published',
	'needs_attention',
] as const

export type ChapterStatus = (typeof CHAPTER_STATUSES)[number]

export const SESSION_ORIGINS = ['pipeline', 'producer', 'user'] as const
export type SessionOrigin = (typeof SESSION_ORIGINS)[number]

export const SESSION_STATUSES = [
	'idle',
	'running',
	'waiting_confirm',
	'done',
	'interrupted',
	'error',
] as const

export type SessionStatus = (typeof SESSION_STATUSES)[number]

export const ENTRY_KINDS = [
	'message',
	'tool',
	'card',
	'compaction',
	'sync',
] as const

export type EntryKind = (typeof ENTRY_KINDS)[number]

export const ASSET_KINDS = [
	'character',
	'location',
	'cg',
	'expression',
	'variant',
	'style',
	'illustration',
] as const

export type AssetKind = (typeof ASSET_KINDS)[number]

export const ASSET_SCOPE_LEVELS = ['series', 'volume', 'work'] as const
export type AssetScopeLevel = (typeof ASSET_SCOPE_LEVELS)[number]

export const ASSET_STATUSES = [
	'drawn',
	'pending',
	'placeholder',
	'stale',
	'needs_attention',
] as const

export type AssetStatus = (typeof ASSET_STATUSES)[number]

export const ASSET_VERSION_ORIGINS = ['painter', 'user'] as const
export type AssetVersionOrigin = (typeof ASSET_VERSION_ORIGINS)[number]

export const ASSET_VERSION_STATUSES = [
	'candidate',
	'adopted',
	'rejected',
] as const

export type AssetVersionStatus = (typeof ASSET_VERSION_STATUSES)[number]

export const PROPOSAL_TIERS = ['undoable', 'confirm'] as const
export type ProposalTier = (typeof PROPOSAL_TIERS)[number]

export const PROPOSAL_STATUSES = [
	'pending',
	'approved',
	'rejected',
	'executed',
	'undone',
	'conflict',
	'expired',
] as const

export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number]

export const PROPOSAL_TARGET_KINDS = [
	'work',
	'chapter',
	'asset',
	'bible',
	'workflow',
	'rule',
] as const

export type ProposalTargetKind = (typeof PROPOSAL_TARGET_KINDS)[number]

export const WORKFLOW_GATES = ['manual', 'auto'] as const
export type WorkflowGate = (typeof WORKFLOW_GATES)[number]

export const WORKFLOW_SCOPE_KINDS = ['work', 'volume', 'chapter'] as const
export type WorkflowScopeKind = (typeof WORKFLOW_SCOPE_KINDS)[number]

export type MessageFocusKind =
	| 'chapter'
	| 'scene'
	| 'sentence'
	| 'paragraph'
	| 'asset'
	| 'asset_version'
	| 'character'
	| 'location'
	| 'cg'
	| 'style'
	| 'glossary'
	| 'timeline'
	| 'relation'
	| 'foreshadowing'
	| 'rule'
	| 'custom'

export interface MessageFocus {
	kind: MessageFocusKind
	id: string
	label?: string
	chapterId?: string
	sceneId?: string
	sentenceId?: string
	assetId?: string
	versionId?: string
	field?: string
	metadata?: Record<string, unknown>
}

export interface WorkRecord {
	workId: string
	volumeId: string
	title: string
	status: WorkStatus
	revision: number
	metadata: Record<string, unknown>
	createdAt: number
	updatedAt: number
}

export interface ChapterRecord {
	workId: string
	chapterId: string
	volumeId: string
	title: string
	seq: number
	status: ChapterStatus
	published: boolean
	revision: number
	createdAt: number
	updatedAt: number
}

export interface AssetDepicts {
	characters?: string[]
	location?: string
}

export interface AssetRecord {
	workId: string
	assetId: string
	kind: AssetKind
	scopeLevel: AssetScopeLevel
	scopeId: string
	baseAssetId: string | null
	filePath: string
	status: AssetStatus
	activeVersionId: string | null
	revision: number
	depicts: AssetDepicts | null
	metadata: Record<string, unknown>
	createdAt: number
	updatedAt: number
}

export interface AssetVersionRecord {
	versionId: string
	workId: string
	assetId: string
	origin: AssetVersionOrigin
	sessionId: string | null
	entryId: string | null
	filePath: string
	status: AssetVersionStatus
	promptSummary: string | null
	inspectionSummary: string | null
	createdAt: number
}

export interface SessionRecord {
	sessionId: string
	workId: string
	role: CrewRole
	anchorKind: AnchorKind
	anchorId: string
	linkedSessionId: string | null
	title: string
	status: SessionStatus
	origin: SessionOrigin
	progress: Record<string, unknown> | null
	inputHash: string | null
	steered: boolean
	createdAt: number
	updatedAt: number
}

export interface SessionEntryRecord {
	entryId: string
	sessionId: string
	seq: number
	kind: EntryKind
	actor: string
	focus: MessageFocus | null
	content: Record<string, unknown>
	createdAt: number
}

export interface ProposalRecord {
	proposalId: string
	workId: string
	sessionId: string
	entryId: string | null
	actionKind: string
	tier: ProposalTier
	status: ProposalStatus
	targetKind: ProposalTargetKind
	targetId: string
	targetRevision: number
	summary: Record<string, unknown>
	undoSnapshot: unknown
	createdAt: number
	resolvedAt: number | null
}

export interface WorkflowStep {
	stepId: string
	role: CrewRole
	enabled: boolean
	gate: WorkflowGate
	maxRetries?: number
	options?: Record<string, unknown>
}

export interface WorkflowPlanRecord {
	planId: string
	workId: string
	scopeKind: WorkflowScopeKind
	scopeId: string
	steps: WorkflowStep[]
	updatedBy: string
	updatedAt: number
}

export interface RoleRuleRecord {
	ruleId: string
	workId: string
	role: RuleRole
	scopeChapterId: string | null
	text: string
	enabled: boolean
	sourceSessionId: string | null
	createdAt: number
}

export interface UsageRecord {
	usageId: string
	workId: string
	sessionId: string | null
	role: CrewRole
	model: string
	connection: string
	inputTokens: number
	outputTokens: number
	cacheReadTokens: number
	cacheWriteTokens: number
	imageCount: number
	costUsd: number
	costPriced: boolean
	createdAt: number
}

export interface UsageSummaryRow {
	groupKey: string
	inputTokens: number
	outputTokens: number
	cacheReadTokens: number
	cacheWriteTokens: number
	imageCount: number
	costUsd: number
	unpricedCount: number
	entryCount: number
}
