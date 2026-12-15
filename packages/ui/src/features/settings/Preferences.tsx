import type { ConfigUpdate, MaskedConfig } from '@novelive/creator/contract'
import { Check, CircleAlert, RotateCcw } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { humanizeError } from '../../format/errors'
import {
	Button,
	Card,
	KvRow,
	NumberInput,
	SegmentedTabs,
	Toggle,
	useToast,
} from '../../kit'
import s from './Preferences.module.css'

export type PreferencesProps = {
	config: MaskedConfig
	save: (patch: ConfigUpdate) => Promise<void>
}

export function Group({
	title,
	children,
}: {
	title?: ReactNode
	children: ReactNode
}) {
	return (
		<section className={s.group}>
			{title && <h3 className={s.heading}>{title}</h3>}
			<Card padding="none" className={s.fields}>
				{children}
			</Card>
		</section>
	)
}
export function Choice<K extends string>({
	label,
	options,
	value,
	onChange,
}: {
	label: string
	options: Record<K, string>
	value: K
	onChange: (next: K) => void
}) {
	return (
		<SegmentedTabs<K>
			size="sm"
			ariaLabel={label}
			value={value}
			items={(Object.keys(options) as K[]).map((key) => ({
				value: key,
				label: options[key],
			}))}
			onChange={onChange}
		/>
	)
}
export function Row({
	label,
	children,
}: {
	label: string
	children: ReactNode
}) {
	return (
		<KvRow labelWidth="wide" label={label}>
			<div className={s.end}>{children}</div>
		</KvRow>
	)
}
export function Switch({
	label,
	on,
	onChange,
}: {
	label: string
	on: boolean
	onChange: (v: boolean) => void
}) {
	return (
		<Row label={label}>
			<Toggle aria-label={label} on={on} onChange={onChange} />
		</Row>
	)
}
export function Count({
	label,
	value,
	min = 0,
	max,
	step,
	suffix,
	onChange,
}: {
	label: string
	value: number
	min?: number
	max?: number
	step?: number
	suffix?: string
	onChange: (n: number) => void
}) {
	return (
		<Row label={label}>
			<NumberInput
				className={s.number}
				ariaLabel={label}
				value={value}
				min={min}
				max={max}
				step={step}
				suffix={suffix}
				onChange={(v) => {
					if (v !== undefined) onChange(v)
				}}
			/>
		</Row>
	)
}
export function useOperation() {
	const [busy, set] = useState(false)
	const toast = useToast()
	async function run(job: () => Promise<void>) {
		set(true)
		try {
			await job()
		} catch (error) {
			console.error('Settings', error)
			toast(humanizeError(error).message, CircleAlert)
		} finally {
			set(false)
		}
	}
	return { busy, run }
}
export function Save({
	save,
	reset,
	disabled = false,
}: {
	save: () => Promise<void>
	reset: () => void
	disabled?: boolean
}) {
	const { t } = useTranslation('settings')
	const { busy, run } = useOperation()
	return (
		<div className={s.end}>
			<Button
				icon={RotateCcw}
				variant="ghost"
				disabled={busy || disabled}
				onClick={reset}
			>
				{t('还原')}
			</Button>
			<Button
				variant="primary"
				loading={busy}
				disabled={disabled}
				icon={Check}
				onClick={() => void run(save)}
			>
				{t('保存')}
			</Button>
		</div>
	)
}
