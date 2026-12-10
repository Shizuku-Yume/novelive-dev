import {
	commandError,
	type ResolvedWorkflowStepDto,
	type ShareProgress,
	type ShareRequest,
	type ShareResponse,
	type WorkflowGateDto,
	type WorkflowPlanDto,
	type WorkSettingsV2,
	type WorkSettingsV2Patch,
} from '@novelive/creator/contract'
import { effectiveMarkCss } from '@novelive/player'
import {
	Check,
	CircleAlert,
	Package,
	Palette,
	Plus,
	RotateCcw,
	SlidersHorizontal,
	X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button, IconButton } from '../../../components/Button'
import { Chip, ProgressBar } from '../../../components/Card'
import { Banner, Checkbox, RadioGroup } from '../../../components/Extended'
import {
	Details,
	ErrorNotice,
	LoadingState,
} from '../../../components/Feedback'
import {
	CompactSelect,
	Field,
	Select,
	Textarea,
	TextInput,
	Toggle,
} from '../../../components/Form'
import { RoleBadge } from '../../../components/RoleBadge'
import { SideDrawer } from '../../../components/SideDrawer'
import { useToast } from '../../../components/Toast'
import {
	formatErrorText,
	type HumanizedError,
	humanizeError,
} from '../../../format/errors'
import { formatLanguage, languages } from '../../../format/language'
import { msg, scoped } from '../../../i18n'
import styles from './WorkSettingsDrawer.module.css'

const t = scoped('crew')

export interface WorkSettingsDrawerProps {
	open: boolean
	workId: string
	workTitle?: string
	projectRoot?: string
	volumeId?: string
	volumeTitle?: string
	seriesTitle?: string
	onClose: () => void
	onSaved?: () => void
}

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/

const ADAPTATION_OPTIONS = [
	{ value: 'faithful', label: msg('忠实原文') },
	{ value: 'balanced', label: msg('平衡改编') },
	{ value: 'condensed', label: msg('精简提炼') },
] as const

const DENSITY_OPTIONS = [
	{ value: 'loose', label: msg('宽松') },
	{ value: 'standard', label: msg('标准') },
	{ value: 'aggressive', label: msg('密集') },
] as const

const RESOLUTION_OPTIONS = [
	{ value: '2K', label: msg('2K（默认）') },
	{ value: '4K', label: msg('4K 超清') },
] as const

const PRESET_OPTIONS = [
	{ value: 'default', label: msg('默认分阶段确认') },
	{ value: 'full_auto', label: msg('全自动挂机') },
] as const

const BATCHING_OPTIONS = [
	{ value: 'chapter_by_chapter', label: msg('逐章推进') },
	{ value: 'write_volume_then_paint', label: msg('整卷写完再出图') },
] as const

const STEP_LABELS: Record<string, string> = {
	outline: msg('卷大纲与资料整理'),
	first_chapter_visual: msg('首章视觉与画风定调'),
	ch1_playtest: msg('第一章试玩验收'),
	chapter_write: msg('自动编剧'),
	chapter_review: msg('忠实度审校'),
	chapter_direct: msg('舞台分镜调度'),
	chapter_paint: msg('自动出图'),
	chapter_inspect: msg('美术视觉验收'),
}

const EXPORT_SCOPES = ['work', 'volume', 'series'] as const
type ExportScopeLevel = (typeof EXPORT_SCOPES)[number]

const EXPORT_SCOPE_LABELS: Record<ExportScopeLevel, string> = {
	work: msg('单部作品'),
	volume: msg('整卷'),
	series: msg('整个系列'),
}

type ExportWarnings = Extract<
	Extract<ShareResponse, { ok: true }>['result'],
	{ operation: 'previewExport' }
>['warnings']

type ExportScope = Extract<
	ShareRequest,
	{ operation: 'previewExport' }
>['scope']

function toColorPickerHex(value: string | undefined): string | undefined {
	if (!value) return undefined
	const trimmed = value.trim()
	if (!HEX_COLOR_RE.test(trimmed)) return undefined
	if (trimmed.length === 4) {
		const r = trimmed[1]
		const g = trimmed[2]
		const b = trimmed[3]
		return `#${r}${r}${g}${g}${b}${b}`
	}
	if (trimmed.length === 9) {
		return trimmed.slice(0, 7)
	}
	return trimmed
}

