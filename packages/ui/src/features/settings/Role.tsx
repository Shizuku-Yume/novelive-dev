import {
	type CommandInput,
	type CommandOutput,
	type ConfigUpdate,
	type ProductionRole,
	type RoleModelBinding,
	roleModelDefaults,
} from '@novelive/creator/contract'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
	Banner,
	Button,
	type CrewRoleId,
	FollowGlobalField,
	KvRow,
	ListRow,
	SegmentedTabs,
	Select,
	Spinner,
	Textarea,
	Toggle,
	useToast,
} from '../../kit'
import { call } from './api'
import { stepName, toolDescription, toolName } from './labels'
import { Binding, bindingLabel } from './Models'
import {
	Count,
	Group,
	type HeaderSaveSpec,
	type PreferencesProps,
	Switch,
	useHeaderSave,
} from './Preferences'
import s from './Preferences.module.css'

type View = CommandOutput<'crew.roleSettings.get'>
type Patch = CommandInput<'crew.roleSettings.save'>['patch']
type RoleProps = PreferencesProps & {
	workId?: string
	role: CrewRoleId
	local: boolean
	onManagePresets?: () => void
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
	onManagePresets,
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
	const [writerPresets, setWriterPresets] =
		useState<CommandOutput<'writer.presets.list'>>()
	const [writerPreset, setWriterPreset] = useState<string>()
	useEffect(() => {
		if (role !== 'writer') return
		let active = true
		void call('writer.presets.list', local && workId ? { workId } : {}).then(
			(result) => {
				if (active) setWriterPresets(result)
			},
		)
		return () => {
			active = false
		}
	}, [role, local, workId])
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
		setWriterPreset(undefined)
	}
	async function submit() {
		const hasRoleChanges =
			Object.keys(draft).length > 0 ||
			diff !== undefined ||
			fastDiff !== undefined
		if (hasRoleChanges) {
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
		}
		if (role === 'writer' && writerPreset !== undefined) {
			if (local && workId) {
				await call('writer.presets.select', {
					workId,
					id: writerPreset || null,
				})
			} else if (writerPreset) {
				await call('writer.presets.default', { id: writerPreset })
			}
			setWriterPresets(
				await call('writer.presets.list', local && workId ? { workId } : {}),
			)
			if (!hasRoleChanges) toast(t('已保存'))
		}
		reset()
		onSaved()
	}
	useHeaderSave({
		dirty:
			Object.keys(draft).length > 0 ||
			diff !== undefined ||
			fastDiff !== undefined ||
			writerPreset !== undefined,
		save: submit,
		reset,
	})
	const currentPreset =
		writerPreset ??
		(local
			? (writerPresets?.selectedId ?? '')
			: (writerPresets?.defaultId ?? ''))
	return (
		<>
			<Group title={t('模型')}>
				{binding(role, false, t('模型绑定'))}
				{binding(role, true, t('快速模型'))}
				{role === 'painter' && binding('painterVariant', false, t('差分模型'))}
				{role === 'painter' &&
					!local &&
					binding('painterVariant', true, t('差分快速模型'))}
				{role === 'writer' && writerPresets && (
					<KvRow label={t('编剧预设')} labelWidth="wide">
						<div className={s.end}>
							{writerPresets.presets.length === 0 ? (
								<>
									<span className={s.muted}>{t('暂无预设')}</span>
									{onManagePresets && (
										<Button size="sm" onClick={onManagePresets}>
											{t('管理预设')}
										</Button>
									)}
								</>
							) : !local && writerPresets.presets.length <= 4 ? (
								<SegmentedTabs
									size="sm"
									ariaLabel={t('编剧预设')}
									value={currentPreset}
									items={writerPresets.presets.map((p) => ({
										value: p.id,
										label: p.name,
									}))}
									onChange={setWriterPreset}
								/>
							) : (
								<Select
									aria-label={t('编剧预设')}
									value={currentPreset}
									options={[
										...(local ? [{ label: t('跟随全局'), value: '' }] : []),
										...writerPresets.presets.map((p) => ({
											label: p.name,
											value: p.id,
										})),
									]}
									onChange={setWriterPreset}
								/>
							)}
						</div>
					</KvRow>
				)}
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
								ariaLabel={toolName(name)}
								label={
									<span className={s.fieldLabelStack}>
										<span>{toolName(name)}</span>
										<span className={s.muted}>{toolDescription(name)}</span>
									</span>
								}
								globalValue={global ? t('开启') : t('关闭')}
								isCustom={current != null}
								onModeChange={(own) => update(own ? global : null)}
							>
								{toggle}
							</FollowGlobalField>
						) : (
							<ListRow
								key={name}
								title={toolName(name)}
								subtitle={toolDescription(name)}
								trailing={toggle}
							/>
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
					<KvRow label={t('追加要求')} labelWidth="wide" align="start">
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
		</>
	)
}
export function Materials({
	workId,
	config,
	save,
	onSaveState,
}: PreferencesProps & {
	workId?: string
	onSaveState?: (spec: HeaderSaveSpec | null) => void
}) {
	const { t } = useTranslation('settings')
	const [tools, set] = useState<View['tools']>([])
	const [draft, edit] = useState<Record<string, boolean>>({})
	const draftRef = useRef(draft)
	draftRef.current = draft
	const saveRef = useRef(save)
	saveRef.current = save
	const dirty = Boolean(workId && Object.keys(draft).length > 0)
	useEffect(() => {
		if (!onSaveState) return
		if (!workId) {
			onSaveState(null)
			return
		}
		onSaveState({
			dirty,
			reset: () => edit({}),
			save: async () => {
				await saveRef.current({
					production: {
						roleSettings: { writer: { toolPermissions: draftRef.current } },
					},
				})
				edit({})
			},
		})
	}, [onSaveState, workId, dirty])
	useEffect(
		() => () => {
			onSaveState?.(null)
		},
		[onSaveState],
	)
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
			{tools.length > 0 && (
				<Group title={t('备料工具')}>
					{tools.map((tool) => (
						<ListRow
							key={tool.name}
							title={toolName(tool.name)}
							subtitle={toolDescription(tool.name)}
							trailing={
								<Toggle
									aria-label={toolName(tool.name)}
									on={
										draft[tool.name] ??
										config.production.roleSettings?.writer?.toolPermissions?.[
											tool.name
										] ??
										true
									}
									onChange={(v) => edit({ ...draft, [tool.name]: v })}
								/>
							}
						/>
					))}
				</Group>
			)}
		</div>
	)
}
