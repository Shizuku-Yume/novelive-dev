import {
	type AnchorKindDto,
	anchorKinds,
	type BibleAssetsListOutput,
	type CanvasKindDto,
	type CrewOverviewDto,
	type CrewProposalDto,
	type CrewRoleDto,
	type MessageFocusDto,
	type MessageFocusKindDto,
	messageFocusKinds,
	type SessionEntryDto,
	type SessionSummaryDto,
} from '@novelive/creator/contract'
import {
	CheckCircle2,
	CircleAlert,
	PauseCircle,
	PlayCircle,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
	useNavigate,
	useOutletContext,
	useParams,
	useSearchParams,
} from 'react-router-dom'
import { CREW_ROLE_IDS, ErrorNotice, useToast } from '../../components'
import type { ShellOutletContext } from '../../hooks/shell-context'
import { scoped } from '../../i18n'
import { CrewComposer } from './CrewComposer'
import styles from './CrewPage.module.css'
import { CrewTopBar } from './CrewTopBar'
import { CrewCanvasDrawer } from './canvases/CrewCanvasDrawer'
import {
	buildFocusCandidates,
	formatAnchorLabel,
	getDefaultAnchorForRole,
	humanizeCrewActionError,
	isCanvasKind,
	resolveVolumeLabelForWork,
} from './crew-helpers'
import { MemberDrawer } from './drawers/MemberDrawer'
import { WorkSettingsDrawer } from './drawers/WorkSettingsDrawer'
import { SessionChainBar } from './SessionChainBar'
import { SessionRail } from './SessionRail'
import { SessionTimeline, type StreamState } from './SessionTimeline'

const t = scoped('crew')

type CrewOutletContext = Partial<ShellOutletContext> & {
	openWorkSettings?: (workId?: string) => void
}

function isCrewRole(value: string | null): value is CrewRoleDto {
	return value !== null && (CREW_ROLE_IDS as readonly string[]).includes(value)
}

function isAnchorKind(value: string): value is AnchorKindDto {
	return (anchorKinds as readonly string[]).includes(value)
}

function parseAnchorParam(
	raw: string | null,
): { anchorKind: AnchorKindDto; anchorId: string } | null {
	if (!raw) return null
	const colonIdx = raw.indexOf(':')
	if (colonIdx <= 0) return null
	const maybeKind = raw.slice(0, colonIdx)
	const anchorId = raw.slice(colonIdx + 1)
	if (!anchorId || !isAnchorKind(maybeKind)) return null
	return { anchorKind: maybeKind, anchorId }
}

function isMessageFocusKind(value: string): value is MessageFocusKindDto {
	return (messageFocusKinds as readonly string[]).includes(value)
}

function parseFocusFromParams(
	searchParams: URLSearchParams,
): MessageFocusDto | null {
	const rawFocus = searchParams.get('focus')
	if (!rawFocus) return null
	const rawLabel = searchParams.get('focusLabel') ?? undefined
	const colonIndex = rawFocus.indexOf(':')
	if (colonIndex > 0) {
		const maybeKind = rawFocus.slice(0, colonIndex)
		const id = rawFocus.slice(colonIndex + 1)
		if (id && isMessageFocusKind(maybeKind)) {
			return {
				kind: maybeKind,
				id,
				...(rawLabel ? { label: rawLabel } : {}),
			}
		}
	}
	return {
		kind: 'custom',
		id: rawFocus,
		...(rawLabel ? { label: rawLabel } : {}),
	}
}

const EMPTY_STREAM: StreamState = {
	text: '',
	thinkingDurationMs: 0,
	cards: [],
}