function CustomMarkItem({
	name,
	mark,
	disabled,
	onRemove,
}: {
	name: string
	mark: { css: string; perChar?: boolean }
	disabled?: boolean
	onRemove: () => void
}) {
	const sampleRef = useRef<HTMLSpanElement>(null)
	const sampleCss = effectiveMarkCss(name, mark.css)

	useEffect(() => {
		if (sampleRef.current) {
			sampleRef.current.style.cssText = sampleCss
		}
	}, [sampleCss])

	return (
		<div className={styles.markEntry} data-testid={`work-mark-${name}`}>
			<div className={styles.markHead}>
				<span className={styles.markName}>{name}</span>
				{mark.perChar && <Chip>{t('逐字')}</Chip>}
				<IconButton
					icon={X}
					label={t('删除标记')}
					size={24}
					iconSize={13}
					disabled={disabled}
					onClick={onRemove}
				/>
			</div>
			<p className={styles.markSample}>
				{sampleCss ? (
					<span ref={sampleRef}>{t('示例文字')}</span>
				) : (
					<span className={styles.markUnavailable}>{t('无可渲染样式')}</span>
				)}
			</p>
			<Details summary={t('样式代码')}>
				<pre className={styles.markCssDetail}>{mark.css}</pre>
			</Details>
		</div>
	)
}

