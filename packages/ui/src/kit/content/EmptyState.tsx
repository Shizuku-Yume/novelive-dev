import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import styles from './EmptyState.module.css'

/** 空态：无卡框（borderless/transparent），56px 下沉图标盒 + 标题 + 一行说明 */
export function EmptyState({
	icon: Icon,
	text,
	title,
	actions,
	className,
	testId,
}: {
	icon: LucideIcon
	text: string
	title?: string
	actions?: ReactNode
	className?: string
	testId?: string
}) {
	return (
		<div
			className={[styles.empty, className].filter(Boolean).join(' ')}
			data-testid={testId}
		>
			<span className={styles.icon}>
				<Icon aria-hidden="true" size={28} strokeWidth={1.8} />
			</span>
			{title && <h2 className={styles.title}>{title}</h2>}
			<p className={styles.text}>{text}</p>
			{actions && <div className={styles.actions}>{actions}</div>}
		</div>
	)
}
