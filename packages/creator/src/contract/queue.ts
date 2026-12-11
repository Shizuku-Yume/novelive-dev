import {
	int,
	lit,
	nullable,
	num,
	obj,
	oneOf,
	opt,
	type Static,
	str,
	union,
} from '@earendil-works/pi-schema'
import { chapterStepSchema } from '@novelive/format/model'
import { workVolumeLinkSchema } from './import'

const text = str({ minLength: 1 })
const count = int({ minimum: 0 })

const usageFields = {
	link: workVolumeLinkSchema,
	at: count,
	phase: union([
		oneOf(['import', 'preview', 'synthesize', 'chat']),
		chapterStepSchema,
	]),
	model: text,
	costUsd: nullable(num({ minimum: 0 })),
	provider: opt(str()),
	connection: opt(str()),
}

export const productionUsageSchema = union([
	obj({
		...usageFields,
		kind: lit('text'),
		inputTokens: count,
		outputTokens: count,
		cacheReadTokens: count,
		cacheWriteTokens: count,
	}),
	obj({ ...usageFields, kind: lit('image'), imageCount: count }),
])
export type ProductionUsage = Static<typeof productionUsageSchema>