export function WorkSettingsDrawer({
	open,
	workId,
	workTitle,
	projectRoot,
	volumeId,
	volumeTitle,
	seriesTitle,
	onClose,
	onSaved,
}: WorkSettingsDrawerProps) {
	const toast = useToast()

	const [loading, setLoading] = useState(false)
	const [loadError, setLoadError] = useState<HumanizedError>()
	const [staleNotice, setStaleNotice] = useState<HumanizedError>()

	const [revision, setRevision] = useState<string>('')
	const [saved, setSaved] = useState<WorkSettingsV2 | null>(null)
	const [draft, setDraft] = useState<WorkSettingsV2 | null>(null)
	const [accentInput, setAccentInput] = useState('')
	const [workflowPlan, setWorkflowPlan] = useState<WorkflowPlanDto | null>(null)

	const [saving, setSaving] = useState(false)
	const [restoringAccent, setRestoringAccent] = useState(false)
	const [updatingWorkflow, setUpdatingWorkflow] = useState(false)

	const [markName, setMarkName] = useState('')
	const [markCss, setMarkCss] = useState('')
	const [markPerChar, setMarkPerChar] = useState(false)

	// Export state
	const [exportLevel, setExportLevel] = useState<ExportScopeLevel>('work')
	const [includeSource, setIncludeSource] = useState(false)
	const [exportWarnings, setExportWarnings] = useState<ExportWarnings>()
	const [exportBusy, setExportBusy] = useState(false)
	const [exportError, setExportError] = useState<HumanizedError>()
	const [exportSuccessText, setExportSuccessText] = useState<string>()
	const [exportProgress, setExportProgress] = useState<ShareProgress>()
	const [cancelPending, setCancelPending] = useState(false)
	const operationIdRef = useRef<string | undefined>(undefined)

	const applyLoadedSettings = useCallback(
		(nextRevision: string, settings: WorkSettingsV2) => {
			setRevision(nextRevision)
			setSaved(structuredClone(settings))
			setDraft(structuredClone(settings))
			setAccentInput(settings.accent ?? '')
		},
		[],
	)

	const loadReqRef = useRef(0)

	const loadAll = useCallback(async () => {
		const reqId = ++loadReqRef.current
		if (!workId) {
			setLoading(false)
			return
		}
		setLoading(true)
		setLoadError(undefined)
		try {
			const [settingsRes, planRes] = await Promise.all([
				window.novelive.call('workSettings.get', { workId }).promise,
				window.novelive.call('workflow.get', { workId }).promise,
			])
			if (reqId !== loadReqRef.current) return
			applyLoadedSettings(settingsRes.revision, settingsRes.settings)
			setWorkflowPlan(planRes)
		} catch (failure) {
			if (reqId !== loadReqRef.current) return
			setLoadError(humanizeError(failure))
		} finally {
			if (reqId === loadReqRef.current) {
				setLoading(false)
			}
		}
	}, [workId, applyLoadedSettings])

	useEffect(() => {
		if (!open) {
			loadReqRef.current += 1
			return
		}
		setStaleNotice(undefined)
		setExportWarnings(undefined)
		setExportError(undefined)
		setExportSuccessText(undefined)
		setExportProgress(undefined)
		setCancelPending(false)
		void loadAll()
		return () => {
			loadReqRef.current += 1
		}
	}, [open, loadAll])

	useEffect(() => {
		const shareApi = window.novelive.host.share
		if (!open || !shareApi?.onProgress) return
		return shareApi.onProgress((next) => {
			if (next.operationId === operationIdRef.current) {
				setExportProgress(next)
			}
		})
	}, [open])

	const refreshRevisionAndSettings = useCallback(async () => {
		if (!workId) return
		const reqId = loadReqRef.current
		const settingsRes = await window.novelive.call('workSettings.get', {
			workId,
		}).promise
		if (reqId !== loadReqRef.current) return
		setRevision(settingsRes.revision)
		setSaved(structuredClone(settingsRes.settings))
		setDraft((current) =>
			current
				? {
						...current,
						workflowPreset: settingsRes.settings.workflowPreset,
						batchingMode: settingsRes.settings.batchingMode,
					}
				: structuredClone(settingsRes.settings),
		)
	}, [workId])

	const trimmedAccent = accentInput.trim()
	const accentValid =
		trimmedAccent.length === 0 || HEX_COLOR_RE.test(trimmedAccent)

	const isDirty = useMemo(() => {
		if (!draft || !saved) return false
		const effectiveAccent = trimmedAccent || undefined
		if (effectiveAccent !== saved.accent) return true
		return (
			draft.adaptation !== saved.adaptation ||
			draft.stagingDensity !== saved.stagingDensity ||
			draft.language !== saved.language ||
			draft.requirements !== saved.requirements ||
			draft.outputResolution !== saved.outputResolution ||
			draft.batchingMode !== saved.batchingMode ||
			draft.fidelityReview !== saved.fidelityReview ||
			draft.styleReview !== saved.styleReview ||
			JSON.stringify(draft.customMarks) !== JSON.stringify(saved.customMarks)
		)
	}, [draft, saved, trimmedAccent])

	const handleSave = async () => {
		if (!draft || !saved || !revision || !accentValid || saving) return
		setSaving(true)
		setStaleNotice(undefined)

		const nextAccentValue = trimmedAccent || undefined
		const patch: WorkSettingsV2Patch = {
			adaptation: draft.adaptation,
			stagingDensity: draft.stagingDensity,
			language: draft.language,
			requirements: draft.requirements,
			outputResolution: draft.outputResolution,
			customMarks: draft.customMarks,
			batchingMode: draft.batchingMode,
			fidelityReview: draft.fidelityReview,
			styleReview: draft.styleReview,
			...(nextAccentValue !== saved.accent
				? { accent: nextAccentValue ?? null }
				: {}),
		}

		try {
			const res = await window.novelive.call('workSettings.save', {
				workId,
				revision,
				patch,
			}).promise
			applyLoadedSettings(res.revision, res.settings)
			const planRes = await window.novelive.call('workflow.get', { workId })
				.promise
			setWorkflowPlan(planRes)
			toast(t('作品设置已保存'), Check)
			onSaved?.()
		} catch (failure) {
			const isStale =
				(commandError.check(failure) && failure.code === 'stale_revision') ||
				(typeof failure === 'object' &&
					failure !== null &&
					'code' in failure &&
					failure.code === 'stale_revision')
			if (isStale) {
				await loadAll()
				setStaleNotice({
					message: t(
						'作品设置在别处已更新，已为你刷新最新内容，请核对后再保存。',
					),
				})
				return
			}
			toast(formatErrorText(humanizeError(failure)), CircleAlert)
		} finally {
			setSaving(false)
		}
	}

	const handleRestoreAccent = async () => {
		if (restoringAccent) return
		setRestoringAccent(true)
		setStaleNotice(undefined)
		try {
			const res = await window.novelive.call('work.restoreDerivedAccent', {
				workId,
			}).promise
			const nextAccent = res.settings.accent
			setRevision(res.revision)
			setSaved((current) =>
				current
					? {
							...current,
							accent: nextAccent,
							accentSource: res.settings.accentSource,
						}
					: current,
			)
			setDraft((current) =>
				current
					? {
							...current,
							accent: nextAccent,
							accentSource: res.settings.accentSource,
						}
					: current,
			)
			setAccentInput(nextAccent ?? '')
			toast(t('已恢复为主视觉配色'), Check)
			onSaved?.()
		} catch (failure) {
			const isInvalidState =
				commandError.check(failure) && failure.code === 'invalid_state'
			if (isInvalidState) {
				toast(t('尚未生成主视觉，暂无法自动提取配色。'), CircleAlert)
			} else {
				toast(formatErrorText(humanizeError(failure)), CircleAlert)
			}
		} finally {
			setRestoringAccent(false)
		}
	}

	const handleAddMark = () => {
		if (!draft) return
		const name = markName.trim()
		const css = markCss.trim()
		if (!name || !css) return
		if (Object.hasOwn(draft.customMarks, name)) {
			toast(t('已存在同名标记。'), CircleAlert)
			return
		}
		setDraft({
			...draft,
			customMarks: {
				...draft.customMarks,
				[name]: { css, perChar: markPerChar },
			},
		})
		setMarkName('')
		setMarkCss('')
		setMarkPerChar(false)
	}

	const handleRemoveMark = (name: string) => {
		if (!draft) return
		const nextMarks = { ...draft.customMarks }
		delete nextMarks[name]
		setDraft({
			...draft,
			customMarks: nextMarks,
		})
	}

	const handleApplyPreset = async (preset: 'default' | 'full_auto') => {
		if (!draft || updatingWorkflow) return
		setUpdatingWorkflow(true)
		try {
			const nextPlan = await window.novelive.call('workflow.applyPreset', {
				workId,
				preset,
				scopeKind: 'work',
				batchingMode: draft.batchingMode,
			}).promise
			setWorkflowPlan(nextPlan)
			await refreshRevisionAndSettings()
			toast(t('已切换工作流预设'), Check)
			onSaved?.()
		} catch (failure) {
			toast(formatErrorText(humanizeError(failure)), CircleAlert)
		} finally {
			setUpdatingWorkflow(false)
		}
	}

	const handleStepChange = async (
		stepId: string,
		patch: { enabled?: boolean; gate?: WorkflowGateDto },
	) => {
		if (!workflowPlan || updatingWorkflow) return
		setUpdatingWorkflow(true)
		const nextSteps = workflowPlan.steps.map(
			(step: ResolvedWorkflowStepDto) => ({
				stepId: step.stepId,
				role: step.role,
				enabled:
					step.stepId === stepId && patch.enabled !== undefined
						? patch.enabled
						: step.enabled,
				gate:
					step.stepId === stepId && patch.gate !== undefined
						? patch.gate
						: step.gate,
				maxRetries: step.maxRetries,
				maxReviewRounds: step.maxReviewRounds,
				batchingMode: step.batchingMode,
			}),
		)
		try {
			const nextPlan = await window.novelive.call('workflow.update', {
				workId,
				scopeKind: 'work',
				steps: nextSteps,
			}).promise
			setWorkflowPlan(nextPlan)
			await refreshRevisionAndSettings()
			toast(t('工作流步骤已更新'), Check)
			onSaved?.()
		} catch (failure) {
			toast(formatErrorText(humanizeError(failure)), CircleAlert)
		} finally {
			setUpdatingWorkflow(false)
		}
	}

	const effectiveVolumeId = volumeId ?? workflowPlan?.volumeId
	const shareApi = window.novelive.host.share
	const pickDestination = window.novelive.pickPackageDestination
	const exportAvailable = Boolean(
		projectRoot &&
			shareApi &&
			pickDestination &&
			(exportLevel === 'series' || effectiveVolumeId),
	)

	const runExportFlow = async () => {
		if (!projectRoot || !shareApi || !pickDestination || exportBusy) return
		if (exportLevel !== 'series' && !effectiveVolumeId) return

		const scope: ExportScope =
			exportLevel === 'series'
				? { level: 'series' }
				: exportLevel === 'volume'
					? { level: 'volume', volumeId: effectiveVolumeId as string }
					: {
							level: 'work',
							volumeId: effectiveVolumeId as string,
							workId,
						}
		const selection = { projectRoot, scope, includeSource }

		setExportBusy(true)
		setExportError(undefined)
		setExportSuccessText(undefined)

		try {
			let warnings = exportWarnings
			if (!warnings) {
				const previewRes = await shareApi.call({
					operation: 'previewExport',
					...selection,
				})
				if (!previewRes.ok) {
					setExportError(humanizeError(previewRes.error))
					return
				}
				warnings = previewRes.result.warnings
				if (warnings.length > 0) {
					setExportWarnings(warnings)
					return
				}
			}

			const destination = await pickDestination()
			if (!destination) {
				setExportWarnings(undefined)
				return
			}

			operationIdRef.current = crypto.randomUUID()
			setExportProgress(undefined)
			setCancelPending(false)

			const exportRes = await shareApi.call({
				operation: 'export',
				...selection,
				destination,
				operationId: operationIdRef.current,
			})
			if (exportRes.ok) {
				const versions = exportRes.result.works
					.map((item) => `v${item.version}`)
					.join(t('、'))
				setExportSuccessText(
					t('已导出 {{count}} 部作品（{{versions}}）。', {
						count: exportRes.result.works.length,
						versions,
					}),
				)
				setExportWarnings(undefined)
				toast(t('作品包导出完成'), Check)
			} else if (exportRes.error.code !== 'cancelled') {
				setExportError(humanizeError(exportRes.error))
			}
		} catch (failure) {
			const humanized = humanizeError(failure)
			setExportError(
				humanized.message === humanizeError(undefined).message
					? { ...humanized, message: t('无法导出作品包，请重试。') }
					: humanized,
			)
		} finally {
			operationIdRef.current = undefined
			setExportProgress(undefined)
			setCancelPending(false)
			setExportBusy(false)
		}
	}

	const languageOptions = useMemo(() => {
		const list: { value: string; label: string }[] = languages.map(
			([code]) => ({
				value: code,
				label: formatLanguage(code),
			}),
		)
		if (
			draft?.language &&
			!list.some((item) => item.value === draft.language)
		) {
			list.push({ value: draft.language, label: draft.language })
		}
		return list
	}, [draft?.language])

	const presetOptions = useMemo(() => {
		const base = PRESET_OPTIONS.map((item) => ({
			value: item.value,
			label: t(item.label),
		}))
		if (workflowPlan?.preset === 'custom') {
			return [
				...base,
				{ value: 'custom', label: t('自定义步骤配置'), disabled: true },
			]
		}
		return base
	}, [workflowPlan?.preset])

	const scopeNames: Partial<Record<ExportScopeLevel, string>> = {
		work: workTitle,
		volume: volumeTitle,
		series: seriesTitle,
	}

	const pickerHex = toColorPickerHex(accentInput) ?? '#5d738d'
	const markEntries = draft ? Object.entries(draft.customMarks) : []

	const accentSourceKind =
		draft?.accentSource === 'main-visual'
			? 'main-visual'
			: draft?.accentSource === 'manual' || trimmedAccent
				? 'manual'
				: 'unset'

	const footer = (
		<div className={styles.footerRow}>
			<span className={styles.footerState}>
				{saving
					? t('正在保存…')
					: isDirty
						? t('有未保存修改')
						: t('已与工程同步')}
			</span>
			<div className={styles.footerButtons}>
				<Button variant="ghost" onClick={onClose} disabled={saving}>
					{t('关闭')}
				</Button>
				<Button
					variant="primary"
					loading={saving}
					disabled={!draft || !accentValid || saving}
					data-testid="work-settings-save-btn"
					onClick={() => {
						void handleSave()
					}}
				>
					{t('保存设置')}
				</Button>
			</div>
		</div>
	)

	return (
		<SideDrawer
			mode="overlay"
			width={440}
			open={open}
			onClose={onClose}
			title={t('作品设置与导出')}
			subtitle={workTitle}
			footer={footer}
			testId="work-settings-drawer"
		>
			<div className={styles.root}>
				{loading && !draft && <LoadingState text={t('正在加载作品设置…')} />}

				{loadError && (
					<ErrorNotice
						error={loadError}
						onRetry={() => {
							void loadAll()
						}}
					/>
				)}

				{staleNotice && (
					<ErrorNotice
						error={staleNotice}
						onDismiss={() => setStaleNotice(undefined)}
					/>
				)}

				{draft && (
					<>
						<section
							className={styles.section}
							data-testid="work-settings-adaptation"
						>
							<div className={styles.sectionHead}>
								<span
									className={`label-caps label-caps-zh ${styles.sectionTitle}`}
								>
									{t('改编与演出')}
								</span>
							</div>

							<div className={styles.rowSplit}>
								<Field label={t('改编强度')}>
									<Select
										value={draft.adaptation}
										options={ADAPTATION_OPTIONS.map((item) => ({
											value: item.value,
											label: t(item.label),
										}))}
										aria-label={t('改编强度')}
										disabled={saving}
										onChange={(adaptation) =>
											setDraft({ ...draft, adaptation })
										}
									/>
								</Field>
								<Field label={t('演出密度')}>
									<Select
										value={draft.stagingDensity}
										options={DENSITY_OPTIONS.map((item) => ({
											value: item.value,
											label: t(item.label),
										}))}
										aria-label={t('演出密度')}
										disabled={saving}
										onChange={(stagingDensity) =>
											setDraft({ ...draft, stagingDensity })
										}
									/>
								</Field>
							</div>

							<Field label={t('目标语言')}>
								<Select
									value={draft.language}
									options={languageOptions}
									aria-label={t('目标语言')}
									disabled={saving}
									onChange={(language) => setDraft({ ...draft, language })}
								/>
							</Field>

							<Field label={t('改编总纲要求')}>
								<Textarea
									value={draft.requirements}
									onChange={(requirements) =>
										setDraft({ ...draft, requirements })
									}
									rows={3}
									maxRows={8}
									placeholder={t(
										'例如：保留原作第一人称心理独白，对话简洁有节奏…',
									)}
									disabled={saving}
									aria-label={t('改编总纲要求')}
								/>
							</Field>
						</section>

						<section
							className={styles.section}
							data-testid="work-settings-visual"
						>
							<div className={styles.sectionHead}>
								<span
									className={`label-caps label-caps-zh ${styles.sectionTitle}`}
								>
									{t('画面与外观')}
								</span>
							</div>

							<Field label={t('输出分辨率')}>
								<Select
									value={draft.outputResolution}
									options={RESOLUTION_OPTIONS.map((item) => ({
										value: item.value,
										label: t(item.label),
									}))}
									aria-label={t('输出分辨率')}
									disabled={saving}
									onChange={(outputResolution) =>
										setDraft({ ...draft, outputResolution })
									}
								/>
							</Field>

							<Field label={t('作品主色')}>
								<div className={styles.accentControls}>
									<span className={styles.colorPickerWrap}>
										<input
											type="color"
											className={styles.colorPickerInput}
											value={pickerHex}
											disabled={saving || restoringAccent}
											aria-label={t('选择作品主色')}
											onChange={(event) => {
												const nextHex = event.target.value
												setAccentInput(nextHex)
												setDraft({
													...draft,
													accent: nextHex,
													accentSource: 'manual',
												})
											}}
										/>
									</span>
									<TextInput
										className={styles.accentHexInput}
										value={accentInput}
										onChange={(value) => {
											setAccentInput(value)
											const trimmed = value.trim()
											if (!trimmed) {
												setDraft({
													...draft,
													accent: undefined,
													accentSource: undefined,
												})
											} else if (HEX_COLOR_RE.test(trimmed)) {
												setDraft({
													...draft,
													accent: trimmed,
													accentSource: 'manual',
												})
											}
										}}
										placeholder={t('未设置（如 #3A5A78）')}
										disabled={saving || restoringAccent}
										aria-label={t('作品主色色值')}
										aria-invalid={!accentValid}
									/>
								</div>
								{!accentValid && (
									<span role="alert" className={styles.fieldError}>
										{t('请输入 # 开头的十六进制颜色（3、6 或 8 位）。')}
									</span>
								)}
								<div className={styles.accentMetaRow}>
									<span className={styles.accentSourceLabel}>
										{accentSourceKind === 'main-visual' ? (
											<>
												<Palette
													size={13}
													strokeWidth={1.8}
													aria-hidden="true"
												/>
												{t('来自主视觉')}
											</>
										) : accentSourceKind === 'manual' ? (
											<>
												<SlidersHorizontal
													size={13}
													strokeWidth={1.8}
													aria-hidden="true"
												/>
												{t('手动设置')}
											</>
										) : (
											t('未设置')
										)}
									</span>
									<Button
										size="sm"
										variant="secondary"
										icon={RotateCcw}
										loading={restoringAccent}
										disabled={saving || restoringAccent}
										data-testid="work-settings-restore-accent"
										onClick={() => {
											void handleRestoreAccent()
										}}
									>
										{t('恢复主视觉配色')}
									</Button>
								</div>
							</Field>

							<div className={styles.marksBlock}>
								<div className={styles.sectionHead}>
									<span
										className={`label-caps label-caps-zh ${styles.sectionTitle}`}
									>
										{t('自定义文本标记')}
									</span>
									<span className={styles.hintText}>
										{markEntries.length > 0
											? t('{{count}} 个', { count: markEntries.length })
											: t('无')}
									</span>
								</div>

								{markEntries.map(([name, mark]) => (
									<CustomMarkItem
										key={name}
										name={name}
										mark={mark}
										disabled={saving}
										onRemove={() => handleRemoveMark(name)}
									/>
								))}

								<div className={styles.markForm}>
									<div className={styles.markFormRow}>
										<TextInput
											value={markName}
											onChange={setMarkName}
											placeholder={t('标记名')}
											aria-label={t('标记名')}
											disabled={saving}
										/>
										<TextInput
											value={markCss}
											onChange={setMarkCss}
											placeholder={t('CSS 样式，如 color: #c43;')}
											aria-label={t('标记样式（CSS）')}
											disabled={saving}
											onKeyDown={(event) => {
												if (
													event.key === 'Enter' &&
													event.target === event.currentTarget
												) {
													handleAddMark()
												}
											}}
										/>
									</div>
									<div className={styles.markFormActions}>
										<div className={styles.perCharControl}>
											<Toggle
												on={markPerChar}
												onChange={setMarkPerChar}
												disabled={saving}
												aria-label={t('逐字渲染')}
											/>
											<span>{t('逐字渲染')}</span>
										</div>
										<Button
											size="sm"
											variant="secondary"
											icon={Plus}
											disabled={saving || !markName.trim() || !markCss.trim()}
											onClick={handleAddMark}
										>
											{t('添加标记')}
										</Button>
									</div>
								</div>
							</div>
						</section>

						<section
							className={styles.section}
							data-testid="work-settings-workflow"
						>
							<div className={styles.sectionHead}>
								<span
									className={`label-caps label-caps-zh ${styles.sectionTitle}`}
								>
									{t('工作流步骤表预设与门禁')}
								</span>
							</div>

							<div className={styles.rowSplit}>
								<Field label={t('预设模式')}>
									<Select
										value={workflowPlan?.preset ?? draft.workflowPreset}
										options={presetOptions}
										disabled={updatingWorkflow || saving}
										aria-label={t('预设模式')}
										onChange={(value) => {
											if (value === 'default' || value === 'full_auto') {
												void handleApplyPreset(value)
											}
										}}
									/>
								</Field>
								<Field label={t('批次节奏')}>
									<Select
										value={draft.batchingMode}
										options={BATCHING_OPTIONS.map((item) => ({
											value: item.value,
											label: t(item.label),
										}))}
										disabled={updatingWorkflow || saving}
										aria-label={t('批次节奏')}
										onChange={(batchingMode) =>
											setDraft({ ...draft, batchingMode })
										}
									/>
								</Field>
							</div>

							<div className={styles.toggleRow}>
								<div className={styles.toggleMeta}>
									<span className={styles.toggleLabel}>{t('忠实度审稿')}</span>
									<span className={styles.toggleHint}>
										{t('编剧成稿后自动交由审稿核验原作忠实度。')}
									</span>
								</div>
								<Toggle
									on={draft.fidelityReview}
									disabled={saving}
									aria-label={t('忠实度审稿')}
									onChange={(fidelityReview) =>
										setDraft({ ...draft, fidelityReview })
									}
								/>
							</div>

							<div className={styles.toggleRow}>
								<div className={styles.toggleMeta}>
									<span className={styles.toggleLabel}>{t('画风监修')}</span>
									<span className={styles.toggleHint}>
										{t('画师出图后由美术监修复核画风与一致性。')}
									</span>
								</div>
								<Toggle
									on={draft.styleReview}
									disabled={saving}
									aria-label={t('画风监修')}
									onChange={(styleReview) =>
										setDraft({ ...draft, styleReview })
									}
								/>
							</div>

							{workflowPlan && workflowPlan.steps.length > 0 && (
								<div className={styles.stepsList}>
									<span
										className={`label-caps label-caps-zh ${styles.sectionTitle}`}
									>
										{t('步骤门禁清单')}
									</span>
									{workflowPlan.steps.map((step) => {
										const stepName = STEP_LABELS[step.stepId]
											? t(STEP_LABELS[step.stepId])
											: step.stepId
										return (
											<div
												key={step.stepId}
												data-testid={`workflow-step-${step.stepId}`}
												className={[
													styles.stepRow,
													step.enabled ? '' : styles.stepDisabled,
												]
													.filter(Boolean)
													.join(' ')}
											>
												<div className={styles.stepMeta}>
													<span className={styles.stepTitle}>{stepName}</span>
													<RoleBadge role={step.role} size="sm" showLabel />
												</div>
												<div className={styles.stepControls}>
													<CompactSelect
														value={step.gate}
														disabled={updatingWorkflow || !step.enabled}
														aria-label={t('{{step}}门禁模式', {
															step: stepName,
														})}
														options={[
															{ value: 'manual', label: t('人工确认') },
															{ value: 'auto', label: t('自动推进') },
														]}
														onChange={(gate) => {
															void handleStepChange(step.stepId, {
																gate: gate as WorkflowGateDto,
															})
														}}
													/>
													<Toggle
														on={step.enabled}
														disabled={updatingWorkflow}
														aria-label={t('启用{{step}}', {
															step: stepName,
														})}
														onChange={(enabled) => {
															void handleStepChange(step.stepId, { enabled })
														}}
													/>
												</div>
											</div>
										)
									})}
								</div>
							)}
						</section>
					</>
				)}

				<section className={styles.section} data-testid="work-settings-export">
					<div className={styles.sectionHead}>
						<span className={`label-caps label-caps-zh ${styles.sectionTitle}`}>
							{t('导出 .novelive 作品包')}
						</span>
					</div>

					<Field label={t('导出范围')}>
						<RadioGroup
							value={exportLevel}
							disabled={exportBusy}
							onChange={(level) => {
								setExportLevel(level)
								setExportWarnings(undefined)
								setExportError(undefined)
								setExportSuccessText(undefined)
							}}
							options={EXPORT_SCOPES.map((level) => ({
								value: level,
								label: scopeNames[level]
									? `${t(EXPORT_SCOPE_LABELS[level])} · ${scopeNames[level]}`
									: t(EXPORT_SCOPE_LABELS[level]),
							}))}
						/>
					</Field>

					<Checkbox
						checked={includeSource}
						disabled={exportBusy}
						onChange={(checked) => {
							setIncludeSource(checked)
							setExportWarnings(undefined)
							setExportError(undefined)
							setExportSuccessText(undefined)
						}}
						label={t('包含原文')}
					/>

					{!exportAvailable && (
						<p className={styles.hintText}>
							{!projectRoot || !effectiveVolumeId
								? t('缺少工程目录信息，暂无法导出作品包。')
								: t('当前宿主环境未提供作品包导出接口。')}
						</p>
					)}

					{exportWarnings && exportWarnings.length > 0 && (
						<Banner kind="warning">
							<span>
								{t(
									'以下章节使用了占位图。导出后仍会显示占位图，可以继续导出。',
								)}
								<span className={styles.exportWarningsList}>
									{exportWarnings.map((warning) => (
										<span key={`${warning.workId}/${warning.chapterId}`}>
											{warning.title}
										</span>
									))}
								</span>
							</span>
						</Banner>
					)}

					{exportBusy && (
						<div className={styles.exportProgressBox} role="status">
							<p className={styles.exportProgressText}>
								{cancelPending
									? t('正在取消导出…')
									: exportProgress?.entriesTotal
										? t('正在导出… {{done}} / {{total}} 个文件', {
												done: exportProgress.entriesDone,
												total: exportProgress.entriesTotal,
											})
										: exportWarnings
											? t('正在导出…')
											: t('正在检查导出内容…')}
							</p>
							{exportProgress && (
								<ProgressBar
									value={
										cancelPending || !exportProgress.entriesTotal
											? undefined
											: exportProgress.entriesDone / exportProgress.entriesTotal
									}
									active
									label={t('导出进度')}
								/>
							)}
							{operationIdRef.current && (
								<div className={styles.exportActions}>
									<Button
										size="sm"
										variant="ghost"
										disabled={cancelPending}
										onClick={() => {
											const id = operationIdRef.current
											if (!id || !shareApi) return
											setCancelPending(true)
											void shareApi.call({
												operation: 'cancel',
												operationId: id,
											})
										}}
									>
										{cancelPending ? t('已取消') : t('取消导出')}
									</Button>
								</div>
							)}
						</div>
					)}

					{exportSuccessText && (
						<Banner kind="success">{exportSuccessText}</Banner>
					)}

					{exportError && <ErrorNotice error={exportError} />}

					<div className={styles.exportActions}>
						<Button
							variant="primary"
							icon={Package}
							loading={exportBusy}
							disabled={!exportAvailable || exportBusy}
							data-testid="work-settings-export-btn"
							onClick={() => {
								void runExportFlow()
							}}
						>
							{exportWarnings && exportWarnings.length > 0
								? t('仍要导出 .novelive')
								: t('导出 .novelive 作品包')}
						</Button>
					</div>
				</section>
			</div>
		</SideDrawer>
	)
}
