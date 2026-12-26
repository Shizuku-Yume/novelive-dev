import {
	arr,
	bool,
	int,
	lit,
	nullable,
	obj,
	opt,
	type Static,
	str,
} from '@earendil-works/pi-schema'
import { entityId, paragraphId, workId } from '@novelive/format/model'
import { preflightRoleSchema } from './config-preflight'
import { productionCommands } from './production'

export const sampleLimits = { maxParagraphs: 12, maxCharacters: 1600 } as const
const token = str({ minLength: 1 })
const chapterId = entityId
const sourceIds = arr(paragraphId, {
	minItems: 1,
	maxItems: sampleLimits.maxParagraphs,
	uniqueItems: true,
})
const sampleId = token
const saved = obj({ workId, chapterId, sampleId })
export const sampleSelection = { chapterId, sourceIds, sampleId }
export const sampleUsage = obj({
	inputTokens: int({ minimum: 0 }),
	outputTokens: int({ minimum: 0 }),
})
const result = obj({
	sampleId,
	sourceIds,
	adopted: bool(),
	usage: sampleUsage,
	playback: productionCommands['production.playerChapter'].output,
	artworkPath: opt(token),
})
export type SampleResult = Static<typeof result>
export const sampleCommands = {
	'sample.open': {
		input: obj({ workId, chapterId: opt(chapterId) }),
		output: obj({
			title: str(),
			writer: opt(preflightRoleSchema),
			chapters: arr(obj({ chapterId, title: str() })),
			chapterId,
			paragraphs: arr(obj({ id: paragraphId, text: str(), eligible: bool() })),
			revision: token,
			maxParagraphs: lit(sampleLimits.maxParagraphs),
			maxCharacters: lit(sampleLimits.maxCharacters),
			textTurns: lit(2),
			imageRequests: lit(0),
			latest: nullable(result),
			adopted: nullable(obj(sampleSelection)),
		}),
	},
	'sample.run': {
		input: obj({ workId, chapterId, revision: token, sourceIds }),
		output: result,
	},
	'sample.adopt': { input: saved, output: obj({ adopted: lit(true) }) },
	'sample.discard': { input: saved, output: obj({ discarded: lit(true) }) },
}
