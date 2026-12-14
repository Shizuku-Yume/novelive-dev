import type { CommandOutput } from '@novelive/creator/contract'
import { Check, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatChapterLabel } from '../format/chapter'
import { scoped } from '../i18n'
import { SourceParagraphView, useToast } from '../kit'

const t = scoped('hooks')

type SourceParagraph =
	CommandOutput<'bible.sourceParagraphs'>['paragraphs'][number]

function parseParagraphNumber(paragraphId: string): number | null {
	const match = /^p(\d+)$/.exec(paragraphId)
	if (!match) return null
	const value = Number.parseInt(match[1], 10)
	return Number.isSafeInteger(value) && value >= 1 ? value : null
}

function formatParagraphId(num: number): string {
	return `p${String(num).padStart(4, '0')}`
}

/**
 * 原文段落查看浮层：设定集 / 运行详情的引用来源弹出原文上下文。
 * 拉取 `bible.sourceParagraphs`、管理前后翻页游标与复制反馈，
 * 渲染交给纯展示原语 `SourceParagraphView`。
 */
export function SourceParagraphPopover({
	workId,
	chapterId,
	paragraphId,
	chapterLabel,
	fallbackQuote,
	highlightTerms = [],
	open,
	onClose,
	anchorEl,
}: {
	workId: string
	chapterId: string
	paragraphId: string
	/** 调用方已知的章节展示名（如「第 3 章 · 雨夜」），缺省用后端章序 */
	chapterLabel?: string
	/** IPC 失败/空数据时的兜底引文 */
	fallbackQuote?: string
	/** 需要染色的命中词（引用原文里的证据短语） */
	highlightTerms?: readonly string[]
	open: boolean
	onClose: () => void
	anchorEl?: HTMLElement | null
}) {
	const [data, setData] = useState<SourceParagraph | null>(null)
	const [failed, setFailed] = useState(false)
	const [extraBefore, setExtraBefore] = useState<
		{ id: number; text: string }[]
	>([])
	const [extraAfter, setExtraAfter] = useState<{ id: number; text: string }[]>(
		[],
	)
	const [beforeCursor, setBeforeCursor] = useState<number | null>(null)
	const [afterCursor, setAfterCursor] = useState<number | null>(null)
	const [hasMoreBefore, setHasMoreBefore] = useState(false)
	const [hasMoreAfter, setHasMoreAfter] = useState(false)
	const [loadingBefore, setLoadingBefore] = useState(false)
	const [loadingAfter, setLoadingAfter] = useState(false)
	const toast = useToast()

	// 打开时拉取原文段落：IPC 空/错都静默退回 fallbackQuote，
	// 面板本身照常打开——创作者至少要能看到引用引文。
	useEffect(() => {
		if (!open) return
		let active = true
		setData(null)
		setFailed(false)
		setExtraBefore([])
		setExtraAfter([])
		const baseNum = parseParagraphNumber(paragraphId)
		setBeforeCursor(baseNum !== null && baseNum > 1 ? baseNum - 1 : null)
		setAfterCursor(baseNum !== null ? baseNum + 1 : null)
		setHasMoreBefore(false)
		setHasMoreAfter(false)
		setLoadingBefore(false)
		setLoadingAfter(false)
		window.novelive
			.call('bible.sourceParagraphs', {
				workId,
				refs: [{ chapterId, paragraphId }],
			})
			.promise.then((result) => {
				if (!active) return
				const first = result.paragraphs[0] ?? null
				setData(first)
				setHasMoreBefore(
					Boolean(first?.before) && baseNum !== null && baseNum > 2,
				)
				setHasMoreAfter(Boolean(first?.after) && baseNum !== null)
			})
			.catch(() => {
				if (!active) return
				setData(null)
				setFailed(true)
			})
		return () => {
			active = false
		}
	}, [open, workId, chapterId, paragraphId])

	const loadMoreBefore = async () => {
		if (loadingBefore || beforeCursor === null || beforeCursor <= 1) return
		setLoadingBefore(true)
		try {
			const result = await window.novelive.call('bible.sourceParagraphs', {
				workId,
				refs: [{ chapterId, paragraphId: formatParagraphId(beforeCursor) }],
			}).promise
			const item = result.paragraphs[0]
			if (!item?.before) {
				setHasMoreBefore(false)
				return
			}
			setExtraBefore((prev) => [
				{ id: beforeCursor - 1, text: item.before as string },
				...prev,
			])
			const nextCursor = beforeCursor - 1
			setBeforeCursor(nextCursor)
			setHasMoreBefore(nextCursor > 1)
		} catch {
			setHasMoreBefore(false)
		} finally {
			setLoadingBefore(false)
		}
	}

	const loadMoreAfter = async () => {
		if (loadingAfter || afterCursor === null) return
		setLoadingAfter(true)
		try {
			const result = await window.novelive.call('bible.sourceParagraphs', {
				workId,
				refs: [{ chapterId, paragraphId: formatParagraphId(afterCursor) }],
			}).promise
			const item = result.paragraphs[0]
			if (!item?.after) {
				setHasMoreAfter(false)
				return
			}
			setExtraAfter((prev) => [
				...prev,
				{ id: afterCursor + 1, text: item.after as string },
			])
			setAfterCursor(afterCursor + 1)
		} catch {
			setHasMoreAfter(false)
		} finally {
			setLoadingAfter(false)
		}
	}

	const chapter =
		chapterLabel ??
		(data
			? formatChapterLabel({
					index: data.chapterIndex + 1,
					title: data.chapterTitle,
				})
			: undefined)
	const text = data?.text ?? fallbackQuote ?? ''
	const baseNum = parseParagraphNumber(paragraphId)
	const targetId = data?.paragraphId ?? paragraphId
	const paragraphs: { paragraphId: string; text: string }[] = [
		...extraBefore.map((seg) => ({
			paragraphId: formatParagraphId(seg.id),
			text: seg.text,
		})),
		...(data?.before && baseNum !== null
			? [{ paragraphId: formatParagraphId(baseNum - 1), text: data.before }]
			: []),
		...(text ? [{ paragraphId: targetId, text }] : []),
		...(data?.after && baseNum !== null
			? [{ paragraphId: formatParagraphId(baseNum + 1), text: data.after }]
			: []),
		...extraAfter.map((seg) => ({
			paragraphId: formatParagraphId(seg.id),
			text: seg.text,
		})),
	]

	const copyText = async () => {
		if (!text) return
		try {
			await navigator.clipboard.writeText(text)
			toast(t('已复制'), Check)
		} catch {
			toast(t('复制失败'), X)
		}
	}

	return (
		<SourceParagraphView
			open={open}
			anchorEl={anchorEl}
			chapterLabel={chapter}
			paragraphs={paragraphs}
			targetParagraphId={targetId}
			fallbackQuote={fallbackQuote}
			highlightTerms={highlightTerms}
			loading={loadingBefore || loadingAfter}
			error={failed ? t('未能加载原文段落。') : undefined}
			canPrev={hasMoreBefore}
			canNext={hasMoreAfter}
			onPrev={() => void loadMoreBefore()}
			onNext={() => void loadMoreAfter()}
			onCopy={() => void copyText()}
			sourceLinkTo={
				data?.hasScript === true
					? `/work/${workId}/edit?chapterId=${chapterId}&paragraph=${paragraphId}`
					: undefined
			}
			onClose={onClose}
		/>
	)
}
