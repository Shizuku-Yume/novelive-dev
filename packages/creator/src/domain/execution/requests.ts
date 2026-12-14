import { randomUUID } from 'node:crypto'
import type { InputRef } from '../../contract/refs'
import { type DomainProject, DomainProjectError } from '../project'
import { ExecutionStore } from './executions'

export type ModelRequest = {
	requestKey: string
	executionId: string
	targetId: string
	providerRef: string | null
	state: 'requested' | 'accepted' | 'unknown' | 'delivered' | 'rejected'
	resultRef: string | null
}

export function readModelRequest(
	project: DomainProject,
	requestKey: string,
): ModelRequest | undefined {
	return project.database
		.prepare(
			`SELECT request_key AS requestKey, execution_id AS executionId, target_id AS targetId,
			provider_ref AS providerRef, state, result_ref AS resultRef
		  FROM model_request WHERE request_key = ?`,
		)
		.get(requestKey) as ModelRequest | undefined
}

export type ModelRequestInput = {
	requestKey?: string
	targetId: string
} & (
	| { executionId: string }
	| { workId: string; sessionId?: string; inputRef: InputRef; taskId?: string }
)

export function startModelRequest(
	project: DomainProject,
	input: ModelRequestInput,
) {
	const requestKey = input.requestKey ?? randomUUID()
	const executions = new ExecutionStore(project)
	const ownsExecution = !('executionId' in input)
	const executionId = project.store.runInTransaction(() => {
		if (readModelRequest(project, requestKey))
			throw new DomainProjectError(
				'conflict',
				'请求已经发出，请先核对交付凭据。',
				requestKey,
			)
		const id = ownsExecution ? randomUUID() : input.executionId
		if (ownsExecution) {
			executions.create({
				taskId: input.taskId ?? randomUUID(),
				executionId: id,
				workId: input.workId,
				sessionId: input.sessionId,
				inputRef: input.inputRef,
			})
			executions.start(id)
		}
		const { changes } = project.database
			.prepare(
				`INSERT INTO model_request (request_key, execution_id, target_id, state)
			 SELECT ?, execution_id, ?, 'requested' FROM task_execution WHERE execution_id = ? AND status = 'running'`,
			)
			.run(requestKey, input.targetId, id)
		if (!changes)
			throw new DomainProjectError(
				'conflict',
				'这次执行已结束，不能再发起请求。',
				id,
			)
		return id
	})

	return {
		requestKey,
		executionId,
		reject() {
			project.database
				.prepare(
					"UPDATE model_request SET state='rejected' WHERE request_key=? AND state='requested'",
				)
				.run(requestKey)
		},
		accept(providerRef: string) {
			project.database
				.prepare(
					`UPDATE model_request SET state = 'accepted', provider_ref = ?
				 WHERE request_key = ? AND state = 'requested'`,
				)
				.run(providerRef, requestKey)
		},
		deliver(resultRef: string) {
			project.store.runInTransaction(() => {
				const { changes } = project.database
					.prepare(
						`UPDATE model_request SET state = 'delivered', result_ref = ?
					 WHERE request_key = ? AND state IN ('requested','accepted')`,
					)
					.run(resultRef, requestKey)
				if (!changes)
					throw new DomainProjectError(
						'conflict',
						'请求已结束，不能重复交付。',
						requestKey,
					)
				if (ownsExecution) executions.deliver(executionId, resultRef)
				else
					project.database
						.prepare(
							`UPDATE task_execution SET tail_entry_id = ?, result_ref = ? WHERE execution_id = ?`,
						)
						.run(resultRef, resultRef, executionId)
			})
		},
		interrupt(reason: string) {
			executions.interrupt(executionId, reason)
		},
	}
}

export type ActiveModelRequest = ReturnType<typeof startModelRequest>

// 只查供应方凭据，不调用模型。未能核实的请求保留凭据，等待明确重试。
export async function resolveModelRequest(
	project: DomainProject,
	requestKey: string,
	verify?: (providerRef: string) => Promise<string | undefined>,
): Promise<ModelRequest> {
	const request = readModelRequest(project, requestKey)
	if (!request)
		throw new DomainProjectError('not_found', '找不到模型请求。', requestKey)
	if (request.state === 'delivered' || request.state === 'rejected')
		return request
	const result = request.providerRef
		? await verify?.(request.providerRef)
		: undefined
	project.database
		.prepare(
			`UPDATE model_request SET state = ?, result_ref = ?
		 WHERE request_key = ? AND state != 'delivered'`,
		)
		.run(
			result === undefined ? 'unknown' : 'delivered',
			result ?? null,
			requestKey,
		)
	return readModelRequest(project, requestKey) as ModelRequest
}
