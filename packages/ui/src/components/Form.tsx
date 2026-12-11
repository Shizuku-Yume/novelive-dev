import { ChevronDown, Eye, EyeOff } from 'lucide-react'
import type {
	ComponentProps,
	CSSProperties,
	InputHTMLAttributes,
	ReactNode,
	Ref,
	SelectHTMLAttributes,
	TextareaHTMLAttributes,
} from 'react'
import { useCallback, useRef } from 'react'
import { scoped } from '../i18n'
import { IconButton } from './Button'
import { SectionLabel } from './Card'
import styles from './Form.module.css'
import { OverlayScrollbar } from './ScrollArea'
import { Tabs, tabPanel } from './Tabs'

export { SectionLabel, Tabs, tabPanel }

const t = scoped('components')

export function Field({
	label,
	children,
	hint,
	htmlFor,
	className,
}: {
	label: string
	children: ReactNode
	hint?: string
	htmlFor?: string
	className?: string
}) {
	return (
		<label
			htmlFor={htmlFor}
			className={[styles.field, className].filter(Boolean).join(' ')}
		>
			<span className={`label-caps label-caps-zh ${styles.fieldLabel}`}>
				{label}
			</span>
			{children}
			{hint ? <span className={styles.hint}>{hint}</span> : null}
		</label>
	)
}

export function TextInput({
	value,
	onChange,
	type = 'text',
	className,
	style,
	disabled,
	...rest
}: Omit<
	InputHTMLAttributes<HTMLInputElement>,
	'value' | 'onChange' | 'type'
> & {
	value: string
	onChange?: (v: string) => void
	/** 需要命令式访问（focus / 挂载即聚焦）时传入。 */
	ref?: Ref<HTMLInputElement>
	type?:
		| 'text'
		| 'password'
		| 'search'
		| 'url'
		| 'email'
		| 'number'
		| 'date'
		| 'month'
}) {
	return (
		<input
			{...rest}
			className={['nl-input', styles.input, className]
				.filter(Boolean)
				.join(' ')}
			type={type}
			style={style}
			value={value}
			disabled={disabled}
			onChange={(event) => onChange?.(event.target.value)}
		/>
	)
}

/** 带显示/隐藏切换的密码输入；显隐状态由调用方持有，便于按需取回已保存的值 */
export function PasswordInput({
	visible,
	onVisibleChange,
	toggleDisabled,
	className,
	...rest
}: Omit<ComponentProps<typeof TextInput>, 'type'> & {
	visible: boolean
	onVisibleChange: (visible: boolean) => void
	toggleDisabled?: boolean
}) {
	return (
		<span className={styles.secretShell}>
			<TextInput
				{...rest}
				type={visible ? 'text' : 'password'}
				className={[styles.secretInput, className].filter(Boolean).join(' ')}
			/>
			<IconButton
				className={styles.secretToggle}
				icon={visible ? EyeOff : Eye}
				label={visible ? t('隐藏') : t('显示')}
				size={28}
				aria-pressed={visible}
				disabled={toggleDisabled || rest.disabled}
				onClick={() => onVisibleChange(!visible)}
			/>
		</span>
	)
}

/**
 * 颜色选择：表面层只出现共享原语，原生 <input type="color"> 只存在于本组件内部；
 * 外壳为 34px 方形控件，聚焦用 --shadow-focus 而非实线描边。
 */
export function ColorInput({
	value,
	onChange,
	className,
	disabled,
	...rest
}: Omit<
	InputHTMLAttributes<HTMLInputElement>,
	'value' | 'onChange' | 'type' | 'className'
> & {
	value: string
	onChange?: (v: string) => void
	className?: string
}) {
	return (
		<span
			className={[styles.colorInputShell, className].filter(Boolean).join(' ')}
		>
			<input
				{...rest}
				className={styles.colorInput}
				type="color"
				value={value}
				disabled={disabled}
				onChange={(event) => onChange?.(event.target.value)}
			/>
		</span>
	)
}

/**
 * 多行输入：高度随内容增长（`rows` 是最小行数，`maxRows` 是上限），超过上限
 * 时滚动——滚动条用 OverlayScrollbar，原生滚动条隐藏（全项目禁止系统滚动条）。
 */
