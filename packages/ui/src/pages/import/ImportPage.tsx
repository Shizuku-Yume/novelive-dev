import type { CommandInput, CommandOutput } from '@novelive/creator/contract'
import {
	ArrowLeft,
	FileText,
	FolderOpen,
	Settings2,
	Upload,
	X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
	Link,
	useNavigate,
	useOutletContext,
	useSearchParams,
} from 'react-router-dom'
import { Button } from '../../components/Button'
import { Card, ProgressBar } from '../../components/Card'
import { Checkbox, RadioGroup } from '../../components/Extended'
import { ButtonLink, ErrorNotice } from '../../components/Feedback'
import { Field, TextInput } from '../../components/Form'
import { InfoTooltip } from '../../components/InfoTooltip'
import {
	formatPreflightSummary,
	usePreflight,
} from '../../components/ModelPreflightNotice'
import { Page } from '../../components/Page'
import { type HumanizedError, humanizeError } from '../../format/errors'
import { i18n, msg, scoped } from '../../i18n'
import { crewRoute } from '../../routes/production'
import type { ShellOutletContext } from '../../shell/AppShell'
import { hasWorkingTextModel } from '../welcome/WelcomePage'
import styles from './ImportPage.module.css'
import { SortableSourceList } from './SortableSourceList'
import {
	DropZone,
	encodingNames,
	extensionOf,
	extIcon,
	fileName,
	PickerField,
} from './wizard'

const t = scoped('import')

type Result = CommandOutput<'import.file'>
type Candidates = Extract<Result, { status: 'encoding' }>['candidates']
type Encoding = NonNullable<CommandInput<'import.file'>['encoding']>
type Joined = Extract<Result, { status: 'joined' }>
type JoinPreview = Extract<
	CommandOutput<'import.previewJoin'>,
	{ status: 'preview' }
>

const sourceExtensions = ['txt', 'epub', 'md', 'markdown', 'docx', 'pdf']

/** IMP-3：导入四个阶段在界面上的文案键；进度条的份额按真实阶段顺序推进。 */
const importStages = ['read', 'parse', 'build', 'copy'] as const
type ImportStage = (typeof importStages)[number]
// 键经 msg() 收集进 i18n 目录；渲染时再 t() 本地化。
const stageLabels: Record<ImportStage, string> = {
	read: msg('正在读取原文文件'),
	parse: msg('正在解析原文'),
	build: msg('正在写入工程'),
	copy: msg('正在复制参考素材'),
}

