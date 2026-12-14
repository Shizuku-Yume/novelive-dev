import {
	arr,
	bool,
	compile,
	int,
	lit,
	nullable,
	obj,
	oneOf,
	opt,
	type Schema,
	type Static,
	str,
} from '@earendil-works/pi-schema'
import { workId } from '@novelive/format/model'
import {
	anchorKindSchema,
	attachmentInfoSchema,
	crewRoleSchema,
	nonEmptyId,
	uiCardFieldSchema,
	uiCardSchema,
} from './refs'
import { messageFocusSchema } from './routes'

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

// --- Session Events ---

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

export const sessionEventSchemas = {
	'session.delta': sessionDeltaEventSchema,
} as const satisfies Record<string, Schema>

// --- Session Commands ---

export const sessionCommands = {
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
}
