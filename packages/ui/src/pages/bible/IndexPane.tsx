import { Check, Search } from 'lucide-react'
import {
	type CSSProperties,
	type HTMLAttributes,
	memo,
	useEffect,
	useRef,
} from 'react'
import { ScrollArea, TextInput } from '../../components'
import { scoped } from '../../i18n'
import styles from './BiblePage.module.css'
import { coverGradientVar, coverInkVar } from './bibleHelpers'
import type { BibleStatusFilter } from './useBibleAssetsHub'
import type { IndexRow } from './useBibleProjection'

const t = scoped('bible')

/** 自定义可交互元素的展开属性（与 components/Card 的 interaction 同构）：
 *  默认 role=button + tabIndex + Enter/Space 键盘激活；extra 可覆盖 role
 *  与 aria（如页签的 role=tab / aria-selected）。 */
export function interactionProps(
	onActivate: () => void,
	extra?: HTMLAttributes<HTMLElement>,
): HTMLAttributes<HTMLElement> {
	return {
		role: 'button',
		tabIndex: 0,
		onClick: onActivate,
		onKeyDown: (event) => {
			if (event.key !== 'Enter' && event.key !== ' ') return
			event.preventDefault()
			onActivate()
		},
		...extra,
	}
}

/** 当前分类的状态筛选与未核对/冲突入口。 */
export interface IndexFilters {
	statusFilter: BibleStatusFilter
	filterCounts: Record<BibleStatusFilter, number>
	onStatusFilter: (key: BibleStatusFilter) => void
	unreviewedCount: number
	unreviewedOnly: boolean
	onToggleUnreviewed: () => void
	conflictCount: number
	onFocusFirstConflict: () => void
}

/**
 * 统一状态筛选：全部/过期/占位/待确认/冲突 纯文字切换 + 未核对/冲突计数。
 * 只展示有匹配项或仍被选中的筛选；满幅页签将同一组控件放在档案栏顶部。
 */
export function StatusFilterStrip({
	filters,
	layout,
}: {
	filters: IndexFilters
	layout: 'index' | 'dossier'
}) {
	const allItems: { key: BibleStatusFilter; label: string }[] = [
		{ key: 'all', label: t('全部') },
		{ key: 'stale', label: t('过期') },
		{ key: 'placeholder', label: t('占位') },
		{ key: 'pending', label: t('待确认') },
		{ key: 'conflict', label: t('冲突') },
	]
	const items = allItems.filter(
		(item) =>
			item.key === 'all' ||
			item.key === filters.statusFilter ||
			filters.filterCounts[item.key] > 0,
	)
	const showUnreviewed = filters.unreviewedCount > 0 || filters.unreviewedOnly
	const showConflict = filters.conflictCount > 0
	if (items.length === 1 && !showUnreviewed && !showConflict) return null
	return (
		<div className={styles.statusStrip} data-layout={layout}>
			<div
				className={styles.statusStripGroup}
				role="toolbar"
				aria-label={t('状态筛选')}
			>
				{items.map((item) => {
					const active = filters.statusFilter === item.key
					const count = filters.filterCounts[item.key]
					return (
						<div
							{...interactionProps(() => filters.onStatusFilter(item.key), {
								'aria-pressed': active,
							})}
							key={item.key}
							className={styles.filterBtn}
							data-testid={`bible-filter-${item.key}`}
							data-active={active ? 'true' : undefined}
						>
							<span>{item.label}</span>
							{(count > 0 || active) && (
								<span className={`tabular-nums ${styles.filterCount}`}>
									{count}
								</span>
							)}
						</div>
					)
				})}
			</div>
			{(showUnreviewed || showConflict) && (
				<div className={styles.filterMeta}>
					{showUnreviewed && (
						<div
							{...interactionProps(filters.onToggleUnreviewed, {
								'aria-pressed': filters.unreviewedOnly,
							})}
							className={styles.filterMetaAction}
							data-active={filters.unreviewedOnly ? 'true' : undefined}
							data-testid="bible-unreviewed-filter"
						>
							{t('{{count}} 条未核对', { count: filters.unreviewedCount })}
						</div>
					)}
					{showConflict && (
						<div
							{...interactionProps(filters.onFocusFirstConflict)}
							className={styles.filterMetaAction}
							data-testid="bible-conflict-cta"
						>
							{t('{{count}} 处冲突待处理', { count: filters.conflictCount })}
						</div>
					)}
				</div>
			)}
		</div>
	)
}

/** 索引行头像：有基准肖像图用真图，否则用散列渐变 + 首字符字母徽标——永不渲染一排相同的线框 User 图标 */
function IndexAvatar({
	row,
	portraitUrl,
}: {
	row: IndexRow
	portraitUrl?: string
}) {
	const style = {
		'--avatar-bg': coverGradientVar(row.avatarEntryId ?? row.id),
		'--avatar-ink': coverInkVar(row.avatarEntryId ?? row.id),
	} as CSSProperties
	const initial = (row.title.trim().charAt(0) || '·').toUpperCase()
	return (
		<span className={styles.indexAvatar} style={style} aria-hidden="true">
			{portraitUrl ? (
				<img src={portraitUrl} alt="" decoding="async" loading="lazy" />
			) : (
				initial
			)}
		</span>
	)
}

/** 单行索引行（React.memo）：标题 / 次行 / 状态。
 *  未核对是默认底色不再渲染徽章；已确认留 12px 安静对勾；只有冲突出警示标签。 */
