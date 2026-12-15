import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { humanizeError } from '../../format/errors'
import { Button, ErrorNotice, Skeleton } from '../../kit'
import { call } from '../source'
import { assetUrl, type Pending, type SceneGroup } from './document'
import s from './Script.module.css'

type EditorGroup = Extract<Pending, { kind: 'candidates' }>
export function PendingImages({
	item,
	label,
	workId,
	done,
}: {
	item: EditorGroup | SceneGroup
	label?: string
	workId: string
	done: () => void
}) {
	const { t } = useTranslation('script')
	const [base, setBase] = useState<string>()
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<string>()
	const { assetId, candidates, kind } = item
	useEffect(() => {
		if (kind === 'formal') return
		let current = true
		void call('editor.imageRevision', { workId, assetId }).then(
			({ revision }) => {
				if (current) setBase(revision)
			},
			(cause) => {
				if (current) setError(humanizeError(cause).message)
			},
		)
		return () => {
			current = false
		}
	}, [assetId, workId, kind])
	async function resolve(index?: number) {
		setBusy(true)
		setError(undefined)
		try {
			if (item.kind === 'formal') {
				if (index === undefined)
					await call('bibleAssets.abandonCandidate', {
						workId,
						assetId,
						groupId: item.groupId,
					})
				else {
					const { candidateId, targetRevision } = item.candidates[index]
					await call('bibleAssets.adoptCandidate', {
						workId,
						assetId,
						candidateId,
						targetRevision,
					})
				}
			} else if (index !== undefined) {
				if (!base) throw new Error('Missing image revision')
				await call('editor.selectImage', {
					workId,
					assetId,
					expectedRevision: base,
					candidateId: item.candidates[index].id,
				})
			} else {
				const result = await call('editor.discardPending', {
					workId,
					pendingId: item.pendingId,
				})
				if (!result.discarded) throw new Error('Missing image candidates')
			}
			done()
		} catch (cause) {
			setError(humanizeError(cause).message)
			setBusy(false)
		}
	}
	const caption = [
		label,
		item.kind === 'candidates' ? item.instruction : undefined,
	]
		.filter(Boolean)
		.join(' · ')
	const loading = kind === 'candidates' && !base
	return (
		<section className={s.stack} data-testid="pending-images">
			<h3>
				{t('待选画面')}
				{caption && ' · ' + caption}
			</h3>
			{error && <ErrorNotice error={{ message: error }} />}
			{loading && !error ? (
				<Skeleton />
			) : (
				<div className={s.candidates}>
					{candidates.map((candidate, i) => (
						<div
							className={s.stack}
							key={'id' in candidate ? candidate.id : candidate.candidateId}
						>
							{candidate.cachePath ? (
								<img
									className={s.picture}
									src={assetUrl(candidate.cachePath)}
									alt={t('待选画面')}
									onError={() =>
										setError(t('无法加载画面，请重新打开待选结果。'))
									}
								/>
							) : (
								<p>{t('无法加载画面，请重新打开待选结果。')}</p>
							)}
							<Button
								size="sm"
								variant="primary"
								disabled={loading || !candidate.cachePath || busy}
								onClick={() => void resolve(i)}
							>
								{t('采用画面 {{n}}', { n: i + 1 })}
							</Button>
						</div>
					))}
				</div>
			)}
			<Button variant="ghost" disabled={busy} onClick={() => void resolve()}>
				{t('放弃这组画面')}
			</Button>
		</section>
	)
}
