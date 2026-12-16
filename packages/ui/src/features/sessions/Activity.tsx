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
type Part = {
	id: string
	title: string
	rows: Result['rows']
	extra?: ReactNode
}
export type ActivityPart = Part & {
	kind: Result['kind'] | 'thinking' | 'running'
}

export function cardActivity(id: string, card: Card): ActivityPart {
	return {
		id,
		title: card.title,
		kind: card.kind === 'sync_notice' ? 'sync' : 'running',
		rows: [{ label: card.summary }, ...(card.fields ?? [])],
	}
}

const icons = {
	read: BookOpen,
	write: PenLine,
	sync: RefreshCw,
	thinking: Brain,
	running: Wrench,
}
export function Activity({
	workId,
	parts,
}: {
	workId: string
	parts: ActivityPart[]
}) {
	const { t } = useTranslation('sessions')
	const { SourceLink } = useSessions()
	const [open, toggle] = useState(false)
	const first = parts[0]
	const title =
		parts.length === 1
			? display(first.title)
			: first.kind === 'read'
				? t('查看了 {{count}} 项资料', { count: parts.length })
				: first.kind === 'sync'
					? t('同步了 {{count}} 条进展', { count: parts.length })
					: t('完成了 {{count}} 项操作', { count: parts.length })
	return (
		<div
			className={s.activity}
			data-testid="session-activity"
			data-kind={first.kind}
		>
			<Button
				variant="unstyled"
				icon={icons[first.kind]}
				aria-expanded={open}
				onClick={() => toggle(!open)}
				className={s.toggle}
			>
				<span>{title}</span>
				<ChevronRight size={14} aria-hidden="true" className={s.arrow} />
			</Button>
			<Collapse open={open}>
				{open && (
					<div className={s.detail}>
						{parts.map((part) => (
							<div key={part.id} className={s.part}>
								{parts.length > 1 && <strong>{display(part.title)}</strong>}
								{!part.rows.length && <span>{t('没有匹配结果')}</span>}
								{Array.from(part.rows.entries(), ([position, item]) => {
									const label = display(item.label)
									const value = display(item.value)
									return (
										<div
											key={`${part.id}:${position}`}
											className={s.resultLine}
										>
											{item.cachePath && (
												<Tile
													variant="thumb"
													ariaLabel={label}
													src={imageUrl(item.cachePath)}
												/>
											)}
											{item.citation ? (
												<SourceLink
													workId={workId}
													label={label}
													excerpt={value}
													citation={item.citation}
												/>
											) : (
												<div>
													<span>{label}</span>
													{value && <div>{value}</div>}
												</div>
											)}
										</div>
									)
								})}
								{part.extra}
							</div>
						))}
					</div>
				)}
			</Collapse>
		</div>
	)
}
