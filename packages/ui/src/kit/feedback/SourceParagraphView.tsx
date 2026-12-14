import { ChevronDown, ChevronUp, Copy, ExternalLink, X } from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { formatParagraphLabel } from '../../format/chapter'
import { scoped } from '../../i18n'
import { Button } from '../controls/Button'
import { IconButton } from '../controls/IconButton'
import { ScrollArea } from '../layout/ScrollArea'
import { usePresence } from '../motion/Motion'
import styles from './SourceParagraphView.module.css'

const t = scoped('kit')

/** 高亮命中词：按 highlightTerms 染色（不区分大小写，长词优先防重叠）。 */
function HighlightedText({
	text,
	terms,
}: {
	text: string
	terms: readonly string[]
}) {
	const parts = useMemo((): ReactNode[] => {
		const cleaned = terms
			.filter((term) => term.trim().length > 0)
			.sort((a, b) => b.length - a.length)
		if (!cleaned.length || !text) return [text]
		const pattern = new RegExp(
			cleaned
				.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
				.join('|'),
			'gi',
		)
		const out: ReactNode[] = []
		let cursor = 0
		let seq = 0
		for (const match of text.matchAll(pattern)) {
			if (match.index > cursor) out.push(text.slice(cursor, match.index))
			out.push(
				<mark key={seq++} className={styles.mark}>
					{match[0]}
				</mark>,
			)
			cursor = match.index + match[0].length
		}
		if (cursor < text.length) out.push(text.slice(cursor))
		return out
	}, [text, terms])
	return <>{parts}</>
}

/**
 * 原文段落查看浮层（纯展示）：设定集 / 运行详情的引用来源弹出原文上下文。
 * 锚定触发元素弹出；Esc 关闭并归还焦点。
 * 数据拉取、翻页游标、复制与 toast 都在调用方（hooks/SourceParagraphPopover）。
 */
