import { LibraryBig, PackageOpen, Plus, Settings } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { coverImageUrl } from '../../hooks/coverImage'
import {
	Button,
	CREW_ROLE_IDS,
	CREW_ROLE_META,
	Modal,
	RoleAvatar,
	Skeleton,
	StandardPage,
} from '../../kit'
import { choosePackage, installPackage, readInstalled } from './api'
import styles from './Library.module.css'
import { type LibraryWork, useLibraryStore } from './useLibraryStore'

export type LibrarySelection = Pick<
	LibraryWork,
	'workId' | 'title' | 'imported' | 'published' | 'chapters'
> & {
	coverUrl?: string
	volumeTitle?: string
}

type Installed = NonNullable<Awaited<ReturnType<typeof readInstalled>>>
type ImportPreview = NonNullable<Awaited<ReturnType<typeof choosePackage>>>

function toSelection(work: LibraryWork | Installed[number]): LibrarySelection {
	const { workId, title, published, chapters, mainVisual } = work
	return {
		workId,
		title,
		published,
		chapters,
		imported: 'imported' in work ? work.imported : true,
		coverUrl: coverImageUrl(mainVisual),
		volumeTitle: 'project' in work ? work.project?.volumeTitle : undefined,
	}
}

function LibraryNavLabel() {
	const { t } = useTranslation('library')
	return <>{t('书库')}</>
}

export const libraryRoute = {
	path: '/',
	nav: { path: '/', icon: LibraryBig, label: <LibraryNavLabel /> },
	Component: Library,
} as const

export function Library({
	selectedWork,
	onSelectWork,
	play,
	go,
	createPath,
	modelPath,
	hasModel,
}: {
	selectedWork?: LibrarySelection
	onSelectWork: (work: LibrarySelection) => void
	play: boolean
	go: (path: string) => void
	createPath?: string
	modelPath?: string
	hasModel: boolean
}) {
	const { t } = useTranslation('library')
	const store = useLibraryStore()
	const [installed, setInstalled] = useState<Installed>([])
	const [preview, setPreview] = useState<ImportPreview>()
	const [pending, setPending] = useState(false)
	useEffect(() => {
		let active = true
		void readInstalled()?.then((works) => {
			if (active) setInstalled(works)
		})
		return () => {
			active = false
		}
	}, [])
	const importWork = async () => {
		if (!preview) return
		setPending(true)
		try {
			await installPackage(preview.packagePath)
			setInstalled((await readInstalled()) ?? [])
			setPreview(undefined)
		} finally {
			setPending(false)
		}
	}
	const empty = !store.works.length && !installed.length
	const actionPath = hasModel ? createPath : modelPath
	const isSelected = (work: Pick<LibrarySelection, 'workId' | 'imported'>) =>
		selectedWork?.workId === work.workId &&
		selectedWork.imported === work.imported
	const importButton = (
		<Button
			icon={PackageOpen}
			variant={play || !actionPath ? 'primary' : 'secondary'}
			onClick={() => void choosePackage().then(setPreview)}
		>
			{t('导入作品包')}
		</Button>
	)
	const mainButton = actionPath && (
		<Button
			icon={hasModel ? Plus : Settings}
			variant={play ? 'secondary' : 'primary'}
			onClick={() => go(actionPath)}
		>
			{hasModel ? t('新建作品') : t('前往模型设置')}
		</Button>
	)
	return (
		<StandardPage
			title={t('书库')}
			testId="library-page"
			scrollTestId="shell-content-scroll"
			contentClassName={
				empty && store.status === 'ready' ? styles.emptyContent : undefined
			}
		>
			{store.status === 'loading' ? (
				<div
					role="status"
					aria-label={t('正在读取书库')}
					data-testid="shell-skeleton"
				>
					<Skeleton height="var(--tile-grid-cell)" />
				</div>
			) : store.status === 'error' ? (
				<div role="alert">
					{t('无法读取书库')}{' '}
					<Button onClick={() => void store.refresh()}>{t('重试')}</Button>
				</div>
			) : empty ? (
				<section className={styles.empty}>
					<ul className={styles.roles}>
						{CREW_ROLE_IDS.map((role) => (
							<li key={role}>
								<RoleAvatar
									role={role}
									size="lg"
									decorative
									className={styles.avatar}
								/>
								<span>{CREW_ROLE_META[role].label}</span>
							</li>
						))}
					</ul>
					<h2>
						{hasModel ? t('制作组已就位') : t('接上模型，制作组就能开工')}
					</h2>
					{!hasModel && <p>{t('只想游玩？导入作品包就能开始，无需模型。')}</p>}
					<div className={styles.actions}>
						{mainButton}
						{importButton}
					</div>
				</section>
			) : (
				<>
					{importButton}
					{store.works.length > 0 && (
						<section>
							<h2>{t('我的工程')}</h2>
							<ul className={styles.works}>
								{store.works.map((work) => (
									<li key={work.workId}>
										<Button
											className={styles.workButton}
											aria-pressed={isSelected(work)}
											variant={isSelected(work) ? 'primary' : 'secondary'}
											onClick={() => onSelectWork(toSelection(work))}
										>
											{work.title}
										</Button>
									</li>
								))}
							</ul>
						</section>
					)}
					{installed.length > 0 && (
						<section>
							<h2>{t('导入的作品')}</h2>
							<ul className={styles.works}>
								{installed.map((item) => {
									const { workId, title, version } = item
									const selected = isSelected({ workId, imported: true })
									return (
										<li key={workId}>
											<Button
												className={styles.workButton}
												aria-pressed={selected}
												variant={selected ? 'primary' : 'secondary'}
												onClick={() => onSelectWork(toSelection(item))}
											>
												{title} · v{version}
											</Button>
										</li>
									)
								})}
							</ul>
						</section>
					)}
				</>
			)}
			<Modal
				open={Boolean(preview)}
				title={t('导入作品包')}
				onClose={() => setPreview(undefined)}
				closeDisabled={pending}
				footer={
					<Button
						variant="primary"
						loading={pending}
						disabled={!preview?.works.some((work) => work.relation === 'new')}
						onClick={() => void importWork()}
					>
						{t('导入新作品')}
					</Button>
				}
			>
				<ul>
					{preview?.works.map((work) => (
						<li key={work.work.workId}>
							{work.title}
							{work.relation === 'new'
								? ''
								: ` · ${t('已在书库中，本次不替换')}`}
						</li>
					))}
				</ul>
			</Modal>
		</StandardPage>
	)
}
