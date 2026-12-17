import type { CrewRoleDto, SessionSummaryDto } from '@novelive/creator/contract'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { display } from '../../format/display'
import { humanizeError } from '../../format/errors'
import {
	CREW_ROLE_META,
	ExpandableSearch,
	RoleAvatar,
	ScrollArea,
	SessionListItem,
	Skeleton,
	StatusWord,
} from '../../kit'
import { call } from './api'
import { useSessions } from './host'
import { stripRolePrefix } from './presentation'
import s from './Sessions.module.css'
import { TurnHistory } from './TurnHistory'

async function roles(workId: string) {
	const { roles } = await call('crew.overview', { workId })
	return Promise.all(
		roles.map(async ({ role, status, activeSessionId, activities }) => {
			// 有活动时概览优先展示活动会话，未必是最近更新的那条。
			const latest = activeSessionId
				? (await call('session.list', { workId, role, limit: 1 })).sessions[0]
				: activities?.[0]
			return { role, status, latest }
		}),
	)
}

async function history(workId: string, role: CrewRoleDto) {
	// 按 session.list 的更新时间倒序接续当前成员的各页，不按状态分组。
	const page = await call('session.list', { workId, role })
	while (page.nextCursor) {
		const next = await call('session.list', {
			workId,
			role,
			cursor: page.nextCursor,
		})
		page.sessions.push(...next.sessions)
		page.nextCursor = next.nextCursor
	}
	return page.sessions
}

function topic(session: SessionSummaryDto) {
	const label = CREW_ROLE_META[session.role].label
	const title = stripRolePrefix(display(session.title), label)
	if (title && title !== label) return title
	return (
		display(session.lastTextPreview) ||
		display(session.focus?.label) ||
		display(session.currentAction)
	)
}

export function SwitchList({
	view,
	workId,
	role,
	sessionId,
	onReturn,
}: {
	view: 'list' | 'roles'
	workId: string
	role: CrewRoleDto
	sessionId?: string
	onReturn: () => void
}) {
	const { open } = useSessions()
	const { t, i18n } = useTranslation('sessions')
	const [members, setMembers] =
		useState<
			{
				role: CrewRoleDto
				status: SessionSummaryDto['status']
				latest?: SessionSummaryDto
			}[]
		>()
	const [sessions, setSessions] = useState<SessionSummaryDto[]>()
	const [query, setQuery] = useState('')
	const [error, setError] = useState<string>()
	useEffect(() => {
		const fail = (reason: unknown) => setError(humanizeError(reason).message)
		if (view === 'roles') roles(workId).then(setMembers, fail)
		else history(workId, role).then(setSessions, fail)
	}, [view, workId, role])
	const statusLabels = {
		idle: { text: t('空闲', { ns: 'studio' }), tone: 'neutral' },
		done: { text: t('已完成', { ns: 'studio' }), tone: 'neutral' },
		running: { text: t('运行'), tone: 'accent' },
		waiting_confirm: { text: t('待确认'), tone: 'warning' },
		interrupted: { text: t('中断'), tone: 'neutral' },
		error: { text: t('出错'), tone: 'danger' },
	} as const
	function badge(status: SessionSummaryDto['status']) {
		const { tone, text } = statusLabels[status]
		return <StatusWord tone={tone}>{text}</StatusWord>
	}
	const search = query.trim().toLocaleLowerCase()
	const date = new Intl.DateTimeFormat(i18n.language, {
		dateStyle: 'medium',
		timeStyle: 'short',
		hourCycle: 'h23',
	})
	return (
		<ScrollArea
			className={s.scroll}
			testId={view === 'roles' ? 'session-roles' : 'session-list'}
		>
			{error ? (
				<span role="alert" className={s.error}>
					{error}
				</span>
			) : (
				!members && !sessions && <Skeleton />
			)}
			{members && <div className={s.history}>{t('切换角色')}</div>}
			{members?.map(({ role: member, status, latest }) => (
				<SessionListItem
					key={member}
					testId={`session-role-${member}`}
					leading={<RoleAvatar role={member} size="sm" decorative />}
					active={member === role}
					title={CREW_ROLE_META[member].label}
					subtitle={latest && topic(latest)}
					status={badge(status)}
					onClick={() =>
						member === role
							? onReturn()
							: open({ workId, role: member, sessionId: latest?.sessionId })
					}
				/>
			))}
			{sessions && (
				<div className={`${s.history} ${s.actions}`}>
					{t('会话历史 · {{n}}', { n: sessions.length })}
					{sessions.length > 20 && (
						<ExpandableSearch size="header" value={query} onChange={setQuery} />
					)}
				</div>
			)}
			{sessions?.map((row) => {
				const title = topic(row)
				if (search && !title.toLocaleLowerCase().includes(search)) return null
				const updated = date.format(row.updatedAt)
				const status =
					row.status !== 'error' && row.pendingConfirmCount
						? 'waiting_confirm'
						: row.status
				return (
					<SessionListItem
						key={row.sessionId}
						testId={`session-row-${row.sessionId}`}
						active={row.sessionId === sessionId}
						title={title || updated}
						subtitle={title ? updated : undefined}
						status={badge(status)}
						tone={
							status === 'error'
								? 'error'
								: status === 'waiting_confirm'
									? 'warning'
									: 'default'
						}
						onClick={() =>
							row.sessionId === sessionId
								? onReturn()
								: open({ workId, role, sessionId: row.sessionId })
						}
					/>
				)
			})}
			{sessions && sessionId && !search && (
				<TurnHistory workId={workId} sessionId={sessionId} role={role} />
			)}
		</ScrollArea>
	)
}
