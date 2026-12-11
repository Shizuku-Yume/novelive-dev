import type {
	MessageFocusDto,
	MessageFocusKindDto,
	SessionEntryDto,
	SessionSummaryDto,
	UiCardDto,
} from '@novelive/creator/contract'
import { ArrowUpRight, Send, Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Streamdown } from 'streamdown'
import {
	Button,
	CrewCard,
	type CrewCardKind,
	EmptyState,
	ErrorNotice,
	FocusChip,
	IconButton,
	LoadingState,
	RoleBadge,
	ScrollArea,
	Spinner,
	StatusTag,
	type StatusTagTone,
	Textarea,
	usePresence,
} from '../../components'
import { scoped } from '../../i18n'
import { sanitizeDossierText } from './dossier-utils'
import styles from './SideProducerDrawer.module.css'

const t = scoped('shared-dossier')

const PRODUCER_ROLE = 'producer' as const
export interface SideProducerDrawerProps {
	open: boolean
	workId: string
	initialFocus?: MessageFocusDto | null
	onClose: () => void
	onOpenFullCrew?: (sessionId?: string, focus?: MessageFocusDto | null) => void
}

interface StreamState {
	text: string
	thinkingDurationMs: number
	cards: UiCardDto[]
}

const EMPTY_STREAM: StreamState = {
	text: '',
	thinkingDurationMs: 0,
	cards: [],
}

function resolveFocusCategoryLabel(kind: MessageFocusKindDto): string {
	switch (kind) {
		case 'character':
			return t('角色')
		case 'location':
			return t('地点')
		case 'cg':
			return t('剧情 CG')
		case 'style':
			return t('画风')
		case 'asset':
		case 'asset_version':
			return t('素材')
		case 'chapter':
			return t('章节')
		case 'scene':
			return t('场次')
		case 'sentence':
		case 'paragraph':
			return t('原文')
		case 'glossary':
			return t('术语')
		case 'timeline':
			return t('时间线')
		case 'relation':
			return t('关系')
		case 'foreshadowing':
			return t('伏笔')
		case 'rule':
			return t('规则')
		default:
			return t('焦点')
	}
}

function mapCardKind(kind: UiCardDto['kind']): CrewCardKind {
	switch (kind) {
		case 'error':
			return 'error'
		case 'proposal':
		case 'review':
			return 'confirm'
		default:
			return 'info'
	}
}

function mapCardStatus(status: UiCardDto['status']): {
	label: string
	tone: StatusTagTone
	busy?: boolean
} {
	switch (status) {
		case 'running':
			return { label: t('进行中'), tone: 'active', busy: true }
		case 'success':
		case 'approved':
			return { label: t('已完成'), tone: 'success' }
		case 'warning':
		case 'pending_confirm':
			return { label: t('待确认'), tone: 'warning' }
		case 'error':
			return { label: t('异常'), tone: 'error' }
		case 'rejected':
		case 'undone':
			return { label: t('已忽略'), tone: 'neutral' }
	}
}

function DrawerCard({ card }: { card: UiCardDto }) {
	const title = sanitizeDossierText(card.title, t('任务进展'))
	const summary = sanitizeDossierText(card.summary || card.error?.message, '')
	const statusMeta = mapCardStatus(card.status)
	const cleanFields = (card.fields ?? [])
		.map((f) => ({
			label: sanitizeDossierText(f.label, ''),
			value: sanitizeDossierText(f.value, ''),
		}))
		.filter((f) => f.label && f.value)

	return (
		<CrewCard
			kind={mapCardKind(card.kind)}
			title={title}
			badge={
				<StatusTag size="sm" tone={statusMeta.tone} busy={statusMeta.busy}>
					{statusMeta.label}
				</StatusTag>
			}
		>
			{summary && <p className={styles.cardSummary}>{summary}</p>}
			{cleanFields.length > 0 && (
				<div className={styles.fieldsGrid}>
					{cleanFields.map((field) => (
						<div
							key={`${field.label}:${field.value}`}
							className={styles.fieldItem}
						>
							<span className={styles.fieldLabel}>{field.label}</span>
							<span className={styles.fieldValue}>{field.value}</span>
						</div>
					))}
				</div>
			)}
		</CrewCard>
	)
}

