import type { StyleReferenceDto } from '@novelive/creator/contract'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { humanizeError } from '../../format/errors'
import {
	ImageLightbox,
	SegmentedTabs,
	Skeleton,
	StatusWord,
	Tile,
	ZoomImage,
} from '../../kit'
import { call } from './api'

export type Kind = StyleReferenceDto['assetType']
export function Kinds({
	value,
	change,
	disabled,
}: {
	value: Kind
	change: (value: Kind) => void
	disabled?: boolean
}) {
	const { t } = useTranslation('styles')
	return (
		<SegmentedTabs
			size="sm"
			ariaLabel={t('素材类型')}
			value={value}
			onChange={change}
			items={[
				{ value: 'sprite', label: t('立绘'), disabled },
				{ value: 'scene', label: t('场景'), disabled },
				{ value: 'cg', label: t('剧情插画'), disabled },
			]}
		/>
	)
}
export function Picture({
	styleId,
	file,
	alt,
	kind,
	large,
	small,
	onClick,
	selected,
	staticTile,
}: {
	styleId: string
	file: string
	alt: string
	kind: Kind
	large?: boolean
	small?: boolean
	onClick?: () => void
	selected?: boolean
	staticTile?: boolean
}) {
	const [src, set] = useState<string>()
	const [error, fail] = useState<string>()
	const [open, zoom] = useState(false)
	useEffect(() => {
		let current = true
		set(undefined)
		fail(undefined)
		void call('styleLibrary.readFile', { styleId, file }).then(
			(r) => {
				if (current) set('data:' + r.mimeType + ';base64,' + r.bytesBase64)
			},
			(e) => {
				if (current) fail(humanizeError(e).message)
			},
		)
		return () => {
			current = false
		}
	}, [styleId, file])
	if (error) return <StatusWord tone="danger">{error}</StatusWord>
	if (!src) return <Skeleton />
	if (large) return <ZoomImage src={src} alt={alt} zoomable />
	return (
		<>
			<Tile
				variant={
					small
						? kind === 'sprite'
							? 'look'
							: 'style'
						: kind === 'sprite'
							? 'portrait'
							: 'scene'
				}
				src={src}
				alt={alt}
				selected={selected}
				onClick={staticTile ? undefined : (onClick ?? (() => zoom(true)))}
			/>
			<ImageLightbox
				open={open}
				src={src}
				alt={alt}
				onClose={() => zoom(false)}
			/>
		</>
	)
}
