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
import { entityId, workId } from '@novelive/format/model'
import { attemptCommands, bibleAssetsCommands, canvasCommands } from './assets'
import { boardChangedSchema, boardCommands, boardSummary } from './board'
import { roleModelBindingSchema } from './config-schema'
import { decisionCommands } from './decisions'
import { draftCommands } from './drafts'
import { itemCommands } from './items'
import { outlineCommands } from './outline'
import { publicationCommands } from './publication'
import { crewQueueSnapshotSchema, queueCommands } from './queue'
import {
	anchorKindSchema,
	crewRoleSchema,
	crewRoles,
	workStatusSchema,
} from './refs'
import { impactCommands, reworkChangedSchema, reworkCommands } from './rework'
import { seriesCommands } from './series'
import { sessionCommands, sessionSummarySchema } from './sessions'
import { settingsChangedSchema, settingsCommands } from './settings'
import { sourceCommands } from './source-commands'
import {
	crewRulesCommands,
	workflowCommands,
	workSettingsCommands,
} from './workflow'

// --- Crew core DTOs ---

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
	activities: opt(arr(sessionSummarySchema)),
	activeCount: int({ minimum: 0 }),
	pendingConfirmCount: int({ minimum: 0 }),
	detail: opt(str()),
})
export type RoleSummaryDto = Static<typeof roleSummarySchema>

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
	...boardSummary,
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

export const crewEventSchemas = {
	'crew.settingsChanged': settingsChangedSchema,
	'crew.summary': crewSummaryEventSchema,
	'crew.reworkChanged': reworkChangedSchema,
	'crew.boardChanged': boardChangedSchema,
	'crew.alert': crewAlertEventSchema,
} as const satisfies Record<string, Schema>

// --- Crew core Commands ---

export const crewCoreCommands = {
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
		input: obj({ workId, chapterId: opt(entityId) }),
		output: obj({
			resumed: bool(),
			workStatus: workStatusSchema,
			queue: crewQueueSnapshotSchema,
		}),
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
}

// 聚合各能力分片的命令表——键位与拆分前内联定义完全一致。
export const crewCommands = {
	...settingsCommands,
	...seriesCommands,
	...crewCoreCommands,
	...boardCommands,
	...impactCommands,
	...reworkCommands,
	...decisionCommands,
	...itemCommands,
	...outlineCommands,
	...publicationCommands,
	...queueCommands,
	...crewRulesCommands,
	...sessionCommands,
	...draftCommands,
	...workflowCommands,
	...canvasCommands,
	...workSettingsCommands,
	...bibleAssetsCommands,
	...attemptCommands,
	...sourceCommands,
}
