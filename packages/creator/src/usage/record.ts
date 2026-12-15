import { randomUUID } from 'node:crypto'
import { productionOwnerJoin } from '../domain/execution'
import {
	type CrewRole,
	type DomainProject,
	type RecordUsageInput,
	UsageStore,
} from '../domain/project'
import { notifyRecorded, usageContext } from './context.js'
import { usageConnections } from './text-slots.js'

const PHASE_TO_ROLE: Record<string, CrewRole> = {
	chat: 'producer',
	import: 'archivist',
	synthesize: 'archivist',
	write: 'writer',
	review: 'reviewer',
	stage: 'director',
	draw: 'painter',
	preview: 'art_supervisor',
}
export type UsageReceipt = (
	counts: Pick<
		RecordUsageInput,
		'inputTokens' | 'outputTokens' | 'cacheReadTokens' | 'imageCount'
	>,
) => void

function begin(
	store: Pick<UsageStore, 'recordUsage'>,
	identity: RecordUsageInput,
): UsageReceipt {
	const row = store.recordUsage({ ...identity, pending: true })
	notifyRecorded(row.workId, row.createdAt)
	return (counts) => {
		store.recordUsage({ ...identity, ...counts })
		notifyRecorded(row.workId, row.createdAt)
	}
}

// Each nested production call belongs to the originating task. In particular,
// do not infer a chapter from a list of references on a cross-chapter task.
export function beginCrewUsage(
	project: DomainProject,
	input: RecordUsageInput,
) {
	const owner = project.database
		.prepare(`SELECT coalesce(owner.task_id,e.task_id) AS task_id,
		coalesce(json_extract(e.input_ref,'$.chapterId'),json_extract(owner.input_ref,'$.chapterId')) AS chapter_id
		FROM model_request r JOIN task_execution e ON e.execution_id=r.execution_id
		${productionOwnerJoin} WHERE r.request_key=? AND e.work_id=?`)
		.get(input.requestKey, input.workId)
	if (!owner) throw new Error('模型请求未关联到当前作品的执行。')
	return begin(project.store, {
		...input,
		taskId: String(owner.task_id),
		chapterId: owner.chapter_id === null ? null : String(owner.chapter_id),
	})
}

function contextIdentity(
	model: string,
	kind: 'text' | 'image',
	source?: object,
) {
	const current = usageContext.getStore()
	if (!current) return
	const { workId, phase, project } = current
	return {
		store: new UsageStore(project.database),
		identity: {
			requestKey: randomUUID(),
			taskId: current.taskId,
			workId,
			kind,
			role: PHASE_TO_ROLE[phase],
			model,
			connection: (source && usageConnections.get(source)?.connection) ?? '',
		},
	}
}

export function beginContextUsage(
	model: string,
	kind: 'text' | 'image',
	source?: object,
) {
	const context = contextIdentity(model, kind, source)
	if (context) return begin(context.store, context.identity)
}

export function recordImageUsage(
	model: string,
	imageCount: number,
	options?: { source?: object },
) {
	const context = contextIdentity(model, 'image', options?.source)
	if (!context) return
	const row = context.store.recordUsage({ ...context.identity, imageCount })
	notifyRecorded(row.workId, row.createdAt)
}
