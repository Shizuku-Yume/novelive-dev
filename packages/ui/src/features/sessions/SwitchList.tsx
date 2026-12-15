import type { SessionSummaryDto } from '@novelive/creator/contract'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { humanizeError } from '../../format/errors'
import {
	CREW_ROLE_META,
	RoleAvatar,
	ScrollArea,
	SessionListItem,
	StatusWord,
} from '../../kit'
import { call } from './api'
import { useSessions } from './host'
import { display, stripRolePrefix } from './presentation'
import s from './Sessions.module.css'

async function list(workId: string) {
	const [series, page] = await Promise.all([
		call('crew.series', { workId }),
		call('session.list', { workId }),
	])
	while (page.nextCursor) {
		const next = await call('session.list', { workId, cursor: page.nextCursor })
		page.sessions.push(...next.sessions)
		page.nextCursor = next.nextCursor
	}
	return { volumes: series.volumes, sessions: page.sessions }
}
export function SwitchList({
	workId,
	sessionId,
}: {
	workId: string
	sessionId?: string
}) {
	const { open } = useSessions()
	const { t } = useTranslation('sessions')
	const [data, setData] = useState<Awaited<ReturnType<typeof list>>>()
	const [error, setError] = useState<string>()
	useEffect(() => {
		list(workId).then(setData, (reason) =>
			setError(humanizeError(reason).message),
		)
	}, [workId])
	const groups = [
		t('待处理或出错'),
		t('运行中'),
		t('已中断'),
		t('历史'),
		t('专项讨论'),
	]
	const domains = {
		style: t('画风'),
		location: t('地点'),
		character: t('角色'),
		chapter: t('章节插图'),
		cg: t('章节插图'),
	}
	function group(row: SessionSummaryDto) {
		if (row.anchorKind === 'rule_topic') return groups[4]
		if (
			row.status === 'waiting_confirm' ||
			row.status === 'error' ||
			row.pendingConfirmCount
		)
			return groups[0]
		if (row.status === 'running') return groups[1]
		if (row.status === 'interrupted') return groups[2]
		return groups[3]
	}
	function domain({ anchorKind, anchorId, role }: SessionSummaryDto) {
		if (role === 'painter' || role === 'art_supervisor')
			return domains[anchorKind as keyof typeof domains] ?? t('其他素材')
		if (anchorKind === 'chapter')
			return (
				data?.volumes.find((volume) =>
					volume.works.some(
						(w) =>
							w.workId === workId &&
							w.chapters.some((ch) => ch.chapterId === anchorId),
					),
				)?.title ?? t('历史章节')
			)
		return ''
	}
	const statusLabels = {
		running: { text: t('运行中'), tone: 'accent' as const },
		waiting_confirm: { text: t('待确认'), tone: 'warning' as const },
		interrupted: { text: t('已中断'), tone: 'neutral' as const },
		error: { text: t('出错'), tone: 'danger' as const },
	}
	function entry(row: SessionSummaryDto) {
		const chapter = data?.volumes
			.flatMap((v) => v.works)
			.find((w) => w.workId === workId)
			?.chapters.find((ch) => ch.chapterId === row.anchorId)
		const roleLabel = CREW_ROLE_META[row.role].label
		const badge =
			row.status in statusLabels
				? statusLabels[row.status as keyof typeof statusLabels]
				: undefined
		return (
			<SessionListItem
				key={row.sessionId}
				leading={<RoleAvatar role={row.role} size="sm" />}
				active={row.sessionId === sessionId}
				title={roleLabel}
				subtitle={
					chapter?.title ?? stripRolePrefix(display(row.title), roleLabel)
				}
				currentAction={display(row.currentAction)}
				status={
					badge ? (
						<StatusWord tone={badge.tone}>{badge.text}</StatusWord>
					) : undefined
				}
				tone={
					row.status === 'error'
						? 'error'
						: row.status === 'waiting_confirm'
							? 'warning'
							: 'default'
				}
				onClick={() =>
					open({ workId, role: row.role, sessionId: row.sessionId })
				}
			/>
		)
	}
	return (
		<ScrollArea
			className={s.scroll}
			viewportClassName={s.listViewport}
			testId="session-list"
		>
			{error && (
				<span role="alert" className={s.error}>
					{error}
				</span>
			)}
			{groups.map((label) => {
				const rows = data?.sessions.filter((row) => group(row) === label)
				if (!rows?.length) return null
				const sections = Array.from(new Set(rows.map(domain)))
				return (
					<section key={label} className={s.group}>
						<h3>{label}</h3>
						{sections.map((title) => {
							const entries = rows
								.filter((row) => domain(row) === title)
								.map(entry)
							return title ? (
								<SessionListItem
									key={title}
									title={title}
									collapsible
									defaultExpanded
									details={entries}
								/>
							) : (
								entries
							)
						})}
					</section>
				)
			})}
		</ScrollArea>
	)
}
