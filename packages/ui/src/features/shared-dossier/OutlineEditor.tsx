import type { CanvasItemDto } from '@novelive/creator/contract'
import { Check } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button, Field, StatusTag, Textarea } from '../../components'
import { msg, scoped } from '../../i18n'
import { sanitizeDossierText } from './dossier-utils'
import styles from './OutlineEditor.module.css'

const t = scoped('shared-dossier')

export interface OutlineRowDraft {
	readonly itemId: string
	readonly seq?: number
	readonly kind: string
	readonly title: string
	readonly originalTitle: string
	readonly subtitle?: string
	readonly status: CanvasItemDto['status']
	readonly changedBy?: string
	readonly volumeLabel?: string
}

export interface OutlineEditorProps {
	title?: string
	summary?: string
	confirmed?: boolean
	items: readonly CanvasItemDto[]
	busy?: boolean
	readOnly?: boolean
	confirmLabel?: string
	onChangeItems?: (rows: readonly OutlineRowDraft[]) => void
	onNoteChange?: (note: string) => void
	onConfirm?: (
		note: string,
		rows: readonly OutlineRowDraft[],
	) => Promise<void> | void
}

function extractMetaValue(
	meta: readonly { label: string; value: string }[] | undefined,
	keys: readonly string[],
): string | undefined {
	if (!meta) return undefined
	for (const field of meta) {
		if (keys.some((k) => field.label.includes(k))) {
			const clean = sanitizeDossierText(field.value, '')
			if (clean) return clean
		}
	}
	return undefined
}

function toOutlineDrafts(items: readonly CanvasItemDto[]): OutlineRowDraft[] {
	return items.map((item) => {
		const changedBy = extractMetaValue(item.meta, [
			msg('修改'),
			msg('改动'),
			msg('合并'),
			msg('分卷'),
			msg('来源'),
			'changed',
			'modifiedBy',
		])
		const volumeLabel = extractMetaValue(item.meta, [msg('卷'), 'volume'])
		return {
			itemId: item.itemId,
			seq: item.seq,
			kind: item.kind,
			title: sanitizeDossierText(item.title, item.itemId),
			originalTitle: sanitizeDossierText(item.title, item.itemId),
			subtitle: item.subtitle
				? sanitizeDossierText(item.subtitle, '')
				: undefined,
			status: item.status,
			changedBy,
			volumeLabel,
		}
	})
}

function statusMetaForOutline(status: CanvasItemDto['status']): {
	label: string
	tone: 'neutral' | 'active' | 'success' | 'warning' | 'error'
} {
	switch (status) {
		case 'approved':
			return { label: t('已确认'), tone: 'success' }
		case 'ready':
			return { label: t('待确认'), tone: 'neutral' }
		case 'draft':
			return { label: t('草稿'), tone: 'neutral' }
		case 'pending':
			return { label: t('待处理'), tone: 'warning' }
		case 'stale':
			return { label: t('有更新'), tone: 'warning' }
		case 'needs_attention':
			return { label: t('需处理'), tone: 'error' }
		case 'rejected':
			return { label: t('已忽略'), tone: 'neutral' }
	}
}

