import type {
	CommandOutput,
	CrewProposalDto,
	DecisionRef,
	DecisionSelection,
	ObjectRef,
	SessionEntryDto,
} from '@novelive/creator/contract'
import { Quote } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import {
	ActionCard,
	Button,
	type ChatMessageItem,
	CREW_ROLE_META,
	DecisionCard,
	Details,
	MessageList,
	Textarea,
} from '../../kit'
import { attachmentUrl, call, imageUrl } from './api'
import type { Decisions, Target } from './host'
import { useSessions } from './host'
import { display } from './presentation'
import s from './Sessions.module.css'

type Run = (action: () => Promise<void>, conflictHint?: string) => void
type Receipt = CommandOutput<'crew.decision'>

function Proposal({
	proposal,
	decision,
	batchId,
	receipt,
	busy,
	run,
}: {
	proposal: CrewProposalDto
	decision?: DecisionRef
	batchId?: string
	receipt?: Receipt
	busy: boolean
	run: Run
}) {
	const { t } = useTranslation('sessions')
	const [reason, setReason] = useState('')
	const [resolved, setResolved] = useState<Receipt>()
	const [key, setKey] = useState<string>()
	const result = receipt ?? resolved
	const statuses = {
		pending: t('待确认'),
		approved: t('已批准'),
		executed: t('已执行'),
		rejected: t('已拒绝'),
		expired: t('已失效'),
		conflict: t('已变化'),
	}
	const actions = { approve: t('同意'), reject: t('拒绝'), return: t('退回') }
	const batch =
		decision?.decisionKind === 'execute_batch' ||
		decision?.decisionKind === 'downstream_chapter_rework'
	const selection: DecisionSelection | undefined =
		batch && batchId
			? {
					batchId,
					choice:
						decision?.decisionKind === 'execute_batch'
							? 'execute'
							: 'restart_new',
				}
			: undefined
	function resolve(choice: 'approve' | 'reject' | 'return') {
		if (!decision) return
		const {
			workId,
			proposalId,
			gateId,
			partId,
			itemId,
			target,
			resultRevision,
		} = decision
		const decisionId = key ?? crypto.randomUUID()
		setKey(decisionId)
		run(async () => {
			const response = await call('session.proposal.resolve', {
				decisionId,
				workId,
				proposalId,
				gateId,
				partId,
				itemId,
				target,
				expectedRevision: resultRevision,
				decision: choice,
				reason: reason.trim() || undefined,
				selection: choice === 'approve' ? selection : undefined,
			})
			setResolved(response.receipt)
		})
	}
	const held =
		result &&
		(result.status === 'held' ||
			(result.decision === 'approve' &&
				result.status !== 'executed' &&
				result.queue.entries.some(
					(entry) => entry.workId === result.workId && entry.manualStop,
				)))
	const statusTone = result
		? result.decision === 'reject'
			? 'neutral'
			: 'success'
		: proposal.status === 'pending'
			? 'warning'
			: proposal.status === 'approved' || proposal.status === 'executed'
				? 'success'
				: proposal.status === 'conflict' || proposal.status === 'expired'
					? 'error'
					: 'neutral'
	return (
		<DecisionCard
			testId="decision"
			title={display(proposal.title, t('提案'))}
			detail={display(proposal.summary)}
			status={result ? t('已处理') : statuses[proposal.status]}
			statusTone={statusTone}
			receipt={
				result && (
					<div data-testid="receipt">
						{held ? t('继续制作后执行') : display(result.summary, t('已处理'))}{' '}
						·{' '}
						{t('写入 {{count}} 项，待处理 {{left}} 项', {
							count: result.writes.length,
							left: result.remainingItemIds.length,
						})}
					</div>
				)
			}
			actions={
				!result &&
				decision &&
				proposal.status === 'pending' && (
					<div className={s.decisionActions}>
						<Textarea
							rows={1}
							placeholder={t('补充意见')}
							value={reason}
							disabled={busy}
							onChange={setReason}
						/>
						<div className={s.actions}>
							{decision.allowedActions.map((action) => (
								<Button
									key={action}
									size="sm"
									variant={action === 'approve' ? 'primary' : 'secondary'}
									disabled={
										busy ||
										(action === 'return' && !reason.trim()) ||
										(action === 'approve' && batch && !selection)
									}
									onClick={() => resolve(action)}
								>
									{batch && action === 'approve'
										? t('同意执行这批返工')
										: actions[action]}
								</Button>
							))}
						</div>
					</div>
				)
			}
		/>
	)
}

