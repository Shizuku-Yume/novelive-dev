import type {
	BibleAssetsListOutput,
	CanvasKindDto,
	CrewOverviewDto,
	CrewProposalDto,
	CrewRoleDto,
	MessageFocusDto,
	SessionEntryDto,
	SessionSummaryDto,
} from '@novelive/creator/contract'
import {
	CheckCircle2,
	CircleAlert,
	ExternalLink,
	PlayCircle,
	Square,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
	Button,
	CREW_ROLE_IDS,
	Drawer,
	type DrawerMode,
	ErrorNotice,
	useToast,
} from '../../../components'
import { scoped } from '../../../i18n'
import { crewRoute } from '../../../routes/production'
import { CrewComposer } from '../CrewComposer'
import {
	buildFocusCandidates,
	type FocusCandidate,
	humanizeCrewActionError,
} from '../crew-helpers'
import { SessionTimeline, type StreamState } from '../SessionTimeline'
import styles from './ProducerSideDrawer.module.css'

const t = scoped('crew')
const PRODUCER_ROLE: CrewRoleDto = 'producer'

const EMPTY_STREAM: StreamState = {
	text: '',
	thinkingDurationMs: 0,
	cards: [],
}

export interface ProducerQuickPrompt {
	id: string
	label: string
	prompt: string
	focus?: MessageFocusDto | null
}

export interface ProducerSideDrawerProps {
	workId: string
	open: boolean
	onClose: () => void
	contextFocus?: MessageFocusDto | null
	contextSummary?: string
	quickPrompts?: readonly ProducerQuickPrompt[]
	extraFocusCandidates?: readonly {
		focus: MessageFocusDto
		category: string
		label: string
		searchText: string
	}[]
	mode?: DrawerMode
	testId?: string
	onOpenFullCrew?: (sessionId?: string, focus?: MessageFocusDto | null) => void
}

function isCrewRole(value: string | undefined): value is CrewRoleDto {
	return (
		value !== undefined && (CREW_ROLE_IDS as readonly string[]).includes(value)
	)
}

