import type {
	CommandOutput,
	ResolvedWorkflowStepDto,
	WorkflowPlanDto,
	WorkflowStepDto,
} from '@novelive/creator/contract'
import { ChevronDown, Plus, Trash2 } from 'lucide-react'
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
	ListRow,
	Modal,
	RoleAvatar,
	Select,
	Spinner,
	StatusTag,
	Textarea,
	TextInput,
	useToast,
} from '../../kit'
import { call } from './api'
import { presetName, stepName } from './labels'
import { Binding } from './Models'
import {
	Choice,
	Count,
	Group,
	type PreferencesProps,
	Row,
	Save,
	Switch,
	useOperation,
} from './Preferences'
import s from './Preferences.module.css'

type Catalog = CommandOutput<'workflow.presets.list'>
type Props = PreferencesProps & { workId?: string }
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
function Plan({
	config,
	save,
	workId,
	catalog,
	plan,
	refresh,
}: Props & { catalog: Catalog; plan?: WorkflowPlanDto; refresh: () => void }) {
	const { t } = useTranslation('settings')
	const toast = useToast()
	const [name, select] = useState(
		plan?.presetName ??
			catalog.current ??
			config.creationDefaults?.workflowPreset ??
			'default',
	)
	const [draft, edit] = useState<WorkflowStepDto[]>()
	const [presetChanged, mark] = useState(false)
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
	const choose = (name: string) => {
		select(name)
		mark(true)
		edit(undefined)
		show('')
	}
	const reset = () => {
		select(
			plan?.presetName ??
				catalog.current ??
				config.creationDefaults?.workflowPreset ??
				'default',
		)
		mark(false)
		edit(undefined)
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
				planRevision: plan?.chapterId ? undefined : plan?.planRevision,
			})
		else
			await save({
				workflowPresets: [
					...(config.workflowPresets ?? []),
					{ name: label, steps },
				],
				creationDefaults: { workflowPreset: label },
			})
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
				planRevision: plan?.planRevision,
			}
			if (draft) {
				const changes =
					plan && !presetChanged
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
		refresh()
	}
	const invalid = steps.some(
		(s) => s.kind === 'custom_check' && !s.requirement?.trim(),
	)
	return (
		<>
			<div className={s.between}>
				<Presets
					catalog={catalog}
					value={changed ? 'custom' : name}
					onChange={choose}
				/>
				{changed && <StatusTag tone="active">{t('自定义')}</StatusTag>}
				<Button onClick={() => open(true)} disabled={invalid}>
					{t('另存预设')}
				</Button>
			</div>
			{!draft &&
			!presetChanged &&
			!plan?.chapterId &&
			catalog.differences?.length ? (
				<Banner>
					{t('与预设不同')} · {catalog.differences.map(stepName).join(' · ')}
				</Banner>
			) : null}
			<Group title={t('制作步骤')}>
				{steps.map((step, index) => {
					const { stepId, role } = step
					const custom = step.kind === 'custom_check'
					const current = plan?.steps.find((s) => s.stepId === stepId)
					const allowed: ResolvedWorkflowStepDto['allowedFailurePolicies'] =
						current?.allowedFailurePolicies ??
						(stepId === 'chapter_paint'
							? ['stop_and_wait', 'use_placeholder']
							: ['stop_and_wait'])
					const change = (patch: Partial<WorkflowStepDto>) =>
						edit(
							steps.map((s) => (s.stepId === stepId ? { ...s, ...patch } : s)),
						)
					const retries = step.maxRetries ?? 3
					const review = stepId === 'chapter_review'
					const canAssign = custom || stepId === 'ch1_playtest'
					return (
						<div key={stepId} data-testid={'flow-step-' + index}>
							<ListRow
								leading={<RoleAvatar role={role} size="sm" decorative />}
								onClick={() => show(expanded === stepId ? '' : stepId)}
								title={
									custom
										? step.requirement || t('自定义检查')
										: stepName(stepId)
								}
								subtitle={
									CREW_ROLE_META[role].label +
									' · ' +
									(step.enabled
										? step.gate === 'manual'
											? t('手动确认')
											: t('自动通过')
										: t('停用')) +
									(step.pauseAfter ? ' · ' + t('完成后停顿') : '')
								}
								trailing={
									<div className={s.inline}>
										{review && (
											<StatusTag>
												{t('共 {{count}} 轮', { count: retries + 1 })}
											</StatusTag>
										)}
										<ChevronDown size={16} />
									</div>
								}
							/>
							{expanded === stepId && (
								<div className={s.group}>
									{custom && (
										<Field label={t('检查要求')}>
											<Textarea
												value={step.requirement ?? ''}
												onChange={(requirement) => change({ requirement })}
											/>
										</Field>
									)}
									<div className={s.pair}>
										<Switch
											label={t('启用步骤')}
											on={step.enabled}
											onChange={(enabled) => change({ enabled })}
										/>
										<Switch
											label={t('完成后停顿')}
											on={!!step.pauseAfter}
											onChange={(pauseAfter) => change({ pauseAfter })}
										/>
									</div>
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
											options={{ manual: t('手动确认'), auto: t('自动通过') }}
											value={step.gate}
											onChange={(gate) =>
												change({ gate, autoAccept: gate === 'auto' })
											}
										/>
									</Row>
									{stepId === 'outline' && (
										<Switch
											label={t('确认插图')}
											on={step.confirmIllustrations ?? step.gate === 'manual'}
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
									<KvRow labelWidth="wide" label={t('负责职务')}>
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
											CREW_ROLE_META[role].label
										)}
									</KvRow>
									<KvRow labelWidth="wide" label={t('步骤模型')}>
										<Binding
											label={t('步骤模型')}
											config={config}
											value={step.modelBinding}
											empty={t('由职务决定')}
											change={(modelBinding) => change({ modelBinding })}
										/>
									</KvRow>
									<Count
										label={t('返修上限')}
										value={retries}
										onChange={(maxRetries) =>
											change({
												maxRetries,
												...(review ? { maxReviewRounds: maxRetries + 1 } : {}),
											})
										}
									/>
									<Row label={t('失败处理')}>
										{allowed.length === 1 ? (
											policies[allowed[0]]
										) : (
											<Choice
												label={t('失败处理')}
												options={
													Object.fromEntries(
														allowed.map((k) => [k, policies[k]]),
													) as typeof policies
												}
												value={
													step.failurePolicy ??
													(stepId === 'chapter_paint'
														? 'use_placeholder'
														: 'stop_and_wait')
												}
												onChange={(failurePolicy) => change({ failurePolicy })}
											/>
										)}
									</Row>
									{custom && !current && (
										<IconButton
											icon={Trash2}
											label={t('删除检查')}
											onClick={() =>
												edit(steps.filter((s) => s.stepId !== stepId))
											}
										/>
									)}
								</div>
							)}
						</div>
					)
				})}
			</Group>
			<div className={s.between}>
				<Button icon={Plus} onClick={add}>
					{t('添加自定义检查')}
				</Button>
				<Save
					disabled={invalid || (!draft && !presetChanged)}
					reset={reset}
					save={submit}
				/>
			</div>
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
