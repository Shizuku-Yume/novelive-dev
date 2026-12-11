import type { CanvasItemDto } from '@novelive/creator/contract'
import { Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button, Field, StatusTag, Textarea, TextInput } from '../../components'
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
	readonly changedBy?: string
}

export interface OutlineEditorProps {
	title?: string
	summary?: string
	confirmed?: boolean
	items: readonly CanvasItemDto[]
	busy?: boolean
	readOnly?: boolean
	showStatus?: boolean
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
			'changed',
			'modifiedBy',
		])
		return {
			itemId: item.itemId,
			seq: item.seq,
			kind: item.kind,
			title: sanitizeDossierText(item.title, item.itemId),
			originalTitle: sanitizeDossierText(item.title, item.itemId),
			subtitle: item.subtitle
				? sanitizeDossierText(item.subtitle, '')
				: undefined,
			changedBy,
		}
	})
}

export function OutlineEditor({
	summary,
	confirmed = false,
	readOnly = false,
	items,
	busy = false,
	showStatus = true,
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
	const chapterCount = rows.filter((row) => row.kind !== 'volume').length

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
				<span className={`tabular-nums ${styles.summaryText}`}>
					{sanitizeDossierText(
						summary,
						t('共 {{count}} 章', { count: chapterCount }),
					)}
				</span>
				{showStatus && (
					<StatusTag size="sm" tone={confirmed ? 'success' : 'warning'}>
						{confirmed ? t('已确认') : t('待确认')}
					</StatusTag>
				)}
			</div>

			{rows.length === 0 ? (
				<div className={styles.emptyBox}>{t('暂无分卷与章节目录数据。')}</div>
			) : (
				<table className={styles.tbl}>
					<tbody>
						{rows.map((row, idx) => {
							const isVolume = row.kind === 'volume'
							const title = row.title.trim()
							const isChanged = Boolean(
								row.changedBy || (title && title !== row.originalTitle),
							)
							const seqLabel = isVolume
								? t('分卷')
								: row.seq !== undefined
									? t('第 {{seq}} 章', { seq: row.seq })
									: row.subtitle || t('第 {{seq}} 项', { seq: idx + 1 })

							return (
								<tr
									key={row.itemId}
									className={isVolume ? styles.volRow : undefined}
								>
									<th scope="row" className={`tabular-nums ${styles.seqCell}`}>
										{seqLabel}
									</th>
									<td>
										<div className={styles.titleField}>
											{readOnly ? (
												<span>{row.title}</span>
											) : (
												<TextInput
													value={row.title}
													disabled={busy}
													aria-label={t('章节标题 {{seq}}', { seq: seqLabel })}
													onChange={(value) =>
														handleTitleChange(row.itemId, value)
													}
												/>
											)}
											{isChanged && (
												<StatusTag
													className={styles.changed}
													size="sm"
													tone="warning"
												>
													{t('已改')}
												</StatusTag>
											)}
										</div>
									</td>
								</tr>
							)
						})}
					</tbody>
				</table>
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
