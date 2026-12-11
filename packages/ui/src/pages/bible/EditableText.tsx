import { commandError } from '@novelive/creator/contract'
import { PenLine } from 'lucide-react'
import {
	type HTMLAttributes,
	type KeyboardEvent,
	memo,
	useEffect,
	useRef,
	useState,
} from 'react'
import { Textarea } from '../../components'
import { scoped } from '../../i18n'
import styles from './EditableText.module.css'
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

export type EditableSaveResult = boolean | 'stale'

/**
 * 内联编辑字段（BI-5）：零跳动重做。
 * - 空字段渲染幽灵占位（`点击补充…`），永远没有游离的裸铅笔；
 * - 悬停/聚焦轻提亮（负外边距扩张，文字不位移），铅笔在右缘浮现；
 * - 点击就地换成 textarea（`field-sizing: content` 自动增高，
 *   排版与展示态一致），失焦或 ⌘/Ctrl+Enter 保存，Esc 取消；
 * - 行内 `保存中…` → `已保存` 状态；stale_revision 时草稿保留，
 *   行内给出「载入最新」恢复入口（载入磁盘最新值，放弃当前草稿）。
 * 旧契约保留：onSave 返回 boolean 时照旧只有成功才退出编辑；
 * 抛出 stale_revision 的 CommandError 也会进入过期恢复态。
 */
