import type {
	CommandOutput,
	ResolvedWorkflowStepDto,
	WorkflowPlanDto,
	WorkflowStepDto,
} from '@novelive/creator/contract'
import {
	ArrowRight,
	ChevronDown,
	ChevronUp,
	Plus,
	Save,
	Trash2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
	Banner,
	Button,
	CREW_ROLE_IDS,
	CREW_ROLE_META,
	Field,
	IconButton,
	KvRow,
	Modal,
	NumberInput,
	SegmentedTabs,
	Select,
	SortableDragHandle,
	SortableList,
	Spinner,
	StatusTag,
	Textarea,
	TextInput,
	Toggle,
	useToast,
} from '../../kit'
import { call } from './api'
import { useSettingsDraft } from './drafts'
import { presetName, stepName } from './labels'
import { Binding } from './Models'
import {
	Choice,
	Group,
	type PreferencesProps,
	Row,
	Switch,
	useHeaderSave,
	useOperation,
} from './Preferences'
import s from './Preferences.module.css'

type Catalog = CommandOutput<'workflow.presets.list'>
type Props = PreferencesProps & { workId?: string; onEditDefaults: () => void }
export function Presets({
	value,
	catalog,
	onChange,
}: {
	value: string
	catalog: Catalog
	onChange: (value: string) => void
}) {
	const { t } = useTranslation('settings')
	const labels = Object.fromEntries(
		catalog.presets.map((p) => [p.name, presetName(p.name)]),
	)
	return catalog.presets.length <= 5 ? (
		<Choice
			label={t('流程预设')}
			options={labels}
			value={value}
			onChange={onChange}
		/>
	) : (
		<Select
			aria-label={t('流程预设')}
			value={value}
			onChange={onChange}
			options={catalog.presets.map((p) => ({
				label: presetName(p.name),
				value: p.name,
			}))}
		/>
	)
}
function editable(s: ResolvedWorkflowStepDto): WorkflowStepDto {
	const {
		stepId,
		role,
		kind,
		enabled,
		gate,
		pauseAfter,
		pauseNote,
		modelBinding,
		failurePolicy,
		requirement,
		maxRetries,
		maxReviewRounds,
		confirmIllustrations,
		confirmCharacters,
		batchingMode,
	} = s
	return {
		stepId,
		role,
		kind,
		enabled,
		gate,
		pauseAfter,
		pauseNote,
		modelBinding,
		failurePolicy,
		requirement,
		maxRetries,
		maxReviewRounds,
		confirmIllustrations,
		confirmCharacters,
		batchingMode,
	}
}
export function Workflow(props: Props) {
	const { workId } = props
	const { t } = useTranslation('settings')
	const [catalog, set] = useState<Catalog>()
	const [plan, setPlan] = useState<WorkflowPlanDto>()
	const [chapterId, choose] = useState('')
	const [chapters, setChapters] = useState<
		{ chapterId: string; title: string }[]
	>([])
	const [revision, reload] = useState(0)
	useEffect(() => {
		let active = true
		if (revision > 0) {
			set(undefined)
			setPlan(undefined)
		}
		void call('workflow.presets.list', { workId }).then((v) => {
			if (active) set(v)
		})
		if (workId) {
			void call('workflow.get', {
				workId,
				chapterId: chapterId || undefined,
			}).then((v) => {
				if (active) setPlan(v)
			})
			void call('crew.series', { workId }).then((series) => {
				if (active)
					setChapters(
						series.volumes
							.flatMap((v) => v.works)
							.find((w) => w.workId === workId)?.chapters ?? [],
					)
			})
		}
		return () => {
			active = false
		}
	}, [workId, chapterId, revision])
	return (
		<>
			{workId && (
				<KvRow label={t('应用范围')}>
					<Select
						aria-label={t('应用范围')}
						options={[
							{ value: '', label: t('全作') },
							...chapters.map((c) => ({ label: c.title, value: c.chapterId })),
						]}
						value={chapterId}
						onChange={(id) => {
							setPlan(undefined)
							choose(id)
						}}
					/>
				</KvRow>
			)}
			{!catalog || (workId && !plan) ? (
				<Spinner />
			) : (
				<Plan
					key={revision}
					{...props}
					plan={plan}
					catalog={catalog}
					refresh={() => {
						reload(revision + 1)
					}}
				/>
			)}
		</>
	)
}
function focusRequirement(input: HTMLTextAreaElement | null) {
	input?.focus()
}
const STEP_DEPS: Record<string, readonly string[]> = {
	first_chapter_visual: ['outline'],
	chapter_review: ['chapter_write'],
	chapter_direct: ['chapter_write'],
	chapter_paint: ['chapter_direct'],
	chapter_inspect: ['chapter_paint'],
}
function Plan({
	onEditDefaults,
	config,
	save,
	workId,
	catalog,
	plan,
	refresh,
}: Props & { catalog: Catalog; plan?: WorkflowPlanDto; refresh: () => void }) {
	const { t } = useTranslation('settings')
	const toast = useToast()
	const [pending, setPending] = useSettingsDraft(
		'workflow',
		workId,
		plan?.chapterId,
	)
	const name =
		pending?.preset ??
		plan?.presetName ??
		catalog.current ??
		config.creationDefaults?.workflowPreset ??
		'default'
	const draft = pending?.steps
	const presetChanged = pending?.preset !== undefined
	const planRevision = pending?.planRevision ?? plan?.planRevision
	const edit = (steps: WorkflowStepDto[]) =>
		setPending({ ...pending, planRevision, steps })
	const [expanded, show] = useState('')
	const [newName, rename] = useState('')
	const [modal, open] = useState(false)
	const { run, busy } = useOperation()
	const preset = catalog.presets.find((p) => p.name === name)
	const steps =
		draft ??
		(!presetChanged && plan ? plan.steps.map(editable) : (preset?.steps ?? []))
	const changed = !!draft || (!presetChanged && plan?.modified)
	const policies = {
		stop_and_wait: t('停止并等待'),
		keep_valid: t('保留有效结果'),
		use_placeholder: t('使用占位图'),
	}
	const policyShort = {
		stop_and_wait: t('等待'),
		keep_valid: t('保留合格'),
		use_placeholder: t('占位'),
	}
	const scopeNames = {
		preset: t('流程预设'),
		work: t('本作自定'),
		volume: t('本卷自定'),
		chapter: t('本章自定'),
	}
	const pace = plan?.batchingMode ?? config.creationDefaults?.batchingMode
	const choose = (preset: string) => {
		setPending({ preset, planRevision })
		show('')
	}
	const reset = () => {
		setPending(undefined)
		show('')
	}
	function add() {
		const stepId = crypto.randomUUID()
		const item: WorkflowStepDto = {
			stepId,
			kind: 'custom_check',
			role: 'reviewer',
			enabled: true,
			gate: 'manual',
			requirement: '',
		}
		const next = steps.slice()
		const end = next.findIndex((s) => s.stepId === 'chapter_publish')
		next.splice(end < 0 ? next.length : end, 0, item)
		edit(next)
		show(stepId)
	}
	async function saveAs() {
		const label = newName.trim()
		if (workId)
			await call('workflow.presets.save', {
				workId,
				name: label,
				steps,
				planRevision: plan?.chapterId ? undefined : planRevision,
			})
		else
			await save({
				workflowPresets: [
					...(config.workflowPresets ?? []),
					{ name: label, steps },
				],
				creationDefaults: { workflowPreset: label },
			})
		setPending(undefined)
		refresh()
	}
	async function submit() {
		if (!workId) {
			if (draft) {
				open(true)
				return
			}
			await save({ creationDefaults: { workflowPreset: name } })
		} else {
			const scope = {
				workId,
				scopeKind: plan?.chapterId ? ('chapter' as const) : ('work' as const),
				scopeId: plan?.chapterId ?? workId,
				planRevision,
			}
			if (draft) {
				const orderChanged =
					plan &&
					steps.map((s) => s.stepId).join(',') !==
						plan.steps.map((s) => s.stepId).join(',')
				const changes =
					plan && !presetChanged && !orderChanged
						? steps.filter(
								(s) =>
									plan.steps.find((before) => before.stepId === s.stepId)
										?.sourceScope === scope.scopeKind ||
									!plan.steps.some(
										(before) =>
											before.stepId === s.stepId &&
											JSON.stringify(editable(before)) === JSON.stringify(s),
									),
							)
						: steps
				await call('workflow.update', { ...scope, steps: changes })
			} else await call('workflow.applyPreset', { ...scope, preset: name })
			toast(t('已保存'))
		}
		setPending(undefined)
		refresh()
	}
	const invalid = steps.some(
		(s) => s.kind === 'custom_check' && !s.requirement?.trim(),
	)
	useHeaderSave({
		dirty: Boolean(draft || presetChanged),
		disabled: invalid,
		save: submit,
		reset,
	})
	const updateStep = (stepId: string, patch: Partial<WorkflowStepDto>) =>
		edit(steps.map((s) => (s.stepId === stepId ? { ...s, ...patch } : s)))
	const reorderSteps = (next: WorkflowStepDto[]) => {
		const pos = new Map(next.map((step, i) => [step.stepId, i]))
		const publishIndex = pos.get('chapter_publish')
		if (publishIndex !== undefined && publishIndex !== next.length - 1) {
			toast(t('发布章节需位于流程末尾，已保持原顺序。'))
			return
		}
		for (const step of next) {
			const deps =
				plan?.steps.find((p) => p.stepId === step.stepId)?.dependsOn ??
				STEP_DEPS[step.stepId] ??
				[]
			const selfPos = pos.get(step.stepId) ?? 0
			if (deps.some((dep) => (pos.get(dep) ?? -1) > selfPos)) {
				toast(t('该顺序与步骤依赖冲突，已保持原顺序。'))
				return
			}
		}
		edit(next)
	}
	const outlineStep = steps.find((s) => s.stepId === 'outline')
	const visualStep = steps.find((s) => s.stepId === 'first_chapter_visual')
	const playtestStep = steps.find((s) => s.stepId === 'ch1_playtest')
	const reviewStep = steps.find((s) => s.stepId === 'chapter_review')
	const gates = [
		outlineStep && {
			id: 'outline',
			label: t('目录'),
			on: outlineStep.enabled && outlineStep.gate === 'manual',
			toggle: (on: boolean) =>
				updateStep('outline', {
					enabled: true,
					gate: on ? 'manual' : 'auto',
					autoAccept: !on,
				}),
		},
		outlineStep && {
			id: 'illustrations',
			label: t('插图'),
			on:
				outlineStep.enabled &&
				Boolean(
					outlineStep.confirmIllustrations ?? outlineStep.gate === 'manual',
				),
			toggle: (on: boolean) =>
				updateStep('outline', { confirmIllustrations: on }),
		},
		visualStep && {
			id: 'style',
			label: t('画风'),
			on: visualStep.enabled && visualStep.gate === 'manual',
			toggle: (on: boolean) =>
				updateStep('first_chapter_visual', {
					enabled: true,
					gate: on ? 'manual' : 'auto',
					autoAccept: !on,
				}),
		},
		visualStep && {
			id: 'characters',
			label: t('主要角色'),
			on:
				visualStep.enabled &&
				Boolean(visualStep.confirmCharacters ?? visualStep.gate === 'manual'),
			toggle: (on: boolean) =>
				updateStep('first_chapter_visual', { confirmCharacters: on }),
		},
		playtestStep && {
			id: 'firstChapter',
			label: t('首章'),
			on: playtestStep.enabled && playtestStep.gate === 'manual',
			toggle: (on: boolean) =>
				updateStep('ch1_playtest', {
					enabled: true,
					gate: on ? 'manual' : 'auto',
					autoAccept: !on,
				}),
		},
		reviewStep && {
			id: 'chapterReview',
			label: t('章末复核'),
			on: reviewStep.enabled && reviewStep.gate === 'manual',
			toggle: (on: boolean) =>
				updateStep('chapter_review', {
					gate: on ? 'manual' : 'auto',
					autoAccept: !on,
				}),
		},
	].filter(Boolean) as {
		id: string
		label: string
		on: boolean
		toggle: (on: boolean) => void
	}[]
	return (
		<>
			<Group>
				<Row label={t('流程预设')}>
					<div className={s.inline}>
						<Presets catalog={catalog} value={name} onChange={choose} />
						{changed && <StatusTag tone="active">{t('自定义')}</StatusTag>}
					</div>
				</Row>
				<Row label={t('制作节奏')}>
					<span>
						{pace === 'write_volume_then_paint'
							? t('全卷写完再画')
							: t('逐章制作')}
					</span>
					<Button
						size="sm"
						variant="ghost"
						icon={ArrowRight}
						onClick={onEditDefaults}
					>
						{workId ? t('作品设置') : t('创作默认')}
					</Button>
				</Row>
			</Group>
			{!draft &&
			!presetChanged &&
			!plan?.chapterId &&
			catalog.differences?.length ? (
				<Banner>
					{t('与预设不同')} · {catalog.differences.map(stepName).join(' · ')}
				</Banner>
			) : null}
			{gates.length > 0 && (
				<Group title={t('等待确认')}>
					<div className={s.gatesGrid}>
						{gates.map((gate) => (
							<span key={gate.id} className={s.gateItem}>
								<span>{gate.label}</span>
								<Toggle
									aria-label={gate.label}
									on={gate.on}
									onChange={gate.toggle}
								/>
							</span>
						))}
					</div>
				</Group>
			)}
			<section className={s.group}>
				<header className={s.between}>
					<h3 className={s.heading}>{t('制作步骤')}</h3>
					<div className={s.inline}>
						<Button
							size="sm"
							variant="ghost"
							icon={Save}
							onClick={() => open(true)}
							disabled={invalid}
						>
							{t('另存预设')}
						</Button>
						<Button size="sm" icon={Plus} onClick={add}>
							{t('添加自定义检查')}
						</Button>
					</div>
				</header>
				<div>
					<div className={s.stepLabels}>
						<span>{t('步骤')}</span>
						<span>{t('启用')}</span>
						<span>{t('负责职务')}</span>
						<span>{t('步骤模型')}</span>
						<span>{t('返修上限')}</span>
						<span>{t('失败处理')}</span>
					</div>
					<SortableList
						className={s.stepList}
						items={steps}
						getId={(step) => step.stepId}
						onReorder={reorderSteps}
						ariaLabel={t('制作步骤')}
						renderItem={(step, ctx) => {
							const { stepId, role } = step
							const custom = step.kind === 'custom_check'
							const current = plan?.steps.find((s) => s.stepId === stepId)
							const allowed: ResolvedWorkflowStepDto['allowedFailurePolicies'] =
								current?.allowedFailurePolicies ??
								(stepId === 'chapter_paint'
									? ['stop_and_wait', 'use_placeholder']
									: ['stop_and_wait'])
							const change = (patch: Partial<WorkflowStepDto>) =>
								updateStep(stepId, patch)
							const retries = step.maxRetries ?? 3
							const review = stepId === 'chapter_review'
							const canAssign = custom || stepId === 'ch1_playtest'
							const isOpen = expanded === stepId
							const title = custom
								? step.requirement || t('自定义检查')
								: stepName(stepId)
							const effectivePolicy =
								step.failurePolicy ??
								(stepId === 'chapter_paint'
									? 'use_placeholder'
									: 'stop_and_wait')
							const details = [
								workId &&
									!presetChanged &&
									current &&
									scopeNames[current.sourceScope],
								review && t('共 {{count}} 轮', { count: retries + 1 }),
								step.pauseAfter && t('完成后停顿'),
							]
								.filter(Boolean)
								.join(' · ')
							return (
								<div data-testid={'flow-step-' + ctx.index}>
									<div className={s.stepColumns}>
										<div className={s.stepHeader}>
											<SortableDragHandle
												{...ctx.handleProps}
												label={t('排序') + ' ' + title}
											/>
											<Button
												variant="unstyled"
												data-testid={'flow-step-toggle-' + ctx.index}
												className={s.stepToggle}
												aria-expanded={isOpen}
												onClick={() => show(isOpen ? '' : stepId)}
											>
												<span className={s.fieldLabelStack}>
													<span>{title}</span>
													{details && (
														<span className={s.muted}>{details}</span>
													)}
												</span>
												{isOpen ? (
													<ChevronUp size={14} />
												) : (
													<ChevronDown size={14} />
												)}
											</Button>
										</div>
										<Toggle
											aria-label={t('启用步骤')}
											on={step.enabled}
											onChange={(enabled) => change({ enabled })}
										/>
										{canAssign ? (
											<Select
												aria-label={t('负责职务')}
												value={role}
												options={CREW_ROLE_IDS.map((value) => ({
													value,
													label: CREW_ROLE_META[value].label,
												}))}
												onChange={(role) => change({ role })}
											/>
										) : (
											<span>{CREW_ROLE_META[role].label}</span>
										)}
										<Binding
											label={t('步骤模型')}
											config={config}
											value={step.modelBinding}
											empty={t('由职务决定')}
											change={(modelBinding) => change({ modelBinding })}
										/>
										<NumberInput
											ariaLabel={t('返修上限')}
											min={0}
											value={retries}
											onChange={(maxRetries) => {
												if (maxRetries !== undefined)
													change({
														maxRetries,
														...(review
															? { maxReviewRounds: maxRetries + 1 }
															: {}),
													})
											}}
										/>
										{allowed.length === 1 ? (
											<span className={s.description}>
												{policies[allowed[0]]}
											</span>
										) : (
											<SegmentedTabs
												size="sm"
												ariaLabel={t('失败处理')}
												items={allowed.map((value) => ({
													value,
													label: (
														<span title={policies[value]}>
															{policyShort[value]}
														</span>
													),
												}))}
												value={effectivePolicy}
												onChange={(failurePolicy) => change({ failurePolicy })}
											/>
										)}
									</div>
									{isOpen && (
										<div className={s.stepDetail}>
											{custom && (
												<Field label={t('检查要求')}>
													<Textarea
														ref={focusRequirement}
														value={step.requirement ?? ''}
														onChange={(requirement) => change({ requirement })}
													/>
												</Field>
											)}
											<Switch
												label={t('完成后停顿')}
												on={!!step.pauseAfter}
												onChange={(pauseAfter) => change({ pauseAfter })}
											/>
											{step.pauseAfter && (
												<TextInput
													aria-label={t('停顿说明')}
													placeholder={t('停顿说明')}
													value={step.pauseNote ?? ''}
													onChange={(pauseNote) => change({ pauseNote })}
												/>
											)}
											<Row label={t('门禁')}>
												<Choice
													label={t('门禁')}
													options={{
														manual: t('手动确认'),
														auto: t('自动通过'),
													}}
													value={step.gate}
													onChange={(gate) =>
														change({ gate, autoAccept: gate === 'auto' })
													}
												/>
											</Row>
											{stepId === 'outline' && (
												<Switch
													label={t('确认插图')}
													on={
														step.confirmIllustrations ?? step.gate === 'manual'
													}
													onChange={(confirmIllustrations) =>
														change({ confirmIllustrations })
													}
												/>
											)}
											{stepId === 'first_chapter_visual' && (
												<Switch
													label={t('确认主要角色')}
													on={step.confirmCharacters ?? step.gate === 'manual'}
													onChange={(confirmCharacters) =>
														change({ confirmCharacters })
													}
												/>
											)}
											{custom && !current && (
												<div className={s.end}>
													<IconButton
														icon={Trash2}
														label={t('删除检查')}
														onClick={() =>
															edit(steps.filter((s) => s.stepId !== stepId))
														}
													/>
												</div>
											)}
										</div>
									)}
								</div>
							)
						}}
					/>
				</div>
			</section>
			<Modal
				open={modal}
				title={t('另存预设')}
				closeDisabled={busy}
				onClose={() => open(false)}
				footer={
					<Button
						variant="primary"
						loading={busy}
						disabled={
							!newName.trim() ||
							newName.trim() === 'custom' ||
							catalog.presets.some((p) => p.name === newName.trim())
						}
						onClick={() => void run(saveAs)}
					>
						{t('另存预设')}
					</Button>
				}
			>
				<Field label={t('预设名称')}>
					<TextInput value={newName} onChange={rename} />
				</Field>
			</Modal>
		</>
	)
}