export function Textarea({
	value,
	onChange,
	className,
	style,
	rows = 2,
	maxRows = 12,
	ref,
	...rest
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> & {
	value: string
	onChange?: (v: string) => void
	maxRows?: number
	/** 需要命令式访问（focus / setSelectionRange / OverlayScrollbar 目标）时传入。 */
	ref?: Ref<HTMLTextAreaElement>
}) {
	const field = useRef<HTMLTextAreaElement>(null)
	const setRefs = useCallback(
		(el: HTMLTextAreaElement | null) => {
			field.current = el
			if (typeof ref === 'function') ref(el)
			else if (ref) ref.current = el
		},
		[ref],
	)
	return (
		<span className={styles.textareaShell}>
			<textarea
				{...rest}
				ref={setRefs}
				rows={rows}
				className={[
					'nl-input',
					'nl-scroll-hidden',
					styles.input,
					styles.textarea,
					className,
				]
					.filter(Boolean)
					.join(' ')}
				style={
					{
						...style,
						'--textarea-rows': rows,
						'--textarea-max-rows': maxRows,
					} as CSSProperties
				}
				value={value}
				onChange={(event) => onChange?.(event.target.value)}
			/>
			<OverlayScrollbar targetRef={field} />
		</span>
	)
}

type SelectOption<T extends string> = {
	value: T
	label: string
	group?: string
	disabled?: boolean
}

function renderOptions<T extends string>(options: SelectOption<T>[]) {
	if (!options.some((option) => option.group)) {
		return options.map((option) => (
			<option
				key={option.value}
				value={option.value}
				disabled={option.disabled}
			>
				{option.label}
			</option>
		))
	}
	const ungrouped: SelectOption<T>[] = []
	const groups = new Map<string, SelectOption<T>[]>()
	for (const option of options) {
		if (!option.group) {
			ungrouped.push(option)
		} else {
			const bucket = groups.get(option.group)
			if (bucket) bucket.push(option)
			else groups.set(option.group, [option])
		}
	}
	return (
		<>
			{ungrouped.map((option) => (
				<option
					key={option.value}
					value={option.value}
					disabled={option.disabled}
				>
					{option.label}
				</option>
			))}
			{[...groups.entries()].map(([group, items]) => (
				<optgroup key={group} label={group}>
					{items.map((option) => (
						<option
							key={option.value}
							value={option.value}
							disabled={option.disabled}
						>
							{option.label}
						</option>
					))}
				</optgroup>
			))}
		</>
	)
}

function SelectChevron({ size }: { size: number }) {
	return (
		<ChevronDown
			className={styles.chevron}
			size={size}
			strokeWidth={1.8}
			aria-hidden="true"
		/>
	)
}

export function Select<T extends string = string>({
	value,
	onChange,
	options,
	disabled,
	className,
	style,
	...rest
}: Omit<
	SelectHTMLAttributes<HTMLSelectElement>,
	'value' | 'onChange' | 'style' | 'className'
> & {
	value: T
	onChange: (v: T) => void
	options: SelectOption<T>[]
	className?: string
	style?: CSSProperties
}) {
	return (
		<span
			className={[styles.selectShell, className].filter(Boolean).join(' ')}
			style={style}
		>
			<select
				{...rest}
				className={`nl-input ${styles.input} ${styles.select}`}
				value={value}
				disabled={disabled}
				onChange={(event) => onChange(event.target.value as T)}
			>
				{renderOptions(options)}
			</select>
			<SelectChevron size={15} />
		</span>
	)
}

/** 紧凑下拉（设置行右侧控件） */
export function CompactSelect<T extends string = string>({
	value,
	onChange,
	options,
	disabled,
	className,
	style,
	...rest
}: Omit<
	SelectHTMLAttributes<HTMLSelectElement>,
	'value' | 'onChange' | 'style' | 'className'
> & {
	value: T
	onChange: (v: T) => void
	options: SelectOption<T>[]
	className?: string
	style?: CSSProperties
}) {
	return (
		<span
			className={[styles.compactSelectShell, className]
				.filter(Boolean)
				.join(' ')}
			style={style}
		>
			<select
				{...rest}
				className={`nl-input ${styles.input} ${styles.compactSelect}`}
				value={value}
				disabled={disabled}
				onChange={(event) => onChange(event.target.value as T)}
			>
				{renderOptions(options)}
			</select>
			<SelectChevron size={13} />
		</span>
	)
}

/** 开关（设置 / Provider 通用） */
export function Toggle({
	on,
	onChange,
	disabled,
	title,
	'aria-label': ariaLabel,
	'data-testid': testId,
}: {
	on: boolean
	onChange: (next: boolean) => void
	disabled?: boolean
	title?: string
	'aria-label'?: string
	'data-testid'?: string
}) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={on}
			aria-label={ariaLabel}
			disabled={disabled}
			data-testid={testId}
			onClick={() => onChange(!on)}
			title={title}
			className={`${styles.toggle} ${on ? styles.toggleOn : ''}`}
		>
			<span className={`${styles.knob} ${on ? styles.knobOn : ''}`} />
		</button>
	)
}
