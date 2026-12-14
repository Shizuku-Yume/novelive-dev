import styles from './KpiGrid.module.css'

export interface KpiGridItem {
	readonly id: string
	readonly label: string
	readonly value: string | number
	readonly detail?: string
	/** 可选系列色标（1..6 映射 --c1..--c6），与 SeriesChart 系列呼应 */
	readonly accentIndex?: 1 | 2 | 3 | 4 | 5 | 6
}

export interface KpiGridProps {
	items: readonly KpiGridItem[]
	className?: string
	testId?: string
}

/** 指标格：KPI 卡网格（用量页五格：调用 / 输入 / 输出 / 缓存读取 / 图片）。 */
export function KpiGrid({ items, className, testId }: KpiGridProps) {
	return (
		<div
			className={[styles.grid, className].filter(Boolean).join(' ')}
			data-testid={testId}
		>
			{items.map((item) => (
				<div key={item.id} className={styles.card}>
					{item.accentIndex ? (
						<span
							className={styles.accent}
							data-c={item.accentIndex}
							aria-hidden="true"
						/>
					) : null}
					<span className={styles.label}>{item.label}</span>
					<strong className={`tabular-nums ${styles.value}`}>
						{item.value}
					</strong>
					{item.detail ? (
						<span className={styles.detail}>{item.detail}</span>
					) : null}
				</div>
			))}
		</div>
	)
}
