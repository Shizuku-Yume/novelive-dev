import { CircleAlert, type LucideIcon, TriangleAlert } from 'lucide-react'
import type {
	HTMLAttributes,
	KeyboardEvent,
	MouseEvent,
	ReactNode,
} from 'react'
import { ProgressMeter } from '../content/ProgressMeter'
import styles from './CrewCard.module.css'

export type CrewCardKind = 'info' | 'task' | 'confirm' | 'error'

export interface CrewCardProps {
	kind?: CrewCardKind
	title: string
	subtitle?: string
	eyebrow?: string
	icon?: LucideIcon
	badge?: ReactNode
	children?: ReactNode
	actions?: ReactNode
	footer?: ReactNode
	progress?: number
	progressActive?: boolean
	onClick?: () => void
	className?: string
	testId?: string
}

function isNestedInteractiveTarget(
	target: EventTarget | null,
	currentTarget: HTMLElement,
): boolean {
	if (!(target instanceof Element)) return false
	const interactive = target.closest(
		'button, a, input, select, textarea, [role="button"], [role="link"]',
	)
	return interactive !== null && interactive !== currentTarget
}

export function CrewCard({
	kind = 'info',
	title,
	subtitle,
	eyebrow,
	icon,
	badge,
	children,
	actions,
	footer,
	progress,
	progressActive,
	onClick,
	className,
	testId,
}: CrewCardProps) {
	const Icon: LucideIcon | undefined =
		icon ??
		(kind === 'confirm'
			? TriangleAlert
			: kind === 'error'
				? CircleAlert
				: undefined)

	const kindClass = {
		info: undefined,
		task: undefined,
		confirm: styles.kindConfirm,
		error: styles.kindError,
	}[kind]

	const content = (
		<>
			<div className={styles.header}>
				{Icon && (
					<span className={styles.iconWrap} aria-hidden="true">
						<Icon size={16} strokeWidth={1.8} />
					</span>
				)}
				<div className={styles.heading}>
					{eyebrow && <div className={styles.eyebrow}>{eyebrow}</div>}
					<div className={styles.title}>{title}</div>
					{subtitle && <div className={styles.subtitle}>{subtitle}</div>}
				</div>
				{badge && <div className={styles.badge}>{badge}</div>}
			</div>

			{children !== undefined && children !== null && (
				<div className={styles.body}>{children}</div>
			)}

			{actions && <div className={styles.actions}>{actions}</div>}

			{progress !== undefined && (
				<div className={styles.progress}>
					<ProgressMeter
						value={progress}
						size="sm"
						active={progressActive}
						ariaLabel={title}
					/>
				</div>
			)}

			{footer && <div className={styles.footer}>{footer}</div>}
		</>
	)

	const baseClass = [
		'nl-card',
		styles.card,
		kindClass,
		onClick !== undefined && 'nl-card-interactive',
		className,
	]
		.filter(Boolean)
		.join(' ')

	if (onClick === undefined) {
		return (
			<div className={baseClass} data-kind={kind} data-testid={testId}>
				{content}
			</div>
		)
	}

	const interaction: HTMLAttributes<HTMLDivElement> = {
		role: 'button',
		tabIndex: 0,
		onClick: (event: MouseEvent<HTMLDivElement>) => {
			if (isNestedInteractiveTarget(event.target, event.currentTarget)) return
			onClick()
		},
		onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
			if (
				(event.key === 'Enter' || event.key === ' ') &&
				event.target === event.currentTarget
			) {
				event.preventDefault()
				onClick()
			}
		},
	}

	return (
		<div
			{...interaction}
			className={baseClass}
			data-kind={kind}
			data-testid={testId}
		>
			{content}
		</div>
	)
}
