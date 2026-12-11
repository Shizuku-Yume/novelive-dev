import type { CommandInput } from '@novelive/creator/contract'
import { BookOpen, FileImage, FileType2, type LucideIcon } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { formatPath, useHomeDir } from '../../format/path'
import { msg } from '../../i18n'
import styles from './ImportPage.module.css'

type Encoding = NonNullable<CommandInput<'import.file'>['encoding']>

export const encodingNames: Record<Encoding, string> = {
	'utf-8': 'UTF-8',
	gb18030: msg('GB18030（简体）'),
	big5: msg('Big5（繁体）'),
	shift_jis: msg('Shift_JIS（日文）'),
	'utf-16le': 'UTF-16 LE',
	'utf-16be': 'UTF-16 BE',
}

export const fileName = (path: string) => path.split(/[\\/]/).pop() ?? path
export const extensionOf = (path: string) =>
	fileName(path).split('.').pop()?.toLowerCase() ?? ''
export const extIcon: Record<string, LucideIcon> = {
	epub: BookOpen,
	docx: FileType2,
	pdf: FileImage,
}

/**
 * 虚线拖选区：图标 + 主标题 + 一行辅助说明。既是点击选取按钮，也是真正的
 * 拖放目标（IMP-5）：文件拖入高亮、松开按后缀校验后走 onDrop 回调；
 * 不合法的后缀不会静默吞掉——由调用方给出与点击选取一致的文案反馈。
 */
export function DropZone({
	icon: Icon,
	title,
	caption,
	disabled,
	'aria-label': ariaLabel,
	onPick,
	onDropFiles,
}: {
	icon: LucideIcon
	title: string
	caption: string
	disabled?: boolean
	'aria-label': string
	onPick: () => void
	/** 拖放落入的文件系统路径（preload 的 filePathForFile 解出）；空数组表示拖入的不是文件。 */
	onDropFiles?: (paths: string[]) => void
}) {
	const [dragging, setDragging] = useState(false)
	// dragenter/dragleave 在子元素间成对触发；计数器只在最外层进出时翻转高亮。
	const depth = useRef(0)
	return (
		<Button
			variant="unstyled"
			className={`${styles.drop}${dragging ? ` ${styles.dropActive}` : ''}`}
			aria-label={ariaLabel}
			disabled={disabled}
			onClick={onPick}
			onDragEnter={(event) => {
				if (disabled || !onDropFiles) return
				event.preventDefault()
				depth.current += 1
				setDragging(true)
			}}
			onDragOver={(event) => {
				if (disabled || !onDropFiles) return
				event.preventDefault()
				event.dataTransfer.dropEffect = 'copy'
			}}
			onDragLeave={() => {
				if (!onDropFiles) return
				depth.current = Math.max(0, depth.current - 1)
				if (depth.current === 0) setDragging(false)
			}}
			onDrop={(event) => {
				if (disabled || !onDropFiles) return
				event.preventDefault()
				depth.current = 0
				setDragging(false)
				const paths = [...event.dataTransfer.files]
					.map((file) => window.novelive.filePathForFile?.(file) ?? '')
					.filter(Boolean)
				onDropFiles(paths)
			}}
		>
			<Icon aria-hidden="true" size={24} strokeWidth={1.6} />
			<strong>{title}</strong>
			<span>{caption}</span>
		</Button>
	)
}

/** 只读路径选取行：玻璃输入壳 + 行尾操作按钮 */
export function PickerField({
	label,
	value,
	placeholder,
	action,
	error,
	hint,
}: {
	label: string
	value: string
	placeholder: string
	action: ReactNode
	/** 字段级错误（IMP-2/IMP-4）：紧贴该字段展示，不沉到页头横幅里。 */
	error?: string
	/** 无错误时的辅助说明。 */
	hint?: string
}) {
	const home = useHomeDir()
	const empty = value.trim() === ''
	const display = empty ? placeholder : formatPath(value, home)
	const shown = (
		<span
			className={styles.pickerValue}
			data-placeholder={empty || undefined}
			title={empty ? undefined : value}
		>
			{display}
		</span>
	)
	return (
		<div className={styles.field}>
			<span className={`label-caps label-caps-zh ${styles.fieldLabel}`}>
				{label}
			</span>
			<span className={styles.picker}>
				{shown}
				{action}
			</span>
			{error ? (
				<span className={styles.fieldError} role="alert">
					{error}
				</span>
			) : hint ? (
				<span className={styles.hint}>{hint}</span>
			) : null}
		</div>
	)
}
