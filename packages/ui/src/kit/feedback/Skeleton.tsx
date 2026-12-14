import type { CSSProperties } from 'react'
import { useDelayedVisible } from '../motion/Motion'
import styles from './Skeleton.module.css'

/** 骨架屏（加载占位）；支持 delay 延迟显示，避免快速加载时的闪屏 */
export function Skeleton({
	width = '100%',
	height = 14,
	radius = 'var(--radius-control)',
	delay = 0,
	className,
	style,
}: {
	width?: number | string
	height?: number | string
	radius?: string
	/** 延迟显示的毫秒数；0 表示立即显示（骨架常成组使用，延迟由调用方按需传入） */
	delay?: number
	className?: string
	style?: CSSProperties
}) {
	const visible = useDelayedVisible(delay)
	if (!visible) return null
	return (
		<span
			className={[styles.skeleton, className].filter(Boolean).join(' ')}
			style={{ width, height, borderRadius: radius, ...style }}
		/>
	)
}
