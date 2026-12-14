import {
	arr,
	bool,
	int,
	map,
	nullable,
	obj,
	oneOf,
	opt,
	type Static,
	str,
	union,
} from '@earendil-works/pi-schema'
import { workId } from '@novelive/format/model'
import { decisionRefSchema, nonEmptyId, objectRefSchema } from './refs'
import { messageFocusSchema, routeSchema } from './routes'

const offset = int({ minimum: 0 })
const range = obj({
	anchors: arr(
		obj({
			sourceWorkId: nonEmptyId,
			importId: nonEmptyId,
			originalChapterId: nonEmptyId,
			originalParagraphId: nonEmptyId,
		}),
		{ minItems: 1 },
	),
	startOffset: offset,
	endOffset: offset,
})
export const sessionCitationSchema = union([
	obj({ label: nonEmptyId, excerpt: nonEmptyId, citation: range }),
	obj({
		label: nonEmptyId,
		excerpt: nonEmptyId,
		target: objectRefSchema,
		startOffset: offset,
		endOffset: offset,
	}),
])
export type SessionCitation = Static<typeof sessionCitationSchema>

export const messageContext = {
	focus: opt(nullable(messageFocusSchema)),
	page: opt(routeSchema),
	replyToEntryId: opt(nonEmptyId),
	decisionRef: opt(decisionRefSchema),
	citations: opt(arr(sessionCitationSchema)),
}
export const messageContent = {
	...messageContext,
	text: opt(str()),
	attachmentPaths: opt(arr(nonEmptyId)),
}
export const draftContentSchema = obj(messageContent)
export type DraftContent = Static<typeof draftContentSchema>

const draftBase = {
	baseRevision: union([offset, nonEmptyId]),
	partId: opt(nonEmptyId),
}
const draftKey = {
	workId,
	kind: oneOf(['script', 'review', 'session', 'settings']),
	ownerId: nonEmptyId,
	...draftBase,
}
export const draftKeySchema = obj(draftKey)
export type DraftKey = Static<typeof draftKeySchema>
export const sessionDraftRefSchema = obj({ ...draftBase, draftId: nonEmptyId })
export const draftRecordSchema = obj({
	...draftKey,
	draftId: nonEmptyId,
	content: draftContentSchema,
	baseFields: opt(map(str())),
	updatedAt: offset,
})
export type DraftRecord = Static<typeof draftRecordSchema>

export const draftCommands = {
	'crew.draft.get': {
		input: draftKeySchema,
		output: obj({ draft: nullable(draftRecordSchema) }),
	},
	'crew.draft.put': {
		input: obj({
			...draftKey,
			baseFields: opt(map(str())),
			content: draftContentSchema,
			retarget: opt(bool()),
		}),
		output: obj({ draft: draftRecordSchema }),
	},
	'crew.draft.discard': {
		input: draftKeySchema,
		output: obj({ discarded: bool() }),
	},
}
