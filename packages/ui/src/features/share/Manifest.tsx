import type { Release } from '@novelive/creator/contract'
import { ArrowUpRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button, Card, Details, StatusWord, WorkCover } from '../../kit'
import { display } from '../sessions'
import type { Preview, Warning } from './api'
import s from './Share.module.css'

function Work({ book, cover }: { book: Release; cover?: string }) {
	const { t, i18n } = useTranslation('share')
	const types = {
		sprite: t('立绘'),
		expression: t('表情'),
		background: t('背景'),
		cg: t('剧情插画'),
	}
	const count = new Intl.NumberFormat(i18n.language)
	return (
		<Card className={s.stack} padding="compact" data-testid="release">
			<div className={s.inlineGroup}>
				<div className={s.cover}>
					<WorkCover
						seed={book.workId}
						title={book.title}
						coverUrl={book.coverRef ? cover : undefined}
					/>
				</div>
				<div className={s.flow}>
					<h3>{book.title}</h3>
					<p>
						{t('玩家可读 {{playable}} / {{total}} 章', {
							playable: book.playableCount,
							total: book.chapterCount,
						})}
					</p>
				</div>
			</div>
			<div>
				{book.chapters
					.toSorted((a, b) => a.order - b.order)
					.map((ch) => (
						<div
							key={ch.chapterId}
							className={s.chapter}
							data-testid="export-chapter"
						>
							<span>{ch.title}</span>
							<div className={s.inlineGroup}>
								{ch.placeholderIds.length > 0 && (
									<StatusWord tone="warning">{t('含占位图')}</StatusWord>
								)}
								{ch.content === 'playable' ? (
									<StatusWord tone="accent">{t('含正文')}</StatusWord>
								) : (
									<>
										{!ch.publicationId && (
											<span className={s.hint}>{t('未发布')}</span>
										)}
										<StatusWord>{t('仅目录')}</StatusWord>
									</>
								)}
							</div>
						</div>
					))}
			</div>
			<div className={s.stats}>
				{(Object.keys(types) as (keyof typeof types)[]).map((k) => (
					<div key={k}>
						<strong>
							{types[k]} · {book.assetStats[k].count}
						</strong>
						<p>
							{t('{{n}} 字节', { n: count.format(book.assetStats[k].bytes) })}
						</p>
					</div>
				))}
			</div>
			{!!book.sourceEntries.length && (
				<p>{t('随包原文：{{n}} 个文件', { n: book.sourceEntries.length })}</p>
			)}
		</Card>
	)
}
export function Manifest({
	preview,
	visit,
}: {
	preview: Preview
	visit: (w: Warning) => void
}) {
	const { t } = useTranslation('share')
	const { library, manifest } = preview
	const names = {
		missing: t('素材缺失'),
		placeholder: t('占位图'),
		stale: t('素材已过期'),
	}
	return (
		<div className={s.stack}>
			<h2>{t('作品包预览')}</h2>
			{manifest.volumes
				.toSorted((a, b) => a.order - b.order)
				.map((v) => (
					<section key={v.volumeId} className={s.stack}>
						<h3>{v.title}</h3>
						{v.works
							.toSorted((a, b) => a.order - b.order)
							.map((w) => (
								<Work
									key={w.workId}
									book={w}
									cover={library.find((x) => x.workId === w.workId)?.coverUrl}
								/>
							))}
					</section>
				))}
			<h2>{t('导出前检查')}</h2>
			{manifest.warnings.length ? (
				manifest.warnings.map((w, i) => (
					<div
						key={[w.workId, w.chapterId, w.assetId, w.reason].join(':')}
						className={s.inlineGroup}
					>
						<StatusWord tone="warning">{names[w.reason]}</StatusWord>
						<Button
							size="sm"
							icon={ArrowUpRight}
							variant="ghost"
							onClick={() => visit(w)}
						>
							{display(w.title, t('查看第 {{n}} 项', { n: i + 1 }))}
						</Button>
					</div>
				))
			) : (
				<p>{t('没有缺失、过期或占位素材。')}</p>
			)}
			<Details summary={t('玩家看到的样子')}>
				{manifest.volumes.flatMap((v) =>
					v.works.map((w) => (
						<div key={w.workId} className={s.flow}>
							<strong>{w.title}</strong>
							{w.chapters.map((c) => (
								<div className={s.chapter} key={c.chapterId}>
									{c.title}
									<span className={s.hint}>
										{c.content === 'playable' ? t('可游玩') : t('尚不可游玩')}
									</span>
								</div>
							))}
						</div>
					)),
				)}
			</Details>
		</div>
	)
}
