import type { BibleAssetDto } from '@novelive/creator/contract'
import {
	ChevronDown,
	Eye,
	MessageSquare,
	Paintbrush,
	Pencil,
	Sparkles,
} from 'lucide-react'
import { type ReactNode, useId } from 'react'
import {
	Button,
	buttonClasses,
	Dropdown,
	type DropdownItem,
	Textarea,
	TextInput,
} from '../../components'
import { type AssetLabelInfo, formatAssetLabel } from '../../format/asset'
import { scoped } from '../../i18n'
import styles from './DossierDetail.module.css'
import type { DossierJumpRole } from './dossier-utils'

const t = scoped('shared-dossier')

export function DossierHeaderActions({
	entryId,
	asset,
	assetInfo,
	onEdit,
	onArchivist,
	onProducer,
	onJumpToRole,
}: {
	entryId: string
	asset?: BibleAssetDto
	assetInfo?: AssetLabelInfo
	onEdit?: () => void
	onArchivist?: () => void
	onProducer?: () => void
	onJumpToRole?: (role: DossierJumpRole, assetId: string, label: string) => void
}) {
	const items: DropdownItem[] = []
	if (onArchivist) {
		items.push({
			label: t('找资料员'),
			icon: MessageSquare,
			testId: `bible-jump-archivist-${entryId}`,
			onSelect: onArchivist,
		})
	}
	if (onProducer) {
		items.push({
			label: t('找制片'),
			icon: Sparkles,
			testId: `bible-jump-producer-${entryId}`,
			onSelect: onProducer,
		})
	}
	if (asset && onJumpToRole) {
		const { assetId } = asset
		const label = formatAssetLabel(assetId, assetInfo)
		items.push(
			{
				label: t('找画师'),
				icon: Paintbrush,
				onSelect: () => onJumpToRole('painter', assetId, label),
			},
			{
				label: t('找美术监修'),
				icon: Eye,
				onSelect: () => onJumpToRole('art_supervisor', assetId, label),
			},
		)
	}
	if (!onEdit && items.length === 0) return null
	const menuLabel = t('交给制作组')
	return (
		<div className={styles.headerActions}>
			{onEdit && (
				<Button size="sm" icon={Pencil} onClick={onEdit}>
					{t('编辑')}
				</Button>
			)}
			{items.length > 0 && (
				<Dropdown
					className={buttonClasses('secondary', 'sm')}
					label={menuLabel}
					trigger={
						<>
							{menuLabel}
							<ChevronDown size={13} strokeWidth={1.8} aria-hidden="true" />
						</>
					}
					items={items}
				/>
			)}
		</div>
	)
}

export function DossierField({
	label,
	children,
}: {
	label: string
	children: ReactNode
}) {
	return (
		<div className={styles.fieldRow}>
			<dt>{label}</dt>
			<dd>{children}</dd>
		</div>
	)
}

export function DossierEditField({
	label,
	value,
	onChange,
	rows,
}: {
	label: string
	value: string
	onChange: (value: string) => void
	rows?: number
}) {
	const id = useId()
	return (
		<div className={styles.fieldRow}>
			<dt>
				<label htmlFor={id}>{label}</label>
			</dt>
			<dd>
				{rows === undefined ? (
					<TextInput id={id} value={value} onChange={onChange} />
				) : (
					<Textarea id={id} value={value} onChange={onChange} rows={rows} />
				)}
			</dd>
		</div>
	)
}

export function DossierReference({
	src,
	label,
	onPreview,
}: {
	src?: string
	label: string
	onPreview?: (src: string, title: string) => void
}) {
	const image = src && <img src={src} alt="" className={styles.refImg} />
	return (
		<div className={styles.refCard}>
			{src && onPreview ? (
				<Button
					variant="ghost"
					aria-label={t('预览 {{title}}', { title: label })}
					className={styles.refThumb}
					onClick={() => onPreview(src, label)}
				>
					{image}
				</Button>
			) : (
				image && <div className={styles.refThumb}>{image}</div>
			)}
			<span className={styles.refDesc}>{label}</span>
		</div>
	)
}
