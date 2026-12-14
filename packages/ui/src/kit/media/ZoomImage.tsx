import { X } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { scoped } from '../../i18n'
import { IconButton } from '../controls/IconButton'
import { usePresence } from '../motion/Motion'
import styles from './ZoomImage.module.css'

const t = scoped('kit')

export type ZoomImageCap = 'default' | 'location' | 'remaining'

export type ZoomImageProps = {
	src: string
	alt: string
	/** 高度上限档：default=min(420px,45vh) / location=min(360px,40vh) / remaining=按自身内容排布（最高 100vh-360px）。 */
	cap?: ZoomImageCap
	/** 图片下方说明，永不叠图。 */
	caption?: ReactNode
	/** 可点击放大：未传 onZoom 时打开内置灯箱（Esc 关闭）。 */
	zoomable?: boolean
	onZoom?: () => void
	className?: string
	testId?: string
}

/** 主图：contain 呈现、三档高度上限（data-zoom-cap）与 1px hairline 内描边。 */
export function ZoomImage({
	src,
	alt,
	cap = 'default',
	caption,
	zoomable,
	onZoom,
	className,
	testId,
}: ZoomImageProps) {
	const [zoomOpen, setZoomOpen] = useState(false)
	const { mounted, state } = usePresence(zoomOpen, 140)

	useEffect(() => {
		if (!zoomOpen) return
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.stopPropagation()
				setZoomOpen(false)
			}
		}
		window.addEventListener('keydown', onKey)
		return () => window.removeEventListener('keydown', onKey)
	}, [zoomOpen])

	const image = (
		<img
			src={src}
			alt={alt}
			className={styles.img}
			data-zoom-img=""
			decoding="async"
		/>
	)

	return (
		<figure
			className={[styles.zoom, className].filter(Boolean).join(' ')}
			data-zoom-cap={cap}
			data-testid={testId}
		>
			<div className={styles.frame}>
				{zoomable ? (
					<button
						type="button"
						className={styles.hit}
						aria-label={alt}
						onClick={onZoom ?? (() => setZoomOpen(true))}
					>
						{image}
					</button>
				) : (
					image
				)}
			</div>
			{caption != null ? (
				<figcaption className={styles.caption}>{caption}</figcaption>
			) : null}
			{mounted
				? createPortal(
						<div
							className={styles.lightbox}
							data-state={state}
							role="dialog"
							aria-modal="true"
							aria-label={alt}
						>
							<img src={src} alt={alt} className={styles.lightboxImg} />
							<IconButton
								icon={X}
								label={t('关闭')}
								onClick={() => setZoomOpen(false)}
								className={styles.lightboxClose}
							/>
						</div>,
						document.body,
					)
				: null}
		</figure>
	)
}
