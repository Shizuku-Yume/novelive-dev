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
} from '../../kit'
import { call } from './api'
import s from './Styles.module.css'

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
	size,
	onClick,
	selected,
}: {
	styleId: string
	file: string
	alt: string
	kind: Kind
	size?: 'thumb' | 'preview' | 'catalog' | 'sample'
	onClick?: () => void
	selected?: boolean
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
	if (size === 'catalog')
		return <Tile variant="scene" fit="contain" src={src} alt={alt} />
	const portrait = size !== 'sample' && kind === 'sprite'
	return (
		<>
			<Tile
				variant={
					size === 'thumb'
						? portrait
							? 'look'
							: 'style'
						: portrait
							? 'portrait'
							: 'scene'
				}
				fit="contain"
				className={size === 'preview' ? s.preview : undefined}
				frameClassName={size === 'preview' ? s.previewFrame : undefined}
				src={src}
				alt={alt}
				selected={selected}
				onClick={onClick ?? (() => zoom(true))}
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
