import type { CanvasItemDto, MessageFocusDto } from '@novelive/creator/contract'
import {
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	Ellipsis,
	FolderOpen,
	Hammer,
	Image as ImageIcon,
	MessageSquare,
	Palette,
	Plus,
	RefreshCw,
	RotateCcw,
	Sparkles,
} from 'lucide-react'
import {
	type KeyboardEvent as ReactKeyboardEvent,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react'
import {
	Banner,
	Button,
	ButtonLink,
	Chip,
	CompactSelect,
	EmptyState,
	ErrorNotice,
	IconButton,
	Modal,
	ScrollArea,
	SectionLabel,
	Skeleton,
	Spinner,
	Tooltip,
} from '../../components'
import { Dropdown } from '../../components/Dropdown'
import { SlidingIndicator } from '../../components/SlidingIndicator'
import { ProducerSideDrawer } from '../../features/crew'
import {
	assetMatchesEntity,
	CgIllustrationGallery,
	CharacterDossierDetail,
	type DossierCharacter,
	type DossierLocation,
	type DossierStyle,
	LocationDossierDetail,
	OutlineEditor,
	StyleDossierDetail,
} from '../../features/shared-dossier'
import { formatAssetLabel } from '../../format/asset'
import { scoped } from '../../i18n'
import { crewRoute } from '../../routes/production'
import { AddBibleEntryModal } from './AddBibleEntryModal'
import styles from './BiblePage.module.css'
import {
	assetResourceUrl,
	type Bible,
	type BibleEntry,
	type BibleLocation,
	chapterText,
	nameOrSlug,
} from './bibleHelpers'
import { CharacterRail } from './CharacterDetail'
import { ConflictCompare } from './ConflictCompare'
import {
	type CategoryKey,
	categories,
	icons,
	isBibleEntryCategory,
} from './categories'
import { ForeshadowingView } from './ForeshadowingView'
import { GlossaryTable } from './GlossaryTable'
import {
	type IndexFilters,
	IndexPane,
	interactionProps,
	StatusFilterStrip,
} from './IndexPane'
import { LocationRail } from './LocationCard'
import { Occurrences } from './occurrences'
import { RelationList } from './RelationCard'
import { SourceReferencesView } from './SourceReferencesView'
import { TimelineView } from './TimelineView'
import { UndoToastStack } from './UndoToast'
import {
	assetAnchorFor,
	assetMatchesStatusFilter,
	canvasItemMatchesStatusFilter,
} from './useBibleAssetsHub'
import type {
	BibleProjectionData,
	ConflictItem,
	IndexRow,
} from './useBibleProjection'

const t = scoped('bible')
const emptyCanvasItems: readonly CanvasItemDto[] = []

/** 一条冲突的内联渲染参数：各分类卡片/行接收后挂在受影响字段或条目内 */
export interface ConflictRenderProps {
	conflicts: readonly ConflictItem[]
	pendingIds: ReadonlySet<string>
	conflictFocusKey: string | undefined
	onAdopt: (item: ConflictItem) => void
	onKeepOriginal: (item: ConflictItem) => void
}

/** 三种工作台布局：三栏（角色/地点）、两栏（关系）、满幅（CG/画风/时间线/伏笔/骨架/术语/原文） */
const layoutOf: Record<CategoryKey, 'three' | 'two' | 'full'> = {
	characters: 'three',
	locations: 'three',
	cgs: 'full',
	styles: 'full',
	relations: 'two',
	timeline: 'full',
	foreshadowing: 'full',
	outline: 'full',
	glossary: 'full',
	sources: 'full',
}

/** 冷载骨架：索引列 + 档案列的结构占位（Skeleton 自带 150ms 延迟，快 IPC 不闪） */
function CodexSkeleton() {
	return (
		<div className={styles.skeletonWrap} data-testid="bible-skeleton">
			<div className={styles.skeletonIndex}>
				<Skeleton height={30} radius="var(--radius-control)" delay={150} />
				{[0, 1, 2, 3, 4].map((row) => (
					<Skeleton
						key={row}
						height={52}
						radius="var(--radius-control)"
						delay={150}
					/>
				))}
			</div>
			<div className={styles.skeletonMain}>
				<Skeleton
					height={28}
					width="38%"
					radius="var(--radius-control)"
					delay={150}
				/>
				<Skeleton height={16} width="72%" delay={150} />
				<Skeleton height={16} width="64%" delay={150} />
				<Skeleton height={16} width="80%" delay={150} />
				<Skeleton height={120} radius="var(--radius-inset)" delay={150} />
			</div>
		</div>
	)
}

/** 头部分类分段页签：SlidingIndicator + tabular-nums 计数 + 冲突数高亮 */
function CategoryTabs({
	category,
	setCategory,
	categoryCounts,
	conflictCountFor,
}: {
	category: CategoryKey
	setCategory: (key: CategoryKey) => void
	categoryCounts: Record<CategoryKey, number>
	conflictCountFor: (key: CategoryKey) => number
}) {
	const railRef = useRef<HTMLDivElement>(null)
	const measureRef = useRef<HTMLDivElement>(null)
	const listRef = useRef<HTMLDivElement>(null)
	const focusCategory = useRef(false)
	const [prefixLength, setPrefixLength] = useState(0)
	const activeIndex = categories.findIndex(([key]) => key === category)
	const moreLabel = t('更多')
	const moreContents = (
		<>
			{moreLabel}
			<ChevronDown size={12} strokeWidth={1.8} aria-hidden="true" />
		</>
	)
	const tabs = categories.map(([key, name], index) => {
		const label = t(name)
		const count = categoryCounts[key]
		return {
			key,
			label,
			visible: index < prefixLength || key === category,
			contents: (
				<>
					{label}
					{count > 0 && (
						<span
							className={`tabular-nums ${styles.categoryTabCount} ${
								conflictCountFor(key) > 0 ? styles.categoryTabCountConflict : ''
							}`}
						>
							{count}
						</span>
					)}
				</>
			),
		}
	})
	const hidden = tabs.filter((tab) => !tab.visible)

	useLayoutEffect(() => {
		const rail = railRef.current
		const probe = measureRef.current
		if (!rail || !probe) return
		const children = Array.from(probe.children)
		const measure = () => {
			const available = rail.getBoundingClientRect().width
			const fullWidth = probe.getBoundingClientRect().width
			const gap = Number.parseFloat(getComputedStyle(probe).columnGap)
			const widths = children.map(
				(child) => child.getBoundingClientRect().width,
			)
			const moreWidth = widths[categories.length]
			if (fullWidth - moreWidth - gap <= available) {
				setPrefixLength(categories.length)
				return
			}
			// 先给当前分类和「更多」留位置，再顺序填入放得下的分类。
			const frameWidth =
				fullWidth - widths.reduce((sum, width) => sum + width + gap, -gap)
			let used = frameWidth + widths[activeIndex] + moreWidth + gap
			let prefix = 0
			for (; prefix < categories.length; prefix++) {
				if (prefix === activeIndex) continue
				used += widths[prefix] + gap
				if (used > available) break
			}
			setPrefixLength(prefix)
		}
		measure()
		const observer = new ResizeObserver(measure)
		observer.observe(rail)
		observer.observe(probe)
		for (const child of children) observer.observe(child)
		return () => observer.disconnect()
	}, [activeIndex])

	useLayoutEffect(() => {
		if (!focusCategory.current) return
		focusCategory.current = false
		listRef.current
			?.querySelector<HTMLElement>('[aria-selected="true"]')
			?.focus()
	})

	const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
		const index = activeIndex
		const next = {
			ArrowRight: index + 1,
			ArrowLeft: index - 1,
			Home: 0,
			End: categories.length - 1,
		}[event.key]
		if (next === undefined) return
		event.preventDefault()
		const key = categories[(next + categories.length) % categories.length][0]
		if (key === category) return
		focusCategory.current = true
		setCategory(key)
	}
	return (
		<div ref={railRef} className={styles.headerTabs}>
			<div className={styles.categoryMeasure} aria-hidden="true">
				<div ref={measureRef} className={styles.categoryTabs}>
					{tabs.map(({ key, contents }) => (
						<span
							key={key}
							className={styles.categoryTab}
							data-active={key === category}
						>
							{contents}
						</span>
					))}
					<span className={styles.categoryTab}>{moreContents}</span>
				</div>
			</div>
			<div className={styles.categoryTabs}>
				<div
					ref={listRef}
					className={styles.categoryTabList}
					role="tablist"
					aria-label={t('设定分类')}
					onKeyDown={onKeyDown}
				>
					<SlidingIndicator
						containerRef={listRef}
						activeSelector='[aria-selected="true"]'
						axis="x"
					/>
					{tabs.map(({ key, contents, visible }) =>
						visible ? (
							<div
								{...interactionProps(() => setCategory(key), {
									role: 'tab',
									'aria-selected': key === category,
									tabIndex: key === category ? 0 : -1,
								})}
								key={key}
								data-testid={`bible-tab-${key}`}
								className={styles.categoryTab}
								data-active={key === category}
							>
								{contents}
							</div>
						) : null,
					)}
				</div>
				{hidden.length > 0 && (
					<Dropdown
						className={styles.categoryTab}
						label={moreLabel}
						trigger={moreContents}
						triggerTestId="bible-tabs-more"
						items={hidden.map(({ key, label }) => ({
							label,
							testId: `bible-tab-menu-${key}`,
							onSelect: () => {
								focusCategory.current = true
								setCategory(key)
							},
						}))}
					/>
				)}
			</div>
		</div>
	)
}

