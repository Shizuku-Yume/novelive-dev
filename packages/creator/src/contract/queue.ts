import {
	arr,
	bool,
	int,
	nullable,
	obj,
	oneOf,
	opt,
	type Static,
	str,
} from '@earendil-works/pi-schema'
import { workId } from '@novelive/format/model'
import { nonEmptyId } from './refs'

// 制作队列分片：单槽执行位 + 排队作品列表的快照与排队/插队命令。
// （计价用量 schema 已归还 `./usage`——本文件只管 crew 队列。）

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

export const queueCommands = {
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
}
