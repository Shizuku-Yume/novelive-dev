import { MessagesSquare } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { humanizeError } from '../../format/errors'
import { Button, CREW_ROLE_IDS, IconButton, RoleAvatar } from '../../kit'
import { Draft } from './Draft'
import { locate, useSessions } from './host'
import s from './Sessions.module.css'

export function ProducerDock({
	workId,
	onOpen,
}: {
	workId: string
	onOpen: () => void
}) {
	const { t } = useTranslation('sessions')
	const { active } = useSessions()
	const [id, setId] = useState<string>()
	const [error, setError] = useState<string>()
	useEffect(() => {
		let live = true
		locate({ workId, role: 'producer' }).then(
			(value) => {
				if (live) setId(value)
			},
			(reason) => {
				if (live) setError(humanizeError(reason).message)
			},
		)
		return () => {
			live = false
		}
	}, [workId])
	return (
		<div className={s.dock} data-testid="producer-composer">
			<RoleAvatar role={CREW_ROLE_IDS[0]} size="sm" />
			{error ? (
				<span role="alert" className={s.error}>
					{error}
				</span>
			) : id && active?.role !== 'producer' ? (
				<div className={s.compose}>
					<Draft
						dock
						target={{
							workId,
							role: 'producer',
							page: { workId, view: 'studio' },
						}}
						session={{
							workId,
							role: 'producer',
							sessionId: id,
							status: 'idle',
						}}
						attempts={new Map()}
						refresh={onOpen}
					/>
				</div>
			) : (
				<Button size="sm" variant="ghost" onClick={onOpen}>
					{t('和{{role}}说…', { role: t('制片') })}
				</Button>
			)}
			<IconButton
				icon={MessagesSquare}
				label={t('打开制片会话')}
				aria-keyshortcuts="Control+j Meta+j"
				onClick={onOpen}
			/>
		</div>
	)
}