/** 设定集页的纯渲染：全部状态与副作用由 useBibleProjection 提供。 */
export function BibleProjectionView({
	projection,
	volumeId,
	changeVolume,
}: {
	projection: BibleProjectionData
	volumeId: string
	changeVolume(volume: string): void
}) {
	const {
		bible,
		category,
		setCategory,
		error,
		loading,
		revalidating,
		reload,
		focused,
		setFocused,
		preview,
		setPreview,
		chapterOrder,
		chapterCutoff,
		setChapterCutoff,
		manualCutoff,
		totalChapters,
		volumeOptions,
		entries,
		selected,
		selectedCharacter,
		resolvedAssets,
		assetVersions,
		handleAskAgent,
		regenMenuItems,
		regenModals,
		resetCutoff,
		patchEntry,
		openInFolder,
		volumeConflictCount,
		unreviewedCount,
		categoryCounts,
		conflictCountFor,
		searchQuery,
		setSearchQuery,
		indexGroups,
		conflicts,
		conflictFocusKey,
		focusNextConflict,
		focusPrevConflict,
		focusFirstConflict,
		conflictsForEntry,
		pendingIds,
		adoptConflict,
		keepOriginal,
		undoableRejects,
		undoResolve,
		addReason,
		confirmBatch,
		confirmBatchPending,
		unreviewedOnly,
		setUnreviewedOnly,
		assets,
		assetInfo,
		provenanceFor,
		statusFilter,
		setStatusFilter,
		filterCounts,
		staleNotice,
		dismissStaleNotice,
		outlineCanvas,
		illustrationsCanvas,
		canvasConfirmBusy,
		confirmOutline,
		confirmIllustrations,
		replaceUpload,
		restoreVersion,
		adoptCandidate,
		saveEntry,
		jumpToAgent,
		jumpToAssetRole,
		jumpToEntryArchivist,
		producerOpen,
		producerFocus,
		openProducerWithFocus,
		closeProducer,
		openFullCrewFromProducer,
		chapterSelectOptions,
		setSourceChaptersCount,
	} = projection

	const [addModalOpen, setAddModalOpen] = useState(false)
	// url 变化（重绘出新版本）时在渲染期间复位失败标记，重新尝试加载。
	const [previewLoadFailed, setPreviewLoadFailed] = useState(false)
	const previewUrl = projection.previewUrl
	const [previousPreviewUrl, setPreviousPreviewUrl] = useState(previewUrl)
	if (previewUrl !== previousPreviewUrl) {
		setPreviousPreviewUrl(previewUrl)
		setPreviewLoadFailed(false)
	}

	// 索引行选中：切分类 + 聚焦条目（关系索引行是 `char:<id>` 角色组约定）
	const onSelectRow = useCallback(
		(row: IndexRow) => {
			if (row.category !== category) setCategory(row.category)
			setFocused(row.id)
		},
		[category, setCategory, setFocused],
	)

	// 索引行头像：角色与关系索引行（avatarEntryId 指向角色）有基准肖像；
	// 其余分类退回字母徽标
	const portraitUrlOf = useCallback(
		(row: IndexRow): string | undefined => {
			const avatarId = row.avatarEntryId
			if (row.category === 'characters') {
				const assetId = `${row.id}/base/base`
				return assetResourceUrl(resolvedAssets[assetId], assetVersions[assetId])
			}
			if (row.category === 'relations' && avatarId) {
				const assetId = `${avatarId}/base/base`
				return assetResourceUrl(resolvedAssets[assetId], assetVersions[assetId])
			}
			return undefined
		},
		[resolvedAssets, assetVersions],
	)

	// 相关角色跳转：切到关系页并聚焦该角色的关系分组
	const focusRelationCharacter = useCallback(
		(characterId: string) => {
			setCategory('relations')
			setFocused(`char:${characterId}`)
		},
		[setCategory, setFocused],
	)

	// J/K/A/R 键盘复核：输入态（含 textarea/contenteditable）内全部忽略
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.metaKey || event.ctrlKey || event.altKey) return
			const target = event.target as HTMLElement | null
			if (
				target &&
				(target.tagName === 'INPUT' ||
					target.tagName === 'TEXTAREA' ||
					target.isContentEditable)
			)
				return
			const key = event.key.toLowerCase()
			if (key === 'j') {
				if (!conflicts.length) return
				event.preventDefault()
				focusNextConflict()
			} else if (key === 'k') {
				if (!conflicts.length) return
				event.preventDefault()
				focusPrevConflict()
			} else if (key === 'a' || key === 'r') {
				const current = conflicts.find((item) => item.key === conflictFocusKey)
				if (!current || pendingIds.has(current.proposalId)) return
				event.preventDefault()
				if (key === 'a') adoptConflict(current)
				else keepOriginal(current)
			}
		}
		window.addEventListener('keydown', onKey)
		return () => window.removeEventListener('keydown', onKey)
	}, [
		conflicts,
		conflictFocusKey,
		pendingIds,
		focusNextConflict,
		focusPrevConflict,
		adoptConflict,
		keepOriginal,
	])

	// 冲突焦点滚动进视野：focusConflict 切了分类/条目后等下一帧布局稳定再滚动
	useEffect(() => {
		if (!conflictFocusKey) return
		const frame = window.requestAnimationFrame(() => {
			document
				.querySelector(`[data-conflict-key="${CSS.escape(conflictFocusKey)}"]`)
				?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
		})
		return () => window.cancelAnimationFrame(frame)
	}, [conflictFocusKey])

	// 深链/聚焦条目滚动进视野（角色档案、关系分组、卡片共用 bible-entry-* 锚）
	useEffect(() => {
		if (!focused) return
		const frame = window.requestAnimationFrame(() => {
			const anchor = focused.startsWith('char:')
				? `bible-entry-char-${focused.slice(5)}`
				: `bible-entry-${focused}`
			document.getElementById(anchor)?.scrollIntoView({ block: 'nearest' })
		})
		return () => window.cancelAnimationFrame(frame)
	}, [focused])

	const occurrencesOf = useCallback(
		(entry: BibleEntry, highlightTerms?: readonly string[]) => (
			<Occurrences
				entry={entry}
				chapterOrder={chapterOrder}
				workId={projection.workId}
				highlightTerms={highlightTerms}
			/>
		),
		[chapterOrder, projection.workId],
	)

	// 侧栏版出现位置：带「出现位置」节头 + 内联全部展开开关（表内展开行不走此路）
	const railOccurrencesOf = useCallback(
		(entry: BibleEntry, highlightTerms?: readonly string[]) => (
			<Occurrences
				entry={entry}
				chapterOrder={chapterOrder}
				workId={projection.workId}
				highlightTerms={highlightTerms}
				header={<SectionLabel>{t('出现位置')}</SectionLabel>}
			/>
		),
		[chapterOrder, projection.workId],
	)

	// 传给分类卡片的行内冲突渲染参数：各卡片把对比块挂在受影响字段/条目内，
	// 不再脱队在分类底部整段渲染
	const conflictFor = (entryId: string): ConflictRenderProps | undefined => {
		const items = conflictsForEntry(category, entryId)
		if (!items.length) return undefined
		return {
			conflicts: items,
			pendingIds,
			conflictFocusKey,
			onAdopt: adoptConflict,
			onKeepOriginal: keepOriginal,
		}
	}

	const overflowItems = [
		...(volumeConflictCount > 0
			? [
					{
						label: t('全卷 {{count}} 处冲突待处理', {
							count: volumeConflictCount,
						}),
						onSelect: () => focusFirstConflict('all'),
					},
				]
			: []),
		{
			label: t('本类全部标为已核对'),
			disabled: confirmBatchPending,
			testId: 'bible-confirm-batch-category',
			onSelect: () => confirmBatch('category'),
		},
		{
			label: t('全部标为已核对'),
			disabled: confirmBatchPending,
			testId: 'bible-confirm-batch-all',
			onSelect: () => confirmBatch('all'),
		},
		{
			label: t('刷新'),
			icon: RefreshCw,
			disabled: revalidating,
			// 只重验（SWR mutate）：不 bump 页面 key 重挂载——保留搜索词、
			// 滚动位置与 6 秒撤销窗内的待提交拒绝
			onSelect: () => reload(),
		},
		{
			label: t('在文件夹中打开'),
			icon: FolderOpen,
			disabled: !selected,
			onSelect: () => selected && openInFolder(selected.id),
		},
	]

	const layout = layoutOf[category]
	// 页头章节截止控件（原索引页脚移来）：与卷选择器并排，选项用「第 N 章」短标签，
	// 「显示到」的语境由外层 Tooltip 与 aria-label 承担
	const cutoffOptions = Array.from({ length: totalChapters }, (_, index) => ({
		value: String(index + 1),
		label: t('第 {{chapter}} 章', { chapter: index + 1 }),
	}))
	const selectedLocation =
		category === 'locations' && selected
			? (selected as BibleLocation)
			: undefined

	// 索引高亮：关系分类的索引行 id 是 `char:<characterId>`——focused 若是
	// `char:<id>` 直接用；若是 relation id，回指到该关系的第一个端点角色。
	const indexActiveId = (() => {
		if (category !== 'relations') return selected?.id ?? focused
		if (focused.startsWith('char:')) return focused
		const relation = (entries as Bible['relations']).find(
			(item) => item.id === focused,
		)
		return relation ? `char:${relation.from}` : focused
	})()

	// 过滤后的视觉资产集合（随统一状态筛选条联动）
	const filteredAssetsForEntity = useCallback(
		(
			entityId: string,
			kinds: readonly ('character' | 'expression' | 'variant' | 'location')[],
		) => {
			const base = assets.filter((asset) =>
				assetMatchesEntity(asset, entityId, kinds),
			)
			if (
				statusFilter === 'stale' ||
				statusFilter === 'placeholder' ||
				statusFilter === 'pending'
			) {
				return base.filter((asset) =>
					assetMatchesStatusFilter(asset, statusFilter),
				)
			}
			return base
		},
		[assets, statusFilter],
	)

	const filteredStyleAssets = useMemo(() => {
		const base = assets.filter((asset) => asset.kind === 'style')
		if (
			statusFilter === 'stale' ||
			statusFilter === 'placeholder' ||
			statusFilter === 'pending'
		) {
			return base.filter((asset) =>
				assetMatchesStatusFilter(asset, statusFilter),
			)
		}
		return base
	}, [assets, statusFilter])

	const filteredCgAssets = useMemo(
		() =>
			assets.filter(
				(asset) =>
					asset.kind === 'cg' && assetMatchesStatusFilter(asset, statusFilter),
			),
		[assets, statusFilter],
	)

	const filteredIllustrationAssets = useMemo(
		() =>
			assets.filter(
				(asset) =>
					asset.kind === 'illustration' &&
					assetMatchesStatusFilter(asset, statusFilter),
			),
		[assets, statusFilter],
	)

	const filteredIllustrationCanvasItems = useMemo(
		() =>
			(illustrationsCanvas?.items ?? []).filter((item) =>
				canvasItemMatchesStatusFilter(item, statusFilter),
			),
		[illustrationsCanvas?.items, statusFilter],
	)

	const currentDefaultFocus = useMemo<MessageFocusDto | null>(() => {
		if (category === 'characters' && selectedCharacter) {
			return {
				kind: 'character',
				id: selectedCharacter.id,
				label: selectedCharacter.name,
			}
		}
		if (category === 'locations' && selectedLocation) {
			return {
				kind: 'location',
				id: selectedLocation.id,
				label: selectedLocation.name,
			}
		}
		if (category === 'styles' && entries[0]) {
			return {
				kind: 'style',
				id: entries[0].id,
				label: t('画风与视觉基准'),
			}
		}
		if (category === 'cgs' && filteredCgAssets[0]) {
			return {
				kind: 'cg',
				id: filteredCgAssets[0].assetId,
				label: formatAssetLabel(filteredCgAssets[0].assetId, assetInfo),
				assetId: filteredCgAssets[0].assetId,
			}
		}
		if (category === 'outline') {
			return { kind: 'custom', id: 'outline', label: t('剧情骨架') }
		}
		if (category === 'sources') {
			return { kind: 'custom', id: 'sources', label: t('原文参考') }
		}
		if (selected && isBibleEntryCategory(category)) {
			const focusMap = {
				characters: 'character',
				locations: 'location',
				styles: 'style',
				relations: 'relation',
				timeline: 'timeline',
				foreshadowing: 'foreshadowing',
				glossary: 'glossary',
			} as const
			const label =
				'name' in selected && typeof selected.name === 'string'
					? selected.name
					: 'written' in selected && typeof selected.written === 'string'
						? selected.written
						: 'event' in selected && typeof selected.event === 'string'
							? selected.event
							: t('设定集')
			return {
				kind: focusMap[category],
				id: selected.id,
				label,
			}
		}
		return null
	}, [
		category,
		selectedCharacter,
		selectedLocation,
		entries,
		filteredCgAssets,
		assetInfo,
		selected,
	])

	// Ctrl+J / ⌘+J 快捷键：唤出侧栏制片并带入当前选中条目/资产焦点
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (!(event.metaKey || event.ctrlKey) || event.altKey) return
			if (event.key.toLowerCase() !== 'j') return
			event.preventDefault()
			event.stopPropagation()
			if (producerOpen) closeProducer()
			else openProducerWithFocus(currentDefaultFocus)
		}
		window.addEventListener('keydown', onKey)
		return () => window.removeEventListener('keydown', onKey)
	}, [producerOpen, closeProducer, openProducerWithFocus, currentDefaultFocus])

	const openImagePreview = useCallback(
		(url: string, title: string) => {
			setPreview({ kind: 'imageUrl', title, url })
		},
		[setPreview],
	)

	const formatChapterById = useCallback(
		(chapterId: string) => chapterText(chapterId, chapterOrder) || chapterId,
		[chapterOrder],
	)

	const renderConflictSlot = useCallback(
		(cat: CategoryKey, entryId: string) => {
			const items = conflictsForEntry(cat, entryId)
			if (!items.length) return undefined
			return (
				<div className={styles.dossierConflicts}>
					{items.map((item) => (
						<ConflictCompare
							key={item.key}
							item={item}
							pending={pendingIds.has(item.proposalId)}
							focused={conflictFocusKey === item.key}
							onAdopt={adoptConflict}
							onKeepOriginal={keepOriginal}
						/>
					))}
				</div>
			)
		},
		[
			conflictsForEntry,
			pendingIds,
			conflictFocusKey,
			adoptConflict,
			keepOriginal,
		],
	)

	// 统一状态筛选条：条目类页签嵌在索引栏顶部，满幅页签（无索引栏）
	// 挂到档案栏顶部——同一 props 两处渲染，筛选能力不丢。
	const filters: IndexFilters = {
		statusFilter,
		filterCounts,
		onStatusFilter: setStatusFilter,
		unreviewedCount,
		unreviewedOnly: isBibleEntryCategory(category) && unreviewedOnly,
		onToggleUnreviewed: () => setUnreviewedOnly((value) => !value),
		conflictCount: filterCounts.conflict,
		onFocusFirstConflict: () => focusFirstConflict('category'),
	}

	// 灯箱主图：styleRef/reference 走文件路径直读，imageUrl 直读 URL，其余走已解引素材缓存
	const previewIsFileRef =
		preview?.kind === 'styleRef' ||
		preview?.kind === 'reference' ||
		preview?.kind === 'imageUrl'
	const previewStep =
		preview?.kind === 'reference' && preview.onStep && (preview.count ?? 0) > 1
			? preview
			: undefined

	const showGlobalEmpty =
		entries.length === 0 &&
		category !== 'timeline' &&
		category !== 'foreshadowing' &&
		category !== 'styles' &&
		category !== 'glossary' &&
		category !== 'cgs' &&
		category !== 'outline' &&
		category !== 'sources'

	return (
		<div
			className={styles.page}
			data-agent-open={projection.agentOpen ? 'true' : undefined}
		>
			<header className={styles.header}>
				<div className={styles.headerLeft}>
					<h1 className={styles.headerTitle}>{t('设定集')}</h1>
				</div>
				<CategoryTabs
					category={category}
					setCategory={(key) => {
						setCategory(key)
						setFocused('')
					}}
					categoryCounts={categoryCounts}
					conflictCountFor={conflictCountFor}
				/>
				<div className={styles.headerControls}>
					<CompactSelect
						aria-label={t('切换卷')}
						value={volumeId}
						onChange={changeVolume}
						options={volumeOptions}
					/>
					<Tooltip
						text={t(
							'只显示截至所选章节的设定；模型写第 N 章时也只会拿到这些设定',
						)}
					>
						<CompactSelect
							aria-label={t('显示到的章节')}
							value={String(chapterCutoff)}
							onChange={(value) => {
								manualCutoff.current = true
								setChapterCutoff(Number(value))
							}}
							options={cutoffOptions}
						/>
					</Tooltip>
					{manualCutoff.current && (
						<IconButton
							icon={RotateCcw}
							label={t('重置为最新章')}
							size={24}
							iconSize={12}
							className={styles.cutoffReset}
							onClick={resetCutoff}
						/>
					)}
					{revalidating && (
						<span className={styles.quietStatus}>{t('正在刷新…')}</span>
					)}
					<Button
						size="sm"
						variant="primary"
						icon={Plus}
						data-testid="bible-add-entry-btn"
						onClick={() => setAddModalOpen(true)}
					>
						{t('新增条目')}
					</Button>
					<Button
						size="sm"
						variant="secondary"
						icon={MessageSquare}
						aria-label={t('问制片')}
						data-testid="bible-summon-producer-btn"
						onClick={() => openProducerWithFocus(currentDefaultFocus)}
					>
						<span className={styles.summonProducerLabel}>{t('问制片')}</span>
					</Button>
					<Dropdown
						label={t('更多操作')}
						trigger={
							<Ellipsis size={16} strokeWidth={1.8} aria-hidden="true" />
						}
						triggerTestId="bible-overflow-menu"
						className={styles.overflowTrigger}
						items={overflowItems}
					/>
				</div>
			</header>
			<div className={styles.root}>
				{error && <ErrorNotice error={error} />}
				{staleNotice && (
					<div data-testid="bible-stale-notice">
						<Banner
							kind="warning"
							action={
								<div className={styles.staleActions}>
									<Button
										size="sm"
										variant="primary"
										data-testid="bible-stale-jump-painter"
										onClick={() => {
											const firstId =
												staleNotice.staleAssetIds[0] ??
												staleNotice.sourceAssetId
											const { anchorKind, anchorId } = assetAnchorFor(firstId)
											void jumpToAgent({
												role: 'painter',
												anchorKind,
												anchorId,
												title:
													staleNotice.staleLabels[0] ?? staleNotice.sourceLabel,
												focusKind: 'asset',
												focusId: firstId,
												focusLabel:
													staleNotice.staleLabels[0] ?? staleNotice.sourceLabel,
											})
										}}
									>
										{t('找画师重绘过期差分')}
									</Button>
									<Button
										size="sm"
										variant="ghost"
										onClick={dismissStaleNotice}
									>
										{t('忽略')}
									</Button>
								</div>
							}
						>
							{t(
								'{{source}} 已更新，{{count}} 项关联视觉资产已标记为过期：{{items}}',
								{
									source: staleNotice.sourceLabel,
									count: staleNotice.staleAssetIds.length,
									items: staleNotice.staleLabels.join(t('、')),
								},
							)}
						</Banner>
					</div>
				)}
				{bible?.preparation?.running && (
					<Banner kind="info">{t('正在整理设定，条目会陆续出现')}</Banner>
				)}
				{bible?.preparation &&
					!bible.preparation.running &&
					bible.preparation.detail && (
						<Banner
							kind="warning"
							action={
								projection.workId ? (
									<ButtonLink
										size="sm"
										icon={Hammer}
										to={crewRoute(projection.workId, { role: 'producer' })}
									>
										{t('前往制作状态页')}
									</ButtonLink>
								) : undefined
							}
						>
							{t('设定整理没有完成：{{detail}}', {
								detail: bible.preparation.detail,
							})}
						</Banner>
					)}

				{loading && !bible && <CodexSkeleton />}
				{(bible ||
					category === 'cgs' ||
					category === 'outline' ||
					category === 'sources') && (
					<div className={styles.workbench} data-layout={layout}>
						{layout !== 'full' && (
							<IndexPane
								groups={indexGroups}
								activeId={indexActiveId}
								searchQuery={searchQuery}
								onSearchChange={setSearchQuery}
								portraitUrlOf={portraitUrlOf}
								onSelect={onSelectRow}
								filters={filters}
							/>
						)}
						<div className={styles.dossierPane} data-testid="bible-dossier">
							{layout === 'full' &&
								category !== 'sources' &&
								category !== 'outline' && (
									<StatusFilterStrip layout="dossier" filters={filters} />
								)}
							<ScrollArea className={styles.dossierScroll}>
								<div className={styles.dossierBody}>
									<section aria-label={t('已登记内容')}>
										{showGlobalEmpty && (
											<EmptyState
												card
												icon={icons[category]}
												text={t('暂无条目')}
											/>
										)}
										{category === 'characters' && selectedCharacter && bible ? (
											<>
												<div id={`bible-entry-${selectedCharacter.id}`}>
													<CharacterDossierDetail
														key={selectedCharacter.id}
														character={selectedCharacter as DossierCharacter}
														assets={filteredAssetsForEntity(
															selectedCharacter.id,
															['character', 'expression', 'variant'],
														)}
														provenance={provenanceFor(
															'character',
															selectedCharacter.id,
														)}
														assetInfo={assetInfo}
														onSaveEntry={(updated) =>
															saveEntry('character', updated)
														}
														onAdoptCandidate={adoptCandidate}
														onRestoreVersion={restoreVersion}
														onReplaceUpload={replaceUpload}
														onPreviewImage={openImagePreview}
														onJumpToRole={jumpToAssetRole}
														onJumpToArchivist={(entryId, label) =>
															jumpToEntryArchivist('characters', entryId, label)
														}
														onJumpToProducer={(focus) =>
															openProducerWithFocus(focus)
														}
														conflictSlot={renderConflictSlot(
															'characters',
															selectedCharacter.id,
														)}
														formatChapterLabel={formatChapterById}
													/>
												</div>
												<div className={styles.railStrip}>
													<CharacterRail
														character={selectedCharacter}
														characters={bible.characters}
														occurrences={railOccurrencesOf(selectedCharacter, [
															selectedCharacter.name,
															...selectedCharacter.aliases,
														])}
														resolvedAssets={resolvedAssets}
														assetVersions={assetVersions}
														onPreview={setPreview}
														onFocusCharacter={focusRelationCharacter}
														workId={projection.workId}
														chapterOrder={chapterOrder}
														variant="strip"
													/>
												</div>
											</>
										) : null}
										{category === 'relations' && bible && (
											<RelationList
												relations={entries as Bible['relations']}
												characters={bible.characters}
												focused={focused}
												chapterCutoff={chapterCutoff}
												chapterOrder={chapterOrder}
												renderOccurrences={occurrencesOf}
												workId={projection.workId}
												onAskAgent={handleAskAgent}
												onPatch={patchEntry}
												onReload={reload}
												conflictFor={conflictFor}
											/>
										)}
										{category === 'locations' && selectedLocation && (
											<>
												<div id={`bible-entry-${selectedLocation.id}`}>
													<LocationDossierDetail
														key={selectedLocation.id}
														location={selectedLocation as DossierLocation}
														assets={filteredAssetsForEntity(
															selectedLocation.id,
															['location', 'variant'],
														)}
														provenance={provenanceFor(
															'location',
															selectedLocation.id,
														)}
														assetInfo={assetInfo}
														onSaveEntry={(updated) =>
															saveEntry('location', updated)
														}
														onAdoptCandidate={adoptCandidate}
														onRestoreVersion={restoreVersion}
														onReplaceUpload={replaceUpload}
														onPreviewImage={openImagePreview}
														onJumpToRole={jumpToAssetRole}
														onJumpToArchivist={(entryId, label) =>
															jumpToEntryArchivist('locations', entryId, label)
														}
														onJumpToProducer={(focus) =>
															openProducerWithFocus(focus)
														}
														conflictSlot={renderConflictSlot(
															'locations',
															selectedLocation.id,
														)}
														formatChapterLabel={formatChapterById}
													/>
												</div>
												<div className={styles.railStrip}>
													<LocationRail
														location={selectedLocation}
														occurrences={railOccurrencesOf(selectedLocation, [
															selectedLocation.name,
														])}
														resolvedAssets={resolvedAssets}
														assetVersions={assetVersions}
														onPreview={setPreview}
														chapterOrder={chapterOrder}
														workId={projection.workId}
														variant="strip"
													/>
												</div>
											</>
										)}
										{category === 'cgs' && (
											<CgIllustrationGallery
												cgAssets={filteredCgAssets}
												illustrationAssets={filteredIllustrationAssets}
												illustrationCanvasItems={
													filteredIllustrationCanvasItems
												}
												illustrationConfirmed={illustrationsCanvas?.confirmed}
												assetInfo={assetInfo}
												busy={canvasConfirmBusy}
												onConfirmIllustrations={confirmIllustrations}
												onAdoptCandidate={adoptCandidate}
												onRestoreVersion={restoreVersion}
												onReplaceUpload={replaceUpload}
												onPreviewImage={openImagePreview}
												onJumpToRole={jumpToAssetRole}
												onJumpToProducer={(focus) =>
													openProducerWithFocus(focus)
												}
											/>
										)}
										{category === 'styles' &&
											(entries.length === 0 ? (
												<EmptyState
													card
													icon={Palette}
													title={t('暂无画风设定')}
													text={
														statusFilter !== 'all'
															? t('当前筛选条件下没有画风条目。')
															: t(
																	'确定画风基准或从画风库导入后，画风档案会列在这里。',
																)
													}
												/>
											) : (
												<div className={styles.stylesStack}>
													{(entries as Bible['styles']).map((styleEntry) => (
														<div
															key={styleEntry.id}
															id={`bible-entry-${styleEntry.id}`}
														>
															<StyleDossierDetail
																styleEntry={styleEntry as DossierStyle}
																assets={filteredStyleAssets}
																provenance={provenanceFor(
																	'style',
																	styleEntry.id,
																)}
																assetInfo={assetInfo}
																onSaveEntry={(updated) =>
																	saveEntry('style', updated)
																}
																onAdoptCandidate={adoptCandidate}
																onRestoreVersion={restoreVersion}
																onReplaceUpload={replaceUpload}
																onPreviewImage={openImagePreview}
																onJumpToRole={jumpToAssetRole}
																onJumpToArchivist={(entryId, label) =>
																	jumpToEntryArchivist('styles', entryId, label)
																}
																onJumpToProducer={(focus) =>
																	openProducerWithFocus(focus)
																}
																conflictSlot={renderConflictSlot(
																	'styles',
																	styleEntry.id,
																)}
																formatChapterLabel={formatChapterById}
															/>
														</div>
													))}
												</div>
											))}
										{category === 'timeline' && (
											<TimelineView
												entries={entries as Bible['timeline']}
												focused={focused}
												chapterCutoff={chapterCutoff}
												chapterOrder={chapterOrder}
												renderOccurrences={occurrencesOf}
												workId={projection.workId}
												onAskAgent={handleAskAgent}
												onPatch={patchEntry}
												onReload={reload}
												conflictFor={conflictFor}
											/>
										)}
										{category === 'foreshadowing' && (
											<ForeshadowingView
												entries={entries as Bible['foreshadowing']}
												focused={focused}
												chapterCutoff={chapterCutoff}
												chapterOrder={chapterOrder}
												renderOccurrences={occurrencesOf}
												workId={projection.workId}
												onAskAgent={handleAskAgent}
												onPatch={patchEntry}
												onReload={reload}
												conflictFor={conflictFor}
											/>
										)}
										{category === 'outline' && (
											<div className={styles.outlineWrap}>
												<div className={styles.sectionTopBar}>
													<SectionLabel>{t('分卷与章节骨架')}</SectionLabel>
													<div className={styles.sectionTopActions}>
														<Button
															size="sm"
															variant="ghost"
															icon={Sparkles}
															data-testid="bible-jump-archivist-outline"
															onClick={() =>
																jumpToEntryArchivist(
																	'outline',
																	'outline',
																	t('剧情骨架'),
																)
															}
														>
															{t('找资料员改')}
														</Button>
														<Button
															size="sm"
															variant="ghost"
															icon={MessageSquare}
															onClick={() =>
																openProducerWithFocus({
																	kind: 'custom',
																	id: 'outline',
																	label: t('剧情骨架'),
																})
															}
														>
															{t('问制片')}
														</Button>
													</div>
												</div>
												<OutlineEditor
													title={outlineCanvas?.title}
													summary={outlineCanvas?.summary}
													confirmed={outlineCanvas?.confirmed}
													items={outlineCanvas?.items ?? emptyCanvasItems}
													busy={canvasConfirmBusy}
													onConfirm={confirmOutline}
												/>
											</div>
										)}
										{category === 'glossary' && (
											<GlossaryTable
												entries={entries as Bible['glossary']}
												focused={focused}
												chapterOrder={chapterOrder}
												workId={projection.workId}
												unreviewedOnly={unreviewedOnly}
												onAskAgent={handleAskAgent}
												onPatch={patchEntry}
												onReload={reload}
												conflictFor={conflictFor}
											/>
										)}
										{category === 'sources' && (
											<SourceReferencesView
												workId={projection.workId}
												onJumpToArchivist={(chapterId, paragraphId, label) =>
													jumpToEntryArchivist(
														'sources',
														`${chapterId}:${paragraphId}`,
														label,
													)
												}
												onJumpToProducer={(focus) =>
													openProducerWithFocus(focus)
												}
												onChaptersLoaded={setSourceChaptersCount}
											/>
										)}
									</section>
								</div>
							</ScrollArea>
						</div>
						{layout === 'three' && bible && (
							<aside className={styles.railPane} aria-label={t('情境侧栏')}>
								<ScrollArea className={styles.railScroll}>
									{category === 'characters' && selectedCharacter && (
										<CharacterRail
											character={selectedCharacter}
											characters={bible.characters}
											occurrences={railOccurrencesOf(selectedCharacter, [
												selectedCharacter.name,
												...selectedCharacter.aliases,
											])}
											resolvedAssets={resolvedAssets}
											assetVersions={assetVersions}
											onPreview={setPreview}
											onFocusCharacter={focusRelationCharacter}
											workId={projection.workId}
											chapterOrder={chapterOrder}
											variant="column"
										/>
									)}
									{category === 'locations' && selectedLocation && (
										<LocationRail
											location={selectedLocation}
											occurrences={railOccurrencesOf(selectedLocation, [
												selectedLocation.name,
											])}
											resolvedAssets={resolvedAssets}
											assetVersions={assetVersions}
											onPreview={setPreview}
											chapterOrder={chapterOrder}
											workId={projection.workId}
											variant="column"
										/>
									)}
								</ScrollArea>
							</aside>
						)}
					</div>
				)}
			</div>

			<Modal
				open={preview !== null}
				title={preview?.title ?? ''}
				onClose={() => setPreview(null)}
				width={520}
				footer={
					<div className={styles.lightboxFooterRow}>
						<Button variant="ghost" onClick={() => setPreview(null)}>
							{t('关闭')}
						</Button>
						{preview?.kind === 'reference' && projection.workId && (
							<ButtonLink
								size="sm"
								variant="ghost"
								to={crewRoute(projection.workId, { role: 'painter' })}
							>
								{t('在视觉设定中管理')}
							</ButtonLink>
						)}
						{preview &&
						(preview.kind === 'expression' || preview.kind === 'location') &&
						previewUrl ? (
							<Dropdown
								label={t('重新生成')}
								trigger={
									<>
										<RefreshCw size={14} strokeWidth={1.8} aria-hidden="true" />
										{projection.previewRegen ? t('正在生成…') : t('重新生成')}
									</>
								}
								items={regenMenuItems(preview.assetId, preview.title)}
							/>
						) : null}
					</div>
				}
			>
				{preview ? (
					<div className={styles.lightboxBody}>
						<div
							className={[
								styles.lightboxStage,
								preview.kind !== 'expression' && styles.lightboxStageWide,
								!previewUrl && !previewIsFileRef && styles.lightboxStageEmpty,
							]
								.filter(Boolean)
								.join(' ')}
							data-gradient={
								preview.kind === 'styleRef' || preview.kind === 'reference'
									? preview.gradientIndex
									: undefined
							}
						>
							{previewUrl && !previewLoadFailed ? (
								<img
									key={`${projection.previewVersion}/${previewUrl}`}
									className={styles.lightboxImg}
									src={previewUrl}
									alt={preview.title}
									decoding="async"
									onError={() => setPreviewLoadFailed(true)}
								/>
							) : previewLoadFailed ? (
								<div className={styles.lightboxPlaceholder}>
									<ImageIcon aria-hidden="true" size={40} strokeWidth={1.8} />
									<p className={styles.lightboxCaption}>{preview.title}</p>
									<Chip>{t('图片加载失败')}</Chip>
								</div>
							) : !previewIsFileRef ? (
								<div className={styles.lightboxPlaceholder}>
									<ImageIcon aria-hidden="true" size={40} strokeWidth={1.8} />
									<p className={styles.lightboxCaption}>{preview.title}</p>
									<Chip>{t('还没画')}</Chip>
								</div>
							) : null}
							{previewStep && (
								<>
									<IconButton
										icon={ChevronLeft}
										label={t('上一张')}
										className={styles.lightboxPrev}
										onClick={() => previewStep.onStep?.(-1)}
									/>
									<IconButton
										icon={ChevronRight}
										label={t('下一张')}
										className={styles.lightboxNext}
										onClick={() => previewStep.onStep?.(1)}
									/>
									<span className={`tabular-nums ${styles.lightboxCounter}`}>
										{(previewStep.index ?? 0) + 1} / {previewStep.count}
									</span>
								</>
							)}
							{projection.previewRegen ? (
								<div className={styles.shimmerOverlay}>
									<span className={styles.shimmerContent}>
										<Spinner size={14} />
										<span className={`ink-shimmer ${styles.shimmerText}`}>
											{t('正在生成…')}
										</span>
									</span>
								</div>
							) : null}
						</div>
						{'description' in preview && preview.description ? (
							<p className={styles.muted}>{preview.description}</p>
						) : null}
						{'subtitle' in preview && preview.subtitle ? (
							<p className={styles.muted}>{preview.subtitle}</p>
						) : null}
						{preview.kind === 'location' && preview.variants?.length ? (
							<div className={styles.lightboxChips}>
								{preview.variants.map((variant) => (
									<Chip key={variant.id}>{nameOrSlug(variant)}</Chip>
								))}
							</div>
						) : null}
					</div>
				) : null}
			</Modal>

			<AddBibleEntryModal
				open={addModalOpen}
				activeCategory={category}
				characters={bible?.characters ?? []}
				chapterOptions={chapterSelectOptions}
				onClose={() => setAddModalOpen(false)}
				onSaveEntry={saveEntry}
				onCreated={(targetCategory, entryId) => {
					setStatusFilter('all')
					setCategory(targetCategory)
					setFocused(entryId)
				}}
			/>

			{projection.workId && (
				<ProducerSideDrawer
					open={producerOpen}
					workId={projection.workId}
					contextFocus={producerFocus}
					onClose={closeProducer}
					onOpenFullCrew={openFullCrewFromProducer}
				/>
			)}

			{regenModals}
			<UndoToastStack
				items={undoableRejects}
				onUndo={undoResolve}
				onAddReason={addReason}
			/>
		</div>
	)
}
