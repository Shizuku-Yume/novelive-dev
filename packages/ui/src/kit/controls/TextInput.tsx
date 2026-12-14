import { Eye, EyeOff } from 'lucide-react'
import type { ComponentProps, InputHTMLAttributes, Ref } from 'react'
import { scoped } from '../../i18n'
import { IconButton } from './IconButton'
import styles from './TextInput.module.css'

const t = scoped('kit')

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
			className={[styles.input, className].filter(Boolean).join(' ')}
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
				size="sm"
				aria-pressed={visible}
				disabled={toggleDisabled || rest.disabled}
				onClick={() => onVisibleChange(!visible)}
			/>
		</span>
	)
}
