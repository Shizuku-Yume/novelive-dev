import {
	CircleAlert,
	CircleCheck,
	Clapperboard,
	Clock,
	type LucideIcon,
} from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { scoped } from '../../i18n'
import styles from './Chip.module.css'
import { StatusTag, type StatusTagTone } from './StatusTag'

const t = scoped('kit')

export type ChapterStatus = 'published' | 'producing' | 'waiting'

export interface StatusMetaItem {
	readonly label: string
	readonly icon: LucideIcon
	readonly color: string
	readonly bg: string
}

export const statusMeta: Record<ChapterStatus, StatusMetaItem> = {
	published: {
		get label() {
			return t('已发布')
		},
		icon: CircleCheck,
		color: 'var(--color-success)',
		bg: 'var(--color-success-container)',
	},
	producing: {
		get label() {
			return t('制作中')
		},
		icon: Clapperboard,
		color: 'var(--color-primary)',
		bg: 'var(--accent-wash)',
	},
	waiting: {
		get label() {
			return t('等待')
		},
		icon: Clock,
		color: 'var(--color-outline)',
		bg: 'var(--color-surface-container-high)',
	},
}

/** 「需要处理」标记：不是状态，可单独挂在已发布章上 */
export const attentionMeta: StatusMetaItem = {
	get label() {
		return t('需要处理')
	},
	icon: CircleAlert,
	color: 'var(--color-on-error-container)',
	bg: 'var(--color-error-container)',
}

export function StatusPill({
	status,
	label,
}: {
	status: ChapterStatus
	label?: string
}) {
	const meta = statusMeta[status]
	const tone: StatusTagTone = (
		{
			published: 'success',
			producing: 'active',
			waiting: 'neutral',
		} as const
	)[status]
	return (
		<StatusTag tone={tone} icon={meta.icon} className={styles.capsText}>
			{label ?? meta.label}
		</StatusTag>
	)
}

/** 章节列表里的状态：默认态“已发布”只用一行安静的小字，其余状态用 StatusPill；
    attention 为真时在旁边加一枚「需要处理」标记（章仍保持原状态）。 */
export function ChapterStatusMark({
	status,
	attention,
}: {
	status: ChapterStatus
	attention?: boolean
}) {
	return (
		<span className={styles.statusMark}>
			{status !== 'published' ? (
				<StatusPill status={status} />
			) : (
				<span className={styles.publishedQuiet}>
					<CircleCheck size={13} strokeWidth={1.8} aria-hidden="true" />
					{t('已发布')}
				</span>
			)}
			{attention ? (
				<StatusTag
					tone="error"
					icon={attentionMeta.icon}
					className={styles.capsText}
				>
					{attentionMeta.label}
				</StatusTag>
			) : null}
		</span>
	)
}

export function Chip({
	children,
	active,
	onClick,
	className,
	style,
	'aria-expanded': ariaExpanded,
	'aria-pressed': ariaPressed,
}: {
	children: ReactNode
	active?: boolean
	onClick?: () => void
	className?: string
	style?: CSSProperties
	'aria-expanded'?: boolean
	'aria-pressed'?: boolean
}) {
	const classes = [
		styles.chip,
		active && styles.chipActive,
		onClick && styles.chipInteractive,
		className,
	]
		.filter(Boolean)
		.join(' ')
	if (onClick) {
		return (
			<button
				type="button"
				onClick={onClick}
				className={classes}
				style={style}
				aria-expanded={ariaExpanded}
				aria-pressed={ariaPressed}
			>
				{children}
			</button>
		)
	}
	return (
		<span className={classes} style={style}>
			{children}
		</span>
	)
}
