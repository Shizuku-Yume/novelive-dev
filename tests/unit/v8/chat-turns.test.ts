import { expect, it } from 'vitest'
import { persistAgentMessage } from '../../../packages/creator/src/agent-runtime'
import { recordHandoff } from '../../../packages/creator/src/crew/workflow/handoff'
import { ExecutionStore } from '../../../packages/creator/src/domain/execution'
import { replayScenario, volumeId } from '../../fixtures/crew-decisions'
import { workA as workId } from '../../fixtures/work-packages/series'

it('从任务索引跳到可见交接，翻页找回之前的提问，不暴露模型指令', async () => {
	await replayScenario(async (h, project) => {
		const { session: from } = await h.call('session.open', {
			workId,
			role: 'producer',
			anchorKind: 'work',
			anchorId: workId,
		})
		const {
			session: { sessionId },
		} = await h.call('session.open', {
			workId,
			role: 'archivist',
			anchorKind: 'volume',
			anchorId: volumeId,
			origin: 'pipeline',
		})
		const input = { workId, sessionId }
		const text = '第一章谁进了庭院？'
		const { entry } = await h.call('session.send', { ...input, text })
		await h.settled()

		const executions = new ExecutionStore(project)
		const { executionId } = executions.create({
			...input,
			executionId: 'check',
			taskId: 'outline',
			inputRef: { upstreamResultRefs: [] },
		})
		executions.start(executionId)
		const summary = '整理人物设定'
		recordHandoff(project, from.sessionId, sessionId, 'workflow', summary)
		const message = {
			role: 'user',
			content: '内部模型指令',
			timestamp: Date.now(),
		} as const
		const prompt = await persistAgentMessage(project, sessionId, message, {
			displaySummary: summary,
		})
		// 尾页的第一条是派发消息，可见的交接行恰好在上一页。
		for (let i = 0; i < 49; i++)
			await persistAgentMessage(project, sessionId, message)
		executions.deliver(executionId)

		const first = await h.call('session.turns', { ...input, limit: 1 })
		const tail = await h.call('session.get', { ...input, limit: 50 })
		expect(tail.nextBeforeSeq).toBe(prompt.seq)
		expect(first.nextBeforeSeq).toBe(prompt.seq - 1)
		expect(first.turns).toHaveLength(1)
		const detail = await h.call('session.get', {
			...input,
			beforeSeq: prompt.seq,
			limit: prompt.seq - first.turns[0].seq,
		})
		const handoff = detail.entries.find((e) => e.handoff)
		expect(handoff?.handoff?.summary).toBe(summary)
		expect(first.turns[0]).toEqual({
			entryId: handoff?.entryId,
			seq: handoff?.seq,
			createdAt: prompt.createdAt,
			origin: 'pipeline',
			label: summary,
		})
		const older = await h.call('session.turns', {
			...input,
			beforeSeq: first.nextBeforeSeq ?? undefined,
		})
		expect(older.nextBeforeSeq).toBeNull()
		expect(older.turns).toEqual([
			{
				entryId: entry.entryId,
				seq: entry.seq,
				createdAt: entry.createdAt,
				origin: 'user',
				label: text,
			},
		])
	})
})
