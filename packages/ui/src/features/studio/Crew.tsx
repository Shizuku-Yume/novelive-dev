import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
	Button,
	CREW_ROLE_META,
	type CrewRoleId,
	ErrorNotice,
	RoleBadge,
} from '../../kit'
import styles from './Crew.module.css'
import { useCrewRoles } from './useCrewRoles'

export function Crew({
	workId,
	select,
}: {
	workId: string
	select: (session: { role: CrewRoleId; title: string }) => void
}) {
	const { t } = useTranslation('studio')
	const snapshot = useCrewRoles(workId)
	const [expanded, setExpanded] = useState(false)
	const roles = snapshot?.roles ?? []
	const idle = roles.filter(({ status }) => status === 'idle')
	const working = roles.filter(({ status }) => status !== 'idle')
	const state = {
		idle: t('空闲'),
		running: t('制作中'),
		waiting_confirm: t('待确认'),
		error: t('出现错误'),
		interrupted: t('已停止'),
	}
	return (
		<div className={styles.crew}>
			<h3>{t('制作台')}</h3>
			{snapshot?.error && <ErrorNotice error={snapshot.error} />}
			{idle.length > 0 && (
				<Button
					size="sm"
					variant="ghost"
					aria-expanded={expanded}
					onClick={() => setExpanded(!expanded)}
				>
					{t('空闲成员（{{count}}）', { count: idle.length })}
				</Button>
			)}
			{[...working, ...(expanded ? idle : [])].map(({ role, status }) => (
				<Button
					key={role}
					className={styles.crewButton}
					variant="ghost"
					size="sm"
					onClick={() => select({ role, title: CREW_ROLE_META[role].label })}
				>
					<RoleBadge role={role} size="sm" showLabel /> {state[status]}
				</Button>
			))}
		</div>
	)
}
