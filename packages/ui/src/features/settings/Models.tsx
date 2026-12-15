import type {
	CommandOutput,
	MaskedConfig,
	MaskedModelProvider,
	ModelAssignments,
	ModelProvider,
	ModelRef,
	ModelSlot,
	ProviderModel,
	RoleModelBinding,
} from '@novelive/creator/contract'
import {
	Check,
	Download,
	Pencil,
	Plug,
	Plus,
	Server,
	Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { humanizeError } from '../../format/errors'
import { scoped } from '../../i18n'
import {
	Banner,
	Button,
	Checkbox,
	CompactSelect,
	ConfirmDialog,
	EmptyState,
	ExpandableSearch,
	Field,
	IconButton,
	KvRow,
	ListRow,
	Modal,
	NumberInput,
	ScrollArea,
	Select,
	StatusTag,
	TextInput,
	useToast,
} from '../../kit'
import { call } from './api'
import {
	Choice,
	Group,
	type PreferencesProps,
	Row,
	Save,
	Switch,
	useOperation,
} from './Preferences'
import s from './Preferences.module.css'

const t = scoped('settings')
const wireFormats = {
	'openai-completions': 'OpenAI Chat Completions',
	'openai-responses': 'OpenAI Responses',
	'anthropic-messages': 'Anthropic Messages',
}
const slots = () => ({
	fast: t('快速模型'),
	main: t('主模型'),
	writing: t('写作模型'),
	visual: t('视觉模型'),
	image: t('图片模型'),
})
function providersOf(config: MaskedConfig): ModelProvider[] {
	return config.providers.map(({ apiKeyMasked, apiKeyLength: _, ...p }) => ({
		...p,
		apiKey: apiKeyMasked,
	}))
}
function modelName(m: ProviderModel) {
	return m.label || m.name
}
function same(a: ModelRef | undefined | null, b: ModelRef) {
	return a?.modelId === b.modelId && a.providerId === b.providerId
}
function list(config: MaskedConfig) {
	return config.providers.flatMap((p) =>
		p.models.map((model) => ({
			ref: { providerId: p.id, modelId: model.id },
			model,
			group: p.name,
			label: p.name + ' · ' + modelName(model),
		})),
	)
}
export function bindingLabel(
	config: MaskedConfig,
	value: RoleModelBinding | null | undefined,
) {
	if (!value) return t('沿用常规模型')
	if (typeof value === 'string') return slots()[value]
	return (
		list(config).find((item) => same(value, item.ref))?.label ?? t('模型已移除')
	)
}
export function Binding({
	config,
	label,
	value,
	change,
	empty,
}: {
	config: MaskedConfig
	label: string
	value?: RoleModelBinding | null
	empty?: string
	change: (value: RoleModelBinding | null) => void
}) {
	const candidates = list(config).filter((i) => i.model.kind === 'text')
	const options: {
		binding: RoleModelBinding | null
		label: string
		group?: string
	}[] = [
		...(empty ? [{ binding: null, label: empty }] : []),
		...(['fast', 'main', 'writing', 'visual'] as const).map((slot) => ({
			binding: slot,
			label: slots()[slot],
			group: t('模型槽位'),
		})),
		...candidates.map(({ ref, label, group }) => ({
			binding: ref,
			label,
			group,
		})),
	]
	const index = options.findIndex((i) =>
		value && typeof value === 'object'
			? typeof i.binding === 'object' && i.binding && same(value, i.binding)
			: i.binding === (value ?? null),
	)
	return (
		<Select
			aria-label={label}
			value={String(index)}
			options={options.map(({ label, group }, i) => ({
				label,
				value: String(i),
				group,
			}))}
			onChange={(id) => change(options[Number(id)].binding)}
		/>
	)
}
function Test({
	model,
	reference,
	slot,
	disabled,
}: {
	model: ProviderModel
	reference: ModelRef
	slot?: ModelSlot
	disabled?: boolean
}) {
	const [message, set] = useState<string>()
	const [images, setImages] = useState<CommandOutput<'model.testImage'>>()
	const labels = {
		generate: t('文生图'),
		transparent: t('透明底'),
		edit: t('图片编辑'),
	}
	const { busy, run } = useOperation()
	return (
		<div className={s.inline}>
			<Button
				size="sm"
				variant="ghost"
				icon={Plug}
				loading={busy}
				disabled={disabled}
				onClick={() =>
					void run(async () => {
						set(undefined)
						if (model.kind === 'image') {
							setImages(undefined)
							setImages(await call('model.testImage', reference))
							return
						} else
							await call('model.testText', {
								...reference,
								slot: slot === 'image' ? undefined : slot,
								vision: slot === 'visual',
							})
						set(t('通过'))
					})
				}
			>
				{t('测试')}
			</Button>
			{images &&
				(Object.keys(labels) as (keyof typeof labels)[]).map((k) => {
					const result = images[k]
					return (
						<StatusTag key={k} size="sm" tone={result.ok ? 'success' : 'error'}>
							{labels[k]} ·{' '}
							{result.ok
								? t('通过')
								: result.error.code === 'unsupported'
									? t('不支持')
									: humanizeError(result.error).message}
						</StatusTag>
					)
				})}
			{message && (
				<StatusTag tone={message === t('通过') ? 'success' : 'error'}>
					{message}
				</StatusTag>
			)}
		</div>
	)
}
function Slots({ config, save }: PreferencesProps) {
	const [draft, set] = useState<ModelAssignments>({})
	const rows = list(config)
	return (
		<>
			<Group title={t('跨供应商分配')}>
				{(Object.keys(slots()) as ModelSlot[]).map((slot) => {
					const value = slot in draft ? draft[slot] : config.assignments[slot]
					const selected = rows.findIndex((item) => same(value, item.ref))
					const choice = rows[selected]
					const reason = (model: ProviderModel) =>
						slot === 'image'
							? model.kind !== 'image'
								? t('需要图片模型')
								: ''
							: model.kind !== 'text'
								? t('需要文字模型')
								: slot === 'visual' && !model.vision
									? t('需要识图能力')
									: ''
					return (
						<KvRow key={slot} label={slots()[slot]} labelWidth="wide">
							<div className={s.inline} data-testid={'slot-' + slot}>
								<Select
									className={s.assigned}
									aria-label={slots()[slot]}
									options={[
										{ label: t('未指定'), value: '-1' },
										...rows.map(({ model, label, group }, i) => ({
											value: String(i),
											group,
											label:
												label + (reason(model) ? ' · ' + reason(model) : ''),
											disabled: !!reason(model),
										})),
									]}
									value={String(selected)}
									onChange={(id) =>
										set({ ...draft, [slot]: rows[Number(id)]?.ref ?? null })
									}
								/>
								{choice && (
									<Test
										key={selected}
										model={choice.model}
										reference={choice.ref}
										slot={slot}
										disabled={!!reason(choice.model) || slot in draft}
									/>
								)}
								{choice && reason(choice.model) && (
									<StatusTag tone="warning">{reason(choice.model)}</StatusTag>
								)}
							</div>
						</KvRow>
					)
				})}
			</Group>
			<Save
				disabled={!Object.keys(draft).length}
				reset={() => set({})}
				save={async () => {
					await save({ assignments: { ...config.assignments, ...draft } })
					set({})
				}}
			/>
		</>
	)
}
function Connection({
	provider,
	save,
	close,
}: {
	provider: ModelProvider
	save: (next: ModelProvider) => Promise<void>
	close?: () => void
}) {
	const [draft, set] = useState<Partial<ModelProvider>>({})
	const v = { ...provider, ...draft }
	const edit = (patch: Partial<ModelProvider>) => set({ ...draft, ...patch })
	const { busy, run } = useOperation()
	const [tested, mark] = useState(false)
	const dirty =
		v !== provider &&
		['name', 'baseUrl', 'apiKey', 'format'].some(
			(k) => v[k as keyof ModelProvider] !== provider[k as keyof ModelProvider],
		)
	const valid =
		v.name.trim() &&
		URL.canParse(v.baseUrl) &&
		['http:', 'https:'].includes(new URL(v.baseUrl).protocol)
	return (
		<div className={s.group}>
			<div className={s.pair}>
				<Field label={t('供应商名称')}>
					<TextInput value={v.name} onChange={(name) => edit({ name })} />
				</Field>
				<Field label={t('接入点格式')}>
					<Select
						value={v.format}
						options={(
							Object.keys(wireFormats) as ModelProvider['format'][]
						).map((value) => ({ value, label: wireFormats[value] }))}
						onChange={(format) => edit({ format, compat: 'auto' })}
					/>
				</Field>
			</div>
			<Field label={t('接口地址')}>
				<TextInput
					type="url"
					value={v.baseUrl}
					onChange={(baseUrl) => edit({ baseUrl })}
				/>
			</Field>
			<Field label={t('API 密钥')}>
				<TextInput
					type="password"
					autoComplete="new-password"
					value={v.apiKey}
					onFocus={(e) => e.currentTarget.select()}
					onChange={(apiKey) => edit({ apiKey })}
				/>
			</Field>
			<div className={s.between}>
				{!close && (
					<Button
						variant="ghost"
						icon={tested && !dirty ? Check : Plug}
						size="sm"
						loading={busy}
						disabled={dirty}
						onClick={() =>
							void run(async () => {
								mark(false)
								await call('model.fetchProviderModels', {
									providerId: provider.id,
								})
								mark(true)
							})
						}
					>
						{tested && !dirty ? t('连接正常') : t('测试连接')}
					</Button>
				)}
				<Save
					disabled={!valid || !dirty}
					reset={() => set({})}
					save={async () => {
						await save({ ...v, name: v.name.trim(), baseUrl: v.baseUrl.trim() })
						set({})
						mark(false)
						close?.()
					}}
				/>
			</div>
		</div>
	)
}
type ModelList = CommandOutput<'model.fetchProviderModels'>['models']
function Fetch({
	provider,
	available,
	close,
	save,
}: {
	provider: MaskedModelProvider
	available: ModelList
	close: () => void
	save: (models: ProviderModel[]) => Promise<void>
}) {
	const [query, search] = useState('')
	const [ids, choose] = useState<string[]>([])
	const { busy, run } = useOperation()
	const filtered = available.filter((m) =>
		(m.id + ' ' + (m.label ?? '')).toLowerCase().includes(query.toLowerCase()),
	)
	return (
		<Modal
			open
			size="picker"
			title={t('从接口获取')}
			onClose={close}
			closeDisabled={busy}
			footer={
				<Button
					variant="primary"
					loading={busy}
					disabled={!ids.length}
					onClick={() =>
						void run(async () => {
							const next = available
								.filter((m) => ids.includes(m.id))
								.map(({ id, label }) => ({
									id,
									name: id,
									label,
									kind: 'text' as const,
								}))
							await save(next)
							close()
						})
					}
				>
					{t('添加所选')} · {ids.length}
				</Button>
			}
		>
			<div className={s.pair}>
				<div className={s.group}>
					<div className={s.between}>
						<strong>{provider.name}</strong>
						<ExpandableSearch
							shortcut={false}
							ariaLabel={t('搜索模型')}
							value={query}
							onChange={search}
						/>
					</div>
					<ScrollArea className={s.searchList}>
						<div className={s.stack}>
							{filtered.map((m) => (
								<Checkbox
									key={m.id}
									label={m.label || m.id}
									checked={
										ids.includes(m.id) ||
										provider.models.some((p) => p.id === m.id)
									}
									disabled={provider.models.some((p) => p.id === m.id)}
									onChange={(enabled) =>
										choose(
											enabled
												? [...ids, m.id]
												: ids.filter((id) => id !== m.id),
										)
									}
								/>
							))}
							{!filtered.length && (
								<Banner>{t('没有可选模型，请更换关键词或手动添加。')}</Banner>
							)}
						</div>
					</ScrollArea>
				</div>
				<div className={s.group}>
					<strong>{t('已选模型')}</strong>
					{ids.map((id) => (
						<ListRow key={id} title={id} />
					))}
					<span className={s.muted}>
						{t('按文字模型导入。图片模型请在添加后切换类型。')}
					</span>
				</div>
			</div>
		</Modal>
	)
}
function ModelEditor({
	model,
	save,
	close,
}: {
	model?: ProviderModel
	save: (m: ProviderModel) => Promise<void>
	close: () => void
}) {
	const [v, set] = useState<ProviderModel>(
		model ?? { name: '', id: crypto.randomUUID(), kind: 'text' },
	)
	const { run, busy } = useOperation()
	const edit = (patch: Partial<ProviderModel>) => set({ ...v, ...patch })
	return (
		<Modal
			open
			title={model ? t('编辑模型') : t('手动添加模型')}
			onClose={close}
			closeDisabled={busy}
			footer={
				<Button
					variant="primary"
					loading={busy}
					disabled={!v.name.trim()}
					onClick={() =>
						void run(async () => {
							await save({ ...v, name: v.name.trim() })
							close()
						})
					}
				>
					{t('确定')}
				</Button>
			}
		>
			<div className={s.stack}>
				<div className={s.pair}>
					<Field label={t('接口模型名')}>
						<TextInput value={v.name} onChange={(name) => edit({ name })} />
					</Field>
					<Field label={t('显示名称')}>
						<TextInput
							value={v.label ?? ''}
							onChange={(label) => edit({ label })}
						/>
					</Field>
				</div>
				<Row label={t('模型类型')}>
					<Choice
						label={t('模型类型')}
						value={v.kind}
						options={{ text: t('文字'), image: t('图片') }}
						onChange={(kind) =>
							set({ id: v.id, name: v.name, label: v.label, kind })
						}
					/>
				</Row>
				{v.kind === 'text' ? (
					<>
						<Switch
							label={t('识图')}
							on={!!v.vision}
							onChange={(vision) => edit({ vision })}
						/>
						<div className={s.pair}>
							<Field label={t('上下文长度')}>
								<NumberInput
									value={v.contextWindow ?? undefined}
									min={4096}
									onChange={(n) => edit({ contextWindow: n ?? null })}
								/>
							</Field>
							<Field label={t('最大输出')}>
								<NumberInput
									value={v.maxOutputTokens ?? undefined}
									min={1}
									onChange={(n) => edit({ maxOutputTokens: n ?? null })}
								/>
							</Field>
						</div>
					</>
				) : (
					<>
						<Row label={t('图片质量')}>
							<Choice
								label={t('图片质量')}
								value={v.quality ?? 'high'}
								options={{ low: t('低'), medium: t('中'), high: t('高') }}
								onChange={(quality) => edit({ quality })}
							/>
						</Row>
						<Row label={t('最长边')}>
							<CompactSelect
								value={String(v.nativeMaxEdge ?? 1536)}
								options={[1536, 2048, 2560, 2816, 3840].map((n) => ({
									value: String(n),
									label: String(n),
								}))}
								onChange={(n) =>
									edit({
										nativeMaxEdge: Number(n) as ProviderModel['nativeMaxEdge'],
									})
								}
							/>
						</Row>
					</>
				)}
			</div>
		</Modal>
	)
}
function ProviderDetails({
	config,
	p,
	save,
	remove,
}: {
	config: MaskedConfig
	p: MaskedModelProvider
	save: PreferencesProps['save']
	remove: () => void
}) {
	const [fetched, show] = useState<ModelList>()
	const [edit, select] = useState<ProviderModel | 'add'>()
	const [deleting, ask] = useState<ProviderModel>()
	const { run, busy } = useOperation()
	const toast = useToast()
	const { apiKeyMasked, apiKeyLength: _, ...base } = p
	const provider = { ...base, apiKey: apiKeyMasked }
	async function update(next: ModelProvider) {
		await save({
			providers: providersOf(config).map((entry) =>
				entry.id === p.id ? next : entry,
			),
		})
	}
	async function enrich(models: ProviderModel[]) {
		const text = models.filter((m) => m.kind === 'text')
		if (!text.length) return models
		const { results, failedSources } = await call('model.enrichModels', {
			providerId: p.id,
			models: text.map(({ id, name }) => ({ id, name })),
		})
		if (failedSources?.length) toast(t('部分信息源连接失败，请核对模型能力。'))
		else if (!results.some((item) => item.matched))
			toast(t('没有匹配的能力信息，请手动填写。'))
		return models.map((model) => {
			const hit = results.find((r) => r.id === model.id && r.matched)
			return hit
				? {
						...model,
						contextWindow: hit.contextWindow ?? model.contextWindow,
						maxOutputTokens: hit.maxOutputTokens ?? model.maxOutputTokens,
						vision: hit.vision ?? model.vision,
					}
				: model
		})
	}
	async function add(models: ProviderModel[]) {
		const additions = await Promise.all(
			models.map(async (model) => {
				if (model.kind === 'image') return model
				const hint = await call('model.suggestCatalogCapabilities', {
					model: model.name,
					format: p.format,
					compat: p.compat,
				})
				return hint
					? {
							...model,
							contextWindow: model.contextWindow ?? hint.contextWindow,
							vision: model.vision ?? hint.vision ?? undefined,
						}
					: model
			}),
		)
		await update({ ...provider, models: [...provider.models, ...additions] })
	}
	return (
		<div className={s.stack}>
			<Group
				title={
					<div className={s.between}>
						{t('连接设置')}
						<IconButton
							icon={Trash2}
							label={t('删除供应商')}
							onClick={remove}
						/>
					</div>
				}
			>
				<Connection provider={provider} save={update} />
			</Group>
			<Group
				title={
					<div className={s.between}>
						{t('模型列表')} · {p.models.length}
						<div className={s.inline}>
							<Button
								size="sm"
								variant="ghost"
								disabled={!p.models.length}
								loading={busy}
								onClick={() =>
									void run(async () =>
										update({
											...provider,
											models: await enrich(provider.models),
										}),
									)
								}
							>
								{t('补全信息')}
							</Button>
							<Button
								size="sm"
								icon={Download}
								disabled={busy}
								onClick={() =>
									void run(async () =>
										show(
											(
												await call('model.fetchProviderModels', {
													providerId: p.id,
												})
											).models,
										),
									)
								}
							>
								{t('从接口获取')}
							</Button>
							<Button size="sm" icon={Plus} onClick={() => select('add')}>
								{t('手动添加模型')}
							</Button>
						</div>
					</div>
				}
			>
				{!p.models.length && (
					<ListRow
						title={t('还没有模型')}
						subtitle={t('从接口选择模型，或填写接口模型名。')}
					/>
				)}
				{p.models.map((m) => (
					<ListRow
						key={m.id}
						title={
							<div className={s.inline}>
								{modelName(m)}
								<StatusTag size="sm">
									{m.kind === 'text' ? t('文字') : t('图片')}
								</StatusTag>
								{m.vision && <StatusTag size="sm">{t('识图')}</StatusTag>}
								{(Object.keys(slots()) as ModelSlot[])
									.filter((slot) =>
										same(config.assignments[slot], {
											providerId: p.id,
											modelId: m.id,
										}),
									)
									.map((slot) => (
										<StatusTag key={slot} size="sm" tone="active">
											{slots()[slot]}
										</StatusTag>
									))}
							</div>
						}
						subtitle={
							m.kind === 'text'
								? [
										m.label && m.name,
										t('上下文长度') + ' ' + (m.contextWindow ?? t('未知')),
										t('最大输出') + ' ' + (m.maxOutputTokens ?? t('未知')),
									]
										.filter(Boolean)
										.join(' · ')
								: t('最长边') + ' ' + (m.nativeMaxEdge ?? 1536)
						}
						trailing={
							<div className={s.inline}>
								<Test
									model={m}
									reference={{ providerId: p.id, modelId: m.id }}
								/>
								<IconButton
									size="sm"
									icon={Pencil}
									label={t('编辑模型')}
									onClick={() => select(m)}
								/>
								<IconButton
									size="sm"
									icon={Trash2}
									label={t('删除模型')}
									onClick={() => ask(m)}
								/>
							</div>
						}
					/>
				))}
			</Group>
			{fetched && (
				<Fetch
					provider={p}
					available={fetched}
					save={add}
					close={() => show(undefined)}
				/>
			)}
			{edit && (
				<ModelEditor
					model={edit === 'add' ? undefined : edit}
					close={() => select(undefined)}
					save={async (m) => {
						if (edit === 'add') await add([m])
						else
							await update({
								...provider,
								models: provider.models.map((old) =>
									old.id === m.id ? m : old,
								),
							})
					}}
				/>
			)}
			<ConfirmDialog
				danger
				open={!!deleting}
				title={t('删除模型')}
				message={deleting && modelName(deleting)}
				busy={busy}
				onCancel={() => ask(undefined)}
				onConfirm={() =>
					void run(async () => {
						await update({
							...provider,
							models: provider.models.filter((m) => m.id !== deleting?.id),
						})
						ask(undefined)
					})
				}
			/>
		</div>
	)
}
export function Models(props: PreferencesProps) {
	const { config, save } = props
	const [tab, setTab] = useState<'providers' | 'slots'>('providers')
	const [selected, select] = useState<string>()
	const [newProvider, set] = useState<ModelProvider>()
	const [remove, ask] = useState(false)
	const { run, busy } = useOperation()
	const active =
		config.providers.find((p) => p.id === selected) ?? config.providers[0]
	const add = (
		<Button
			icon={Plus}
			onClick={() =>
				set({
					id: crypto.randomUUID(),
					name: '',
					format: 'openai-completions',
					compat: 'auto',
					baseUrl: '',
					apiKey: '',
					models: [],
				})
			}
		>
			{t('添加供应商')}
		</Button>
	)
	return (
		<>
			<div className={s.between}>
				<Choice
					label={t('模型与供应商')}
					value={tab}
					onChange={setTab}
					options={{ providers: t('供应商'), slots: t('角色模型') }}
				/>
				{tab === 'providers' && active && add}
			</div>
			{tab === 'slots' ? (
				<Slots {...props} />
			) : active ? (
				<div className={s.providers}>
					<div>
						{config.providers.map((p) => (
							<ListRow
								key={p.id}
								title={p.name}
								subtitle={wireFormats[p.format]}
								trailing={p.models.length}
								selected={active.id === p.id}
								onClick={() => select(p.id)}
							/>
						))}
					</div>
					<ProviderDetails
						key={active.id}
						config={config}
						p={active}
						save={save}
						remove={() => ask(true)}
					/>
				</div>
			) : (
				<EmptyState
					icon={Server}
					title={t('接入第一个供应商')}
					text={t('先填写接口与密钥，再从多个供应商中为制作组分配模型。')}
					actions={add}
				/>
			)}
			{newProvider && (
				<Modal open title={t('添加供应商')} onClose={() => set(undefined)}>
					<Connection
						provider={newProvider}
						close={() => set(undefined)}
						save={async (p) => {
							await save({ providers: [...providersOf(config), p] })
							select(p.id)
						}}
					/>
				</Modal>
			)}
			<ConfirmDialog
				danger
				open={remove}
				title={t('删除供应商')}
				message={active?.name}
				busy={busy}
				onCancel={() => ask(false)}
				onConfirm={() =>
					void run(async () => {
						await save({
							providers: providersOf(config).filter((p) => p.id !== active.id),
						})
						ask(false)
					})
				}
			/>
		</>
	)
}
