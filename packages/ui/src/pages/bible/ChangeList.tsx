import { ChevronDown } from 'lucide-react'
import { type HTMLAttributes, type KeyboardEvent, useState } from 'react'
import { Chip, Collapse } from '../../components'
import { scoped } from '../../i18n'
import styles from './BiblePage.module.css'
import { type BibleChange, chapterText, isWithinChapter } from './bibleHelpers'
import { labelFor } from './valueFormat'

const t = scoped('bible')

/** role="button" 自定义控件共用按键激活：Enter / Space 转为元素自身 click，
 *  与原生 button 键盘激活行为对齐（同 components/Card.tsx 先例） */
function buttonKeyDown(event: KeyboardEvent<HTMLElement>) {
	if (event.key === 'Enter' || event.key === ' ') {
		event.preventDefault()
		event.currentTarget.click()
	}
}

function changeRows(
	list: readonly BibleChange[],
	chapterCutoff: number | undefined,
	chapterOrder: ReadonlyMap<string, number> | undefined,
) {
	const seen = new Map<string, number>()
	return list.map((change) => {
		const base = `${change.chapterId}-${change.field}-${change.value}`
		const count = (seen.get(base) ?? 0) + 1
		seen.set(base, count)
		return (
			<div key={`${base}-${count}`} className={styles.changeRow}>
				<Chip
					active={isWithinChapter(
						change.chapterId,
						chapterCutoff,
						chapterOrder,
					)}
				>
					{chapterText(change.chapterId, chapterOrder)}
				</Chip>
				<span className={styles.changeField}>{labelFor(change.field)}</span>
				<strong>{change.value}</strong>
			</div>
		)
	})
}

/** 设定变化列表；从第 3 条起平滑折叠 */
export function ChangeList({
	changes,
	chapterCutoff,
	chapterOrder,
}: {
	changes?: readonly BibleChange[]
	chapterCutoff?: number
	chapterOrder?: ReadonlyMap<string, number>
}) {
	const [open, setOpen] = useState(false)
	if (!changes?.length) return null
	const head = changes.slice(0, 2)
	const tail = changes.slice(2)
	// 折叠开关是自定义行（chevron 旋转 + 计数文本），用语义化 div 保持原样式
	const collapseInteraction: HTMLAttributes<HTMLDivElement> = {
		role: 'button',
		tabIndex: 0,
		'aria-expanded': open,
		onClick: () => setOpen((value) => !value),
		onKeyDown: buttonKeyDown,
	}
	return (
		<>
			<div className={styles.changeList}>
				{changeRows(head, chapterCutoff, chapterOrder)}
			</div>
			{tail.length > 0 && (
				<>
					<Collapse open={open}>
						<div className={styles.changeList}>
							{changeRows(tail, chapterCutoff, chapterOrder)}
						</div>
					</Collapse>
					<div className={styles.collapseToggle} {...collapseInteraction}>
						<ChevronDown
							aria-hidden="true"
							size={14}
							strokeWidth={1.8}
							className="nl-chevron"
							data-open={open ? 'true' : 'false'}
						/>
						{open
							? t('收起')
							: t('还有 {{count}} 条变化', { count: tail.length })}
					</div>
				</>
			)}
		</>
	)
}

/** 超过约 4 行的长描述：默认夹住，给出 展开/收起 开关 */
const clampThreshold = 160

export function ClampedText({
	text,
	className,
}: {
	text: string
	className?: string
}) {
	const [expanded, setExpanded] = useState(false)
	const long =
		text.length > clampThreshold || text.trim().split('\n').length > 4
	const classes = [className, long && !expanded && styles.clamped]
		.filter(Boolean)
		.join(' ')
	// 展开/收起是安静文本小钮，用语义化 div 保持原样式
	const clampInteraction: HTMLAttributes<HTMLDivElement> = {
		role: 'button',
		tabIndex: 0,
		'aria-expanded': expanded,
		onClick: () => setExpanded((value) => !value),
		onKeyDown: buttonKeyDown,
	}
	return (
		<div className={styles.clampWrap}>
			<p className={classes}>{text}</p>
			{long && (
				<div className={styles.clampToggle} {...clampInteraction}>
					{expanded ? t('收起') : t('展开')}
				</div>
			)}
		</div>
	)
}