export function SourceParagraphView({
	open,
	anchorEl,
	chapterLabel,
	paragraphs,
	targetParagraphId,
	fallbackQuote,
	highlightTerms = [],
	loading = false,
	error,
	canPrev,
	canNext,
	onPrev,
	onNext,
	onCopy,
	sourceLinkTo,
	onClose,
}: {
	open: boolean
	anchorEl?: HTMLElement | null
	/** 章节展示名（如「第 3 章 · 雨夜」）；缺省时只显示段落标号。 */
	chapterLabel?: string
	/** 按显示顺序排列的上下文与目标段落；目标段落在其中用 targetParagraphId 命中。 */
	paragraphs: readonly { paragraphId: string; text: string }[]
	targetParagraphId: string
	/** 目标段落没有正文时的兜底引文。 */
	fallbackQuote?: string
	/** 需要染色的命中词（引用原文里的证据短语）。 */
	highlightTerms?: readonly string[]
	/** 前后翻页按钮共用的加载态。 */
	loading?: boolean
	/** 拉取失败的说明文案；空数据时替代「未找到」提示。 */
	error?: string
	canPrev: boolean
	canNext: boolean
	onPrev?(): void
	onNext?(): void
	/** 复制当前目标段落正文；由调用方落 clipboard 并反馈。 */
	onCopy?(): void
	/** 「在编辑器中打开」的路由；缺省不渲染 footer。 */
	sourceLinkTo?: string
	onClose(): void
}) {
	const { mounted, state } = usePresence(open, 140)

	// Esc 关闭并归还焦点到锚元素。
	useEffect(() => {
		if (!open) return
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.stopPropagation()
				onClose()
			}
		}
		window.addEventListener('keydown', onKey)
		return () => {
			window.removeEventListener('keydown', onKey)
			anchorEl?.focus?.()
		}
	}, [open, onClose, anchorEl])

	// 锚定定位：默认贴锚点下方，放不下翻到上方；无锚点居中偏上。
	// 锚点在右侧栏（>65% 视口宽）时优先弹在锚点左边，避免盖住被点行、
	// 章节头和引用缩略图。open 依赖刻意保留：每次重新打开都按当前锚点重算。
	const position = useMemo((): CSSProperties => {
		if (!open || !anchorEl)
			return { top: '30%', left: '50%', transform: 'translateX(-50%)' }
		const rect = anchorEl.getBoundingClientRect()
		// 与 .panel 的 --popover-source-w / --popover-source-max-h 同步。
		const width = 400
		const maxHeight = Math.min(440, window.innerHeight * 0.6)
		const gap = 8
		const sidePlaced =
			rect.left > window.innerWidth * 0.65 && rect.left - width - gap >= gap
		if (sidePlaced) {
			// 右栏锚点：贴在被点行左侧，顶部对齐该行且夹在视口内，不浮到页头页签上。
			const top = Math.max(
				gap,
				Math.min(rect.top, window.innerHeight - maxHeight - gap),
			)
			return { top, left: Math.max(gap, rect.left - width - gap) }
		}
		let top = rect.bottom + gap
		if (top + maxHeight > window.innerHeight - gap)
			top = Math.max(gap, rect.top - maxHeight - gap)
		let left = rect.left
		if (left + width > window.innerWidth - gap)
			left = window.innerWidth - width - gap
		return { top, left: Math.max(gap, left) }
	}, [open, anchorEl])

	if (!mounted) return null

	const paragraph = formatParagraphLabel(targetParagraphId)
	const title = [chapterLabel ?? '', paragraph].filter(Boolean).join(' · ')
	const target = paragraphs.find(
		(item) => item.paragraphId === targetParagraphId,
	)
	const targetText = target?.text || fallbackQuote || ''

	return createPortal(
		<div
			role="dialog"
			aria-modal="false"
			aria-label={title}
			className={styles.panel}
			data-state={state}
			style={position}
		>
			<div className={styles.header}>
				<span className={styles.titleText}>{title}</span>
				<div className={styles.headerActions}>
					<IconButton
						icon={Copy}
						label={t('复制')}
						size="sm"
						disabled={!targetText}
						onClick={onCopy}
					/>
					<IconButton icon={X} label={t('关闭')} size="sm" onClick={onClose} />
				</div>
			</div>
			<ScrollArea className={styles.body}>
				{canPrev ? (
					<Button
						size="sm"
						variant="ghost"
						icon={ChevronUp}
						loading={loading}
						onClick={onPrev}
					>
						{t('展开上一段')}
					</Button>
				) : null}
				{paragraphs.map((para) =>
					para.paragraphId === targetParagraphId ? (
						<p key={para.paragraphId} className={styles.target}>
							<HighlightedText text={para.text} terms={highlightTerms} />
						</p>
					) : (
						<p key={para.paragraphId} className={styles.context}>
							{para.text}
						</p>
					),
				)}
				{!target && fallbackQuote ? (
					<p className={styles.target}>
						<HighlightedText text={fallbackQuote} terms={highlightTerms} />
					</p>
				) : null}
				{!targetText ? (
					<p className={styles.context}>
						{error ?? t('未找到对应的原文段落。')}
					</p>
				) : null}
				{canNext ? (
					<Button
						size="sm"
						variant="ghost"
						icon={ChevronDown}
						loading={loading}
						onClick={onNext}
					>
						{t('展开下一段')}
					</Button>
				) : null}
			</ScrollArea>
			{/* 没有「在编辑器中打开」时整条 footer 不渲染，不留半截空栏。 */}
			{sourceLinkTo ? (
				<div className={styles.footer}>
					<Link className={styles.action} to={sourceLinkTo} onClick={onClose}>
						<ExternalLink size={14} strokeWidth={1.8} aria-hidden="true" />
						{t('在编辑器中打开')}
					</Link>
				</div>
			) : null}
		</div>,
		document.body,
	)
}
