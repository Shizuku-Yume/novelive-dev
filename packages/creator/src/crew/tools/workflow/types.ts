import type { WorkSettings } from '@novelive/format/model'
import type { UiCardField } from '../../../agent-runtime'
import type {
	CrewRole,
	DomainProject,
	ProposalRecord,
	WorkflowGate,
	WorkflowPlanRecord,
	WorkflowStep,
	WorkRecord,
	WorkStatus,
} from '../../../domain/project'
import type { WorkflowControlArgs, WorkflowDispatchArgs } from './params'

export interface WorkflowControlHooks {
	onPause?: (workId: string, reason?: string) => Promise<void> | void
	onResume?: (workId: string, reason?: string) => Promise<void> | void
	onPriorityChange?: (
		workId: string,
		priority: number,
		reason?: string,
	) => Promise<void> | void
	onFinalizeCanvas?: (workId: string, scopeId?: string) => Promise<void> | void
	onUndoProposal?: (
		proposal: ProposalRecord,
		snapshot: unknown,
		signal?: AbortSignal,
	) => Promise<string>
}

export interface WorkflowToolsContext {
	project: DomainProject
	workId: string
	volumeId: string
	role: CrewRole
	sessionId: string
	controlHooks?: WorkflowControlHooks
}

export interface WorkflowPresetStepDefinition {
	id: string
	label: string
	role: CrewRole
	enabled: boolean
	gate: WorkflowGate
	maxRetries?: number
	maxReviewRounds?: number
}

export type WorkflowPresetName = 'default' | 'full_auto'

export interface WorkflowToolError<T> {
	content: { type: 'text'; text: string }[]
	details: T
	isError: boolean
}

export interface WorkflowToolDeps {
	resolveDisplayText: (text: string) => string
	cardEcho: (text: string | undefined, fallback: string) => string
	producerGuard: <T>(details: T) => WorkflowToolError<T> | null
}

export interface WorkSettingsSummary {
	adaptation: WorkSettings['adaptation']
	density: WorkSettings['stagingDensity']
	targetLanguage: string
	resolution: WorkSettings['outputResolution']
	accentColor?: string
	customMarks: WorkSettings['customMarks']
}

export interface ReadPlanDetails {
	steps: WorkflowStep[]
	workStatus: WorkStatus | null
	settings: WorkSettingsSummary | null
	volumeId: string
	chapterId?: string
}

export interface UpdatePlanDetails {
	plan?: WorkflowPlanRecord
	proposalId: string
	preset?: WorkflowPresetName
	scopeLabel: string
}

export interface UpdateWorkSettingsDetails {
	settings: WorkSettingsSummary | null
	changedFields: string[]
	proposalId: string
}

export interface WorkflowControlDetails {
	action: WorkflowControlArgs['action']
	work?: WorkRecord
	priority?: number
	reason?: string
}

export interface WorkflowDispatchDetails {
	mode: 'confirm_proposal' | 'executed' | 'undone'
	actionKind: WorkflowDispatchArgs['actionKind']
	targetId: string
	proposalId: string
	title: string
	summary: string
	fields: UiCardField[]
}
