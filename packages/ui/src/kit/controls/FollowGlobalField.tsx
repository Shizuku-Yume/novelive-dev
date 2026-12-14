import type { ReactNode } from 'react'
import { scoped } from '../../i18n'
import styles from './FollowGlobalField.module.css'
import { SegmentedTabs } from './SegmentedTabs'

const t = scoped('kit')

/**
 * 「跟随全局（当前值）/ 本作自定」单控件（spec §9）：
 * 有全局来源的字段每项只有这一个控件——跟随态在选项里写当前全局值，
 * 切到「本作自定」后展开 children 里的本作控件。
 */
export function FollowGlobalField({
	label,
	globalValue,
	isCustom,
	onModeChange,
	followLabel,
	customLabel,
	children,
	className,
	testId,
}: {
	label: ReactNode
	/** 当前全局生效值（写进跟随选项括号里） */
	globalValue: ReactNode
	isCustom: boolean
	onModeChange: (custom: boolean) => void
	followLabel?: string
	customLabel?: string
	children?: ReactNode
	className?: string
	testId?: string
}) {
	const mode = isCustom ? 'custom' : 'follow'
	return (
		<div
			className={[styles.field, className].filter(Boolean).join(' ')}
			data-testid={testId}
		>
			<div className={styles.head}>
				<span className={styles.label}>{label}</span>
				<SegmentedTabs
					size="sm"
					ariaLabel={typeof label === 'string' ? label : undefined}
					items={[
						{
							value: 'follow',
							label: (
								<>
									{followLabel ?? t('跟随全局')}
									<span className={styles.value}>
										{t('（')}
										{globalValue}
										{t('）')}
									</span>
								</>
							),
						},
						{
							value: 'custom',
							label: customLabel ?? t('本作自定'),
						},
					]}
					value={mode}
					onChange={(v) => onModeChange(v === 'custom')}
				/>
			</div>
			{isCustom ? <div className={styles.custom}>{children}</div> : null}
		</div>
	)
}
