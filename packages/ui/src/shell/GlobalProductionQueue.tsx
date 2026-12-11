import {
	type CommandOutput,
	type CrewQueueSnapshotDto,
	commandError,
	crewAlertEvent,
	crewSummaryEvent,
} from '@novelive/creator/contract'
import {
	ArrowUpDown,
	CircleStop,
	Clapperboard,
	ListChecks,
	ListOrdered,
	Moon,
	Play,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
	ConfirmDialog,
	Drawer,
	ErrorNotice,
	IconButton,
	LoadingState,
	useToast,
} from '../components'
import {
	type HumanizedError,
	humanizeError,
	localizedMessage,
} from '../format/errors'
import { scoped } from '../i18n'
import { crewRoute } from '../routes/production'
import styles from './GlobalProductionQueue.module.css'
import { ProductionQueuePanel } from './ProductionQueuePanel'
import { runNavigationWithViewTransition } from './route-transition'

const t = scoped('shell')

const toneIcon = {
	producing: Clapperboard,
	confirm: ListChecks,
	stopped: CircleStop,
	idle: Moon,
} as const

export function GlobalProductionQueue({
	workTitles,
}: {
	workTitles?: ReadonlyMap<string, string>
} = {}) {
	const [crewQueue, setCrewQueue] = useState<CrewQueueSnapshotDto>()
	const [loadError, setLoadError] = useState<HumanizedError>()
	const [opError, setOpError] = useState<HumanizedError>()
	const [busy, setBusy] = useState(false)
	const [open, setOpen] = useState(false)
	const [reload, setReload] = useState(0)
	const [pendingStop, setPendingStop] = useState<string | null>(null)
	const [activeOverview, setActiveOverview] =
		useState<CommandOutput<'crew.overview'>>()
	const toast = useToast()
	const navigate = useNavigate()
	const { pathname } = useLocation()
	useEffect(() => {
		void pathname
		setOpen(false)
		setPendingStop(null)
	}, [pathname])
	useEffect(() => {
		void reload
		let active = true
		let crewRevision = 0
		const load = () => {
			const currentCrew = ++crewRevision
			void window.novelive.call('crew.queue', {}).promise.then(
				(next) => {
					if (active && currentCrew === crewRevision) {
						setCrewQueue(next)
						setLoadError(undefined)
						setOpError(undefined)
					}
				},
				(failure) => {
					if (active && currentCrew === crewRevision)
						setLoadError(humanizeError(failure))
				},
			)
		}
		const offEvent = window.novelive.on('event', (event) => {
			if (
				crewSummaryEvent.check(event.event) ||
				crewAlertEvent.check(event.event)
			) {
				load()
			}
		})
		const offReady = window.novelive.on('creator.ready', load)
		const offDown = window.novelive.on('creator.down', () => {
			crewRevision++
			setCrewQueue(undefined)
			setLoadError(humanizeError('creator_down'))
		})
		void window.novelive.host.appState().then((state) => {
			if (active && state.creator === 'ready') load()
		})
		return () => {
			active = false
			offEvent()
			offReady()
			offDown()
		}
	}, [reload])

	const crewEntries = crewQueue?.entries ?? []
	const crewRunningEntry =
		crewEntries.find((entry) => entry.state === 'running') ??
		(crewQueue?.activeWorkId
			? crewEntries.find((entry) => entry.workId === crewQueue.activeWorkId)
			: undefined)
	const activeWorkId =
		crewQueue?.activeWorkId ?? crewRunningEntry?.workId ?? undefined

	useEffect(() => {
		if (!activeWorkId) {
			setActiveOverview(undefined)
			return
		}
		let active = true
		let revision = 0
		let pending:
			| ReturnType<typeof window.novelive.call<'crew.overview'>>
			| undefined
		const load = () => {
			const current = ++revision
			pending?.cancel()
			pending = window.novelive.call('crew.overview', {
				workId: activeWorkId,
			})
			void pending.promise.then(
				(overview) => {
					if (active && current === revision) setActiveOverview(overview)
				},
				() => {},
			)
		}
		const offEvent = window.novelive.on('event', (event) => {
			if (event.scope !== 'work' || event.scopeId !== activeWorkId) return
			if (
				crewSummaryEvent.check(event.event) ||
				event.event.type === 'chapter.changed'
			) {
				load()
			}
		})
		const offReady = window.novelive.on('creator.ready', load)
		const offDown = window.novelive.on('creator.down', () => {
			revision++
			setActiveOverview(undefined)
		})
		load()
		return () => {
			active = false
			pending?.cancel()
			offEvent()
			offReady()
			offDown()
		}
	}, [activeWorkId])

	async function run(
		action: () => Promise<unknown>,
		toastText?: string,
		toastIcon?: typeof ArrowUpDown,
	): Promise<boolean> {
		setBusy(true)
		setOpError(undefined)
		try {
			await action()
			setReload((value) => value + 1)
			if (toastText) toast(toastText, toastIcon)
			return true
		} catch (failure) {
			if (commandError.check(failure) && failure.code === 'invalid_config') {
				const localized = localizedMessage(failure)
				setOpError({
					message:
						localized ??
						t(
							'模型配置无效，请在设置中检查接口地址、API Key、模型名和上下文长度。',
						),
				})
			} else {
				setOpError(humanizeError(failure))
			}
			return false
		} finally {
			setBusy(false)
		}
	}

	const crewWaitingEntries = crewEntries.filter(
		(entry) =>
			entry.state === 'waiting_confirm' || entry.state === 'needs_attention',
	)
	const crewQueuedEntries = crewEntries.filter(
		(entry) => entry.state === 'queued',
	)
	const crewPausedEntries = crewEntries.filter(
		(entry) => entry.state === 'paused',
	)
	const waiting = crewWaitingEntries.length
	const hasProducing =
		crewQueue?.slotState === 'running' ||
		Boolean(crewQueue?.activeWorkId) ||
		crewQueuedEntries.length > 0
	const hasConfirm = crewQueue?.slotState === 'waiting_confirm' || waiting > 0
	const hasStopped =
		crewQueue?.slotState === 'stopped' || crewPausedEntries.length > 0
	const tone = hasProducing
		? 'producing'
		: hasConfirm
			? 'confirm'
			: hasStopped
				? 'stopped'
				: 'idle'
	const status = {
		producing: t('制作中'),
		confirm: t('待确认'),
		stopped: t('已停止'),
		idle: t('空闲'),
	}[tone]
	const StatusIcon = toneIcon[tone]
	const titleForWork = (id: string, entryTitle?: string) =>
		entryTitle ??
		workTitles?.get(id) ??
		crewEntries.find((entry) => entry.workId === id)?.title
	const targetWorkId = activeWorkId ?? crewWaitingEntries[0]?.workId

	const activeChapterIndex =
		activeOverview?.chapters.findIndex(
			(chapter) =>
				chapter.status === 'writing' ||
				chapter.status === 'reviewing' ||
				chapter.status === 'directing' ||
				chapter.status === 'illustrating',
		) ?? -1
	const activeChapterText =
		activeChapterIndex >= 0
			? t('第 {{index}} 章', { index: activeChapterIndex + 1 })
			: undefined

	const detail = (() => {
		if (activeWorkId) {
			const crewTitle = titleForWork(activeWorkId, crewRunningEntry?.title)
			if (activeChapterText && crewTitle) {
				return `${crewTitle} · ${activeChapterText}`
			}
			if (crewTitle) return crewTitle
		}
		if (tone === 'confirm')
			return t('{{count}} 部作品等你确认', { count: waiting })
		if (crewQueuedEntries.length > 0)
			return t('{{count}} 部作品在排队', { count: crewQueuedEntries.length })
		if (tone === 'stopped') {
			return t('{{count}} 部作品已暂停', { count: crewPausedEntries.length })
		}
		return t('没有排队的作品')
	})()

	const pendingStopTitle = pendingStop ? titleForWork(pendingStop) : undefined
	return (
		<>
			<div className={styles.slotRow}>
				<button
					type="button"
					className={`glass-panel ${styles.status}`}
					data-tone={tone}
					data-testid="global-slot-footer"
					aria-label={t('全局制作状态：{{status}}', { status })}
					aria-expanded={targetWorkId ? undefined : open}
					onClick={() => {
						if (targetWorkId) {
							const target = crewRoute(targetWorkId, { role: 'producer' })
							runNavigationWithViewTransition(() => navigate(target))
							return
						}
						setReload((value) => value + 1)
						setOpen(true)
					}}
				>
					<StatusIcon
						aria-hidden="true"
						size={18}
						strokeWidth={1.8}
						className={styles.statusIcon}
					/>
					<span className={styles.statusText}>
						<span className={styles.statusLabel}>{status}</span>
						<span className={styles.statusDetail}>{detail}</span>
					</span>
					{tone !== 'confirm' && waiting > 0 && (
						<span className={styles.badge} title={t('待确认')}>
							{waiting}
						</span>
					)}
				</button>
				<IconButton
					icon={ListOrdered}
					label={t('制作队列')}
					size={36}
					iconSize={16}
					className={`glass-panel ${styles.drawerBtn}`}
					data-testid="global-slot-drawer-btn"
					aria-expanded={open}
					onClick={() => {
						setReload((value) => value + 1)
						setOpen(true)
					}}
				/>
			</div>
			<Drawer
				open={open}
				title={t('制作队列')}
				closeOnScrim={false}
				onClose={() => {
					if (!pendingStop) setOpen(false)
				}}
				width={432}
			>
				<div className={styles.drawerBody}>
					{loadError !== undefined && (
						<ErrorNotice
							error={loadError}
							onRetry={() => setReload((value) => value + 1)}
							retryLabel={t('重新读取')}
						/>
					)}
					{opError !== undefined && <ErrorNotice error={opError} />}
					{!crewQueue && loadError === undefined && (
						<LoadingState text={t('正在读取制作队列')} />
					)}
					{crewQueue && (
						<ProductionQueuePanel
							queue={crewQueue}
							activeChapterText={activeChapterText}
							busy={busy}
							onPrioritize={(workId) =>
								void run(
									() =>
										window.novelive.call('crew.prioritize', { workId }).promise,
									t('已调整队列顺序'),
									ArrowUpDown,
								)
							}
							onContinue={(workId) =>
								void run(
									() => window.novelive.call('crew.resume', { workId }).promise,
									t('已继续制作'),
									Play,
								)
							}
							onStop={(workId) => setPendingStop(workId)}
						/>
					)}
				</div>
			</Drawer>
			<ConfirmDialog
				open={Boolean(pendingStop)}
				title={t('停止制作')}
				message={t(
					'将停止制作《{{title}}》。正在进行的请求会中断，下次继续时重做被中断的部分。',
					{ title: pendingStopTitle ?? '' },
				)}
				confirmLabel={t('立即停止')}
				danger
				busy={busy}
				onCancel={() => setPendingStop(null)}
				onConfirm={() => {
					if (!pendingStop) return
					const workId = pendingStop
					void run(
						() => window.novelive.call('crew.stop', { workId }).promise,
						t('已停止制作'),
						CircleStop,
					).then(() => setPendingStop(null))
				}}
			/>
		</>
	)
}
