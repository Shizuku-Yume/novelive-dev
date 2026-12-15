import {
	type CommandInput,
	type CommandOutput,
	type ConfigUpdate,
	type ProductionRole,
	type RoleModelBinding,
	roleModelDefaults,
} from '@novelive/creator/contract'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
	Banner,
	Button,
	Checkbox,
	type CrewRoleId,
	FollowGlobalField,
	KvRow,
	ListRow,
	Spinner,
	StatusTag,
	Textarea,
	Toggle,
	useToast,
} from '../../kit'
import { call } from './api'
import { stepName, toolName } from './labels'
import { Binding, bindingLabel } from './Models'
import {
	Count,
	Group,
	type PreferencesProps,
	Save,
	Switch,
} from './Preferences'
import s from './Preferences.module.css'

type View = CommandOutput<'crew.roleSettings.get'>
type Patch = CommandInput<'crew.roleSettings.save'>['patch']
type RoleProps = PreferencesProps & {
	workId?: string
	role: CrewRoleId
	local: boolean
}
export function Role(props: RoleProps) {
	const { role, workId, local } = props
	const [view, set] = useState<View>()
	const [variant, setVariant] = useState<View>()
	const [revision, reload] = useState(0)
	const [steps, setSteps] = useState<View['responsibilities']>()
	const preset = props.config.creationDefaults?.workflowPreset ?? 'default'
	useEffect(() => {
		let active = true
		if (revision > 0) set(undefined)
		if (workId) {
			void call('crew.roleSettings.get', { role, workId }).then((v) => {
				if (active) set(v)
			})
			if (local && role === 'painter')
				void call('crew.roleSettings.get', {
					workId,
					role: 'painterVariant',
				}).then((v) => {
					if (active) setVariant(v)
				})
		}
		if (!local)
			void call('workflow.presets.list', {}).then(({ presets }) => {
				if (active)
					setSteps(
						presets
							.find((p) => p.name === preset)
							?.steps.filter((s) => s.role === role)
							.map((s) => ({
								stepId: s.stepId,
								enabled: s.enabled,
								autoAccept: s.autoAccept ?? s.gate === 'auto',
								maxReviewRounds: s.maxReviewRounds ?? (s.maxRetries ?? 0) + 1,
							})),
					)
			})
		return () => {
			active = false
		}
	}, [workId, role, local, preset, revision])
	if (workId && (!view || (local && role === 'painter' && !variant)))
		return <Spinner />
	return (
		<RoleEditor
			{...props}
			key={revision}
			view={view}
			variant={variant}
			steps={steps}
			onSaved={() => {
				reload(revision + 1)
			}}
		/>
	)
}
function RoleEditor({
	config,
	role,
	local,
	workId,
	save,
	view,
	variant,
	steps,
	onSaved,
}: RoleProps & {
	view?: View
	variant?: View
	steps?: View['responsibilities']
	onSaved: () => void
}) {
	const { t } = useTranslation('settings')
	const toast = useToast()
	const [open, expand] = useState(false)
	const [draft, set] = useState<Patch>({})
	const [diff, setDiff] = useState<RoleModelBinding | null>()
	const [fastDiff, setFastDiff] = useState<RoleModelBinding>()
	const change = (patch: Patch) => set({ ...draft, ...patch })
	const production = config.production
	const prefs = production.roleSettings?.[role]
	const localFields = local ? view?.overrides : undefined
	const source = {
		work: t('本作自定'),
		global: t('全局'),
		default: t('默认'),
		step: t('流程步骤'),
		regular: t('沿用常规模型'),
	}
	function binding(key: ProductionRole, fast: boolean, label: string) {
		const base = fast
			? production.roleFastModels?.[key]
			: (production.roleModels[key] ?? roleModelDefaults[key])
		const data = key === 'painterVariant' ? variant : view
		const field = fast ? 'fastBinding' : 'binding'
		const pending =
			key === 'painterVariant' ? (fast ? fastDiff : diff) : draft[field]
		const own = pending === undefined ? (local ? data?.[field] : base) : pending
		const resolved = fast ? data?.effectiveFastBinding : data?.effectiveBinding
		const selected = own ?? base
		const update = (v: RoleModelBinding | null) => {
			if (key === 'painterVariant') {
				if (fast) setFastDiff(v ?? undefined)
				else setDiff(v)
			} else change({ [field]: v })
		}
		const picker = (
			<Binding
				config={config}
				label={label}
				empty={
					local
						? t('跟随全局')
						: fast
							? base
								? undefined
								: t('沿用常规模型')
							: t('职务默认')
				}
				value={selected}
				change={(v) =>
					update(v ?? (local || fast ? null : roleModelDefaults[key]))
				}
			/>
		)
		return local ? (
			<div className={s.group}>
				<FollowGlobalField
					label={label}
					globalValue={bindingLabel(config, base)}
					isCustom={!!own}
					onModeChange={(custom) =>
						update(
							custom
								? (base ??
										data?.effectiveBinding.binding ??
										roleModelDefaults[key])
								: null,
						)
					}
				>
					{picker}
				</FollowGlobalField>
				{resolved && (
					<span className={s.muted}>
						{source[resolved.source]} · {resolved.actualModel || t('未指定')}
						{resolved.fallbackReason && resolved.source !== 'regular'
							? ' · ' + t('绑定不可用，请检查模型能力与配置。')
							: ''}
					</span>
				)}
			</div>
		) : (
			<KvRow labelWidth="wide" label={label}>
				<div className={s.group}>
					{picker}
					{typeof selected === 'string' && (
						<span className={s.muted}>
							{config.assignments[selected]
								? bindingLabel(config, config.assignments[selected])
								: t('未指定')}
						</span>
					)}
				</div>
			</KvRow>
		)
	}
	const globalPrompt = prefs?.promptAddition ?? ''
	const addition =
		draft.promptAddition !== undefined
			? draft.promptAddition
			: local
				? localFields?.promptAddition
				: globalPrompt
	const editPrompt = (
		<Textarea
			aria-label={t('追加要求')}
			value={addition ?? globalPrompt}
			onChange={(promptAddition) => change({ promptAddition })}
		/>
	)
	const duties = local ? (view?.responsibilities ?? []) : (steps ?? [])
	const custom =
		draft.responsibilities === undefined
			? local
				? localFields?.responsibilities
				: prefs?.responsibilities
			: draft.responsibilities
	const tasks = duties.map((d) => ({
		...d,
		...custom?.find((c) => c.stepId === d.stepId),
	}))
	function duty(id: string, patch: Partial<View['responsibilities'][number]>) {
		change({
			responsibilities: [
				...(custom ?? []).filter((d) => d.stepId !== id),
				{ stepId: id, ...custom?.find((d) => d.stepId === id), ...patch },
			],
		})
	}
	const taskRows = tasks.map((item) => (
		<div key={item.stepId}>
			<Switch
				label={stepName(item.stepId)}
				on={!!item.enabled}
				onChange={(enabled) => duty(item.stepId, { enabled })}
			/>
			<Switch
				label={t('自动通过')}
				on={!!item.autoAccept}
				onChange={(autoAccept) => duty(item.stepId, { autoAccept })}
			/>
			{item.stepId === 'chapter_review' && (
				<Count
					label={t('审稿总轮数')}
					min={1}
					value={item.maxReviewRounds ?? 1}
					onChange={(maxReviewRounds) => duty(item.stepId, { maxReviewRounds })}
				/>
			)}
		</div>
	))
	const reset = () => {
		set({})
		setDiff(undefined)
		setFastDiff(undefined)
	}
	async function submit() {
		if (local && workId && view) {
			if (Object.keys(draft).length)
				await call('crew.roleSettings.save', {
					workId,
					role,
					revision: view.revision,
					patch: draft,
				})
			if (diff !== undefined && variant) {
				const latest = await call('crew.roleSettings.get', {
					workId,
					role: 'painterVariant',
				})
				await call('crew.roleSettings.save', {
					workId,
					role: 'painterVariant',
					revision: latest.revision,
					patch: { binding: diff },
				})
			}
			toast(t('已保存'))
		} else {
			const patch: ConfigUpdate['production'] = {
				roleModels: {
					...(draft.binding ? { [role]: draft.binding } : {}),
					...(diff ? { painterVariant: diff } : {}),
				},
				roleFastModels: {
					...(draft.fastBinding ? { [role]: draft.fastBinding } : {}),
					...(fastDiff ? { painterVariant: fastDiff } : {}),
				},
				roleSettings: {
					[role]: {
						promptAddition: draft.promptAddition ?? undefined,
						responsibilities: draft.responsibilities ?? undefined,
						toolPermissions: Object.fromEntries(
							Object.entries(draft.toolPermissions ?? {}).filter(
								([, v]) => v !== null,
							),
						),
					},
				},
			}
			await save({ production: patch })
		}
		reset()
		onSaved()
	}
	return (
		<>
			<div className={s.between}>
				<StatusTag>{local ? t('本作自定') : t('全局')}</StatusTag>
				<span className={s.muted}>{t('从下一次请求生效')}</span>
			</div>
			<Group title={t('模型')}>
				{binding(role, false, t('模型绑定'))}
				{binding(role, true, t('快速模型'))}
				{role === 'painter' && binding('painterVariant', false, t('差分模型'))}
				{role === 'painter' &&
					!local &&
					binding('painterVariant', true, t('差分快速模型'))}
			</Group>
			{view ? (
				<Group title={t('工具')}>
					{view.tools.map((tool) => {
						const name = tool.name
						const global = prefs?.toolPermissions?.[name] ?? true
						const current =
							draft.toolPermissions?.[name] === undefined
								? local
									? localFields?.toolPermissions?.[name]
									: global
								: draft.toolPermissions[name]
						const update = (value: boolean | null) =>
							change({
								toolPermissions: { ...draft.toolPermissions, [name]: value },
							})
						const toggle = (
							<Toggle
								key={name}
								aria-label={toolName(name)}
								on={current ?? global}
								onChange={update}
							/>
						)
						return local ? (
							<FollowGlobalField
								key={name}
								label={toolName(name)}
								globalValue={global ? t('开启') : t('关闭')}
								isCustom={current != null}
								onModeChange={(own) => update(own ? global : null)}
							>
								{toggle}
							</FollowGlobalField>
						) : (
							<ListRow key={name} title={toolName(name)} trailing={toggle} />
						)
					})}
				</Group>
			) : (
				<Banner>{t('创建作品后可读取职务工具与内置提示。')}</Banner>
			)}
			<Group title={t('提示词')}>
				{view && (
					<div className={s.group}>
						<Button variant="ghost" onClick={() => expand(!open)}>
							{t('内置提示（只读）')}
						</Button>
						{open && (
							<div className={s.lines}>
								{view.builtInPrompt.replace(
									/\b[a-z]+(?:_[a-z0-9]+)+\b/g,
									toolName,
								)}
							</div>
						)}
					</div>
				)}
				{local ? (
					<FollowGlobalField
						label={t('追加要求')}
						globalValue={globalPrompt || t('无')}
						isCustom={addition != null}
						onModeChange={(own) =>
							change({ promptAddition: own ? globalPrompt : null })
						}
					>
						{editPrompt}
					</FollowGlobalField>
				) : (
					<KvRow label={t('追加要求')} labelWidth="wide">
						{editPrompt}
					</KvRow>
				)}
			</Group>
			{tasks.length > 0 && (
				<Group title={t('流程职责')}>
					{local ? (
						<FollowGlobalField
							label={t('职务职责')}
							globalValue={t('流程预设')}
							isCustom={custom != null}
							onModeChange={(own) =>
								change({ responsibilities: own ? tasks : null })
							}
						>
							{taskRows}
						</FollowGlobalField>
					) : (
						taskRows
					)}
				</Group>
			)}
			<Save
				save={submit}
				reset={reset}
				disabled={!Object.keys(draft).length && diff === undefined && !fastDiff}
			/>
		</>
	)
}
export function Materials({
	workId,
	config,
	save,
}: PreferencesProps & { workId?: string }) {
	const { t } = useTranslation('settings')
	const [tools, set] = useState<View['tools']>([])
	const [draft, edit] = useState<Record<string, boolean>>({})
	useEffect(() => {
		const read = [
			'source_read',
			'source_search',
			'bible_read',
			'bible_search',
			'script_read_chapter',
			'script_read_context',
			'rules_list',
			'writer_config_read',
		]
		if (!workId) return
		let active = true
		void call('crew.roleSettings.get', { role: 'writer', workId }).then((v) => {
			if (active) set(v.tools.filter((tool) => read.includes(tool.name)))
		})
		return () => {
			active = false
		}
	}, [workId])
	return (
		<div className={s.stack}>
			<Banner>
				{workId
					? t('全局编剧权限，仅用于备料。正式落笔不调用工具。')
					: t('创建作品后可读取职务工具与内置提示。')}
			</Banner>
			{tools.map((tool) => (
				<Checkbox
					key={tool.name}
					label={toolName(tool.name)}
					checked={
						draft[tool.name] ??
						config.production.roleSettings?.writer?.toolPermissions?.[
							tool.name
						] ??
						true
					}
					onChange={(v) => edit({ ...draft, [tool.name]: v })}
				/>
			))}
			{workId && (
				<Save
					disabled={!Object.keys(draft).length}
					reset={() => edit({})}
					save={async () => {
						await save({
							production: {
								roleSettings: { writer: { toolPermissions: draft } },
							},
						})
						edit({})
					}}
				/>
			)}
		</div>
	)
}
