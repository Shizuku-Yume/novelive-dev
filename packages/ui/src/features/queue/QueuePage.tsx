import { useTranslation } from 'react-i18next'
import { Card, ErrorNotice, Skeleton, StandardPage } from '../../kit'
import styles from './QueuePage.module.css'
import { useQueueSnapshot } from './QueueProvider'

export const queueRoute = {
	path: '/queue',
	parent: '/',
	Component: QueuePage,
} as const

export function QueuePage({ back }: { back: () => void }) {
	const { t } = useTranslation('queue')
	const snapshot = useQueueSnapshot()
	const queue = snapshot?.queue
	const active = queue?.entries.find(
		({ workId }) => workId === queue.activeWorkId,
	)
	const entries =
		queue?.entries.filter(({ workId }) => workId !== queue.activeWorkId) ?? []
	const state = {
		queued: t('等待制作'),
		running: t('制作中'),
		paused: t('已停止'),
		waiting_confirm: t('待确认'),
		needs_attention: t('需要处理'),
		done: t('已完成'),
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
				<ErrorNotice error={snapshot.error} />
			) : !queue ? (
				<Skeleton />
			) : (
				<div className={styles.sections}>
					{active && (
						<section aria-label={t('当前占用制作槽的作品')}>
							<Card className={styles.entry}>
								<strong>{active.title ?? t('未命名作品')}</strong>
								<span>{state[active.state]}</span>
							</Card>
						</section>
					)}
					{entries.length ? (
						<ol className={styles.entries}>
							{entries.map((work) => (
								<li key={work.workId}>
									<Card className={styles.entry}>
										<strong>{work.title ?? t('未命名作品')}</strong>
										<span>{state[work.state]}</span>
									</Card>
								</li>
							))}
						</ol>
					) : (
						<p>{t('没有排队的作品')}</p>
					)}
				</div>
			)}
		</StandardPage>
	)
}
