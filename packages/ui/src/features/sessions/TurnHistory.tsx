import type {
	CommandOutput,
	SessionSummaryDto,
} from '@novelive/creator/contract'
import { MessageSquare, Workflow } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { humanizeError } from '../../format/errors'
import { Button } from '../../kit'
import { call } from './api'
import { useSessions } from './host'
import s from './TurnHistory.module.css'

type Page = CommandOutput<'session.turns'>

export function TurnHistory({
	workId,
	sessionId,
	role,
}: Pick<SessionSummaryDto, 'workId' | 'sessionId' | 'role'>) {
	const { open } = useSessions()
	const { t, i18n } = useTranslation('sessions')
	const [page, setPage] = useState<Page>()
	const [beforeSeq, setBeforeSeq] = useState<number>()
	const [error, setError] = useState<string>()
	useEffect(() => {
		let live = true
		call('session.turns', { workId, sessionId, beforeSeq }).then(
			(next) => {
				if (live)
					setPage((previous) =>
						previous && beforeSeq
							? { ...next, turns: previous.turns.concat(next.turns) }
							: next,
					)
			},
			(reason) => {
				if (live) setError(humanizeError(reason).message)
			},
		)
		return () => {
			live = false
		}
	}, [workId, sessionId, beforeSeq])
	if (!page?.turns.length && !error) return null
	const date = new Intl.DateTimeFormat(i18n.language, {
		dateStyle: 'medium',
		timeStyle: 'short',
		hourCycle: 'h23',
	})
	const next = page?.nextBeforeSeq
	return (
		<section className={s.history} data-testid="session-turns">
			<h3>{t('本会话记录')}</h3>
			{page?.turns.map(({ entryId, seq, label, origin, createdAt }) => {
				const caller =
					origin === 'user'
						? t('你')
						: origin === 'producer'
							? t('制片介入')
							: t('流程派发')
				return (
					<Button
						key={entryId}
						variant="unstyled"
						className={`${s.turn} hover-row`}
						onClick={() =>
							open({ workId, role, sessionId, turn: { entryId, seq } })
						}
					>
						<span className={s.meta}>
							{origin === 'user' ? (
								<MessageSquare size={14} aria-hidden />
							) : (
								<Workflow size={14} aria-hidden />
							)}
							{caller}
							<time dateTime={new Date(createdAt).toISOString()}>
								{date.format(createdAt)}
							</time>
						</span>
						<span className={s.label}>{label}</span>
					</Button>
				)
			})}
			{error ? (
				<span role="alert">{error}</span>
			) : next ? (
				<Button
					variant="ghost"
					disabled={next === beforeSeq}
					onClick={() => setBeforeSeq(next)}
				>
					{t('加载较早记录')}
				</Button>
			) : null}
		</section>
	)
}
