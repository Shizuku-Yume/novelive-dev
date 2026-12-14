import { LibraryBig, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
	Button,
	CREW_ROLE_IDS,
	Modal,
	RoleBadge,
	Skeleton,
	StandardPage,
} from '../../kit'
import { choosePackage, installPackage, readInstalled } from './api'
import styles from './Library.module.css'
import { type LibraryWork, useLibraryStore } from './useLibraryStore'

type LibrarySelection = Pick<LibraryWork, 'workId' | 'title' | 'imported'>

type Installed = NonNullable<Awaited<ReturnType<typeof readInstalled>>>
type ImportPreview = NonNullable<Awaited<ReturnType<typeof choosePackage>>>

function LibraryNavLabel() {
	const { t } = useTranslation('library')
	return <>{t('书库')}</>
}

export const libraryRoute = {
	path: '/',
	nav: { path: '/', icon: LibraryBig, label: <LibraryNavLabel /> },
	Component: Library,
}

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
	const isSelected = (work: LibrarySelection) =>
		selectedWork?.workId === work.workId &&
		selectedWork.imported === work.imported
	const importButton = (
		<Button
			icon={Upload}
			variant={play || !actionPath ? 'primary' : 'secondary'}
			onClick={() => void choosePackage().then(setPreview)}
		>
			{t('导入作品包')}
		</Button>
	)
	const mainButton = actionPath && (
		<Button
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
		>
			{store.status === 'loading' ? (
				<div
					role="status"
					aria-label={t('正在读取书库')}
					data-testid="shell-skeleton"
				>
					<Skeleton height={120} />
				</div>
			) : store.status === 'error' ? (
				<div role="alert">
					{t('无法读取书库')}{' '}
					<Button onClick={() => void store.refresh()}>{t('重试')}</Button>
				</div>
			) : empty ? (
				<section className={styles.empty}>
					<LibraryBig size={40} aria-hidden="true" />
					<h2>{t('书库还是空的')}</h2>
					<p>
						{hasModel
							? t('开始你的第一部作品，或导入作品包。')
							: t('制作组已在这里等你。你也可以直接导入作品包。')}
					</p>
					{!hasModel && (
						<div className={styles.roles}>
							{CREW_ROLE_IDS.map((role) => (
								<RoleBadge key={role} role={role} showLabel />
							))}
						</div>
					)}
					<div className={styles.actions}>
						{play ? (
							<>
								{importButton}
								{mainButton}
							</>
						) : (
							<>
								{mainButton}
								{importButton}
							</>
						)}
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
											onClick={() => onSelectWork(work)}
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
								{installed.map(({ workId, title, version }) => {
									const work = { workId, title, imported: true }
									return (
										<li key={workId}>
											<Button
												className={styles.workButton}
												aria-pressed={isSelected(work)}
												variant={isSelected(work) ? 'primary' : 'secondary'}
												onClick={() => onSelectWork(work)}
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
