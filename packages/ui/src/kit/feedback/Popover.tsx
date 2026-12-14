import { X } from 'lucide-react'
import {
	type ReactNode,
	type RefObject,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
} from 'react'
import { createPortal } from 'react-dom'
import { IconButton } from '../controls/IconButton'
import { ScrollArea } from '../layout/ScrollArea'
import { usePresence, useRetained } from '../motion/Motion'
import styles from './Popover.module.css'

export type PopoverSize = 'notifications' | 'source' | 'auto'
export type PopoverPlacement =
	| 'bottom-start'
	| 'bottom-end'
	| 'top-start'
	| 'top-end'

export interface PopoverProps {
	open: boolean
	onClose: () => void
	/** 锚元素：浮层相对它定位并随其移动/缩放重排 */
	anchorRef: RefObject<HTMLElement | null>
	title?: ReactNode
	/** 传入时在页头右侧渲染关闭图标按钮（IconButton icon={X} variant="ghost" size="sm" onClick={onClose}），data-testid 为 testId ? `${testId}-close` : undefined */
	closeLabel?: string
	footer?: ReactNode
	/** 底栏对齐方式，默认 'between'；'center' 时底部居中（用于「全部标为已读」） */
	footerAlign?: 'between' | 'center'
	/** notifications = 380px × ≤70vh（铃铛通知浮层）；source = 400px 原文引用浮层；auto = 内容自适应宽 */
	size?: PopoverSize
	placement?: PopoverPlacement
	/** 默认 true：正文包进 ScrollArea；false 时正文由调用方自控布局 */
	scroll?: boolean
	ariaLabel?: string
	className?: string
	testId?: string
	children: ReactNode
}

const VIEWPORT_MARGIN = 12
const ANCHOR_GAP = 8

/** 浮层从自绘顶栏下方开始；无顶栏（macOS 红绿灯/全屏）时为 0。 */
function titlebarOffset(): number {
	const raw = getComputedStyle(document.documentElement).getPropertyValue(
		'--titlebar-height',
	)
	return Number.parseFloat(raw) || 0
}

/**
 * 锚定浮层：贴 anchorRef 元素弹出，Esc / 外部 pointerdown 关闭。
 * 外层壳只写 --popover-x/y 定位，内层 surface 做进出场动画（定位 transform 与位移动画分离）。
 */
export function Popover({
	open,
	onClose,
	anchorRef,
	title,
	closeLabel,
	footer,
	footerAlign = 'between',
	size = 'notifications',
	placement = 'bottom-start',
	scroll = true,
	ariaLabel,
	className,
	testId,
	children,
}: PopoverProps) {
	const { mounted, state } = usePresence(open, 140)
	const shown = useRetained(
		{ title, closeLabel, footer, footerAlign, children, ariaLabel },
		open,
	)
	const shellRef = useRef<HTMLDivElement>(null)
	const titleId = useId()

	// 锚定定位：按 anchor 矩形与面板实测尺寸求位，放不下时翻转方向并夹进视口
	//（顶部让开 --titlebar-height，四边留 VIEWPORT_MARGIN）。anchor/面板尺寸变化与
	// 滚动、缩放都触发重排。
	useLayoutEffect(() => {
		if (!mounted) return
		const place = () => {
			const anchor = anchorRef.current
			const shell = shellRef.current
			if (!anchor || !shell) return
			const rect = anchor.getBoundingClientRect()
			const topBound = titlebarOffset() + VIEWPORT_MARGIN
			const pw = shell.offsetWidth
			const ph = shell.offsetHeight
			const maxX = window.innerWidth - VIEWPORT_MARGIN - pw
			const maxY = window.innerHeight - VIEWPORT_MARGIN - ph
			let x = placement.endsWith('end') ? rect.right - pw : rect.left
			x = Math.max(
				VIEWPORT_MARGIN,
				Math.min(Math.max(VIEWPORT_MARGIN, maxX), x),
			)
			const below = placement.startsWith('bottom')
			let y = below ? rect.bottom + ANCHOR_GAP : rect.top - ANCHOR_GAP - ph
			if (below && y > maxY) y = rect.top - ANCHOR_GAP - ph
			if (!below && y < topBound) y = rect.bottom + ANCHOR_GAP
			y = Math.max(topBound, Math.min(Math.max(topBound, maxY), y))
			shell.style.setProperty('--popover-x', `${Math.round(x)}px`)
			shell.style.setProperty('--popover-y', `${Math.round(y)}px`)
		}
		place()
		const observer = new ResizeObserver(place)
		if (shellRef.current) observer.observe(shellRef.current)
		if (anchorRef.current) observer.observe(anchorRef.current)
		window.addEventListener('resize', place)
		window.addEventListener('scroll', place, true)
		return () => {
			observer.disconnect()
			window.removeEventListener('resize', place)
			window.removeEventListener('scroll', place, true)
		}
	}, [mounted, placement, anchorRef])

	// Esc 与外部 pointerdown 关闭（点击锚元素自身不关，由调用方的 toggle 逻辑处理）；
	// 关闭时焦点归还锚元素。
	useEffect(() => {
		if (!open) return
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.stopPropagation()
				onClose()
			}
		}
		const onPointer = (event: PointerEvent) => {
			const target = event.target as Node
			if (shellRef.current?.contains(target)) return
			if (anchorRef.current?.contains(target)) return
			onClose()
		}
		window.addEventListener('keydown', onKey)
		document.addEventListener('pointerdown', onPointer)
		return () => {
			window.removeEventListener('keydown', onKey)
			document.removeEventListener('pointerdown', onPointer)
			anchorRef.current?.focus?.()
		}
	}, [open, onClose, anchorRef])

	if (!mounted) return null

	const body = scroll ? (
		<ScrollArea className={styles.body}>{shown.children}</ScrollArea>
	) : (
		<div className={`${styles.body} ${styles.bodyPlain}`}>{shown.children}</div>
	)

	return createPortal(
		<div ref={shellRef} className={styles.shell}>
			<div
				role="dialog"
				aria-modal="false"
				aria-label={shown.title ? undefined : shown.ariaLabel}
				aria-labelledby={shown.title ? titleId : undefined}
				className={[styles.surface, className].filter(Boolean).join(' ')}
				data-size={size}
				data-state={state}
				data-testid={testId}
			>
				{shown.title || shown.closeLabel ? (
					<div className={styles.header}>
						{shown.title ? (
							<h2 id={titleId} className={styles.title}>
								{shown.title}
							</h2>
						) : null}
						{shown.closeLabel ? (
							<IconButton
								icon={X}
								label={shown.closeLabel}
								variant="ghost"
								size="sm"
								onClick={onClose}
								className={styles.headerClose}
								data-testid={testId ? `${testId}-close` : undefined}
							/>
						) : null}
					</div>
				) : null}
				{body}
				{shown.footer ? (
					<div className={styles.footer} data-align={shown.footerAlign}>
						{shown.footer}
					</div>
				) : null}
			</div>
		</div>,
		document.body,
	)
}
