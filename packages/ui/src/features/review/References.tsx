import type { CommandOutput } from '@novelive/creator/contract'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, FileDrop, SegmentedTabs, TextInput, Tile } from '../../kit'
import { call, thumbnail } from '../studio'
import { useJob } from './api'
import s from './Review.module.css'

type Reference = CommandOutput<'bibleAssets.uploadReference'>['reference']
export function References({
	workId,
	assetId,
	revision = 0,
	onUpload,
}: {
	workId: string
	assetId: string
	revision?: number
	onUpload?: (id: string) => void
}) {
	const { t } = useTranslation('review')
	const [list, set] = useState<Reference[]>([])
	const [show, toggle] = useState(false)
	const [note, edit] = useState('')
	const [kind, select] = useState<'full_body' | 'face' | 'other'>('other')
	const { run, fail, busy } = useJob()
	useEffect(() => {
		let live = true
		void call('bibleAssets.listReferences', { workId, assetId }).then(
			({ references }) => {
				if (live) set(references)
			},
			fail,
		)
		return () => {
			live = false
		}
	}, [workId, assetId, fail])
	function add(files: File[]) {
		void run(async () => {
			for (const file of files) {
				const dataBase64 = await new Promise<string>((resolve, reject) => {
					const reader = new FileReader()
					reader.onload = () => resolve(String(reader.result).split(',')[1])
					reader.onerror = () => reject(reader.error)
					reader.readAsDataURL(file)
				})
				const { reference } = await call('bibleAssets.uploadReference', {
					workId,
					assetId,
					targetRevision: revision,
					filename: file.name,
					referenceKind: kind,
					note,
					dataBase64,
				})
				set((old) => [...old, reference])
				onUpload?.(reference.referenceId)
			}
			edit('')
			toggle(false)
		})
	}
	return (
		<div className={s.list}>
			<div className={s.lineup}>
				{list.map((row) => (
					<Tile
						key={row.referenceId}
						variant="strip"
						stripAspect="cast"
						src={row.cachePath && thumbnail(row.cachePath)}
						alt={t('参考图')}
						caption={row.note}
					/>
				))}
				<Button size="sm" aria-expanded={show} onClick={() => toggle(!show)}>
					{t('上传参考图')}
				</Button>
			</div>
			{show && (
				<>
					<SegmentedTabs
						size="sm"
						items={[
							{ value: 'other', label: t('设定') },
							{ value: 'full_body', label: t('全身') },
							{ value: 'face', label: t('脸部') },
						]}
						value={kind}
						onChange={select}
					/>
					<TextInput
						value={note}
						onChange={edit}
						placeholder={t('补充说明')}
						aria-label={t('补充说明')}
					/>
					<FileDrop
						testId="reference-only"
						title={t('仅作参考，不替换正式图')}
						accept="image/png,image/jpeg,image/webp"
						disabled={busy}
						onFiles={add}
					/>
				</>
			)}
		</div>
	)
}