type Props = Decisions & {
	detail: CommandOutput<'session.get'>
	target: Target
	delta: string
	more: () => void
	busy: boolean
	run: Run
	quote: (quote: { label: string; body: string; target: ObjectRef }) => void
	settings: () => void
}
export function Timeline({
	detail,
	target,
	delta,
	more,
	items,
	receipts,
	batches,
	busy,
	run,
	quote,
	settings,
}: Props) {
	const { t } = useTranslation('sessions')
	const { SourceLink, closeWork } = useSessions()
	const go = useNavigate()
	const { session, entries, proposals, relatedProposals } = detail
	const { role, sessionId, workId, tailEntryId } = session
	const messages: ChatMessageItem[] = []
	const retry = () =>
		run(async () => {
			if (tailEntryId)
				await call('session.retry', {
					workId,
					sessionId,
					tailEntryId,
					interruptedExecutionId: session.executionId,
				})
		}, t('请核对交付凭据，只有当前未交付的尾轮可以重试。'))
	const unverified = entries.some(
		(e) =>
			e.card?.error?.actions.includes('verify_delivery') &&
			e.executionId === session.executionId,
	)
	const canRetry =
		!!tailEntryId &&
		!unverified &&
		(session.status === 'error' || session.status === 'interrupted')
	const seen = new Set<string>()
	const proposalCard = (proposal: CrewProposalDto) => {
		const id = proposal.proposalId
		seen.add(id)
		return (
			<Proposal
				key={id}
				proposal={proposal}
				decision={items.find((item) => item.proposalId === id)?.decisionRef}
				receipt={receipts.get(id)}
				busy={busy}
				batchId={target.proposalId === id ? target.batchId : batches.get(id)}
				run={run}
			/>
		)
	}
	if (detail.nextBeforeSeq)
		messages.push({
			id: 'previous',
			sender: 'system',
			slot: (
				<div className={s.moreRow}>
					<Button variant="ghost" size="sm" onClick={more}>
						{t('加载较早消息')}
					</Button>
				</div>
			),
		})
	const reads: SessionEntryDto[] = []
	function flush() {
		if (!reads.length) return
		messages.push({
			id: reads[0].entryId,
			sender: 'system',
			kind: 'tool',
			text:
				reads.length > 1
					? t('查看了 {{count}} 项资料', { count: reads.length })
					: display(reads[0].displaySummary, t('查看了资料')),
		})
		reads.length = 0
	}
	for (const entry of entries) {
		const { card, entryId, origin, thinkingDurationMs } = entry
		const tool = entry.kind === 'tool' || entry.messageRole === 'toolResult'
		if (
			tool &&
			!entry.isError &&
			!card?.change &&
			!card?.error &&
			!card?.fields?.some((f) => f.citation) &&
			/^(?:查看|读取|查找|搜索|检索|已读)/.test(
				entry.displaySummary ?? card?.summary ?? '',
			)
		) {
			reads.push(entry)
			continue
		}
		flush()
		const originLabel =
			origin === 'producer'
				? t('制片介入')
				: origin === 'pipeline'
					? t('流程派发')
					: undefined
		if (thinkingDurationMs)
			messages.push({
				id: 'thought:' + entryId,
				sender: 'system',
				text: t('思考 {{seconds}} 秒', {
					seconds: Math.ceil(thinkingDurationMs / 1000),
				}),
			})
		const proposal = proposals.find((p) => p.entryId === entryId)
		const change = card?.change
		const err = card?.error
		const failedInput = err?.execution?.taskId
			? entries.find((e) => e.entryId === err.execution?.taskId)
			: undefined
		// Filter bare internal sync entries without user-facing cards or proposals.
		if (
			entry.kind === 'sync' &&
			!proposal &&
			!card &&
			!err &&
			!entry.isError &&
			(!entry.syncSummary || /^同步更新$/u.test(entry.syncSummary.trim()))
		)
			continue
		const rawText =
			entry.messageRole === 'user'
				? entry.text
				: display(
						tool
							? entry.displaySummary
							: (entry.syncSummary ??
									entry.compactionSummary ??
									entry.text ??
									entry.displaySummary),
					)
		const text =
			entry.kind === 'sync' && rawText && /^同步更新$/u.test(rawText.trim())
				? ''
				: rawText
		const sender =
			entry.messageRole === 'user' && origin !== 'pipeline'
				? 'user'
				: entry.messageRole === 'assistant' && !tool
					? 'assistant'
					: 'system'
		const slot = proposal ? (
			proposalCard(proposal)
		) : err || entry.isError ? (
			<ActionCard
				title={display(err?.title, t('执行失败'))}
				originLabel={originLabel}
				summary={
					<div className={s.decisionActions}>
						{display(err?.message, t('请检查设置后重试'))}{' '}
						{display(err?.suggestion)}
						{err?.actions.includes('verify_delivery') && (
							<Details summary={t('核对本次请求')} size="compact">
								<div data-execution-id={err.execution?.executionId}>
									{display(failedInput?.displaySummary ?? failedInput?.text)}
								</div>
								{t('交付情况未核实，请先核对服务商记录，避免重复发送。')}
							</Details>
						)}
						<div className={s.actions}>
							{(!err ||
								err.actions.includes('open_settings') ||
								err.actions.includes('switch_model')) && (
								<Button
									size="sm"
									onClick={
										err?.code === 'rate_limited'
											? () => {
													closeWork(workId)
													go('/settings')
												}
											: settings
									}
								>
									{err?.code === 'rate_limited'
										? t('前往设置，调整制作高级选项')
										: t('这个成员的设置')}
								</Button>
							)}
						</div>
					</div>
				}
			/>
		) : card && card.kind !== 'proposal' ? (
			<ActionCard
				title={display(card.title, t('交付'))}
				originLabel={originLabel}
				summary={display(card.summary)}
				beforeText={change?.kind === 'text' ? (change.before ?? '') : undefined}
				afterText={change?.kind === 'text' ? change.after : undefined}
				beforeImage={
					change?.kind === 'image' && change.before
						? imageUrl(change.before)
						: undefined
				}
				afterImage={
					change?.kind === 'image' ? imageUrl(change.after) : undefined
				}
			/>
		) : null
		const quoteAction =
			sender === 'assistant' &&
			text &&
			!proposal &&
			!err &&
			!entry.isError &&
			!(card && card.kind !== 'proposal') ? (
				<Button
					variant="ghost"
					size="sm"
					icon={Quote}
					onClick={() =>
						quote({
							body: text,
							label: CREW_ROLE_META[role].label,
							target: {
								kind: 'session_entry',
								id: entryId,
								revision: entry.seq,
							},
						})
					}
				>
					{t('引用')}
				</Button>
			) : undefined
		if (
			!text &&
			!slot &&
			!entry.attachments?.length &&
			!entry.citations?.length
		)
			continue
		const isToolProgress = sender === 'system' && tool && !slot && Boolean(text)
		messages.push({
			id: entryId,
			sender,
			kind: isToolProgress ? 'tool' : undefined,
			role: sender === 'assistant' ? role : undefined,
			text: entry.isError ? undefined : text,
			originLabel: sender === 'system' && slot ? undefined : originLabel,
			actions: quoteAction,
			slot:
				card?.fields?.some((f) => f.citation) ||
				entry.citations?.some((c) => 'citation' in c) ? (
					<>
						{slot}
						{card?.fields?.map((f) =>
							f.citation ? (
								<SourceLink
									key={f.label + JSON.stringify(f.citation)}
									workId={workId}
									label={display(f.label, t('引用'))}
									excerpt={display(f.value)}
									citation={f.citation}
								/>
							) : null,
						)}
						{entry.citations?.map((c) =>
							'citation' in c ? (
								<SourceLink
									key={c.label + JSON.stringify(c.citation)}
									workId={workId}
									label={display(c.label, t('引用'))}
									excerpt={c.excerpt}
									citation={c.citation}
								/>
							) : null,
						)}
					</>
				) : (
					slot
				),
			quote: entry.citations
				?.filter((c) => !('citation' in c))
				.map((c) => c.excerpt)
				.join(' · '),
			attachments: entry.attachments?.map((a) => ({
				id: a.relativePath,
				name: t('图片附件'),
				src: attachmentUrl(workId, a.relativePath),
			})),
		})
	}
	flush()
	for (const proposal of [...proposals, ...relatedProposals])
		if (!seen.has(proposal.proposalId))
			messages.push({
				id: proposal.proposalId,
				sender: 'system',
				slot: proposalCard(proposal),
			})
	if (target.item && !target.item.decisionRef)
		messages.push({
			id: target.item.itemId,
			sender: 'system',
			slot: (
				<ActionCard
					title={display(target.item.reason, t('需要处理'))}
					summary={display(target.item.impact)}
				/>
			),
		})
	if (delta || session.status === 'running')
		messages.push({
			id: 'stream',
			sender: 'assistant',
			role,
			streaming: true,
			text: display(delta),
		})
	if (canRetry)
		messages.push({
			id: 'tail',
			sender: 'system',
			text: session.status === 'error' ? t('执行失败') : t('已中断'),
			failed: session.status === 'error',
			interrupted: session.status === 'interrupted',
			retryLabel: t('重试尾轮'),
			retryDisabled: busy,
			onRetry: retry,
		})
	const lastId = entries.at(-1)?.entryId
	const pinned = useRef(true)
	useEffect(() => {
		const viewport = document.querySelector('[data-testid="message-scroll"]')
		if (!viewport) return
		let width = viewport.clientWidth
		let height = viewport.clientHeight
		const track = () => {
			if (width !== viewport.clientWidth || height !== viewport.clientHeight)
				return
			pinned.current =
				viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <
				viewport.clientHeight / 5
		}
		const observer = new ResizeObserver(() => {
			width = viewport.clientWidth
			height = viewport.clientHeight
			if (pinned.current) viewport.scrollTop = viewport.scrollHeight
		})
		observer.observe(viewport)
		if (viewport.firstElementChild) observer.observe(viewport.firstElementChild)
		viewport.addEventListener('scroll', track)
		return () => {
			observer.disconnect()
			viewport.removeEventListener('scroll', track)
		}
	}, [])
	useEffect(() => {
		const viewport = document.querySelector('[data-testid="message-scroll"]')
		if (viewport && pinned.current && (lastId || delta))
			viewport.scrollTop = viewport.scrollHeight
	}, [lastId, delta])
	return (
		<MessageList
			testId="timeline"
			messages={messages}
			viewportTestId="message-scroll"
			empty={
				<p className={s.greeting}>
					{role === 'producer'
						? t('想改哪里？告诉我，我会和对应的成员一起处理。')
						: t('想怎么调整？')}
				</p>
			}
		/>
	)
}
