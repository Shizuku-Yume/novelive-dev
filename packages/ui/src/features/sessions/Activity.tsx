import type { SessionEntryDto } from '@novelive/creator/contract'
import {
	BookOpen,
	Brain,
	ChevronRight,
	PenLine,
	RefreshCw,
	Wrench,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { display } from '../../format/display'
import { Button, Collapse, Tile } from '../../kit'
import s from './Activity.module.css'
import { imageUrl } from './api'
import { useSessions } from './host'

type Result = NonNullable<SessionEntryDto['activity']>
type Card = NonNullable<SessionEntryDto['card']>
type Row = Result['rows'][number]
export type ActivityPart = {
	id: string
	title: string
	live?: boolean
} & (
	| { kind: 'thinking'; summary?: string }
	| {
			kind: Result['kind'] | 'tool'
			layout: Result['layout']
			rows: Row[]
			extra?: ReactNode
	  }
)

export function cardActivity(id: string, card: Card): ActivityPart {
	return {
		id,
		title: card.title,
		kind: card.kind === 'sync_notice' ? 'sync' : 'tool',
		layout: 'fields',
		rows: [
			...(card.summary !== card.title ? [{ label: card.summary }] : []),
			...(card.fields ?? []),
		],
	}
}

const icons = {
	read: BookOpen,
	write: PenLine,
	sync: RefreshCw,
	thinking: Brain,
	tool: Wrench,
}

function Results({
	workId,
	layout,
	rows,
}: {
	workId: string
	layout: Result['layout']
	rows: Row[]
}) {
	const { t } = useTranslation('sessions')
	const { SourceLink } = useSessions()
	return (
		<div className={s.results} data-layout={layout}>
			{Array.from(rows.entries(), ([position, row]) => {
				const { label, value, step, cachePath, citation } = row
				if (layout === 'steps' && step)
					return (
						<div key={position} className={s.step}>
							<span className={s.index}>{step.index}</span>
							<span className={s.label}>{label}</span>
							<span className={s.role}>{display(step.role)}</span>
							<span className={s.gate}>{display(step.gate)}</span>
						</div>
					)
				return (
					<div
						key={position}
						className={s.result}
						data-image={cachePath ? true : undefined}
						data-reference={citation ? true : undefined}
					>
						{cachePath && (
							<Tile
								variant="thumb"
								fit="contain"
								alt={label}
								src={imageUrl(cachePath)}
							/>
						)}
						<div className={s.copy} data-pair={Boolean(value && label)}>
							<div className={s.label}>
								{label}
								{citation && (
									<SourceLink
										workId={workId}
										label={t('查看原文')}
										citation={citation}
									/>
								)}
							</div>
							{value && <div className={s.value}>{value}</div>}
						</div>
					</div>
				)
			})}
		</div>
	)
}

function Disclosure({
	open,
	toggle,
	children,
}: {
	open: boolean
	toggle: () => void
	children: ReactNode
}) {
	return (
		<Button
			variant="unstyled"
			aria-expanded={open}
			onClick={toggle}
			className={s.line}
		>
			<ChevronRight
				size={14}
				strokeWidth={1.8}
				aria-hidden="true"
				className={s.arrow}
			/>
			{children}
		</Button>
	)
}

function Operation({
	workId,
	part,
	open,
	toggle,
}: {
	workId: string
	part: ActivityPart
	open: boolean
	toggle: () => void
}) {
	const { t } = useTranslation('sessions')
	const Icon = icons[part.kind]
	const title = display(part.title)
	let body: ReactNode
	let preview: string | undefined
	if (part.kind === 'thinking') {
		preview = part.summary
		if (preview) body = <div className={s.thought}>{preview}</div>
	} else {
		const rows = part.rows
			.map((row) => ({
				...row,
				label: display(row.label),
				value: display(row.value),
			}))
			.filter(
				(row) =>
					row.label || row.value || row.citation || row.cachePath || row.step,
			)
		if (rows.length || part.extra) {
			if (part.layout === 'source')
				preview = rows.find((row) => row.citation)?.value
			else if (part.layout !== 'media')
				preview = rows[0]?.value || rows[0]?.label
			body = (
				<>
					<Results workId={workId} layout={part.layout} rows={rows} />
					{part.extra}
				</>
			)
		} else if (part.kind === 'read') {
			preview = t('没有匹配结果')
		}
	}
	const heading = (
		<>
			<Icon className={s.icon} size={14} strokeWidth={1.8} aria-hidden="true" />
			<span className={s.caption}>
				<span className={part.live ? 'ink-shimmer' : s.name}>{title}</span>
				{!open && preview && !title.includes(preview) && (
					<span className={s.preview}>{preview}</span>
				)}
			</span>
		</>
	)
	return (
		<div data-kind={part.kind}>
			{body ? (
				<>
					<Disclosure open={open} toggle={toggle}>
						{heading}
					</Disclosure>
					<Collapse open={open}>
						{open && <div className={s.detail}>{body}</div>}
					</Collapse>
				</>
			) : (
				<div className={s.line}>{heading}</div>
			)}
		</div>
	)
}

export function Activity({
	workId,
	parts,
}: {
	workId: string
	parts: ActivityPart[]
}) {
	const { t } = useTranslation('sessions')
	const [open, setOpen] = useState(false)
	const [expanded, setExpanded] = useState(() => new Set<string>())
	const single = parts.length === 1
	const operation = (part: ActivityPart) => {
		const shown = expanded.has(part.id)
		return (
			<Operation
				key={part.id}
				workId={workId}
				part={part}
				open={shown}
				toggle={() => {
					const next = new Set(expanded)
					if (shown) next.delete(part.id)
					else next.add(part.id)
					setExpanded(next)
					// 单条变成多条时，保留用户已展开的结果。
					if (single) setOpen(!shown)
				}}
			/>
		)
	}
	const counts = new Map<ActivityPart['kind'], number>()
	for (const { kind, live } of parts)
		if (!live) counts.set(kind, (counts.get(kind) ?? 0) + 1)
	const labels = {
		thinking: t('思考'),
		read: t('查阅'),
		write: t('写入'),
		sync: t('同步'),
		tool: t('工具'),
	}
	const last = parts[parts.length - 1]
	const CurrentIcon = icons[last.kind]
	return (
		<div
			className={s.activity}
			data-testid="session-activity"
			data-kind={single ? last.kind : 'group'}
		>
			{single ? (
				operation(last)
			) : (
				<>
					<Disclosure open={open} toggle={() => setOpen(!open)}>
						<span className={s.overview}>
							{Array.from(counts, ([kind, count]) => {
								const Icon = icons[kind]
								return (
									<span className={s.count} key={kind}>
										<Icon
											className={s.icon}
											size={14}
											strokeWidth={1.8}
											aria-hidden="true"
										/>
										{labels[kind]} <b>{count}</b>
									</span>
								)
							})}
							{!open && last.live && (
								<span className={s.count}>
									<CurrentIcon
										className={s.icon}
										size={14}
										strokeWidth={1.8}
										aria-hidden="true"
									/>
									<span className="ink-shimmer">{display(last.title)}</span>
								</span>
							)}
						</span>
					</Disclosure>
					<Collapse open={open}>
						{open && <div className={s.rail}>{parts.map(operation)}</div>}
					</Collapse>
				</>
			)}
		</div>
	)
}
