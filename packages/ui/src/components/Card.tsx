import {
	CircleAlert,
	CircleCheck,
	Clapperboard,
	Clock,
	type LucideIcon,
} from 'lucide-react'
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react'
import { scoped } from '../i18n'
import styles from './Card.module.css'
import { StatusTag, type StatusTagTone } from './StatusTag'

const t = scoped('components')

export function Card({
	className,
	children,
	onClick,
	role,
	tabIndex,
	onKeyDown,
	...rest
}: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) {
	if (onClick === undefined) {
		const passthrough: HTMLAttributes<HTMLDivElement> = {
			role,
			tabIndex,
			onKeyDown,
		}
		return (
			<div
				{...rest}
				{...passthrough}
				className={['glass-panel', styles.card, className]
					.filter(Boolean)
					.join(' ')}
			>
				{children}
			</div>
		)
	}
	const handleKeyDown: HTMLAttributes<HTMLDivElement>['onKeyDown'] = (
		event,
	) => {
		if (
			(event.key === 'Enter' || event.key === ' ') &&
			event.target === event.currentTarget
		) {
			event.preventDefault()
			onClick(event as unknown as Parameters<NonNullable<typeof onClick>>[0])
		}
		onKeyDown?.(event)
	}
	const interaction: HTMLAttributes<HTMLDivElement> = {
		role: role ?? 'button',
		tabIndex: tabIndex ?? 0,
		onClick,
		onKeyDown: handleKeyDown,
	}
	return (
		<div
			{...rest}
			{...interaction}
			className={['glass-panel', styles.card, 'nl-card-interactive', className]
				.filter(Boolean)
				.join(' ')}
		>
			{children}
		</div>
	)
}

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
		<StatusTag
			tone={tone}
			icon={meta.icon}
			className="label-caps label-caps-zh"
		>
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
				<span className={`label-caps label-caps-zh ${styles.publishedQuiet}`}>
					<CircleCheck size={13} strokeWidth={1.8} aria-hidden="true" />
					{t('已发布')}
				</span>
			)}
			{attention ? (
				<StatusTag
					tone="error"
					icon={attentionMeta.icon}
					className="label-caps label-caps-zh"
				>
					{attentionMeta.label}
				</StatusTag>
			) : null}
		</span>
	)
}

export function ProgressBar({
	value,
	height = 6,
	active,
	label,
	tone,
}: {
	/** 已完成的真实比例；undefined = 进度未知的不定态（不显示虚构百分比）。 */
	value?: number
	height?: number
	active?: boolean
	label?: string
	/** `'muted'`：仅对不定态生效，填充降为变体色，用于会话列表等密集场景。 */
	tone?: 'muted'
}) {
	// 不定态（value 缺省）没有真实比例可言：省略 aria-valuenow——
	// ARIA progressbar 语义里这就是 indeterminate，绝不谎报一个百分比；
	// 视觉上是 32% 短段在轨道内滑动（progress-indeterminate），
	// 不是一条 100% 实色满条冒充「已完成」。
	const percent =
		value === undefined
			? undefined
			: Math.round(Math.max(0, Math.min(1, value)) * 100)
	const indeterminate = percent === undefined
	// 不定态不挂 styles.fill：全局类自带宽度/底色，避免与 .fill 同级规则
	// 依赖打包顺序；determinate 才用 scaleX 宽度 + active 扫光。
	const fillClass = indeterminate
		? [
				'progress-indeterminate',
				tone === 'muted' && 'progress-indeterminate-muted',
			]
				.filter(Boolean)
				.join(' ')
		: [styles.fill, active && 'progress-sheen'].filter(Boolean).join(' ')
	return (
		<div
			className={styles.track}
			style={{ height }}
			role="progressbar"
			aria-label={label}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={percent}
		>
			<div
				className={fillClass}
				style={{
					transform:
						percent === undefined ? undefined : `scaleX(${percent / 100})`,
				}}
			/>
		</div>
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

export function SectionLabel({ children }: { children: ReactNode }) {
	return (
		<div className={`label-caps label-caps-zh ${styles.section}`}>
			{children}
		</div>
	)
}
