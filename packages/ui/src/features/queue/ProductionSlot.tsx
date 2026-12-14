import { useTranslation } from 'react-i18next'
import { ErrorNotice } from '../../kit'
import styles from './ProductionSlot.module.css'
import { useProductionQueue } from './useProductionQueue'

export function ProductionSlot({ ready }: { ready: boolean }) {
	const { t } = useTranslation('queue')
	const snapshot = useProductionQueue(ready)
	const queue = snapshot?.queue
	const title = queue?.entries.find(
		({ workId }) => workId === queue.activeWorkId,
	)?.title
	const state = {
		idle: t('空闲'),
		running: t('制作中'),
		stopped: t('已停止'),
		waiting_confirm: t('待确认'),
	}
	return (
		<>
			<strong>{t('制作槽')}</strong>
			{snapshot?.error ? (
				<ErrorNotice error={snapshot.error} />
			) : (
				<p className={styles.detail}>
					{queue ? state[queue.slotState] : t('正在连接创作端')}
				</p>
			)}
			{title && <p className={styles.detail}>{title}</p>}
		</>
	)
}
