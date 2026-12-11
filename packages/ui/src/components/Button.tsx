import { LoaderCircle, type LucideIcon } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import styles from './Button.module.css'

export type ButtonVariant =
	| 'primary'
	| 'secondary'
	| 'ghost'
	| 'danger'
	| 'unstyled'

const variantClass: Record<ButtonVariant, string> = {
	primary: `nl-btn nl-btn-primary ${styles.primary}`,
	secondary: `nl-btn glass-panel ${styles.secondary}`,
	ghost: `nl-btn nl-btn-ghost ${styles.ghost}`,
	danger: `nl-btn nl-btn-danger ${styles.danger}`,
	// unstyled 不附带任何控件库类名：播放器快捷栏、整卡热区这类由页面
	// 自有样式完全接管外观的控件仍复用 Button 的类型/禁用/图标语义。
	unstyled: '',
}

/** 按钮外观类链：Button 与 ButtonLink 共用同一份实现，保证视觉完全一致 */
export function buttonClasses(
	variant: ButtonVariant = 'secondary',
	size?: 'sm',
	className?: string,
): string {
	if (variant === 'unstyled') return className ?? ''
	return [
		styles.button,
		size === 'sm' && styles.sm,
		variantClass[variant],
		className,
	]
		.filter(Boolean)
		.join(' ')
}

export function Spinner({
	size = 16,
	className,
}: {
	size?: number
	className?: string
}) {
	return (
		<LoaderCircle
			className={[styles.spin, className].filter(Boolean).join(' ')}
			size={size}
			strokeWidth={1.8}
			aria-hidden="true"
		/>
	)
}

export function Button({
	variant = 'secondary',
	size,
	icon: Icon,
	loading,
	disabled,
	type = 'button',
	className,
	children,
	...rest
}: Omit<ComponentProps<'button'>, 'children'> & {
	variant?: ButtonVariant
	size?: 'sm'
	icon?: LucideIcon
	loading?: boolean
	children?: ReactNode
}) {
	const iconSize = size === 'sm' ? 13 : 16
	return (
		<button
			{...rest}
			type={type}
			disabled={disabled || loading}
			className={buttonClasses(variant, size, className)}
		>
			{loading ? (
				<Spinner size={iconSize} />
			) : (
				Icon && <Icon size={iconSize} strokeWidth={1.8} aria-hidden="true" />
			)}
			{children}
		</button>
	)
}

export function IconButton({
	icon: Icon,
	label,
	size = 34,
	iconSize,
	className,
	...rest
}: Omit<ComponentProps<'button'>, 'children'> & {
	icon: LucideIcon
	label: string
	size?: number
	iconSize?: number
}) {
	return (
		<button
			type="button"
			aria-label={label}
			{...rest}
			title={'title' in rest ? rest.title : label}
			className={['nl-icon-btn', styles.icon, className]
				.filter(Boolean)
				.join(' ')}
			style={{ width: size, height: size, ...rest.style }}
		>
			<Icon
				size={iconSize ?? Math.round(size * 0.5)}
				strokeWidth={1.8}
				aria-hidden="true"
			/>
		</button>
	)
}
