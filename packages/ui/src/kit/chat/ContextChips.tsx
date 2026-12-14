import { X } from 'lucide-react'
import { scoped } from '../../i18n'
import styles from './ContextChips.module.css'

const t = scoped('kit')

export interface ContextChipItem {
	readonly id: string
	readonly label: string
	readonly kind?: string
}

export interface ContextChipsProps {
	items: readonly ContextChipItem[]
	onRemove?: (id: string) => void
	removeLabel?: string
	className?: string
	testId?: string
}

/** 会话上下文标签条：输入条上方的一行可移除定位标签（章、素材、图层等），
    --radius-tag 小胶囊；kind 作为安静的前缀分类。 */
export function ContextChips({
	items,
	onRemove,
	removeLabel,
	className,
	testId,
}: ContextChipsProps) {
	if (items.length === 0) return null
	return (
		<div
			className={[styles.chips, className].filter(Boolean).join(' ')}
			data-testid={testId}
		>
			{items.map((item) => (
				<span key={item.id} className={styles.chip}>
					{item.kind ? <span className={styles.kind}>{item.kind}</span> : null}
					<span className={styles.label} title={item.label}>
						{item.label}
					</span>
					{onRemove ? (
						<button
							type="button"
							className={styles.remove}
							aria-label={removeLabel ?? t('移除定位焦点')}
							onClick={() => onRemove(item.id)}
						>
							<X size={12} strokeWidth={1.8} aria-hidden="true" />
						</button>
					) : null}
				</span>
			))}
		</div>
	)
}