export const EditableText = memo(function EditableText({
	text,
	entryId,
	field,
	multiline = true,
	label,
	placeholder,
	onSave,
	onReload,
}: {
	text: string | undefined
	entryId: string
	field: string
	multiline?: boolean
	/** 字段名（如「性格」）：生成幽灵占位与无障碍标签 */
	label?: string
	/** 显式幽灵占位文案；缺省由 label 生成 */
	placeholder?: string
	onSave?: (
		entryId: string,
		changes: Record<string, string>,
	) => Promise<boolean | EditableSaveResult>
	/** 「载入最新」后取回磁盘最新值的读路径（缺省退回 location.reload） */
	onReload?: () => unknown
}) {
	const [editing, setEditing] = useState(false)
	const [draft, setDraft] = useState('')
	const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'stale'>(
		'idle',
	)
	const rootRef = useRef<HTMLSpanElement | null>(null)
	// 失焦保存只触发一次：保存中的二次 blur、Esc 关闭后的 blur 都不重复提交
	const savingRef = useRef(false)
	const cancelRef = useRef(false)
	const savedTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
		undefined,
	)

	useEffect(
		() => () => {
			clearTimeout(savedTimerRef.current)
		},
		[],
	)

	useEffect(() => {
		if (!editing) return
		// 共享 Textarea 不外暴露 ref——经根节点取回 textarea 聚焦并把光标落到末尾，
		// 长文不从中间改起
		const node = rootRef.current?.querySelector('textarea')
		if (!node) return
		node.focus()
		node.setSelectionRange(node.value.length, node.value.length)
	}, [editing])

	// 无写路径时纯文本直通（未连线预览/静态回退）；onSave 契约稳定，不构成条件钩子
	if (!onSave) return <>{text ?? ''}</>

	const value = text ?? ''
	const resolvedLabel =
		label ??
		labelFor(
			field.includes('.') ? field.slice(field.lastIndexOf('.') + 1) : field,
		)
	const ghost =
		placeholder ??
		(resolvedLabel
			? t('点击补充{{label}}…', { label: resolvedLabel })
			: t('点击补充…'))

	const flashSaved = () => {
		setStatus('saved')
		clearTimeout(savedTimerRef.current)
		savedTimerRef.current = setTimeout(
			() => setStatus((now) => (now === 'saved' ? 'idle' : now)),
			1600,
		)
	}

	const submit = async () => {
		if (savingRef.current) return
		if (draft === value) {
			setEditing(false)
			return
		}
		savingRef.current = true
		setStatus('saving')
		try {
			const result = await onSave(entryId, { [field]: draft })
			if (result === 'stale') {
				// 过期：草稿留在编辑框里，行内给出「载入最新」
				setStatus('stale')
				return
			}
			if (result) {
				setEditing(false)
				flashSaved()
			} else {
				// 校验/写入失败：hook 已上屏错误，编辑框保持打开
				setStatus('idle')
			}
		} catch (failure) {
			if (commandError.check(failure) && failure.code === 'stale_revision') {
				setStatus('stale')
				return
			}
			setStatus('idle')
		} finally {
			savingRef.current = false
		}
	}

	const reloadLatest = () => {
		// 「载入最新」：重验后新值经 text prop 回流，编辑框随 draft 重置关闭。
		// 不整页刷新——所有调用方都已接入 SWR 重验。
		try {
			void onReload?.()
		} catch {
			// 重验失败由查询错误通道上屏，这里不再兜底刷新整页
		}
		setEditing(false)
	}

	if (!editing) {
		// 展示态是整段可点击文本区（含铅笔浮层），用语义化 span 保持原样式与行内上下文
		const displayInteraction: HTMLAttributes<HTMLSpanElement> = {
			role: 'button',
			tabIndex: 0,
			'aria-label': resolvedLabel
				? t('编辑{{label}}', { label: resolvedLabel })
				: t('编辑'),
			onClick: () => {
				setDraft(value)
				cancelRef.current = false
				setEditing(true)
			},
			onKeyDown: buttonKeyDown,
		}
		return (
			<span
				className={styles.root}
				data-testid="bible-editable"
				data-field={field}
			>
				<span className={styles.display} {...displayInteraction}>
					{value ? (
						<span className={styles.text}>{value}</span>
					) : (
						<span className={styles.placeholder}>{ghost}</span>
					)}
					<span className={styles.pencil} aria-hidden="true">
						<PenLine size={13} strokeWidth={1.8} />
					</span>
				</span>
				{status === 'saved' && (
					<span className={styles.saved} data-testid="bible-saved-indicator">
						{t('已保存')}
					</span>
				)}
			</span>
		)
	}

	// 「载入最新」是过期提示内的小文本钮，用语义化 span 保持原样式
	const staleInteraction: HTMLAttributes<HTMLSpanElement> = {
		role: 'button',
		tabIndex: 0,
		onMouseDown: (event) => event.preventDefault(),
		onClick: reloadLatest,
		onKeyDown: buttonKeyDown,
	}
	return (
		<span
			ref={rootRef}
			className={styles.root}
			data-testid="bible-editable"
			data-field={field}
			data-editing="true"
		>
			<Textarea
				className={styles.textarea}
				data-testid="bible-editable-input"
				aria-label={
					resolvedLabel
						? t('编辑{{label}}', { label: resolvedLabel })
						: t('编辑字段')
				}
				rows={1}
				value={draft}
				disabled={status === 'saving'}
				onChange={setDraft}
				onKeyDown={(event) => {
					if (event.key === 'Escape') {
						event.preventDefault()
						cancelRef.current = true
						setStatus('idle')
						setEditing(false)
						return
					}
					if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
						event.preventDefault()
						void submit()
						return
					}
					// 单行字段里 Enter 直接保存，避免视觉上「单行」却能换行的错位感
					if (!multiline && event.key === 'Enter' && !event.shiftKey) {
						event.preventDefault()
						void submit()
					}
				}}
				onBlur={() => {
					if (cancelRef.current || savingRef.current) return
					void submit()
				}}
			/>
			{status === 'saving' && (
				<span className={styles.saving}>{t('保存中…')}</span>
			)}
			{status === 'stale' && (
				<span className={styles.stale}>
					{t('设定集已在别处更新，你的修改还在编辑框里。')}
					<span className={styles.staleButton} {...staleInteraction}>
						{t('载入最新')}
					</span>
				</span>
			)}
		</span>
	)
})