function formatTagFor(path: string) {
	const ext = extensionOf(path)
	if (ext === 'markdown' || ext === 'md') return 'MD'
	return ext ? ext.toUpperCase() : t('原文')
}
export function ImportPage() {
	const { config, library, refreshLibrary } =
		useOutletContext<ShellOutletContext>()
	const navigate = useNavigate()
	const [searchParams] = useSearchParams()
	const [sources, setSources] = useState<string[]>([])
	const [title, setTitleState] = useState('')
	// 创作者一旦亲手碰过作品名（哪怕清空），自动填名就永久让位——
	// 对话框应答是异步的，晚到的文件名绝不能盖掉创作者的手笔。
	const titleTouched = useRef(false)
	const setTitle = (value: string) => {
		titleTouched.current = true
		setTitleState(value)
	}
	const [folder, setFolder] = useState<string>()
	const [candidates, setCandidates] = useState<Candidates>()
	const [encoding, setEncoding] = useState<Encoding>()
	const [joining, setJoining] = useState(false)
	const [joinTarget, setJoinTarget] = useState<CommandOutput<'import.target'>>()
	const [joinTargetError, setJoinTargetError] = useState<string>()
	const [joinPreview, setJoinPreview] = useState<JoinPreview>()
	const [joinConfirmed, setJoinConfirmed] = useState(false)
	const [joined, setJoined] = useState<Joined>()
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<HumanizedError>()
	const [progress, setProgress] = useState<ImportStage>()
	const [resuming, setResuming] = useState<
		'loading' | 'failed' | 'reviewed' | undefined
	>()
	// 进行中的调用句柄：取消按钮（IMP-3）与卸载清理都经它中止后端工作。
	const activeCall = useRef<{ cancel(): void } | undefined>(undefined)
	const location =
		folder ?? (config && 'projectDir' in config ? config.projectDir : '')
	const defaultLanguage =
		(config && 'language' in config && config.language) ||
		i18n.language ||
		'zh-CN'
	// 模型守门（WLC-1 延伸到导入入口）：预检表任一角色带问题、或预检尚未
	// 给出 ok 结论时配置里没有任何可用文本模型，都视为「未配置模型」——
	// 此时直接进入制作只会撞进死胡同，先把人指到模型设置。
	const { preflight } = usePreflight()
	const modelsUnconfigured =
		(preflight !== undefined && !preflight.ok) ||
		(!preflight?.ok &&
			config !== undefined &&
			!('configError' in config) &&
			!hasWorkingTextModel(config))
	const preflightSummary =
		preflight !== undefined && !preflight.ok
			? formatPreflightSummary(preflight)
			: ''
	// IMP-1 / IPC-11：从书库或作品页带着 ?resume=<projectDir> 进来时，
	// 工程已经建好——不再重进核对向导，直接送进制作组界面。
	const resumeDir = searchParams.get('resume') ?? ''
	useEffect(() => {
		if (!resumeDir) return
		setResuming('loading')
		let active = true
		const land = (workId: string) => {
			navigate(crewRoute(workId, { role: 'producer' }), { replace: true })
		}
		window.novelive
			.call('import.resume', { projectDir: resumeDir })
			.promise.then(
				(result) => {
					if (!active) return
					if (result.status === 'error') {
						// 核对已完成的工程不再回到向导：这个入口只会来自陈旧的
						// 标签页/书签，界面把原因说清楚并指路到制作组界面，而不是
						// 让创作者对着一次会重写全部章节的操作点「开始制作」。
						if (result.code === 'import_reviewed') {
							setResuming('reviewed')
							return
						}
						setError(humanizeError(result))
						setResuming('failed')
						return
					}
					land(result.workId)
				},
				(failure) => {
					if (!active) return
					if (
						typeof failure === 'object' &&
						failure !== null &&
						'code' in failure &&
						failure.code === 'import_reviewed'
					) {
						setResuming('reviewed')
						return
					}
					setError(humanizeError(failure))
					setResuming('failed')
				},
			)
		return () => {
			active = false
		}
	}, [resumeDir, navigate])
	// IMP-3：import.progress 事件按目标目录匹配当前这次导入，推进阶段行。
	const progressKey = joining ? (joinTarget?.projectDir ?? '') : location
	useEffect(() => {
		return window.novelive.on('event', (envelope) => {
			if (envelope.event.type !== 'import.progress') return
			if (envelope.event.payload.projectDir !== progressKey) return
			setProgress(envelope.event.payload.stage)
		})
	}, [progressKey])

	const cancelActive = useCallback(() => {
		activeCall.current?.cancel()
		activeCall.current = undefined
		setBusy(false)
		setProgress(undefined)
	}, [])

	// 离开页面中止在途导入：后端随取消回滚，不留半个工程（IMP-3/IPC-11）。
	useEffect(() => {
		return () => {
			activeCall.current?.cancel()
			activeCall.current = undefined
		}
	}, [])

	async function run(action: () => Promise<void>) {
		setBusy(true)
		setError(undefined)
		try {
			await action()
		} catch (failure) {
			if (
				typeof failure === 'object' &&
				failure !== null &&
				'code' in failure &&
				failure.code === 'cancelled'
			)
				return
			setError(humanizeError(failure))
		} finally {
			setBusy(false)
			setProgress(undefined)
			activeCall.current = undefined
		}
	}

	const addSources = useCallback((paths: string[]) => {
		const valid = paths.filter((item) =>
			sourceExtensions.includes(extensionOf(item)),
		)
		if (!valid.length) return false
		setSources((prev) => {
			const next = [...prev]
			for (const path of valid) {
				if (!next.includes(path)) next.push(path)
			}
			if (!titleTouched.current && next.length > 0) {
				setTitleState(
					fileName(next[0]).replace(/\.(txt|epub|md|markdown|docx|pdf)$/i, ''),
				)
			}
			return next
		})
		setCandidates(undefined)
		setEncoding(undefined)
		setJoinPreview(undefined)
		setJoinConfirmed(false)
		return true
	}, [])

	const pickSource = () =>
		run(async () => {
			const picked = await window.novelive.pickFiles('source')
			if (!picked.length) return
			addSources(picked)
		})
	const dropSource = (paths: string[]) => {
		const added = addSources(paths)
		if (!added) {
			setError({
				message: t('这份文件不是支持的原文格式。'),
				hint: t('支持 TXT、EPUB、Markdown、DOCX、PDF'),
			})
			return
		}
		setError(undefined)
	}
	const removeSource = (path: string) => {
		setSources((prev) => prev.filter((item) => item !== path))
		setCandidates(undefined)
		setEncoding(undefined)
		setJoinPreview(undefined)
		setJoinConfirmed(false)
	}
	const reorderSources = (fromIndex: number, toIndex: number) => {
		if (fromIndex === toIndex) return
		setSources((prev) => {
			if (
				fromIndex < 0 ||
				fromIndex >= prev.length ||
				toIndex < 0 ||
				toIndex >= prev.length
			)
				return prev
			const next = [...prev]
			const [item] = next.splice(fromIndex, 1)
			next.splice(toIndex, 0, item)
			if (!titleTouched.current && next.length > 0) {
				setTitleState(
					fileName(next[0]).replace(/\.(txt|epub|md|markdown|docx|pdf)$/i, ''),
				)
			}
			return next
		})
		setJoinPreview(undefined)
		setJoinConfirmed(false)
	}
	const pickLocation = () =>
		run(async () => {
			const path = await window.novelive.pickFolder()
			if (path) setFolder(path)
		})
	const pickJoinTarget = () =>
		run(async () => {
			const projectDir = await window.novelive.pickFolder()
			if (!projectDir) return
			setJoinTarget(undefined)
			setJoinTargetError(undefined)
			try {
				setJoinTarget(
					await window.novelive.call('import.target', { projectDir }).promise,
				)
			} catch (failure) {
				// IMP-4：选择无效工程的错误贴在「已有工程」字段旁，不沉到页头。
				setJoinTargetError(humanizeError(failure).message)
			}
		})

	// IMP-7：加入系列确认前先取结构预览；预览失败（编码未知等）维持当前步骤，
	// 错误就地显示，创作者可以换文件或先选编码。
	const loadJoinPreview = (chosen?: Encoding) =>
		run(async () => {
			if (!sources.length) return
			setJoinTargetError(undefined)
			const result = await window.novelive.call('import.previewJoin', {
				sourcePath: sources[0],
				sourcePaths: sources,
				encoding: chosen ?? encoding,
			}).promise
			if (result.status === 'error') {
				setError(humanizeError(result))
				return
			}
			if (result.status === 'encoding') {
				// 编码多候选：先让创作者选编码，选定后重新预览。
				setCandidates(result.candidates)
				setEncoding(undefined)
				return
			}
			if (result.status === 'unsupported') {
				setError(humanizeError('no_extractable_text'))
				return
			}
			setJoinPreview(result)
		})

	const start = () =>
		run(async () => {
			if (!sources.length) return
			// IMP-4：提交前重新校验 join 目标——选择后目标工程可能被移动或删除。
			if (joining && joinTarget) {
				try {
					await window.novelive.call('import.target', {
						projectDir: joinTarget.projectDir,
					}).promise
				} catch (failure) {
					setJoinTarget(undefined)
					setJoinPreview(undefined)
					setJoinConfirmed(false)
					setJoinTargetError(humanizeError(failure).message)
					return
				}
			}
			const call = window.novelive.call('import.file', {
				sourcePath: sources[0],
				sourcePaths: sources,
				folder: joining ? (joinTarget?.projectDir ?? '') : location,
				title: joining ? (joinTarget?.title ?? '') : title.trim(),
				language: defaultLanguage,
				encoding,
				join:
					joining && joinTarget
						? {
								projectDir: joinTarget.projectDir,
								seriesId: joinTarget.seriesId,
							}
						: undefined,
			})
			activeCall.current = call
			const result = await call.promise
			if (result.status === 'unsupported') {
				setError({
					...humanizeError('no_extractable_text'),
					hint: t('扫描版 PDF 暂不支持识别文字，请换用带文字的文件。'),
				})
				return
			}
			if (result.status === 'encoding') {
				setCandidates(result.candidates)
				setEncoding(undefined)
				return
			}
			if (result.status === 'joined') {
				refreshLibrary()
				// 单卷加入与新建一样直接进制作组；多卷加入则留下各卷入口的汇总页。
				if (result.volumes.length === 1) {
					navigate(crewRoute(result.workId, { role: 'producer' }))
					return
				}
				setJoined(result)
				return
			}
			if (result.status === 'error') {
				if (
					joining &&
					(result.code === 'invalid_join_target' ||
						result.code === 'join_series_missing' ||
						result.code === 'join_series_invalid')
				) {
					// IMP-4：加入目标在提交时被拒，错误回到字段旁而不是页头。
					setJoinTarget(undefined)
					setJoinPreview(undefined)
					setJoinConfirmed(false)
					setJoinTargetError(humanizeError(result).message)
					return
				}
				setError(humanizeError(result))
				return
			}
			// 工程就绪：书库立刻反映新作品，然后直接落到制作组界面——
			// 目录核对、插图筛选与改编方向都在与制片的对话里完成。
			refreshLibrary()
			navigate(crewRoute(result.workId, { role: 'producer' }))
		})

	const backToLibrary = (
		<Link to="/" className={styles.backLink}>
			<ArrowLeft size={14} strokeWidth={1.8} aria-hidden="true" />
			{t('返回书库')}
		</Link>
	)

	if (resuming === 'loading')
		return (
			<Page eyebrow={backToLibrary} title={t('新建工程')} width="form">
				<Card className={styles.cardBody}>
					<span className={styles.progressLine}>{t('正在打开制作组…')}</span>
				</Card>
			</Page>
		)

	if (resuming === 'reviewed') {
		// 核对已完成的作品直接指路到制作组界面：书库按工程目录反查 workId，
		// 找不到（绑定被移除等）才退回书库列表。
		const work = library.works.find(
			(entry) => entry.project?.directory === resumeDir,
		)
		return (
			<Page eyebrow={backToLibrary} title={t('新建工程')} width="form">
				<Card className={styles.cardBody}>
					<ErrorNotice error={humanizeError('import_reviewed')} />
					<div className={styles.footerActions}>
						<Button
							variant="primary"
							onClick={() =>
								navigate(
									work ? crewRoute(work.workId, { role: 'producer' }) : '/',
								)
							}
						>
							{work ? t('打开制作组') : t('回到书库打开作品')}
						</Button>
					</div>
				</Card>
			</Page>
		)
	}

	if (joined)
		return (
			<Page
				eyebrow={backToLibrary}
				title={t('已加入系列')}
				width="form"
				actions={
					<Button
						variant="primary"
						onClick={() =>
							navigate(crewRoute(joined.workId, { role: 'producer' }))
						}
					>
						{t('进入制作')}
					</Button>
				}
			>
				<div className={styles.flow}>
					<Card
						className={styles.cardBody}
						aria-label={t('新增卷')}
						role="region"
					>
						{joined.volumes.map((volume) => (
							<div className={styles.fileRow} key={volume.volumeId}>
								<FileText
									aria-hidden="true"
									size={18}
									strokeWidth={1.8}
									className={styles.fileIcon}
								/>
								<span className={styles.fileName}>{volume.title}</span>
								<span className={styles.meta}>
									{t('{{chapters}} 章', { chapters: volume.chapters })}
								</span>
								{/* IMP-7：多卷加入时每一卷的作品都能直接到达，不再只有第一卷有入口 */}
								<Link
									className={styles.joinedWorkLink}
									to={crewRoute(volume.workId, { role: 'producer' })}
								>
									{t('打开')}
								</Link>
							</div>
						))}
					</Card>
				</div>
			</Page>
		)

	// IMP-2：缺工程文件夹时把真正的阻碍说出来——不是「先选文件」，
	// 而是「先选工程文件夹」，并贴在字段旁。
	const missingLocation = !joining && !location
	const missingJoinTarget = joining && !joinTarget
	const hasSources = sources.length > 0
	const ready =
		hasSources &&
		(joining || title.trim()) &&
		!missingLocation &&
		!missingJoinTarget &&
		(!candidates || encoding) &&
		(!joining || (joinPreview !== undefined && joinConfirmed)) &&
		!modelsUnconfigured &&
		!busy
	const blocker = modelsUnconfigured
		? t('请先完成模型配置')
		: !hasSources
			? t('先选至少一份原文文件')
			: missingLocation
				? t('先选择工程文件夹')
				: missingJoinTarget
					? t('先选择要加入的已有工程')
					: joining && !joinPreview
						? t('先预览新卷的划分')
						: joining && !joinConfirmed
							? t('先确认按预览的划分加入')
							: joining || title.trim()
								? undefined
								: t('先填写作品名')
	return (
		<Page eyebrow={backToLibrary} title={t('新建工程')} width="form">
			<div className={styles.flow}>
				{modelsUnconfigured && (
					<Card className={styles.guardCard} data-testid="import-model-guard">
						<div className={styles.guardHead}>
							<Settings2 size={20} strokeWidth={1.8} aria-hidden="true" />
							<h2 className={styles.guardTitle}>{t('开始前请先配置模型')}</h2>
						</div>
						<p className={styles.guardText}>
							{t(
								'新建工程需要可用的模型：制片、编剧、画师等制作组角色都要靠已配置的模型才能开始工作。',
							)}
						</p>
						{preflightSummary && (
							<p className={styles.guardSummary}>{preflightSummary}</p>
						)}
						<ButtonLink
							variant="primary"
							to="/settings/models"
							icon={Settings2}
							data-testid="import-model-guard-cta"
						>
							{t('前往设置 → 模型')}
						</ButtonLink>
					</Card>
				)}
				{error && <ErrorNotice error={error} />}
				<Card className={styles.cardBody}>
					<div className={`${styles.drops} ${styles.dropsSingle}`}>
						<DropZone
							icon={Upload}
							title={
								hasSources
									? t('继续添加原文文件（已选 {{count}} 份）', {
											count: sources.length,
										})
									: t('选择原文文件（支持多选）')
							}
							caption={t(
								'支持同时选择或拖入多个 TXT、EPUB、Markdown、DOCX、PDF 文件，将按顺序合并为一个作品工程',
							)}
							aria-label={t('选择原文')}
							disabled={busy}
							onPick={() => void pickSource()}
							onDropFiles={dropSource}
						/>
					</div>
					{hasSources && (
						<SortableSourceList
							items={sources.map((path) => ({
								path,
								icon: extIcon[extensionOf(path)] ?? FileText,
								tag: formatTagFor(path),
							}))}
							disabled={busy}
							onReorder={reorderSources}
							onRemove={removeSource}
						/>
					)}
					<div className={styles.grid}>
						<div className={`${styles.field} ${styles.fieldFull}`}>
							<span className={styles.placementLabel}>
								<span
									className={`label-caps label-caps-zh ${styles.fieldLabel}`}
								>
									{t('放进哪里')}
								</span>
								<InfoTooltip
									label={t('放进哪里')}
									text={t(
										'加入已有系列时，新原文会成为下一卷并沿用原有角色、设定与素材。',
									)}
								/>
							</span>
							<RadioGroup
								value={joining ? 'existing' : 'new'}
								disabled={busy}
								onChange={(mode) => {
									setJoining(mode === 'existing')
									setJoinPreview(undefined)
									setJoinConfirmed(false)
								}}
								options={[
									{ value: 'new', label: t('新建系列') },
									{ value: 'existing', label: t('加入已有系列') },
								]}
							/>
						</div>
						{joining ? (
							<PickerField
								label={t('已有工程')}
								value={joinTarget?.projectDir ?? ''}
								placeholder={t('未选择')}
								error={joinTargetError}
								action={
									<Button
										size="sm"
										icon={FolderOpen}
										disabled={busy}
										onClick={() => void pickJoinTarget()}
									>
										{t('选择已有工程')}
									</Button>
								}
							/>
						) : (
							<PickerField
								label={t('工程文件夹')}
								value={location}
								placeholder={t('未设置')}
								error={
									missingLocation
										? t('还没有工程文件夹，请选择存放新工程的位置。')
										: undefined
								}
								action={
									<Button
										size="sm"
										icon={FolderOpen}
										disabled={busy}
										onClick={() => void pickLocation()}
									>
										{t('选择文件夹')}
									</Button>
								}
							/>
						)}
						{joining ? (
							joinTarget && (
								<div className={styles.field}>
									<span
										className={`label-caps label-caps-zh ${styles.fieldLabel}`}
									>
										{t('系列')}
									</span>
									<span className={styles.seriesValue}>
										{joinTarget.title.trim() || t('未命名系列')}
									</span>
								</div>
							)
						) : (
							<Field label={t('作品名')}>
								<TextInput
									value={title}
									placeholder={t('默认使用文件名')}
									onChange={setTitle}
								/>
							</Field>
						)}
					</div>
					{joining && joinTarget && hasSources && (
						<div className={styles.field}>
							<span className={`label-caps label-caps-zh ${styles.fieldLabel}`}>
								{t('新卷划分')}
							</span>
							{joinPreview ? (
								<div className={styles.joinPreview}>
									{joinPreview.volumes.map((volume) => (
										<div
											className={styles.joinPreviewVolume}
											key={volume.title}
										>
											<span className={styles.joinPreviewTitle}>
												{volume.title}
											</span>
											<span className={styles.joinPreviewChapters}>
												{volume.chapters.join(' · ')}
											</span>
										</div>
									))}
									<Checkbox
										checked={joinConfirmed}
										disabled={busy}
										onChange={setJoinConfirmed}
										label={t('按这个划分加入系列')}
									/>
								</div>
							) : (
								<div>
									<Button
										size="sm"
										variant="secondary"
										disabled={busy || !hasSources}
										onClick={() => void loadJoinPreview()}
									>
										{t('预览新卷的划分')}
									</Button>
								</div>
							)}
						</div>
					)}
					{candidates && (
						<fieldset className={styles.encodings} aria-label={t('原文编码')}>
							<legend
								className={`label-caps label-caps-zh ${styles.fieldLabel}`}
							>
								{t('原文编码')}
							</legend>
							<p className={styles.encodingLead}>
								{t('自动识别失败，请选一个能正常显示原文的编码')}
							</p>
							<RadioGroup
								className={styles.encodingOptions}
								value={encoding ?? ''}
								onChange={(value) => {
									const next = value as Encoding
									setEncoding(next)
									if (joining && joinTarget && !joinPreview)
										void loadJoinPreview(next)
								}}
								options={candidates.map((candidate) => ({
									value: candidate.encoding,
									label: (
										<span className={styles.encodingOption}>
											<strong>{t(encodingNames[candidate.encoding])}</strong>
											<span className={styles.encodingPreview}>
												{candidate.preview}
											</span>
										</span>
									),
								}))}
							/>
						</fieldset>
					)}
					{busy && progress && (
						<div className={styles.progressCard}>
							<span className={styles.progressLine}>
								{t(stageLabels[progress])}
							</span>
							<span className={styles.progressTrack}>
								<ProgressBar
									active
									value={
										(importStages.indexOf(progress) + 1) / importStages.length
									}
									label={t(stageLabels[progress])}
								/>
							</span>
							<Button size="sm" variant="ghost" icon={X} onClick={cancelActive}>
								{t('取消')}
							</Button>
						</div>
					)}
				</Card>
				<footer className={styles.footer}>
					{blocker && !busy && <span className={styles.hint}>{blocker}</span>}
					<Button
						variant="primary"
						data-testid="import-create-btn"
						disabled={!ready}
						loading={busy}
						onClick={() => void start()}
					>
						{joining ? t('加入系列并进入制作') : t('新建并进入制作')}
					</Button>
				</footer>
			</div>
		</Page>
	)
}