export function OutlineEditor({
	summary,
	confirmed = false,
	items,
	busy = false,
	readOnly = false,
	confirmLabel,
	onChangeItems,
	onNoteChange,
	onConfirm,
}: OutlineEditorProps) {
	const [rows, setRows] = useState<OutlineRowDraft[]>(() =>
		toOutlineDrafts(items),
	)
	const [note, setNote] = useState('')
	const onChangeItemsRef = useRef(onChangeItems)
	onChangeItemsRef.current = onChangeItems

	useEffect(() => {
		const drafts = toOutlineDrafts(items)
		setRows(drafts)
		onChangeItemsRef.current?.(drafts)
	}, [items])
	const stats = useMemo(() => {
		const changedCount = rows.filter(
			(r) => Boolean(r.changedBy) || r.title !== r.originalTitle,
		).length
		const editedCount = rows.filter((r) => r.title !== r.originalTitle).length
		return {
			total: rows.length,
			changedCount,
			editedCount,
		}
	}, [rows])

	const handleTitleChange = (itemId: string, nextTitle: string) => {
		const next = rows.map((row) =>
			row.itemId === itemId ? { ...row, title: nextTitle } : row,
		)
		setRows(next)
		onChangeItems?.(next)
	}

	const handleNoteUpdate = (nextNote: string) => {
		setNote(nextNote)
		onNoteChange?.(nextNote)
	}

	return (
		<div className={styles.root} data-testid="shared-dossier-outline">
			<div className={styles.summaryBar}>
				<span className={styles.summaryText}>
					{sanitizeDossierText(
						summary,
						t('共 {{count}} 章', { count: stats.total }),
					)}
				</span>
				<div className={styles.summaryBadges}>
					<StatusTag size="sm" tone={confirmed ? 'success' : 'warning'}>
						{confirmed ? t('已确认') : t('待确认')}
					</StatusTag>
					{stats.changedCount > 0 && (
						<StatusTag size="sm" tone="warning">
							{t('{{count}} 处改动', { count: stats.changedCount })}
						</StatusTag>
					)}
				</div>
			</div>

			{rows.length === 0 ? (
				<div className={styles.emptyBox}>{t('暂无分卷与章节目录数据。')}</div>
			) : (
				<div className={styles.tableWrap}>
					<table className={styles.tbl}>
						<tbody>
							{rows.map((row, idx) => {
								const isVolume = row.kind === 'volume'
								const isEdited = row.title !== row.originalTitle
								const isChanged = Boolean(row.changedBy) || isEdited
								const rowStatus = statusMetaForOutline(row.status)
								const seqLabel = isVolume
									? t('分卷')
									: row.seq !== undefined
										? t('第 {{seq}} 章', { seq: row.seq })
										: row.subtitle || t('第 {{seq}} 项', { seq: idx + 1 })

								return (
									<tr
										key={row.itemId}
										className={[
											isVolume && styles.volRow,
											isChanged && styles.changedRow,
										]
											.filter(Boolean)
											.join(' ')}
									>
										<td className={`tabular-nums ${styles.seqCell}`}>
											{seqLabel}
										</td>
										<td className={styles.titleCell}>
											{readOnly ? (
												<span>{row.title}</span>
											) : (
												<input
													type="text"
													value={row.title}
													disabled={busy}
													aria-label={t('章节标题 {{seq}}', { seq: seqLabel })}
													className={styles.titleInput}
													onChange={(e) =>
														handleTitleChange(row.itemId, e.target.value)
													}
												/>
											)}
										</td>
										<td className={styles.metaCell}>
											<div className={styles.metaGroup}>
												{(row.changedBy || isEdited) && (
													<span className={styles.changedBy}>
														{isEdited ? t('已修改') : row.changedBy}
													</span>
												)}
												<StatusTag size="sm" tone={rowStatus.tone}>
													{rowStatus.label}
												</StatusTag>
											</div>
										</td>
									</tr>
								)
							})}
						</tbody>
					</table>
				</div>
			)}

			{!readOnly && (onConfirm || onNoteChange) && (
				<div className={styles.noteSection}>
					<Field label={t('核对与改编备注（可选）')}>
						<Textarea
							value={note}
							onChange={handleNoteUpdate}
							rows={2}
							maxRows={5}
							disabled={busy}
							placeholder={t(
								'例如：确认分卷边界，战斗戏适度压缩，感情线完整保留。',
							)}
						/>
					</Field>
				</div>
			)}

			{onConfirm && !readOnly && (
				<div className={styles.confirmRow}>
					<Button
						variant="primary"
						size="sm"
						icon={Check}
						loading={busy}
						disabled={busy}
						onClick={() => void onConfirm(note, rows)}
					>
						{confirmLabel ?? (confirmed ? t('重新确认目录') : t('确认目录'))}
					</Button>
				</div>
			)}
		</div>
	)
}
