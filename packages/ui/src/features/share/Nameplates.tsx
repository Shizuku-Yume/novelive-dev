import type { CommandOutput } from '@novelive/creator/contract'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { humanizeError } from '../../format/errors'
import { Button, Card, ErrorNotice, Skeleton } from '../../kit'
import s from './Share.module.css'

export function Nameplates({
	workId,
	busy,
	setBusy,
	onDone,
}: {
	workId: string
	busy: boolean
	setBusy: (busy: boolean) => void
	onDone: () => void
}) {
	const { t } = useTranslation('share')
	const [review, show] = useState<CommandOutput<'editor.checkNameplates'>>()
	const [error, fail] = useState<string>()
	const [generation, refresh] = useState(0)
	useEffect(() => {
		let live = true
		void generation
		fail(undefined)
		show(undefined)
		void window.novelive
			.call('editor.checkNameplates', { workId })
			.promise.then(
				(value) => {
					if (live) show(value)
				},
				(cause) => {
					if (live) fail(humanizeError(cause).message)
				},
			)
		return () => {
			live = false
		}
	}, [workId, generation])
	async function unify() {
		if (!review) return
		setBusy(true)
		try {
			await window.novelive.call('editor.unifyNameplates', {
				workId,
				impactRef: review.impactRef,
			}).promise
			onDone()
		} catch (cause) {
			fail(
				typeof cause === 'object' &&
					cause &&
					'code' in cause &&
					cause.code === 'conflict'
					? t('剧本或设定已变更，请重新核对名牌。')
					: humanizeError(cause).message,
			)
		} finally {
			setBusy(false)
		}
	}
	if (!review && !error) return <Skeleton />
	return (
		<section className={s.package} data-testid="nameplate-review">
			<Card className={s.sectionBody} padding="none">
				<div className={s.spread}>
					<h2>{t('全书名牌检查')}</h2>
					{error || review?.hasDraft ? (
						<Button
							size="sm"
							disabled={busy}
							onClick={() => refresh((n) => n + 1)}
						>
							{t('重新检查')}
						</Button>
					) : review?.changes.length ? (
						<Button size="sm" disabled={busy} onClick={unify}>
							{t('统一名牌')}
						</Button>
					) : (
						<span className={s.hint} role="status">
							{t('未发现需要统一的名牌')}
						</span>
					)}
				</div>
				{error ? (
					<ErrorNotice error={{ message: error }} />
				) : (
					review &&
					review.changes.length > 0 && (
						<>
							{review.changes.map(
								({
									speakerId,
									from,
									to,
									reason,
									chapters,
									saved,
									published,
								}) => (
									<div
										className={s.compact}
										key={JSON.stringify([speakerId, from, to])}
									>
										<strong>
											{from} → {to} ·{' '}
											{reason === 'glossary'
												? t('术语表译名')
												: t('设定集角色名')}
										</strong>
										<p>
											{t(
												'第 {{chapters}} 章 · 剧本 {{saved}} 处 · 已发布 {{published}} 处',
												{ chapters: chapters.join(', '), saved, published },
											)}
										</p>
									</div>
								),
							)}
							<p>
								{review.hasDraft
									? t('请先应用或放弃涉及章节的暂存修改，再重新检查。')
									: t(
											'仅更新本作剧本和已发布版本中的名牌，不改正文、遮名称呼或声源。',
										)}
							</p>
						</>
					)
				)}
			</Card>
		</section>
	)
}
