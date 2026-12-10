import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import { scoped } from '../i18n'
import { IconButton } from './Button'
import { usePresence, useRetained } from './Motion'
import { ScrollArea } from './ScrollArea'
import styles from './SideDrawer.module.css'

const t = scoped('components')

export type SideDrawerMode = 'overlay' | 'inline'

export interface SideDrawerProps {
	open: boolean
	title: string
	subtitle?: string
	onClose: () => void
	children: ReactNode
	width?: number
	mode?: SideDrawerMode
	headerExtra?: ReactNode
	footer?: ReactNode
	closeOnScrim?: boolean
	className?: string
	testId?: string
}

export function SideDrawer({
	open,
	title,
	subtitle,
	onClose,
	children,
	width = 380,
	mode = 'overlay',
	headerExtra,
	footer,
	closeOnScrim = true,
	className,
	testId,
}: SideDrawerProps) {
	const { mounted, state } = usePresence(open, 140)
	const shown = useRetained(
		{ title, subtitle, children, width, headerExtra, footer },
		open,
	)
	const headingId = useId()

	useEffect(() => {
		if (!open || mode !== 'overlay') return
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.stopPropagation()
				onClose()
			}
		}
		window.addEventListener('keydown', onKey)
		return () => window.removeEventListener('keydown', onKey)
	}, [open, mode, onClose])

	if (!mounted) return null

	const motionClass = state === 'enter' ? styles.panelEnter : styles.panelExit

	const header = (
		<div className={styles.header}>
			<div className={styles.titleGroup}>
				<h2 id={headingId} className={styles.title}>
					{shown.title}
				</h2>
				{shown.subtitle && <p className={styles.subtitle}>{shown.subtitle}</p>}
			</div>
			{shown.headerExtra && (
				<div className={styles.headerExtra}>{shown.headerExtra}</div>
			)}
			<IconButton
				icon={X}
				label={t('关闭')}
				size={30}
				iconSize={16}
				onClick={onClose}
			/>
		</div>
	)

	const body = (
		<ScrollArea
			className={styles.scroll}
			viewportStyle={{ padding: '16px 18px' }}
		>
			<div className={styles.body}>{shown.children}</div>
		</ScrollArea>
	)

	const footerNode = shown.footer ? (
		<div className={styles.footer}>{shown.footer}</div>
	) : null

	if (mode === 'inline') {
		return (
			<aside
				aria-labelledby={headingId}
				data-mode="inline"
				data-testid={testId}
				className={[styles.panel, styles.panelInline, motionClass, className]
					.filter(Boolean)
					.join(' ')}
				style={{ width: shown.width }}
			>
				{header}
				{body}
				{footerNode}
			</aside>
		)
	}

	return createPortal(
		<div className={styles.overlayRoot}>
			<div
				aria-hidden="true"
				className={`${styles.scrim} ${state === 'enter' ? styles.scrimEnter : styles.scrimExit}`}
				onClick={closeOnScrim ? onClose : undefined}
			/>
			<div
				role="dialog"
				aria-modal="true"
				aria-labelledby={headingId}
				data-mode="overlay"
				data-testid={testId}
				className={[styles.panel, styles.panelOverlay, motionClass, className]
					.filter(Boolean)
					.join(' ')}
				style={{ width: shown.width }}
			>
				{header}
				{body}
				{footerNode}
			</div>
		</div>,
		document.body,
	)
}