export function SideProducerDrawer({
	open,
	workId,
	initialFocus = null,
	onClose,
	onOpenFullCrew,
}: SideProducerDrawerProps) {
	const { mounted, state } = usePresence(open, 140)
	const headingId = useId()
	const viewportRef = useRef<HTMLDivElement | null>(null)
	const sentEntryIdsRef = useRef<Set<string>>(new Set())
	const prevWorkIdRef = useRef(workId)

	const [sessionId, setSessionId] = useState<string | null>(null)
	const [session, setSession] = useState<SessionSummaryDto | null>(null)
	const [entries, setEntries] = useState<SessionEntryDto[]>([])
	const [streamState, setStreamState] = useState<StreamState>(EMPTY_STREAM)
	const [focus, setFocus] = useState<MessageFocusDto | null>(initialFocus)
	const [text, setText] = useState('')
	const [loading, setLoading] = useState(false)
	const [sending, setSending] = useState(false)
	const [errorText, setErrorText] = useState('')

	useEffect(() => {
		if (open) {
			setFocus(initialFocus ?? null)
		}
	}, [open, initialFocus])

	useEffect(() => {
		if (!open) return
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.stopPropagation()
				onClose()
			}
		}
		window.addEventListener('keydown', handleKeyDown)
		return () => window.removeEventListener('keydown', handleKeyDown)
	}, [open, onClose])

	const reloadSession = useCallback(
		async (sid: string) => {
			if (!workId) return
			try {
				const detail = await window.novelive.call('session.get', {
					workId,
					sessionId: sid,
				}).promise
				setSession(detail.session)
				setEntries((prev) => {
					const fetchedIds = new Set(detail.entries.map((e) => e.entryId))
					for (const id of fetchedIds) {
						sentEntryIdsRef.current.delete(id)
					}
					const missingSent = prev.filter(
						(e) =>
							e.sessionId === sid &&
							sentEntryIdsRef.current.has(e.entryId) &&
							!fetchedIds.has(e.entryId),
					)
					return missingSent.length > 0
						? [...detail.entries, ...missingSent]
						: detail.entries
				})
				setStreamState(EMPTY_STREAM)
			} catch {
				// Keep existing timeline if background reload fails
			}
		},
		[workId],
	)

	useEffect(() => {
		if (prevWorkIdRef.current !== workId) {
			prevWorkIdRef.current = workId
			sentEntryIdsRef.current.clear()
			setSessionId(null)
			setSession(null)
			setEntries([])
			setStreamState(EMPTY_STREAM)
		}
		if (!open || !workId) {
			setStreamState(EMPTY_STREAM)
			return
		}
		let cancelled = false
		let activeSid: string | null = null
		let subHandle: { cancel: () => void } | null = null

		const init = async () => {
			setLoading(true)
			setErrorText('')
			try {
				const opened = await window.novelive.call('session.open', {
					workId,
					role: 'producer',
					anchorKind: 'work',
					anchorId: workId,
					title: t('总制片主线'),
					origin: 'user',
				}).promise
				if (cancelled) return
				const sid = opened.session.sessionId
				activeSid = sid
				setSessionId(sid)
				setSession(opened.session)

				const detail = await window.novelive.call('session.get', {
					workId,
					sessionId: sid,
				}).promise
				if (cancelled) return
				setSession(detail.session)
				setEntries(detail.entries)

				const sub = window.novelive.call('session.subscribe', {
					workId,
					sessionId: sid,
				})
				subHandle = sub
				void sub.promise.catch(() => {})
			} catch (cause) {
				if (!cancelled) {
					setErrorText(
						cause instanceof Error
							? sanitizeDossierText(
									cause.message,
									t('连接制片统筹失败，请重试。'),
								)
							: t('连接制片统筹失败，请重试。'),
					)
				}
			} finally {
				if (!cancelled) setLoading(false)
			}
		}

		void init()

		return () => {
			cancelled = true
			subHandle?.cancel()
			if (activeSid) {
				void window.novelive
					.call('session.unsubscribe', {
						workId,
						sessionId: activeSid,
					})
					.promise.catch(() => {})
			}
		}
	}, [open, workId])

	useEffect(() => {
		if (!open || !workId || !sessionId) return
		return window.novelive.on('event', (envelope) => {
			const evt = envelope.event
			if (evt.type !== 'session.delta') return
			if (
				evt.payload.workId !== workId ||
				evt.payload.sessionId !== sessionId
			) {
				return
			}
			const { textDelta, thinkingDurationMs, cards, status, done } = evt.payload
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
				void reloadSession(evt.payload.sessionId)
			}
		})
	}, [open, workId, sessionId, reloadSession])

	const sortedEntries = useMemo(
		() => [...entries].sort((a, b) => a.seq - b.seq),
		[entries],
	)

	const isStreaming =
		session?.status === 'running' ||
		streamState.text.length > 0 ||
		streamState.cards.length > 0

	const lastSeq = sortedEntries.at(-1)?.seq ?? 0
	const streamLen = streamState.text.length + streamState.cards.length

	useEffect(() => {
		if (!open && lastSeq === 0 && streamLen === 0) return
		const el = viewportRef.current
		if (!el) return
		el.scrollTop = el.scrollHeight
	}, [lastSeq, streamLen, open])

	const handleSend = async () => {
		const trimmed = text.trim()
		if (!trimmed || !sessionId || loading || sending || !workId) return
		setSending(true)
		setErrorText('')
		try {
			const sent = await window.novelive.call('session.send', {
				workId,
				sessionId,
				text: trimmed,
				focus,
				mode: 'auto',
			}).promise
			sentEntryIdsRef.current.add(sent.entry.entryId)
			setEntries((prev) =>
				prev.some((e) => e.entryId === sent.entry.entryId)
					? prev
					: [...prev, sent.entry],
			)
			setText('')
		} catch (cause) {
			setErrorText(
				cause instanceof Error
					? sanitizeDossierText(cause.message, t('发送失败，请重试。'))
					: t('发送失败，请重试。'),
			)
		} finally {
			setSending(false)
		}
	}

	if (!mounted) return null

	const scrimClass = state === 'enter' ? styles.scrimEnter : styles.scrimExit
	const panelClass = state === 'enter' ? styles.panelEnter : styles.panelExit
	const safeStreamText = sanitizeDossierText(streamState.text, '')

	return createPortal(
		<div className={styles.root}>
			<div
				className={`${styles.scrim} ${scrimClass}`}
				aria-hidden="true"
				onClick={onClose}
			/>
			<aside
				role="dialog"
				aria-modal="true"
				aria-labelledby={headingId}
				data-testid="side-producer-drawer"
				className={`${styles.panel} ${panelClass}`}
			>
				<header className={styles.header}>
					<div className={styles.headerLeft}>
						<RoleBadge role={PRODUCER_ROLE} size="md" active />
						<div className={styles.titleGroup}>
							<h2 id={headingId} className={styles.title}>
								{t('制片统筹')}
							</h2>
						</div>
					</div>
					<div className={styles.headerActions}>
						{onOpenFullCrew && (
							<Button
								size="sm"
								variant="ghost"
								icon={ArrowUpRight}
								data-testid="side-producer-open-crew"
								onClick={() => onOpenFullCrew(sessionId ?? undefined, focus)}
							>
								{t('在制作页打开')}
							</Button>
						)}
						<IconButton
							icon={X}
							label={t('关闭')}
							size={30}
							iconSize={16}
							data-testid="side-producer-close"
							onClick={onClose}
						/>
					</div>
				</header>

				<ScrollArea className={styles.scroll} viewportRef={viewportRef}>
					<div className={styles.timeline}>
						{loading && sortedEntries.length === 0 ? (
							<LoadingState text={t('正在连接制片统筹…')} />
						) : sortedEntries.length === 0 && !isStreaming ? (
							<EmptyState
								icon={Sparkles}
								title={t('制片统筹已就绪')}
								text={t(
									'可以直接针对当前设定条目提出修改或统筹需求，制片会协调对应成员处理。',
								)}
							/>
						) : (
							sortedEntries.map((entry) => {
								if (entry.kind === 'compaction') {
									const summary = sanitizeDossierText(
										entry.compactionSummary,
										t('以上内容已整理压缩'),
									)
									return (
										<div key={entry.entryId} className={styles.divider}>
											<span>{summary}</span>
										</div>
									)
								}

								if (entry.kind === 'sync') {
									const syncTitle = sanitizeDossierText(
										entry.syncTitle,
										t('跨角色状态同步'),
									)
									const syncSummary = sanitizeDossierText(entry.syncSummary, '')
									return (
										<div key={entry.entryId} className={styles.syncRow}>
											<span className={styles.syncTitle}>{syncTitle}</span>
											{syncSummary && <span>· {syncSummary}</span>}
										</div>
									)
								}

								if (entry.kind === 'message' && entry.messageRole === 'user') {
									const safeUserText = sanitizeDossierText(
										entry.text,
										entry.text ?? '',
									)
									const focusLabel = entry.focus
										? entry.focus.label ||
											resolveFocusCategoryLabel(entry.focus.kind)
										: null
									return (
										<div key={entry.entryId} className={styles.userRow}>
											<div className={styles.userBubble}>
												{entry.focus && focusLabel && (
													<div>
														<FocusChip
															label={focusLabel}
															category={resolveFocusCategoryLabel(
																entry.focus.kind,
															)}
														/>
													</div>
												)}
												{safeUserText && (
													<div className={styles.userText}>{safeUserText}</div>
												)}
											</div>
										</div>
									)
								}

								const safeText = sanitizeDossierText(entry.text, '')
								if (!safeText && !entry.card) return null

								return (
									<div key={entry.entryId} className={styles.assistantRow}>
										<RoleBadge role={PRODUCER_ROLE} size="sm" active />
										<div className={styles.assistantBody}>
											{safeText && (
												<div className={`prose ${styles.proseText}`}>
													<Streamdown codeBlockMaxHeight={0}>
														{safeText}
													</Streamdown>
												</div>
											)}
											{entry.card && <DrawerCard card={entry.card} />}
										</div>
									</div>
								)
							})
						)}

						{isStreaming && (
							<div className={styles.assistantRow}>
								<RoleBadge role={PRODUCER_ROLE} size="sm" active />
								<div className={styles.assistantBody}>
									{safeStreamText && (
										<div className={`prose ${styles.proseText}`}>
											<Streamdown
												codeBlockMaxHeight={0}
												parseIncompleteMarkdown
											>
												{safeStreamText}
											</Streamdown>
											<span className="typing-caret" aria-hidden="true" />
										</div>
									)}
									{streamState.cards.map((card, index) => (
										<DrawerCard
											key={card.cardId ?? `stream-card-${index}`}
											card={card}
										/>
									))}
									<div className={styles.workingBar}>
										<Spinner size={13} />
										<span>{t('正在处理中…')}</span>
									</div>
								</div>
							</div>
						)}
					</div>
				</ScrollArea>

				<footer className={styles.composer}>
					{errorText && (
						<ErrorNotice
							message={errorText}
							onDismiss={() => setErrorText('')}
						/>
					)}
					{focus && (
						<div className={styles.focusRow}>
							<FocusChip
								label={focus.label || resolveFocusCategoryLabel(focus.kind)}
								category={resolveFocusCategoryLabel(focus.kind)}
								onRemove={() => setFocus(null)}
								testId="side-producer-focus-chip"
							/>
						</div>
					)}
					<div className={styles.inputBox}>
						<div className={styles.inputRow}>
							<div className={styles.textareaWrap}>
								<Textarea
									data-testid="side-producer-input"
									className={styles.textarea}
									rows={1}
									maxRows={5}
									value={text}
									onChange={setText}
									onKeyDown={(event) => {
										if (
											event.key === 'Enter' &&
											(!event.shiftKey || event.ctrlKey || event.metaKey) &&
											!event.nativeEvent.isComposing
										) {
											event.preventDefault()
											void handleSend()
										}
									}}
									placeholder={t('告诉制片统筹你的修改意见…')}
									aria-label={t('发送给制片统筹的消息')}
								/>
							</div>
							<Button
								variant="primary"
								size="sm"
								icon={Send}
								loading={sending}
								disabled={loading || sending || !sessionId || !text.trim()}
								data-testid="side-producer-send"
								onClick={() => void handleSend()}
							>
								{t('发送')}
							</Button>
						</div>
					</div>
				</footer>
			</aside>
		</div>,
		document.body,
	)
}
