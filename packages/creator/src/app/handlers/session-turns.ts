import { compile } from '@earendil-works/pi-schema'
import { sanitizeCardText } from '../../agent-runtime'
import type { CommandInput } from '../../contract'
import { handoffSchema } from '../../contract/sessions'
import { createDisplayTextResolver, type DomainProject } from '../../domain'
import { CREW_TOOL_DISPLAY_OPTIONS, toSessionEntryDto } from './dto'

const link = compile(handoffSchema)

export function sessionTurns(
	project: DomainProject,
	input: CommandInput<'session.turns'>,
) {
	const { workId, sessionId, beforeSeq, limit = 40 } = input
	const resolve = createDisplayTextResolver(
		project,
		workId,
		CREW_TOOL_DISPLAY_OPTIONS,
	)
	const turns = []
	for (const {
		entry,
		origin,
		handoff,
		handoffId,
	} of project.store.sessions.turnMessages(sessionId, beforeSeq)) {
		const dto = toSessionEntryDto(project, workId, entry)
		// 派发指令即使摘要被净化为空，也不能退回模型正文。
		const direct = entry.content.displaySummary === undefined
		const summary = direct ? dto.text : dto.displaySummary
		const label =
			sanitizeCardText(summary ?? '')
				.replace(/\s+/gu, ' ')
				.slice(0, 140) ||
			(direct && dto.attachments?.length
				? '图片'
				: direct && dto.citations?.length
					? '引用'
					: '')
		if (!label) continue
		if (turns.length === limit)
			return { turns, nextBeforeSeq: turns[limit - 1].seq }

		// 与 Timeline.repeatsHandoff 一致，跳转目标与页边界都指向可见的交接行。
		const entryId =
			handoffId &&
			link.check(handoff) &&
			handoff.to.sessionId === sessionId &&
			resolve(handoff.summary) === dto.displaySummary
				? handoffId
				: entry.entryId
		turns.push({
			entryId,
			seq: handoffId === entryId ? entry.seq - 1 : entry.seq,
			createdAt: entry.createdAt,
			origin,
			label,
		})
	}
	return { turns, nextBeforeSeq: null }
}