export function CrewPage() {
	const params = useParams<{ id?: string; workId?: string }>()
	const workId = params.workId ?? params.id ?? ''
	const [searchParams, setSearchParams] = useSearchParams()
	const navigate = useNavigate()
	const toast = useToast()
	const outlet = useOutletContext<CrewOutletContext | undefined>()

	const roleParam = searchParams.get('role')
	const activeRole: CrewRoleDto = isCrewRole(roleParam) ? roleParam : 'producer'
	const requestedSessionId = searchParams.get('session')
	const requestedAnchor = searchParams.get('anchor')

	const [overview, setOverview] = useState<CrewOverviewDto | null>(null)
	const [sessionsState, setSessionsState] = useState<{
		workId: string
		role: CrewRoleDto
		items: SessionSummaryDto[]
	}>({
		workId: '',
		role: 'producer',
		items: [],
	})
	const sessions = useMemo(
		() =>
			sessionsState.workId === workId && sessionsState.role === activeRole
				? sessionsState.items
				: [],
		[sessionsState, workId, activeRole],
	)
	const [sessionsLoading, setSessionsLoading] = useState(false)
	const overviewReqRef = useRef(0)
	const sessionsReqRef = useRef(0)
	const detailReqRef = useRef(0)
	const bibleAssetsReqRef = useRef(0)
	const skipNextDetailReloadRef = useRef<string | null>(null)
	const sentEntryIdsRef = useRef<Set<string>>(new Set())
	const autoOpenedAnchorKeyRef = useRef<string | null>(null)
	const [activeSession, setActiveSession] = useState<SessionSummaryDto | null>(
		null,
	)
	const [entries, setEntries] = useState<SessionEntryDto[]>([])
	const [proposals, setProposals] = useState<CrewProposalDto[]>([])
	const [timelineLoading, setTimelineLoading] = useState(false)
	const [bibleAssets, setBibleAssets] = useState<BibleAssetsListOutput | null>(
		null,
	)
	const [streamState, setStreamState] = useState<StreamState>(EMPTY_STREAM)
	const [pageError, setPageError] = useState<string>('')
	const [controlBusy, setControlBusy] = useState(false)

	const [railOpen, setRailOpen] = useState(false)
	const [memberDrawerOpen, setMemberDrawerOpen] = useState(false)
	const [activeCanvas, setActiveCanvas] = useState<CanvasKindDto | null>(() => {
		const raw = searchParams.get('canvas')
		return isCanvasKind(raw) ? raw : null
	})
	const [fallbackSettingsOpen, setFallbackSettingsOpen] = useState(false)
	const [focus, setFocus] = useState<MessageFocusDto | null>(() =>
		parseFocusFromParams(searchParams),
	)

	// Sync ?canvas= query param if changed externally (deep links)
	const canvasQueryParam = searchParams.get('canvas')
	const lastCanvasParamRef = useRef(canvasQueryParam)
	useEffect(() => {
		if (canvasQueryParam !== lastCanvasParamRef.current) {
			lastCanvasParamRef.current = canvasQueryParam
			if (isCanvasKind(canvasQueryParam)) {
				setActiveCanvas(canvasQueryParam)
				setMemberDrawerOpen(false)
			} else if (canvasQueryParam === null) {
				setActiveCanvas(null)
			}
		}
	}, [canvasQueryParam])

	// Sync focus if URL query param changes externally (deep links)
	const focusQueryKey = `${searchParams.get('focus') ?? ''}|${searchParams.get('focusLabel') ?? ''}`
	const lastFocusQueryKey = useRef(focusQueryKey)
	useEffect(() => {
		if (focusQueryKey !== lastFocusQueryKey.current) {
			lastFocusQueryKey.current = focusQueryKey
			const parsed = parseFocusFromParams(searchParams)
			if (parsed) setFocus(parsed)
		}
	}, [focusQueryKey, searchParams])

	const updateSearch = useCallback(
		(mutator: (next: URLSearchParams) => void, replace = false) => {
			setSearchParams(
				(prev) => {
					const next = new URLSearchParams(prev)
					mutator(next)
					return next
				},
				{ replace },
			)
		},
		[setSearchParams],
	)
	const refreshOverview = useCallback(async () => {
		const reqId = ++overviewReqRef.current
		if (!workId) return
		try {
			const data = await window.novelive.call('crew.overview', { workId })
				.promise
			if (reqId !== overviewReqRef.current) return
			setOverview(data)
			setPageError('')
		} catch (cause) {
			if (reqId !== overviewReqRef.current) return
			setPageError(humanizeCrewActionError(cause))
		}
	}, [workId])

	const refreshSessions = useCallback(async () => {
		const reqId = ++sessionsReqRef.current
		if (!workId) {
			setSessionsState({ workId: '', role: activeRole, items: [] })
			setSessionsLoading(false)
			return
		}
		setSessionsLoading(true)
		try {
			const data = await window.novelive.call('session.list', {
				workId,
				role: activeRole,
			}).promise
			if (reqId !== sessionsReqRef.current) return
			setSessionsState({ workId, role: activeRole, items: data.sessions })
		} catch (cause) {
			if (reqId !== sessionsReqRef.current) return
			setPageError(humanizeCrewActionError(cause))
		} finally {
			if (reqId === sessionsReqRef.current) {
				setSessionsLoading(false)
			}
		}
	}, [workId, activeRole])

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
			// Best-effort for @ focus picker and asset thumbnails
		}
	}, [workId])

	useEffect(() => {
		void refreshOverview()
		void refreshBibleAssets()
	}, [refreshOverview, refreshBibleAssets])

	useEffect(() => {
		void refreshSessions()
	}, [refreshSessions])

	const parsedAnchor = useMemo(
		() => parseAnchorParam(requestedAnchor),
		[requestedAnchor],
	)
	const sessionsReady =
		Boolean(workId) &&
		!sessionsLoading &&
		sessionsState.workId === workId &&
		sessionsState.role === activeRole

	// Determine resolved active sessionId for current role
	const resolvedSessionId = useMemo(() => {
		if (
			requestedSessionId &&
			sessions.some((s) => s.sessionId === requestedSessionId)
		) {
			return requestedSessionId
		}
		if (requestedAnchor) {
			const matched = parsedAnchor
				? sessions.find(
						(s) =>
							s.anchorKind === parsedAnchor.anchorKind &&
							s.anchorId === parsedAnchor.anchorId,
					)
				: sessions.find((s) => s.anchorId === requestedAnchor)
			if (matched) return matched.sessionId
			return null
		}
		const roleSummary = overview?.roles.find((r) => r.role === activeRole)
		if (
			roleSummary?.activeSessionId &&
			sessions.some((s) => s.sessionId === roleSummary.activeSessionId)
		) {
			return roleSummary.activeSessionId
		}
		return sessions[0]?.sessionId ?? null
	}, [
		requestedSessionId,
		requestedAnchor,
		parsedAnchor,
		sessions,
		overview,
		activeRole,
	])

	// Auto-open anchored session when ?anchor=<kind>:<id> has no existing session yet
	useEffect(() => {
		if (!parsedAnchor) {
			autoOpenedAnchorKeyRef.current = null
			return
		}
		if (!workId || !sessionsReady || resolvedSessionId) return
		const autoOpenKey = `${workId}|${activeRole}|${parsedAnchor.anchorKind}|${parsedAnchor.anchorId}`
		if (autoOpenedAnchorKeyRef.current === autoOpenKey) return
		autoOpenedAnchorKeyRef.current = autoOpenKey

		let cancelled = false
		let completed = false
		const title = overview?.chapters?.length
			? formatAnchorLabel(
					{
						anchorKind: parsedAnchor.anchorKind,
						anchorId: parsedAnchor.anchorId,
						title: '',
					},
					overview.chapters,
					bibleAssets,
				)
			: undefined

		void window.novelive
			.call('session.open', {
				workId,
				role: activeRole,
				anchorKind: parsedAnchor.anchorKind,
				anchorId: parsedAnchor.anchorId,
				...(title ? { title } : {}),
				origin: 'user',
			})
			.promise.then((opened) => {
				completed = true
				if (cancelled) return
				setSessionsState((prev) =>
					prev.workId === workId && prev.role === activeRole
						? {
								workId,
								role: activeRole,
								items: prev.items.some(
									(s) => s.sessionId === opened.session.sessionId,
								)
									? prev.items
									: [opened.session, ...prev.items],
							}
						: {
								workId,
								role: activeRole,
								items: [opened.session],
							},
				)
			})
			.catch(() => {
				completed = true
			})

		return () => {
			cancelled = true
			if (!completed && autoOpenedAnchorKeyRef.current === autoOpenKey) {
				autoOpenedAnchorKeyRef.current = null
			}
		}
	}, [
		workId,
		activeRole,
		parsedAnchor,
		sessionsReady,
		resolvedSessionId,
		overview?.chapters,
		bibleAssets,
	])

	const loadSessionDetail = useCallback(
		async (sessionId: string, options?: { clearStream?: boolean }) => {
			const reqId = ++detailReqRef.current
			if (!workId) {
				setTimelineLoading(false)
				return
			}
			setTimelineLoading(true)
			try {
				const detail = await window.novelive.call('session.get', {
					workId,
					sessionId,
				}).promise
				if (reqId !== detailReqRef.current) return
				setActiveSession(detail.session)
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
			} catch (cause) {
				if (reqId !== detailReqRef.current) return
				setPageError(humanizeCrewActionError(cause))
			} finally {
				if (reqId === detailReqRef.current) {
					setTimelineLoading(false)
				}
			}
		},
		[workId],
	)

	// Load & subscribe to active session
	useEffect(() => {
		if (!workId || !resolvedSessionId) {
			detailReqRef.current += 1
			setActiveSession(null)
			setEntries([])
			setProposals([])
			setTimelineLoading(false)
			setStreamState(EMPTY_STREAM)
			return
		}

		if (skipNextDetailReloadRef.current === resolvedSessionId) {
			skipNextDetailReloadRef.current = null
		} else {
			setStreamState(EMPTY_STREAM)
			void loadSessionDetail(resolvedSessionId)
		}
		const sub = window.novelive.call('session.subscribe', {
			workId,
			sessionId: resolvedSessionId,
		})
		void sub.promise.catch(() => {})

		return () => {
			sub.cancel()
			void window.novelive
				.call('session.unsubscribe', {
					workId,
					sessionId: resolvedSessionId,
				})
				.promise.catch(() => {})
		}
	}, [workId, resolvedSessionId, loadSessionDetail])

	// Subscribe to real-time IPC events
	useEffect(() => {
		if (!workId) return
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
				return
			}

			if (evt.type === 'session.delta') {
				if (evt.payload.workId !== workId) return
				if (evt.payload.sessionId !== resolvedSessionId) return

				const { textDelta, thinkingDurationMs, cards, status, done } =
					evt.payload
				if (textDelta || thinkingDurationMs || (cards && cards.length > 0)) {
					setStreamState((prev) => ({
						text: textDelta ? `${prev.text}${textDelta}` : prev.text,
						thinkingDurationMs: thinkingDurationMs ?? prev.thinkingDurationMs,
						cards: cards?.length ? [...prev.cards, ...cards] : prev.cards,
					}))
				}
				if (status) {
					setActiveSession((prev) => (prev ? { ...prev, status } : prev))
				}
				if (done) {
					void loadSessionDetail(evt.payload.sessionId, { clearStream: true })
					void refreshSessions()
					void refreshOverview()
				}
				return
			}

			if (evt.type === 'asset.changed') {
				if (evt.payload.workId !== workId) return
				void refreshBibleAssets()
				return
			}

			if (evt.type === 'crew.alert') {
				if (evt.payload.workId !== workId) return
				void refreshOverview()
				void refreshSessions()
			}
		})
	}, [
		workId,
		resolvedSessionId,
		loadSessionDetail,
		refreshSessions,
		refreshOverview,
		refreshBibleAssets,
	])

	const libraryWork = useMemo(
		() => outlet?.library?.works.find((w) => w.workId === workId),
		[outlet?.library?.works, workId],
	)

	const volumeLabel = useMemo(
		() =>
			resolveVolumeLabelForWork(
				libraryWork?.project?.volumeIndex,
				libraryWork?.project?.volumeTitle,
			),
		[libraryWork?.project?.volumeIndex, libraryWork?.project?.volumeTitle],
	)

	const focusCandidates = useMemo(
		() => buildFocusCandidates(overview, bibleAssets),
		[overview, bibleAssets],
	)

	const publishedChapters = useMemo(
		() => overview?.chapters.filter((c) => c.published).length ?? 0,
		[overview?.chapters],
	)

	const totalChapters = overview?.chapters.length ?? 0

	const pendingConfirmCount = useMemo(() => {
		const rolePending =
			overview?.roles.reduce((sum, r) => sum + r.pendingConfirmCount, 0) ?? 0
		return Math.max(rolePending, overview?.pendingProposals.length ?? 0)
	}, [overview?.roles, overview?.pendingProposals.length])

	const activeRunningCount = useMemo(
		() =>
			overview?.roles.reduce((sum, r) => sum + r.activeCount, 0) ??
			overview?.activeSessionsCount ??
			0,
		[overview?.roles, overview?.activeSessionsCount],
	)

	const handleSelectSession = useCallback(
		(sessionId: string) => {
			updateSearch((next) => {
				next.set('session', sessionId)
				next.delete('anchor')
			})
		},
		[updateSearch],
	)

	const handleBackToProducer = useCallback(() => {
		updateSearch((next) => {
			next.set('role', 'producer')
			next.delete('session')
			next.delete('anchor')
		})
	}, [updateSearch])

	const handleJumpToSession = useCallback(
		async (jump: {
			role: CrewRoleDto
			sessionId?: string
			anchorKind: AnchorKindDto
			anchorId: string
			title: string
		}) => {
			if (!workId) return
			let targetSessionId = jump.sessionId
			if (!targetSessionId) {
				try {
					const opened = await window.novelive.call('session.open', {
						workId,
						role: jump.role,
						anchorKind: jump.anchorKind,
						anchorId: jump.anchorId,
						title: jump.title,
						origin: 'user',
					}).promise
					targetSessionId = opened.session.sessionId
				} catch (cause) {
					toast(humanizeCrewActionError(cause), CircleAlert)
					return
				}
			}
			updateSearch((next) => {
				next.set('role', jump.role)
				if (targetSessionId) next.set('session', targetSessionId)
				next.delete('anchor')
			})
		},
		[workId, toast, updateSearch],
	)

	const handleCreateTopic = useCallback(
		async (scopeTag: string, scopeLabel: string, title: string) => {
			if (!workId) return
			try {
				const opened = await window.novelive.call('session.open', {
					workId,
					role: activeRole,
					anchorKind: 'rule_topic',
					anchorId: `${scopeTag}:${Date.now()}`,
					title: `[${scopeLabel}] ${title}`,
					origin: 'user',
				}).promise
				await refreshSessions()
				updateSearch((next) => {
					next.set('session', opened.session.sessionId)
					next.delete('anchor')
				})
				toast(t('已发起专项讨论'), CheckCircle2)
			} catch (cause) {
				toast(humanizeCrewActionError(cause), CircleAlert)
			}
		},
		[workId, activeRole, refreshSessions, updateSearch, toast],
	)

	const handleSend = useCallback(
		async (payload: {
			text: string
			focus: MessageFocusDto | null
			attachmentPaths: string[]
			mode: 'auto' | 'steer' | 'follow_up'
			abortFirst?: boolean
		}) => {
			if (!workId) return
			const isNewSession = !resolvedSessionId
			let openedSession: SessionSummaryDto | null = null
			let targetSessionId = resolvedSessionId
			if (!targetSessionId) {
				const targetAnchor = parsedAnchor
					? {
							anchorKind: parsedAnchor.anchorKind,
							anchorId: parsedAnchor.anchorId,
							title: overview?.chapters?.length
								? formatAnchorLabel(
										{
											anchorKind: parsedAnchor.anchorKind,
											anchorId: parsedAnchor.anchorId,
											title: '',
										},
										overview.chapters,
										bibleAssets,
									)
								: undefined,
						}
					: getDefaultAnchorForRole(activeRole, workId, overview)
				const opened = await window.novelive.call('session.open', {
					workId,
					role: activeRole,
					anchorKind: targetAnchor.anchorKind,
					anchorId: targetAnchor.anchorId,
					...(targetAnchor.title ? { title: targetAnchor.title } : {}),
					origin: 'user',
				}).promise
				openedSession = opened.session
				targetSessionId = opened.session.sessionId
			}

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
			if (isNewSession && openedSession) {
				const created = openedSession
				skipNextDetailReloadRef.current = created.sessionId
				setActiveSession(created)
				setEntries((prev) =>
					prev.some((e) => e.entryId === sent.entry.entryId)
						? prev
						: [...prev, sent.entry],
				)
				setProposals([])
				setSessionsState((prev) =>
					prev.workId === workId && prev.role === activeRole
						? {
								workId,
								role: activeRole,
								items: prev.items.some((s) => s.sessionId === created.sessionId)
									? prev.items
									: [created, ...prev.items],
							}
						: {
								workId,
								role: activeRole,
								items: [created],
							},
				)
				updateSearch((next) => {
					next.set('session', created.sessionId)
				}, true)
			} else {
				setEntries((prev) =>
					prev.some((e) => e.entryId === sent.entry.entryId)
						? prev
						: [...prev, sent.entry],
				)
			}
			void refreshSessions()
		},
		[
			workId,
			resolvedSessionId,
			parsedAnchor,
			activeRole,
			overview,
			bibleAssets,
			updateSearch,
			refreshSessions,
		],
	)

	const handleStartWork = useCallback(async () => {
		if (!workId) return
		setControlBusy(true)
		try {
			await window.novelive.call('crew.start', { workId, autoStart: true })
				.promise
			toast(t('已开始制作'), PlayCircle)
			await refreshOverview()
			await refreshSessions()
		} catch (cause) {
			toast(humanizeCrewActionError(cause), CircleAlert)
		} finally {
			setControlBusy(false)
		}
	}, [workId, toast, refreshOverview, refreshSessions])

	const handleStopWork = useCallback(async () => {
		if (!workId) return
		setControlBusy(true)
		try {
			await window.novelive.call('crew.stop', { workId }).promise
			toast(t('已停止制作'), PauseCircle)
			await refreshOverview()
			await refreshSessions()
		} catch (cause) {
			toast(humanizeCrewActionError(cause), CircleAlert)
		} finally {
			setControlBusy(false)
		}
	}, [workId, toast, refreshOverview, refreshSessions])

	const handleResumeWork = useCallback(async () => {
		if (!workId) return
		setControlBusy(true)
		try {
			await window.novelive.call('crew.resume', { workId }).promise
			toast(t('已继续制作'), PlayCircle)
			await refreshOverview()
			await refreshSessions()
		} catch (cause) {
			toast(humanizeCrewActionError(cause), CircleAlert)
		} finally {
			setControlBusy(false)
		}
	}, [workId, toast, refreshOverview, refreshSessions])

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
				if (resolvedSessionId) await loadSessionDetail(resolvedSessionId)
				await refreshOverview()
			} catch (cause) {
				toast(humanizeCrewActionError(cause), CircleAlert)
			}
		},
		[workId, resolvedSessionId, loadSessionDetail, refreshOverview, toast],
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
				if (resolvedSessionId) await loadSessionDetail(resolvedSessionId)
				await refreshOverview()
			} catch (cause) {
				toast(humanizeCrewActionError(cause), CircleAlert)
			}
		},
		[workId, resolvedSessionId, loadSessionDetail, refreshOverview, toast],
	)

	const handleRetrySession = useCallback(async () => {
		if (!workId || !resolvedSessionId) return
		try {
			await window.novelive.call('session.retry', {
				workId,
				sessionId: resolvedSessionId,
			}).promise
			toast(t('已恢复并重试当前会话'), PlayCircle)
			await loadSessionDetail(resolvedSessionId)
			await refreshSessions()
			await refreshOverview()
		} catch (cause) {
			toast(humanizeCrewActionError(cause), CircleAlert)
		}
	}, [
		workId,
		resolvedSessionId,
		loadSessionDetail,
		refreshSessions,
		refreshOverview,
		toast,
	])

	const handleNavigateFromCard = useCallback(
		(payload?: Record<string, string>) => {
			if (!payload) return
			const targetRole = isCrewRole(payload.role ?? null)
				? (payload.role as CrewRoleDto)
				: activeRole
			updateSearch((next) => {
				next.set('role', targetRole)
				if (payload.sessionId) next.set('session', payload.sessionId)
				else next.delete('session')
				if (payload.anchorId) next.set('anchor', payload.anchorId)
				else next.delete('anchor')
			})
		},
		[activeRole, updateSearch],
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

	const handleOpenWorkSettings = useCallback(() => {
		if (outlet?.openWorkSettings) {
			outlet.openWorkSettings(workId)
		} else {
			setFallbackSettingsOpen(true)
		}
	}, [outlet, workId])

	const handleOpenCanvas = useCallback(
		(kind: CanvasKindDto) => {
			setMemberDrawerOpen(false)
			setActiveCanvas(kind)
			lastCanvasParamRef.current = kind
			updateSearch((next) => {
				next.set('canvas', kind)
			}, true)
		},
		[updateSearch],
	)

	const handleCloseCanvas = useCallback(() => {
		setActiveCanvas(null)
		lastCanvasParamRef.current = null
		updateSearch((next) => {
			next.delete('canvas')
		}, true)
	}, [updateSearch])

	const handleToggleMemberDrawer = useCallback(() => {
		setMemberDrawerOpen((prev) => {
			const nextOpen = !prev
			if (nextOpen) {
				setActiveCanvas(null)
				lastCanvasParamRef.current = null
				updateSearch((next) => {
					next.delete('canvas')
				}, true)
			}
			return nextOpen
		})
	}, [updateSearch])

	const handleOpenMemberDrawer = useCallback(() => {
		setActiveCanvas(null)
		lastCanvasParamRef.current = null
		updateSearch((next) => {
			next.delete('canvas')
		}, true)
		setMemberDrawerOpen(true)
	}, [updateSearch])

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
				await refreshOverview()
				if (resolvedSessionId) {
					await loadSessionDetail(resolvedSessionId)
				}
			} catch (cause) {
				toast(humanizeCrewActionError(cause), CircleAlert)
			}
		},
		[
			workId,
			toast,
			refreshBibleAssets,
			refreshOverview,
			resolvedSessionId,
			loadSessionDetail,
		],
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

	const handleCanvasConfirmed = useCallback(async () => {
		await Promise.all([
			refreshOverview(),
			refreshBibleAssets(),
			refreshSessions(),
		])
		if (resolvedSessionId) {
			await loadSessionDetail(resolvedSessionId)
		}
	}, [
		refreshOverview,
		refreshBibleAssets,
		refreshSessions,
		resolvedSessionId,
		loadSessionDetail,
	])

	const sessionTitle = activeSession
		? formatAnchorLabel(activeSession, overview?.chapters, bibleAssets)
		: parsedAnchor
			? formatAnchorLabel(
					{
						anchorKind: parsedAnchor.anchorKind,
						anchorId: parsedAnchor.anchorId,
						title: '',
					},
					overview?.chapters,
					bibleAssets,
				)
			: getDefaultAnchorForRole(activeRole, workId, overview).title

	return (
		<div className={styles.page}>
			<CrewTopBar
				role={activeRole}
				sessionTitle={sessionTitle}
				railOpen={railOpen}
				onToggleRail={() => setRailOpen((v) => !v)}
				pendingConfirmCount={pendingConfirmCount}
				activeRunningCount={activeRunningCount}
				totalSessionsCount={sessions.length}
				onBackToProducer={handleBackToProducer}
				workStatus={overview?.status ?? 'idle'}
				publishedChapters={publishedChapters}
				totalChapters={totalChapters}
				activeSessionsCount={overview?.activeSessionsCount ?? 0}
				memberDrawerOpen={memberDrawerOpen}
				onToggleMemberDrawer={handleToggleMemberDrawer}
				onOpenWorkSettings={handleOpenWorkSettings}
				onStartWork={() => void handleStartWork()}
				onStopWork={() => void handleStopWork()}
				onResumeWork={() => void handleResumeWork()}
				controlBusy={controlBusy}
			/>

			{pageError && (
				<div className={styles.errorBannerWrap}>
					<ErrorNotice
						message={pageError}
						onDismiss={() => setPageError('')}
						onRetry={() => {
							void refreshOverview()
							void refreshSessions()
						}}
					/>
				</div>
			)}

			<div className={styles.workspace}>
				<SessionRail
					open={railOpen}
					role={activeRole}
					sessions={sessions}
					activeSessionId={resolvedSessionId}
					chapters={overview?.chapters}
					bibleAssets={bibleAssets}
					volumeLabel={volumeLabel}
					loading={sessionsLoading}
					onSelectSession={handleSelectSession}
					onCreateTopic={handleCreateTopic}
					onClose={() => setRailOpen(false)}
				/>

				<div className={styles.center}>
					<SessionChainBar
						workId={workId}
						role={activeRole}
						session={activeSession}
						chapters={overview?.chapters}
						bibleAssets={bibleAssets}
						activeCanvas={activeCanvas}
						onOpenCanvas={handleOpenCanvas}
						onJumpToSession={(jump) => void handleJumpToSession(jump)}
					/>

					<SessionTimeline
						workId={workId}
						role={activeRole}
						session={activeSession}
						entries={entries}
						proposals={proposals}
						bibleAssets={bibleAssets}
						streamState={streamState}
						loading={timelineLoading}
						onResolveProposal={handleResolveProposal}
						onUndoProposal={handleUndoProposal}
						onRetrySession={handleRetrySession}
						onOpenMemberDrawer={handleOpenMemberDrawer}
						onOpenSettings={() => navigate('/settings/models')}
						onNavigateSession={handleNavigateFromCard}
						onDesensitizeConfirm={handleDesensitizeConfirm}
						onOpenCanvas={handleOpenCanvas}
						onAdoptCandidate={handleAdoptCandidate}
						onQuickReply={handleQuickReply}
					/>

					<CrewComposer
						workId={workId}
						role={activeRole}
						sessionId={resolvedSessionId}
						sessionStatus={activeSession?.status ?? null}
						focus={focus}
						onFocusChange={setFocus}
						focusCandidates={focusCandidates}
						onSend={handleSend}
					/>
				</div>

				<CrewCanvasDrawer
					open={activeCanvas !== null}
					workId={workId}
					kind={activeCanvas}
					overview={overview}
					bibleAssets={bibleAssets}
					onClose={handleCloseCanvas}
					onConfirmed={handleCanvasConfirmed}
					onAssetsChanged={refreshBibleAssets}
					onJumpToSession={handleJumpToSession}
				/>

				<MemberDrawer
					open={memberDrawerOpen}
					workId={workId}
					role={activeRole}
					chapters={overview?.chapters}
					onClose={() => setMemberDrawerOpen(false)}
					onUpdated={() => void refreshOverview()}
				/>
			</div>
			{!outlet?.openWorkSettings && (
				<WorkSettingsDrawer
					open={fallbackSettingsOpen}
					workId={workId}
					workTitle={overview?.title ?? libraryWork?.title}
					projectRoot={libraryWork?.project?.directory}
					volumeId={overview?.volumeId ?? libraryWork?.project?.volumeId}
					volumeTitle={libraryWork?.project?.volumeTitle}
					seriesTitle={libraryWork?.project?.seriesTitle}
					onClose={() => setFallbackSettingsOpen(false)}
					onSaved={() => void refreshOverview()}
				/>
			)}
		</div>
	)
}
