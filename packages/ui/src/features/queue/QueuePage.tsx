import type {
	CrewOverviewDto,
	CrewQueueSnapshotDto,
} from '@novelive/creator/contract'
import { ChevronRight, CircleStop, Play } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { type HumanizedError, humanizeError } from '../../format/errors'
import {
	Button,
	Card,
	CREW_ROLE_META,
	ErrorNotice,
	ProgressMeter,
	RoleAvatar,
	Skeleton,
	SortableDragHandle,
	SortableList,
	StandardPage,
	WorkCover,
} from '../../kit'
import type { LibrarySelection as CurrentWork } from '../library'
import { display } from '../sessions'
import { queueCommand } from './api'
import styles from './QueuePage.module.css'
import { useQueueSnapshot } from './QueueProvider'

export const queueRoute = {
	path: '/queue',
	parent: '/',
	Component: QueuePage,
} as const
type Row = CrewQueueSnapshotDto['entries'][number]

function QueueRow({
	row,
	active,
	handle,
	open,
	run,
	busy,
}: {
	row: Row
	active?: boolean
	handle?: ReactNode
	open: (work: CurrentWork) => void
	run: (command: () => Promise<unknown>) => void
	busy: boolean
}) {
	const { t } = useTranslation('queue')
	const [info, setInfo] = useState<CrewOverviewDto>()
	const [error, setError] = useState<HumanizedError>()
	const { workId, state, reason } = row
	useEffect(() => {
		let current = true
		queueCommand('crew.overview', { workId: row.workId }).then(
			(value) => {
				if (current) {
					setInfo(value)
					setError(undefined)
				}
			},
			(cause) => {
				if (current) setError(humanizeError(cause))
			},
		)
		return () => {
			current = false
		}
	}, [row])
	const member = info?.roles.find((role) => role.status === 'running')
	const label = {
		queued: t('等待制作'),
		running: t('制作中'),
		paused: t('已停止'),
		waiting_confirm: t('待确认'),
		needs_attention: t('需要处理'),
		done: t('已完成'),
	}
	const title = row.title ?? info?.title ?? t('未命名作品')
	const stopped = state === 'paused' || row.manualStop
	const failed = state === 'needs_attention' || state === 'waiting_confirm'
	const detail =
		display(reason) || display(row.resumeRefs.find((ref) => ref.reason)?.reason)
	const go = () => {
		if (info)
			open({
				workId,
				title,
				imported: false,
				published: info.totals.published,
				chapters: info.totals.total,
			})
	}
	const prioritize = (preemptActive: boolean) =>
		run(() => queueCommand('crew.prioritize', { workId, preemptActive }))
	return (
		<Card className={active ? styles.active : styles.entry}>
			{handle}
			<WorkCover
				seed={workId}
				title={title}
				size="sm"
				className={active ? styles.cover : undefined}
			/>
			<div className={styles.identity}>
				<Button
					variant="unstyled"
					className={styles.name}
					disabled={!info}
					onClick={go}
				>
					{title}
				</Button>
				{member && active && (
					<div className={styles.line}>
						<RoleAvatar role={member.role} size="sm" />
						{CREW_ROLE_META[member.role].label} {display(member.detail)}
					</div>
				)}
				{detail && (
					<span
						className={failed ? styles.warn : styles.dim}
						data-testid="queue-reason"
					>
						{detail}
					</span>
				)}
				{error && <ErrorNotice error={{ message: error.message }} />}
			</div>
			{info && (
				<div className={styles.progress}>
					<ProgressMeter
						size="sm"
						value={info.totals.published}
						max={info.totals.total}
						ariaLabel={t('已发布')}
					/>
					<span>{t('{{published}} / {{total}} 章', info.totals)}</span>
				</div>
			)}
			<span className={failed ? styles.warn : styles.dim}>{label[state]}</span>
			<div className={styles.line}>
				{active ? (
					<Button
						size="sm"
						icon={CircleStop}
						disabled={busy}
						onClick={() => run(() => queueCommand('crew.stop', { workId }))}
					>
						{t('立即停止')}
					</Button>
				) : stopped ? (
					<Button
						size="sm"
						icon={Play}
						disabled={busy}
						onClick={() => run(() => queueCommand('crew.resume', { workId }))}
					>
						{t('继续制作')}
					</Button>
				) : state === 'queued' && row.eligible ? (
					<>
						<Button
							variant="ghost"
							size="sm"
							disabled={busy}
							onClick={() => prioritize(false)}
						>
							{t('排到下一位')}
						</Button>
						<Button size="sm" disabled={busy} onClick={() => prioritize(true)}>
							{t('立即切换')}
						</Button>
						<Button
							size="sm"
							variant="ghost"
							disabled={busy}
							onClick={() => run(() => queueCommand('crew.stop', { workId }))}
						>
							{t('立即停止')}
						</Button>
					</>
				) : (
					<Button icon={ChevronRight} size="sm" disabled={!info} onClick={go}>
						{failed ? t('去处理') : t('制作台')}
					</Button>
				)}
			</div>
		</Card>
	)
}

