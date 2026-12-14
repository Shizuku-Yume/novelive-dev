import { ChevronLeft, ChevronRight } from 'lucide-react'
import { scoped } from '../../i18n'
import styles from './Pagination.module.css'

const t = scoped('kit')

/** 分页（章节/列表较长时） */
export function Pagination({
	page,
	total,
	onChange,
	className,
}: {
	page: number
	total: number
	onChange: (page: number) => void
	className?: string
}) {
	return (
		<div className={[styles.pagination, className].filter(Boolean).join(' ')}>
			<button
				type="button"
				className={styles.pageButton}
				aria-label={t('上一页')}
				disabled={page <= 1}
				onClick={() => onChange(page - 1)}
			>
				<ChevronLeft size={18} strokeWidth={1.8} aria-hidden="true" />
			</button>
			<span className={`label-caps ${styles.pageReadout}`}>
				{page} / {total}
			</span>
			<button
				type="button"
				className={styles.pageButton}
				aria-label={t('下一页')}
				disabled={page >= total}
				onClick={() => onChange(page + 1)}
			>
				<ChevronRight size={18} strokeWidth={1.8} aria-hidden="true" />
			</button>
		</div>
	)
}
