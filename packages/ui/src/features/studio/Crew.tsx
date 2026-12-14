import { ChevronDown, ChevronRight, Clapperboard } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
	Button,
	CREW_ROLE_META,
	type CrewRoleId,
	ErrorNotice,
	RoleAvatar,
	ScrollArea,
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
	const [open, setOpen] = useState(true)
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
			<Button
				size="sm"
				variant="unstyled"
				icon={Clapperboard}
				aria-expanded={open}
				className={styles.heading}
				onClick={() => setOpen(!open)}
			>
				{t('制作台')}
			</Button>
			{open && (
				<ScrollArea className={styles.list} viewportTestId="studio-crew-scroll">
					{snapshot?.error && <ErrorNotice error={snapshot.error} />}
					{working.map(({ role, status }) => (
						<Button
							key={role}
							className={styles.crewButton}
							variant="unstyled"
							onClick={() =>
								select({ role, title: CREW_ROLE_META[role].label })
							}
						>
							<RoleAvatar role={role} size="sm" />
							<span>{CREW_ROLE_META[role].label}</span>
							<span className={styles.status}>{state[status]}</span>
						</Button>
					))}
					{idle.length > 0 && (
						<Button
							size="sm"
							variant="unstyled"
							className={styles.idle}
							icon={expanded ? ChevronDown : ChevronRight}
							aria-label={t('空闲成员（{{count}}）', { count: idle.length })}
							aria-expanded={expanded}
							onClick={() => setExpanded(!expanded)}
						>
							{t('空闲 · {{count}}', { count: idle.length })}
						</Button>
					)}
					{expanded &&
						idle.map(({ role, status }) => (
							<Button
								key={role}
								className={styles.crewButton}
								variant="unstyled"
								onClick={() =>
									select({ role, title: CREW_ROLE_META[role].label })
								}
							>
								<RoleAvatar role={role} size="sm" />
								<span>{CREW_ROLE_META[role].label}</span>
								<span className={styles.status}>{state[status]}</span>
							</Button>
						))}
				</ScrollArea>
			)}
		</div>
	)
}
