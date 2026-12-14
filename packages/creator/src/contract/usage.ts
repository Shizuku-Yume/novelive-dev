import {
	arr,
	compile,
	int,
	lit,
	nullable,
	num,
	obj,
	oneOf,
	opt,
	type Schema,
	type Static,
	str,
	union,
} from '@earendil-works/pi-schema'
import { chapterStepSchema, entityId } from '@novelive/format/model'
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

// 用量统计里读不了的工程只报机器原因：UI 按枚举本地化，
// 后端绝不把简体中文句子写进 contract。
export const unreadableProjectReasons = ['moved', 'unreadable'] as const
export type UnreadableProjectReason = (typeof unreadableProjectReasons)[number]

// App-scoped liveness signal for the usage panel (USG-2 / IPC-05): emitted
// whenever a usage row is recorded, coalesced by the runtime within a few
// seconds; `at` is the epoch-ms of the newest recorded row. Consumers refetch
// `usage.list` / `usage.workSpend` on arrival — the event carries no rows.
export const usageRecordedEventSchema = obj({
	type: lit('usage.recorded'),
	payload: obj({
		workId: entityId,
		at: int({ minimum: 0 }),
	}),
})
export type UsageRecordedEvent = Static<typeof usageRecordedEventSchema>
export const usageRecordedEvent = compile(usageRecordedEventSchema)

export const usageEventSchemas = {
	'usage.recorded': usageRecordedEventSchema,
} as const satisfies Record<string, Schema>

const spendBucket = {
	inputTokens: int({ minimum: 0 }),
	outputTokens: int({ minimum: 0 }),
	cacheReadTokens: int({ minimum: 0 }),
	cacheWriteTokens: int({ minimum: 0 }),
	imageCount: int({ minimum: 0 }),
	// null 表示这一段里没有任何拿到单价的调用；0 是真实的零花费。
	costUsd: nullable(num({ minimum: 0 })),
}

export const usageCommands = {
	'usage.list': {
		input: obj({
			// 只取这部作品的行；缺省扫描全部工程。
			workId: opt(entityId),
			// 行时间（epoch ms）的下界，含边界；缺省不限。
			since: opt(int({ minimum: 0 })),
		}),
		output: obj({
			records: arr(obj({ id: str(), usage: productionUsageSchema })),
			staleAssets: arr(obj({ workId: str(), assetKey: str() })),
			unreadableProjects: arr(
				obj({
					projectId: str(),
					reason: oneOf(unreadableProjectReasons),
					// 绑定记住的作品名与目录：UI 的行标签与定位线索；
					// 老绑定没有标题，绑定文件本身损坏时两者都可能缺席。
					title: opt(str()),
					directory: opt(str()),
				}),
			),
		}),
	},
	// Asset reference scan of published chapters: how many scenes of how
	// many chapters use one asset key. Powers the cascade warning of the
	// shared regenerate flow (base images referenced in many places).
	'usage.assetRefs': {
		input: obj({ workId: str(), assetId: str() }),
		output: obj({
			sceneCount: int({ minimum: 0 }),
			chapterCount: int({ minimum: 0 }),
			firstChapterIndex: opt(int({ minimum: 1 })),
		}),
	},
	// 制作页的「已用」行读这个小聚合：一部作品全时间的 tokens /
	// 图片 / 参考金额，按阶段分桶；绑定不可读时返回全零。
	'usage.workSpend': {
		input: obj({ workId: entityId }),
		output: obj({
			workId: entityId,
			totals: obj(spendBucket),
			byPhase: arr(obj({ phase: str(), ...spendBucket })),
		}),
	},
}