export function ProducerSideDrawer({
	workId,
	open,
	onClose,
	contextFocus,
	contextSummary,
	quickPrompts,
	extraFocusCandidates,
	mode = 'overlay',
	testId = 'producer-side-drawer',
	onOpenFullCrew,
}: ProducerSideDrawerProps) {
	const navigate = useNavigate()
	const toast = useToast()

	const [session, setSession] = useState<SessionSummaryDto | null>(null)
	const [entries, setEntries] = useState<SessionEntryDto[]>([])
	const [proposals, setProposals] = useState<CrewProposalDto[]>([])
	const [overview, setOverview] = useState<CrewOverviewDto | null>(null)
	const [bibleAssets, setBibleAssets] = useState<BibleAssetsListOutput | null>(
		null,
	)
	const [streamState, setStreamState] = useState<StreamState>(EMPTY_STREAM)
	const [loading, setLoading] = useState(false)
	const [errorText, setErrorText] = useState('')
	const [focus, setFocus] = useState<MessageFocusDto | null>(
		() => contextFocus ?? null,
	)
	const [quickSending, setQuickSending] = useState(false)
	const [aborting, setAborting] = useState(false)

	const openReqRef = useRef(0)
	const detailReqRef = useRef(0)
	const overviewReqRef = useRef(0)
	const bibleAssetsReqRef = useRef(0)
	const sentEntryIdsRef = useRef<Set<string>>(new Set())
	const bottomSentinelRef = useRef<HTMLDivElement | null>(null)
	const sessionRef = useRef<SessionSummaryDto | null>(null)
	sessionRef.current = session

	const activeSessionId = session?.sessionId ?? null

	useEffect(() => {
		if (open) {
			setFocus(contextFocus ?? null)
		}
	}, [open, contextFocus])

	const refreshOverview = useCallback(async () => {
		const reqId = ++overviewReqRef.current
		if (!workId) return
		try {
			const data = await window.novelive.call('crew.overview', { workId })
				.promise
			if (reqId !== overviewReqRef.current) return
			setOverview(data)
		} catch {
			// Best-effort for focus candidates and summary refresh
		}
	}, [workId])

	const refreshBibleAssets = useCallback(async () => {
		const reqId = ++bibleAssetsReqRef.current
		if (!workId) return
		try {
			const data = await window.novelive.call('bibleAssets.list', {
				workId,
			}).promise
			if (reqId !== bibleAssetsReqRef.current) return
			setBibleAssets(data)
		} catch {
			// Best-effort for focus candidates and asset thumbnails
		}
	}, [workId])

	const loadSessionDetail = useCallback(
		async (sessionId: string, options?: { clearStream?: boolean }) => {
			const reqId = ++detailReqRef.current
			if (!workId) return
			try {
				const detail = await window.novelive.call('session.get', {
					workId,
					sessionId,
				}).promise
				if (reqId !== detailReqRef.current) return
				setSession(detail.session)
				setEntries((prev) => {
					const fetchedIds = new Set(detail.entries.map((e) => e.entryId))
					for (const id of fetchedIds) {
						sentEntryIdsRef.current.delete(id)
					}
					const missingSent = prev.filter(
						(e) =>
							e.sessionId === sessionId &&
							sentEntryIdsRef.current.has(e.entryId) &&
							!fetchedIds.has(e.entryId),
					)
					return missingSent.length > 0
						? [...detail.entries, ...missingSent]
						: detail.entries
				})
				setProposals(detail.proposals)
				if (options?.clearStream) {
					setStreamState(EMPTY_STREAM)
				}
				setErrorText('')
			} catch (cause) {
				if (reqId !== detailReqRef.current) return
				setErrorText(humanizeCrewActionError(cause))
			} finally {
				if (reqId === detailReqRef.current) {
					setLoading(false)
				}
			}
		},
		[workId],
	)

	const ensureProducerSession = useCallback(async () => {
		const opened = await window.novelive.call('session.open', {
			workId,
			role: 'producer',
			anchorKind: 'work',
			anchorId: workId,
			origin: 'user',
		}).promise
		return opened.session
	}, [workId])

	// Open producer session and load detail when drawer opens
	useEffect(() => {
		if (!open || !workId) {
			return
		}
		const reqId = ++openReqRef.current
		setLoading(true)
		setErrorText('')
		setStreamState(EMPTY_STREAM)

		void refreshOverview()
		void refreshBibleAssets()

		void ensureProducerSession()
			.then((openedSession) => {
				if (reqId !== openReqRef.current) return
				setSession(openedSession)
				return loadSessionDetail(openedSession.sessionId)
			})
			.catch((cause) => {
				if (reqId !== openReqRef.current) return
				setLoading(false)
				setErrorText(humanizeCrewActionError(cause))
			})
	}, [
		open,
		workId,
		ensureProducerSession,
		loadSessionDetail,
		refreshOverview,
		refreshBibleAssets,
	])

	// Subscribe to stream events for the active producer session while open
	useEffect(() => {
		if (!open || !workId || !activeSessionId) return
		const sub = window.novelive.call('session.subscribe', {
			workId,
			sessionId: activeSessionId,
		})
		void sub.promise.catch(() => {})

		return () => {
			sub.cancel()
			void window.novelive
				.call('session.unsubscribe', {
					workId,
					sessionId: activeSessionId,
				})
				.promise.catch(() => {})
		}
	}, [open, workId, activeSessionId])

	// Listen for real-time work events while drawer is open
	useEffect(() => {
		if (!open || !workId) return
		return window.novelive.on('event', (envelope) => {
			const evt = envelope.event
			if (evt.type === 'crew.summary') {
				if (evt.payload.workId !== workId) return
				setOverview((prev) =>
					prev
						? {
								...prev,
								roles: evt.payload.roles,
								updatedAt: evt.payload.updatedAt,
							}
						: prev,
				)
				const currentSession = sessionRef.current
				const producerRole = evt.payload.roles.find(
					(r) => r.role === 'producer',
				)
				if (
					currentSession &&
					producerRole &&
					(producerRole.pendingConfirmCount !==
						currentSession.pendingConfirmCount ||
						(producerRole.activeSessionId === currentSession.sessionId &&
							producerRole.status !== currentSession.status))
				) {
					void loadSessionDetail(currentSession.sessionId)
				}
				return
			}

			if (evt.type === 'session.delta') {
				if (evt.payload.workId !== workId) return
				if (evt.payload.sessionId !== activeSessionId) return

				const { textDelta, thinkingDurationMs, cards, status, done, entrySeq } =
					evt.payload
				if (textDelta || thinkingDurationMs || (cards && cards.length > 0)) {
					setStreamState((prev) => ({
						text: textDelta ? `${prev.text}${textDelta}` : prev.text,
						thinkingDurationMs: thinkingDurationMs ?? prev.thinkingDurationMs,
						cards: cards?.length ? [...prev.cards, ...cards] : prev.cards,
					}))
				}
				if (status) {
					setSession((prev) => (prev ? { ...prev, status } : prev))
				}
				if (done) {
					void loadSessionDetail(evt.payload.sessionId, { clearStream: true })
					void refreshOverview()
				} else if (
					entrySeq !== undefined &&
					!textDelta &&
					!thinkingDurationMs
				) {
					void loadSessionDetail(evt.payload.sessionId)
				}
				return
			}

			if (evt.type === 'crew.alert') {
				if (evt.payload.workId !== workId) return
				if (activeSessionId) {
					void loadSessionDetail(activeSessionId)
				}
				void refreshOverview()
				return
			}

			if (evt.type === 'asset.changed') {
				if (evt.payload.workId !== workId) return
				void refreshBibleAssets()
			}
		})
	}, [
		open,
		workId,
		activeSessionId,
		loadSessionDetail,
		refreshOverview,
		refreshBibleAssets,
	])

	// Keep drawer scroll pinned to latest timeline message/stream
	const streamLen = streamState.text.length + streamState.cards.length
	const lastSeq = entries.at(-1)?.seq ?? 0
	useEffect(() => {
		if (!open) return
		if (lastSeq > 0 || streamLen > 0) {
			bottomSentinelRef.current?.scrollIntoView({ block: 'end' })
		}
	}, [open, lastSeq, streamLen])

	const focusCandidates = useMemo<FocusCandidate[]>(() => {
		const base = buildFocusCandidates(overview, bibleAssets)
		if (!extraFocusCandidates || extraFocusCandidates.length === 0) {
			return base
		}
		const extra: FocusCandidate[] = extraFocusCandidates.map((item, idx) => ({
			key: `extra:${item.focus.kind}:${item.focus.id}:${idx}`,
			focus: item.focus,
			category: item.category,
			label: item.label,
			...(item.searchText ? { subtitle: item.searchText } : {}),
		}))
		return [...extra, ...base]
	}, [extraFocusCandidates, overview, bibleAssets])

	const handleSend = useCallback(
		async (payload: {
			text: string
			focus: MessageFocusDto | null
			attachmentPaths: string[]
			mode: 'auto' | 'steer' | 'follow_up'
			abortFirst?: boolean
		}) => {
			if (!workId) return
			let targetSession = sessionRef.current
			if (!targetSession) {
				targetSession = await ensureProducerSession()
				setSession(targetSession)
			}
			const targetSessionId = targetSession.sessionId
			if (payload.abortFirst) {
				await window.novelive.call('session.abort', {
					workId,
					sessionId: targetSessionId,
				}).promise
			}
			const sent = await window.novelive.call('session.send', {
				workId,
				sessionId: targetSessionId,
				text: payload.text,
				focus: payload.focus,
				attachmentPaths:
					payload.attachmentPaths.length > 0
						? payload.attachmentPaths
						: undefined,
				mode: payload.mode,
			}).promise
			sentEntryIdsRef.current.add(sent.entry.entryId)
			setEntries((prev) =>
				prev.some((e) => e.entryId === sent.entry.entryId)
					? prev
					: [...prev, sent.entry],
			)
		},
		[workId, ensureProducerSession],
	)

	const handleQuickPrompt = useCallback(
		async (qp: ProducerQuickPrompt) => {
			if (quickSending || !workId) return
			setQuickSending(true)
			setErrorText('')
			try {
				await handleSend({
					text: qp.prompt,
					focus: qp.focus ?? focus,
					attachmentPaths: [],
					mode: 'auto',
				})
			} catch (cause) {
				const msg = humanizeCrewActionError(cause)
				setErrorText(msg)
				toast(msg, CircleAlert)
			} finally {
				setQuickSending(false)
			}
		},
		[quickSending, workId, handleSend, focus, toast],
	)

	const handleResolveProposal = useCallback(
		async (proposalId: string, decision: 'approve' | 'reject') => {
			if (!workId) return
			try {
				await window.novelive.call('session.proposal.resolve', {
					workId,
					proposalId,
					decision,
				}).promise
				toast(
					decision === 'approve' ? t('已确认执行') : t('已拒绝该提案'),
					CheckCircle2,
				)
				if (activeSessionId) {
					await loadSessionDetail(activeSessionId)
				}
				await refreshOverview()
			} catch (cause) {
				toast(humanizeCrewActionError(cause), CircleAlert)
			}
		},
		[workId, activeSessionId, loadSessionDetail, refreshOverview, toast],
	)

	const handleUndoProposal = useCallback(
		async (proposalId: string) => {
			if (!workId) return
			try {
				const res = await window.novelive.call('session.proposal.undo', {
					workId,
					proposalId,
				}).promise
				toast(res.summary || t('已撤销操作'), CheckCircle2)
				if (activeSessionId) {
					await loadSessionDetail(activeSessionId)
				}
				await refreshOverview()
			} catch (cause) {
				toast(humanizeCrewActionError(cause), CircleAlert)
			}
		},
		[workId, activeSessionId, loadSessionDetail, refreshOverview, toast],
	)

	const handleRetrySession = useCallback(async () => {
		if (!workId || !activeSessionId) return
		try {
			await window.novelive.call('session.retry', {
				workId,
				sessionId: activeSessionId,
			}).promise
			toast(t('已恢复并重试当前会话'), PlayCircle)
			await loadSessionDetail(activeSessionId)
			await refreshOverview()
		} catch (cause) {
			toast(humanizeCrewActionError(cause), CircleAlert)
		}
	}, [workId, activeSessionId, loadSessionDetail, refreshOverview, toast])

	const handleAbort = useCallback(async () => {
		if (!workId || !activeSessionId || aborting) return
		setAborting(true)
		try {
			await window.novelive.call('session.abort', {
				workId,
				sessionId: activeSessionId,
			}).promise
			toast(t('已停止当前对话轮次'), Square)
			await loadSessionDetail(activeSessionId)
			await refreshOverview()
		} catch (cause) {
			toast(humanizeCrewActionError(cause), CircleAlert)
		} finally {
			setAborting(false)
		}
	}, [
		workId,
		activeSessionId,
		aborting,
		loadSessionDetail,
		refreshOverview,
		toast,
	])

	const handleNavigateSession = useCallback(
		(payload?: Record<string, string>) => {
			if (!workId || !payload) return
			const targetRole = isCrewRole(payload.role) ? payload.role : 'producer'
			onClose()
			navigate(
				crewRoute(workId, {
					role: targetRole,
					...(payload.sessionId ? { session: payload.sessionId } : {}),
				}),
			)
		},
		[workId, onClose, navigate],
	)

	const handleDesensitizeConfirm = useCallback(
		async (payload?: Record<string, string>) => {
			if (payload?.proposalId) {
				await handleResolveProposal(payload.proposalId, 'approve')
				return
			}
			await handleSend({
				text: t('同意采用降敏后的描述方案，请继续处理。'),
				focus,
				attachmentPaths: [],
				mode: 'auto',
			})
		},
		[handleResolveProposal, handleSend, focus],
	)

	const handleOpenCanvas = useCallback(
		(kind: CanvasKindDto) => {
			if (!workId) return
			onClose()
			const base = crewRoute(workId, { role: 'producer' })
			navigate(`${base}&canvas=${encodeURIComponent(kind)}`)
		},
		[workId, onClose, navigate],
	)

	const handleAdoptCandidate = useCallback(
		async (assetId: string, versionId: string) => {
			if (!workId) return
			try {
				await window.novelive.call('bibleAssets.adoptCandidate', {
					workId,
					assetId,
					versionId,
				}).promise
				toast(t('已定稿采用该候选图'), CheckCircle2)
				await refreshBibleAssets()
				if (activeSessionId) {
					await loadSessionDetail(activeSessionId)
				}
			} catch (cause) {
				toast(humanizeCrewActionError(cause), CircleAlert)
			}
		},
		[workId, toast, refreshBibleAssets, activeSessionId, loadSessionDetail],
	)

	const handleQuickReply = useCallback(
		async (text: string) => {
			try {
				await handleSend({
					text,
					focus,
					attachmentPaths: [],
					mode: 'auto',
				})
			} catch (cause) {
				toast(humanizeCrewActionError(cause), CircleAlert)
			}
		},
		[handleSend, focus, toast],
	)

	const handleOpenWorkspace = useCallback(() => {
		if (!workId) return
		onClose()
		if (onOpenFullCrew) {
			onOpenFullCrew(activeSessionId ?? undefined, focus)
			return
		}
		navigate(crewRoute(workId, { role: 'producer' }))
	}, [workId, onClose, onOpenFullCrew, activeSessionId, focus, navigate])

	const headerExtra = (
		<>
			{session?.status === 'running' && (
				<Button
					size="sm"
					variant="ghost"
					icon={Square}
					loading={aborting}
					onClick={() => void handleAbort()}
					data-testid="producer-drawer-abort"
				>
					{t('停止')}
				</Button>
			)}
			<Button
				size="sm"
				variant="ghost"
				icon={ExternalLink}
				onClick={handleOpenWorkspace}
				data-testid="producer-drawer-open-workspace"
			>
				{t('完整工作区')}
			</Button>
		</>
	)

	const footer = (
		<div className={styles.footerStack}>
			{quickPrompts && quickPrompts.length > 0 && (
				<div
					className={styles.quickPromptsRow}
					data-testid="producer-drawer-quick-prompts"
				>
					{quickPrompts.map((qp) => (
						<Button
							key={qp.id}
							size="sm"
							variant="secondary"
							disabled={quickSending}
							onClick={() => void handleQuickPrompt(qp)}
							data-testid={`producer-quick-prompt-${qp.id}`}
						>
							{qp.label}
						</Button>
					))}
				</div>
			)}
			<div className={styles.composerSlot}>
				<CrewComposer
					workId={workId}
					role={PRODUCER_ROLE}
					sessionId={activeSessionId}
					sessionStatus={session?.status ?? null}
					focus={focus}
					onFocusChange={setFocus}
					focusCandidates={focusCandidates}
					onSend={handleSend}
				/>
			</div>
		</div>
	)

	return (
		<Drawer
			open={open}
			onClose={onClose}
			title={t('制片')}
			subtitle={contextSummary}
			width="var(--producer-drawer-width)"
			mode={mode}
			headerExtra={headerExtra}
			footer={footer}
			testId={testId}
		>
			<div className={styles.drawerBody}>
				{errorText && (
					<div className={styles.errorWrap}>
						<ErrorNotice
							message={errorText}
							onDismiss={() => setErrorText('')}
							onRetry={() => {
								if (activeSessionId) {
									void loadSessionDetail(activeSessionId)
								}
							}}
						/>
					</div>
				)}
				<div className={styles.timelineWrap}>
					<SessionTimeline
						workId={workId}
						role={PRODUCER_ROLE}
						session={session}
						entries={entries}
						proposals={proposals}
						bibleAssets={bibleAssets}
						streamState={streamState}
						loading={loading}
						onResolveProposal={handleResolveProposal}
						onUndoProposal={handleUndoProposal}
						onRetrySession={handleRetrySession}
						onOpenMemberDrawer={handleOpenWorkspace}
						onOpenSettings={() => {
							onClose()
							navigate('/settings/models')
						}}
						onNavigateSession={handleNavigateSession}
						onDesensitizeConfirm={handleDesensitizeConfirm}
						onOpenCanvas={handleOpenCanvas}
						onAdoptCandidate={handleAdoptCandidate}
						onQuickReply={handleQuickReply}
					/>
					<div ref={bottomSentinelRef} className={styles.bottomSentinel} />
				</div>
			</div>
		</Drawer>
	)
}
