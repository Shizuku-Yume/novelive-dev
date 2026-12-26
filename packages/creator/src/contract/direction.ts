import {
	arr,
	int,
	num,
	obj,
	oneOf,
	opt,
	type Static,
	str,
} from '@earendil-works/pi-schema'
import {
	assetId,
	entityId,
	lineId,
	paragraphId,
	sceneId,
	workId,
} from '@novelive/format/model'

const text = str({ minLength: 1 })
const scenes = arr(
	obj({
		sceneId,
		sourceIds: arr(paragraphId, { minItems: 1, uniqueItems: true }),
		nvs: text,
	}),
	{ minItems: 1 },
)
const selection = {
	workId,
	chapterId: entityId,
	baseRevision: int({ minimum: 0 }),
	scenes,
	sceneId,
	fromLineId: lineId,
	toLineId: lineId,
}
const operation = obj({
	op: oneOf([
		'enter',
		'exit',
		'expression',
		'focus',
		'impact',
		'pause',
		'reset',
		'background',
		'adjust',
		'remove',
	]),
	atLineId: lineId,
	untilLineId: opt(lineId),
	target: opt(entityId),
	asset: opt(assetId),
	slot: opt(text),
	transition: opt(text),
	duration: opt(num({ minimum: 0, maximum: 10 })),
	strength: opt(num({ minimum: 0, maximum: 1 })),
	scale: opt(num({ minimum: 1, maximum: 3 })),
	pace: opt(oneOf(['slow', 'normal', 'fast'])),
	// Index in the native actions before this sentence, never the compiled actions. -1 addresses a timed wait itself.
	replace: opt(obj({ lineId, index: int({ minimum: -1 }) })),
})
const ops = arr(operation, { minItems: 1, maxItems: 16 })
const plan = { reason: text, ops }
const summary = { reason: text, needArt: arr(text) }
export const directionReplySchema = obj({
	...summary,
	groups: arr(obj(plan), { maxItems: 12 }),
})
const group = obj({
	...plan,
	changes: arr(obj({ lineId, before: arr(str()), after: arr(str()) })),
	influence: opt(obj({ sceneId, lineId })),
})
const basis = text
export const directionCommands = {
	'direction.propose': {
		input: obj({
			...selection,
			instruction: opt(str({ maxLength: 4000 })),
			manual: opt(ops),
		}),
		output: obj({ ...summary, basis, groups: arr(group), scenes }),
	},
	'direction.preview': {
		input: obj({ ...selection, basis, groups: arr(group, { maxItems: 12 }) }),
		output: obj({ scenes }),
	},
}
export type DirectionRequest = Static<
	(typeof directionCommands)['direction.propose']['input']
>
export type DirectionProposal = Static<
	(typeof directionCommands)['direction.propose']['output']
>
export type DirectionGroup = Static<typeof group>
export type DirectionOp = Static<typeof operation>
