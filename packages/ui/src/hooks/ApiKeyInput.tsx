import { AlertTriangle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Field, PasswordInput, useToast } from '../components'
import { formatErrorText, humanizeError } from '../format/errors'

/** 创作端对已保存 API Key 的遮罩占位符：不是真实内容，不能被当成新 Key 保存。 */
const savedKeyMask = '••••'

export function ApiKeyInput({
	value,
	disabled,
	providerId,
	savedLength,
	onChange,
}: {
	value: string
	disabled?: boolean
	/** 已保存的供应商：点“显示”时向创作端取回真实 Key */
	providerId?: string
	/** 已保存 Key 的字符数：未输入新内容时按它画出等长的圆点 */
	savedLength?: number
	onChange(value: string): void
}) {
	const toast = useToast()
	const [visible, setVisible] = useState(false)
	const [focused, setFocused] = useState(false)
	const [saved, setSaved] = useState<string>()
	const masked = value === savedKeyMask

	useEffect(() => {
		if (!masked) {
			setSaved(undefined)
			return
		}
		if (!visible || saved !== undefined || !providerId) return
		let live = true
		void window.novelive
			.call('config.revealProviderKey', { providerId })
			.promise.then(
				({ apiKey }) => {
					if (live) setSaved(apiKey)
				},
				(failure) => {
					if (!live) return
					setVisible(false)
					toast(formatErrorText(humanizeError(failure)), AlertTriangle)
				},
			)
		return () => {
			live = false
		}
	}, [masked, visible, saved, providerId, toast])

	const dots = savedLength === undefined ? value : '•'.repeat(savedLength)
	let shown = value
	if (masked) {
		if (visible) shown = saved ?? dots
		else shown = focused ? '' : dots
	}

	return (
		<Field label="API Key">
			<PasswordInput
				aria-label="API Key"
				autoComplete="new-password"
				value={shown}
				disabled={disabled}
				placeholder="sk-…"
				visible={visible}
				onVisibleChange={setVisible}
				toggleDisabled={masked && !providerId}
				onFocus={() => setFocused(true)}
				onBlur={() => setFocused(false)}
				onChange={onChange}
			/>
		</Field>
	)
}
