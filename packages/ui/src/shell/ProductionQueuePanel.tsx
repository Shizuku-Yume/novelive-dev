import type { CrewQueueSnapshotDto } from '@novelive/creator/contract'
import {
	ArrowUpDown,
	ChevronRight,
	ListVideo,
	Play,
	Square,
} from 'lucide-react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import {
	Button,
	coverGradient,
	EmptyState,
	IconButton,
	SectionLabel,
} from '../components'
import { scoped } from '../i18n'
import { crewRoute } from '../routes/production'
import styles from './ProductionQueuePanel.module.css'

const t = scoped('shell')

type QueueEntry = CrewQueueSnapshotDto['entries'][number]

interface Props {
	queue: CrewQueueSnapshotDto
	activeChapterText?: string
	busy?: boolean
	onPrioritize(workId: string): void
	onContinue(workId: string): void
	onStop(workId: string): void
}

function Cover({ workId }: { workId: string }) {
	return (
		<span
			className={styles.cover}
			aria-hidden="true"
			style={{ '--cover-bg': coverGradient(workId) } as CSSProperties}
		/>
	)
}

function entryStatusLabel(entry: QueueEntry): string {
	switch (entry.state) {
		case 'running':
			return t('正在制作')
		case 'queued':
			return t('排队等待制作')
		case 'waiting_confirm':
			return t('待创作者确认')
		case 'needs_attention':
			return t('需要处理')
		case 'paused':
			return t('已暂停')
		case 'done':
			return t('已完成')
	}
}

export function ProductionQueuePanel({
	queue,
	activeChapterText,
	busy,
	onPrioritize,
	onContinue,
	onStop,
}: Props) {
	const activeEntry =
		queue.entries.find((entry) => entry.state === 'running') ??
		(queue.activeWorkId
			? queue.entries.find((entry) => entry.workId === queue.activeWorkId)
			: undefined)
	const queuedEntries = queue.entries.filter(
		(entry) => entry.state === 'queued',
	)
	const waitingEntries = queue.entries.filter(
		(entry) =>
			entry.state === 'waiting_confirm' || entry.state === 'needs_attention',
	)
	const inactiveEntries = queue.entries.filter(
		(entry) =>
			entry !== activeEntry &&
			entry.state !== 'queued' &&
			entry.state !== 'waiting_confirm' &&
			entry.state !== 'needs_attention',
	)
	const hasAny =
		Boolean(activeEntry) ||
		queuedEntries.length > 0 ||
		waitingEntries.length > 0 ||
		inactiveEntries.length > 0

	return (
		<section className={styles.panel} aria-label={t('制作队列')}>
			{activeEntry && (
				<section>
					<div className={styles.sectionLabel}>
						<SectionLabel>{t('正在制作')}</SectionLabel>
					</div>
					<div className={`glass-panel ${styles.row} ${styles.activeRow}`}>
						<Cover workId={activeEntry.workId} />
						<span className={styles.rowText}>
							<Link
								className={styles.rowLink}
								to={crewRoute(activeEntry.workId, { role: 'producer' })}
							>
								<span className={styles.title}>{activeEntry.title}</span>
							</Link>
							<span className={styles.status}>
								{activeChapterText ?? entryStatusLabel(activeEntry)}
							</span>
						</span>
						<Button
							variant="danger"
							size="sm"
							icon={Square}
							disabled={busy}
							onClick={() => onStop(activeEntry.workId)}
						>
							{t('停止')}
						</Button>
					</div>
				</section>
			)}
			{queuedEntries.length > 0 && (
				<section>
					<div className={styles.sectionLabel}>
						<SectionLabel>{t('排队中')}</SectionLabel>
					</div>
					<ol className={styles.rows}>
						{queuedEntries.map((entry, index) => (
							<li className={`glass-panel ${styles.row}`} key={entry.workId}>
								<span className={styles.order}>{index + 1}</span>
								<Cover workId={entry.workId} />
								<span className={styles.rowText}>
									<Link
										className={styles.rowLink}
										to={crewRoute(entry.workId, { role: 'producer' })}
									>
										<span className={styles.title}>{entry.title}</span>
									</Link>
									<span className={styles.status}>
										{entryStatusLabel(entry)}
									</span>
								</span>
								<IconButton
									icon={ArrowUpDown}
									label={t('优先制作：{{title}}', { title: entry.title })}
									disabled={busy}
									onClick={() => onPrioritize(entry.workId)}
								/>
							</li>
						))}
					</ol>
				</section>
			)}
			{waitingEntries.length > 0 && (
				<section>
					<div className={styles.sectionLabel}>
						<SectionLabel>{t('等你确认')}</SectionLabel>
					</div>
					<ul className={styles.rows}>
						{waitingEntries.map((entry) => (
							<li key={entry.workId}>
								<Link
									className={`glass-panel ${styles.row}`}
									to={crewRoute(entry.workId, { role: 'producer' })}
								>
									<Cover workId={entry.workId} />
									<span className={styles.rowText}>
										<span className={styles.title}>{entry.title}</span>
										<span className={`${styles.status} ${styles.confirm}`}>
											{entryStatusLabel(entry)}
										</span>
									</span>
									<ChevronRight
										size={18}
										strokeWidth={1.8}
										className={styles.chevron}
										aria-hidden="true"
									/>
								</Link>
							</li>
						))}
					</ul>
				</section>
			)}
			{inactiveEntries.length > 0 && (
				<section>
					<div className={styles.sectionLabel}>
						<SectionLabel>{t('未在排队')}</SectionLabel>
					</div>
					<ul className={styles.rows}>
						{inactiveEntries.map((entry) => (
							<li className={`glass-panel ${styles.row}`} key={entry.workId}>
								<Cover workId={entry.workId} />
								<span className={styles.rowText}>
									<Link
										className={styles.rowLink}
										to={crewRoute(entry.workId, { role: 'producer' })}
									>
										<span className={styles.title}>{entry.title}</span>
									</Link>
									<span className={styles.status}>
										{entryStatusLabel(entry)}
									</span>
								</span>
								{entry.state === 'paused' && (
									<Button
										variant="secondary"
										size="sm"
										icon={Play}
										disabled={busy}
										onClick={() => onContinue(entry.workId)}
									>
										{t('继续制作')}
									</Button>
								)}
							</li>
						))}
					</ul>
				</section>
			)}
			{!hasAny && (
				<EmptyState
					icon={ListVideo}
					title={t('暂无制作任务')}
					text={t('开始制作一部作品后，它会出现在这里。')}
				/>
			)}
		</section>
	)
}
