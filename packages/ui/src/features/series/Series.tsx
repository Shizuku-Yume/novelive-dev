import type { CommandOutput } from '@novelive/creator/contract'
import { FolderOpen, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { coverImageUrl } from '../../hooks/coverImage'
import {
	Button,
	Card,
	ExpandableSearch,
	Modal,
	StandardPage,
	WorkCover,
} from '../../kit'
import { useLibraryStore } from '../library'
import s from './Series.module.css'

type View = CommandOutput<'crew.series'>
export type Target = CommandOutput<'import.target'> & {
	workId?: string
	volumeCount?: number
	works?: number
	chapters?: number
	updated?: number
}
function useSeries(workId?: string) {
	const [view, setView] = useState<View>()
	const [error, setError] = useState(false)
	useEffect(() => {
		setView(undefined)
		setError(false)
		if (!workId) return
		let active = true
		const read = window.novelive.call('crew.series', { workId })
		void read.promise.then(
			(value) => {
				if (active) setView(value)
			},
			() => {
				if (active) setError(true)
			},
		)
		return () => {
			active = false
			read.cancel()
		}
	}, [workId])
	return { view, error }
}
function Contents({ view, open }: { view: View; open?: (id: string) => void }) {
	const { t } = useTranslation('series')
	const { totals, sharedCharacters } = view
	return (
		<div className={s.stack}>
			<div className={s.stats}>
				<div className={s.art}>
					<WorkCover
						seed={view.title}
						title={view.title}
						compact
						coverUrl={
							view.cover
								? coverImageUrl({
										src: view.cover.src,
										version: view.cover.revision,
									})
								: undefined
						}
					/>
				</div>
				{[
					[t('作品'), totals.works],
					[t('总卷数'), totals.volumes],
					[t('总章数'), totals.chapters],
					[t('已发布'), totals.published],
				].map(([label, value]) => (
					<div key={label}>
						{label}
						<strong>{value}</strong>
					</div>
				))}
			</div>
			<h2>{t('阅读顺序')}</h2>
			{view.volumes.map((v) => (
				<section key={v.volumeId}>
					<h3>
						{v.readingOrder} · {v.title}
					</h3>
					<div className={s.grid}>
						{v.works.map((w) => (
							<Card
								key={w.workId}
								className={s.item}
								padding="compact"
								onClick={open ? () => open(w.workId) : undefined}
							>
								<div className={s.art}>
									<WorkCover
										seed={w.title}
										compact
										title={w.title}
										coverUrl={
											w.cover
												? coverImageUrl({
														src: w.cover.src,
														version: w.cover.revision,
													})
												: undefined
										}
									/>
								</div>
								<div>
									<p>{t('第 {{index}} 部', { index: w.readingOrder })}</p>
									<strong>{w.title}</strong>
									<p>
										{t('已发布 {{count}} / {{total}} 章', {
											count: w.chapters.filter((c) => c.published).length,
											total: w.chapters.length,
										})}
									</p>
								</div>
							</Card>
						))}
					</div>
				</section>
			))}
			<h2>{t('共用角色')}</h2>
			{sharedCharacters.length ? (
				<div className={s.grid}>
					{sharedCharacters.map((c) => (
						<Card padding="compact" key={c.characterId}>
							<strong>{c.name}</strong>
							<p>{t('出场 {{count}} 部', { count: c.workCount })}</p>
							{view.volumes.flatMap((v) =>
								v.works
									.filter((w) => c.workIds.includes(w.workId))
									.map((w) => <div key={w.workId}>{w.title}</div>),
							)}
						</Card>
					))}
				</div>
			) : (
				<p>{t('暂无共用角色')}</p>
			)}
		</div>
	)
}

export function Series({
	go,
	back,
}: {
	go: (path: string) => void
	back: () => void
}) {
	const { t } = useTranslation('series')
	const [query] = useSearchParams()
	const id = query.get('work')
	const { view, error } = useSeries(id ?? undefined)
	return (
		<StandardPage
			title={view?.title || t('系列总览')}
			parentLabel={t('书库')}
			onBack={back}
			actions={
				view && (
					<Button
						icon={Plus}
						variant="primary"
						onClick={() => go(`/create?join=${encodeURIComponent(id ?? '')}`)}
					>
						{t('加入一部作品')}
					</Button>
				)
			}
		>
			{view ? (
				<Contents
					view={view}
					open={(key) => go(`/?details=${encodeURIComponent(key)}`)}
				/>
			) : (
				(!id || error) && <p role="alert">{t('无法读取系列')}</p>
			)}
		</StandardPage>
	)
}

export function SeriesPicker({
	select,
	close,
	initial,
}: {
	select: (target: Target) => void
	close: () => void
	initial?: Target
}) {
	const { t, i18n } = useTranslation('series')
	const store = useLibraryStore()
	const [query, setQuery] = useState('')
	const [selected, setSelected] = useState<Target | undefined>(initial)
	const [issue, setIssue] = useState(false)
	const groups = new Map<string, Target>()
	for (const work of store.works) {
		const p = work.project
		if (!p) continue
		const previous = groups.get(p.directory)
		if (previous) {
			previous.works = (previous.works ?? 0) + 1
			previous.chapters = (previous.chapters ?? 0) + work.chapters
		} else
			groups.set(p.directory, {
				works: 1,
				chapters: work.chapters,
				updated: work.lastActivityAt,
				workId: work.workId,
				projectDir: p.directory,
				seriesId: p.seriesId,
				title: p.seriesTitle,
			})
	}
	const options = [...groups.values()].filter((item) =>
		item.title.toLowerCase().includes(query.trim().toLowerCase()),
	)
	const target = selected ?? options[0]
	const { view, error } = useSeries(target?.workId)
	const choose = async () => {
		const projectDir = await window.novelive.pickFolder()
		if (!projectDir) return
		try {
			const info = await window.novelive.call('import.target', { projectDir })
				.promise
			setSelected(groups.get(info.projectDir) ?? info)
			setIssue(false)
		} catch {
			setIssue(true)
		}
	}
	return (
		<Modal
			open
			size="wide"
			title={t('加入已有系列')}
			onClose={close}
			footer={
				<>
					<Button icon={FolderOpen} onClick={choose}>
						{t('选择已有工程')}
					</Button>
					<Button variant="ghost" onClick={close}>
						{t('取消')}
					</Button>
					<Button
						variant="primary"
						disabled={!target || (!!target.workId && !view)}
						onClick={() =>
							target && select({ ...target, volumeCount: view?.totals.volumes })
						}
					>
						{t('确定')}
					</Button>
				</>
			}
		>
			{issue && <div role="alert">{t('未找到有效工程，请重新选择文件夹')}</div>}
			<div className={s.picker}>
				<div className={s.list}>
					{groups.size > 20 && (
						<ExpandableSearch
							value={query}
							onChange={(value) => {
								setSelected(undefined)
								setQuery(value)
							}}
						/>
					)}
					{options.map((item) => (
						<Button
							key={item.projectDir}
							variant="unstyled"
							className={s.option}
							aria-pressed={item.projectDir === target?.projectDir}
							onClick={() => setSelected(item)}
						>
							<WorkCover size="sm" seed={item.title} />
							<span>
								<strong>{item.title}</strong>
								<p>
									{t('{{count}} 部 · {{total}} 章', {
										count: item.works,
										total: item.chapters,
									})}{' '}
									{item.updated
										? new Intl.DateTimeFormat(i18n.language, {
												month: 'numeric',
												day: 'numeric',
											}).format(item.updated)
										: ''}
								</p>
							</span>
						</Button>
					))}
					{!options.length && <p>{t('没有匹配的系列')}</p>}
				</div>
				<section>
					<h2>{target?.title}</h2>
					{error || store.status === 'error' ? (
						<div role="alert">{t('无法读取系列')}</div>
					) : view ? (
						<Contents view={view} />
					) : (
						target && !target.workId && <p>{target.projectDir}</p>
					)}
				</section>
			</div>
		</Modal>
	)
}
