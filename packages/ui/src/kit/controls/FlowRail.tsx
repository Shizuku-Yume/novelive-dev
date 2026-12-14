import { Check, CircleAlert } from 'lucide-react'
import { Fragment, useRef } from 'react'
import styles from './FlowRail.module.css'
import { SlidingIndicator } from './SlidingIndicator'

export type FlowRailStatus =
	| 'done'
	| 'current'
	| 'attention'
	| 'upcoming'
	| 'skipped'

export interface FlowRailItem {
	id: string
	label: string
	status: FlowRailStatus
	onClick?: () => void
	disabled?: boolean
}

/**
 * 流程轨（制作台页头下）：横向步骤链，项间是 1px 竖向 hairline。
 * done 打勾、current 加粗并挂 aria-current="step"（滑动指示块随其移动，
 * 与侧栏导航/SegmentedTabs 同一 <SlidingIndicator>）、attention 警示色、
 * upcoming 安静灰、skipped 划线——全是安静文字态，没有点状指示。
 */
export function FlowRail({
	items,
	ariaLabel,
	className,
}: {
	items: readonly FlowRailItem[]
	ariaLabel?: string
	className?: string
}) {
	const railRef = useRef<HTMLElement | null>(null)
	return (
		<nav
			ref={railRef}
			className={['nl-scroll-hidden', styles.rail, className]
				.filter(Boolean)
				.join(' ')}
			aria-label={ariaLabel}
		>
			<SlidingIndicator
				containerRef={railRef}
				activeSelector='[aria-current="step"]'
				axis="both"
				className={styles.indicator}
			/>
			{items.map((item, index) => {
				const mark =
					item.status === 'done' ? (
						<Check size={13} strokeWidth={1.8} aria-hidden="true" />
					) : item.status === 'attention' ? (
						<CircleAlert size={13} strokeWidth={1.8} aria-hidden="true" />
					) : null
				const body = (
					<>
						{mark}
						{item.label}
					</>
				)
				return (
					<Fragment key={item.id}>
						{index > 0 ? <i className={styles.sep} aria-hidden="true" /> : null}
						{item.onClick ? (
							<button
								type="button"
								className={styles.step}
								data-status={item.status}
								aria-current={item.status === 'current' ? 'step' : undefined}
								disabled={item.disabled}
								onClick={item.onClick}
							>
								{body}
							</button>
						) : (
							<span
								className={styles.step}
								data-status={item.status}
								aria-current={item.status === 'current' ? 'step' : undefined}
							>
								{body}
							</span>
						)}
					</Fragment>
				)
			})}
		</nav>
	)
}