const IndexRowButton = memo(function IndexRowButton({
	row,
	active,
	portraitUrl,
	onSelect,
}: {
	row: IndexRow
	active: boolean
	portraitUrl?: string
	onSelect: (row: IndexRow) => void
}) {
	return (
		<div
			{...interactionProps(() => onSelect(row), {
				'aria-current': active || undefined,
			})}
			className={styles.indexRow}
			data-testid="bible-index-row"
			data-entry-id={row.id}
			data-category={row.category}
			data-unreviewed={row.status === 'candidate' ? 'true' : undefined}
			data-conflict={row.status === 'conflict' ? 'true' : undefined}
			data-active={active ? 'true' : undefined}
		>
			<IndexAvatar row={row} portraitUrl={portraitUrl} />
			<span className={styles.indexRowBody}>
				<span className={styles.indexRowTitle}>{row.title}</span>
				{row.subtitle && (
					<span className={styles.indexRowSub}>{row.subtitle}</span>
				)}
			</span>
			{row.status === 'conflict' ? (
				<span
					className={`nl-tag-quiet ${styles.indexTag} ${styles.indexTagConflict}`}
				>
					{t('冲突')}
				</span>
			) : row.status === 'confirmed' ? (
				<span className={styles.indexCheck} title={t('已确认')}>
					<Check aria-hidden="true" size={12} strokeWidth={2} />
				</span>
			) : null}
		</div>
	)
})

function IndexGroup({
	label,
	rows,
	activeId,
	portraitUrlOf,
	onSelect,
}: {
	label?: string
	rows: readonly IndexRow[]
	activeId: string
	portraitUrlOf: (row: IndexRow) => string | undefined
	onSelect: (row: IndexRow) => void
}) {
	if (!rows.length) return null
	return (
		<div>
			{label && (
				<div className={`label-caps-zh ${styles.indexGroupLabel}`}>{label}</div>
			)}
			{rows.map((row) => (
				<IndexRowButton
					key={`${row.category}/${row.id}`}
					row={row}
					active={activeId === row.id}
					portraitUrl={portraitUrlOf(row)}
					onSelect={onSelect}
				/>
			))}
		</div>
	)
}

/**
 * 264px 索引面板：搜索（`/` 聚焦）置顶，其下是安静的状态切换行，
 * 冲突 → 主要 → 其他分组。章节截止选择器移到了页头（headerControls），
 * 面板不渲染页脚。
 */
export function IndexPane({
	groups,
	activeId,
	searchQuery,
	onSearchChange,
	portraitUrlOf,
	onSelect,
	filters,
}: {
	groups: {
		conflicts: readonly IndexRow[]
		primary: readonly IndexRow[]
		other: readonly IndexRow[]
	}
	activeId: string
	searchQuery: string
	onSearchChange: (query: string) => void
	portraitUrlOf: (row: IndexRow) => string | undefined
	onSelect: (row: IndexRow) => void
	filters: IndexFilters
}) {
	const searchRef = useRef<HTMLDivElement | null>(null)

	// `/` 聚焦搜索框：输入态（input/textarea/contenteditable）内不劫持
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key !== '/') return
			const target = event.target as HTMLElement | null
			if (
				target &&
				(target.tagName === 'INPUT' ||
					target.tagName === 'TEXTAREA' ||
					target.isContentEditable)
			)
				return
			if (event.metaKey || event.ctrlKey || event.altKey) return
			event.preventDefault()
			const input = searchRef.current?.querySelector('input')
			input?.focus()
			input?.select()
		}
		window.addEventListener('keydown', onKey)
		return () => window.removeEventListener('keydown', onKey)
	}, [])

	const empty =
		!groups.conflicts.length && !groups.primary.length && !groups.other.length

	// 只有一个分组可显示时隐藏「其他」组头：冲突/主要/其他三段并存才需要标签
	const visibleGroups = [
		groups.conflicts.length ? ('conflicts' as const) : null,
		groups.primary.length ? ('primary' as const) : null,
		groups.other.length ? ('other' as const) : null,
	].filter(Boolean)
	const singleGroup = visibleGroups.length === 1

	return (
		<aside className={styles.indexPane} data-testid="bible-index">
			<div className={styles.indexSearch}>
				<div className={styles.indexSearchBox} ref={searchRef}>
					<Search
						aria-hidden="true"
						size={14}
						strokeWidth={1.8}
						className={styles.indexSearchIcon}
					/>
					<TextInput
						data-testid="bible-search"
						type="search"
						value={searchQuery}
						placeholder={t('搜索条目…')}
						aria-label={t('搜索条目')}
						onChange={onSearchChange}
					/>
				</div>
			</div>
			<StatusFilterStrip layout="index" filters={filters} />
			<ScrollArea className={styles.indexScroll}>
				<div className={styles.indexGroups}>
					{empty ? (
						<p className={styles.indexEmpty}>
							{searchQuery ? t('没有匹配的条目') : t('暂无条目')}
						</p>
					) : (
						<>
							<IndexGroup
								label={singleGroup ? undefined : t('存在冲突')}
								rows={groups.conflicts}
								activeId={activeId}
								portraitUrlOf={portraitUrlOf}
								onSelect={onSelect}
							/>
							<IndexGroup
								label={singleGroup ? undefined : t('主要角色')}
								rows={groups.primary}
								activeId={activeId}
								portraitUrlOf={portraitUrlOf}
								onSelect={onSelect}
							/>
							<IndexGroup
								label={
									singleGroup
										? undefined
										: groups.primary.length
											? t('其他角色')
											: t('其他')
								}
								rows={groups.other}
								activeId={activeId}
								portraitUrlOf={portraitUrlOf}
								onSelect={onSelect}
							/>
						</>
					)}
				</div>
			</ScrollArea>
		</aside>
	)
}
