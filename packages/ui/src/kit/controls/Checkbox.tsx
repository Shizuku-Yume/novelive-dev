import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { useId } from 'react'
import styles from './Checkbox.module.css'

/** 复选框 */
export function Checkbox({
	checked,
	onChange,
	label,
	disabled,
	className,
}: {
	checked: boolean
	onChange: (checked: boolean) => void
	label?: ReactNode
	disabled?: boolean
	className?: string
}) {
	return (
		<label
			className={[
				styles.checkLabel,
				disabled && styles.checkLabelDisabled,
				className,
			]
				.filter(Boolean)
				.join(' ')}
		>
			<input
				type="checkbox"
				className={styles.checkInput}
				checked={checked}
				disabled={disabled}
				onChange={(event) => onChange(event.target.checked)}
			/>
			<span
				className={`${styles.checkBox} ${checked ? styles.checkBoxActive : ''}`}
			>
				{checked ? (
					<Check size={11} strokeWidth={1.8} aria-hidden="true" />
				) : null}
			</span>
			{label ? <span>{label}</span> : null}
		</label>
	)
}

/** 单选组（横向） */
export function RadioGroup<T extends string = string>({
	value,
	onChange,
	options,
	name,
	disabled,
	className,
}: {
	value: T
	onChange: (value: T) => void
	options: { value: T; label: ReactNode }[]
	name?: string
	disabled?: boolean
	className?: string
}) {
	const fallbackName = useId()
	return (
		<div
			role="radiogroup"
			className={[styles.radioGroup, className].filter(Boolean).join(' ')}
		>
			{options.map((option) => {
				const active = option.value === value
				return (
					<label
						key={option.value}
						className={[
							styles.checkLabel,
							disabled && styles.checkLabelDisabled,
						]
							.filter(Boolean)
							.join(' ')}
					>
						<input
							type="radio"
							className={styles.checkInput}
							name={name ?? fallbackName}
							checked={active}
							disabled={disabled}
							onChange={() => onChange(option.value)}
						/>
						<span
							className={`${styles.radioBox} ${active ? styles.radioBoxActive : ''}`}
						/>
						{option.label}
					</label>
				)
			})}
		</div>
	)
}