export function QueuePage({
	back,
	go,
	onSelectWork,
}: {
	back: () => void
	go: (to: string) => void
	onSelectWork: (work: CurrentWork) => void
}) {
	const { t } = useTranslation('queue')
	const snapshot = useQueueSnapshot()
	const queue = snapshot?.queue
	const [error, setError] = useState<HumanizedError>()
	const [busy, setBusy] = useState(false)
	async function run(command: () => Promise<unknown>) {
		setBusy(true)
		setError(undefined)
		try {
			await command()
		} catch (cause) {
			setError(humanizeError(cause))
		} finally {
			setBusy(false)
		}
	}
	const active = queue?.entries.find((row) => row.workId === queue.activeWorkId)
	const rest = queue?.entries.filter((row) => row !== active) ?? []
	const waiting = rest.filter(
		(row) => row.state === 'queued' && !row.manualStop,
	)
	const groups = [
		{
			title: t('需要处理'),
			rows: rest.filter(
				(row) =>
					!row.manualStop &&
					(row.state === 'waiting_confirm' || row.state === 'needs_attention'),
			),
		},
		{
			title: t('已停止'),
			rows: rest.filter((row) => row.manualStop || row.state === 'paused'),
		},
		{
			title: t('已完成'),
			rows: rest.filter((row) => !row.manualStop && row.state === 'done'),
		},
	]
	const common = {
		busy,
		run,
		open: (work: CurrentWork) => {
			onSelectWork(work)
			go('/studio')
		},
	}
	return (
		<StandardPage
			title={t('制作队列')}
			parentLabel={t('书库')}
			onBack={back}
			testId="production-queue-page"
			scrollTestId="queue-content-scroll"
		>
			{snapshot?.error ? (
				<ErrorNotice error={{ message: snapshot.error.message }} />
			) : !queue ? (
				<Skeleton />
			) : (
				<div className={styles.sections}>
					{error && <ErrorNotice error={{ message: error.message }} />}
					{active && (
						<section aria-label={t('当前占用制作槽的作品')}>
							<QueueRow row={active} key={active.workId} active {...common} />
						</section>
					)}
					{waiting.length > 0 && (
						<section>
							<h2>
								{t('等待制作')} · {waiting.length}
							</h2>
							<SortableList
								items={waiting}
								getId={(row) => row.workId}
								disabled={busy}
								testId="waiting-works"
								ariaLabel={t('拖动调整顺序')}
								onReorder={(rows, _, to) => {
									const row = rows[to]
									void run(() =>
										queueCommand('crew.queue.reorder', {
											workId: row.workId,
											expectedRevision: row.revision,
											afterWorkId: rows[to - 1]?.workId ?? null,
										}),
									)
								}}
								renderItem={(row, { index, handleProps }) => (
									<QueueRow
										row={row}
										{...common}
										handle={
											<>
												<SortableDragHandle
													{...handleProps}
													label={t('拖动调整顺序')}
												/>
												<span className={styles.dim}>
													{String(index + 1).padStart(2, '0')}
												</span>
											</>
										}
									/>
								)}
							/>
						</section>
					)}
					{groups.map(
						({ title, rows }) =>
							rows.length > 0 && (
								<section key={title}>
									<h2>
										{title} · {rows.length}
									</h2>
									{rows.map((row) => (
										<QueueRow key={row.workId} row={row} {...common} />
									))}
								</section>
							),
					)}
					{!queue.entries.length && <p>{t('没有排队的作品')}</p>}
				</div>
			)}
		</StandardPage>
	)
}
