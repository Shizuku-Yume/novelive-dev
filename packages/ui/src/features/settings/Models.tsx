import type {
	CommandOutput,
	MaskedConfig,
	MaskedModelProvider,
	ModelProvider,
	ModelRef,
	ModelSlot,
	ProviderModel,
	RoleModelBinding,
} from '@novelive/creator/contract'
import { roleModelDefaults } from '@novelive/creator/contract'
import {
	ArrowRight,
	Bot,
	Check,
	CircleAlert,
	Download,
	Eye,
	Feather,
	Image,
	KeyRound,
	Pencil,
	Plug,
	PlugZap,
	Plus,
	Server,
	Trash2,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { humanizeError } from '../../format/errors'
import {
	assignedSlotsForModel,
	formatTokenCount,
	hasWorkingTextModel,
	modelDisplayName,
	toUpdateProvider,
	toUpdateProviders,
} from '../../format/models'
import { scoped } from '../../i18n'
import {
	Banner,
	Button,
	Checkbox,
	CompactSelect,
	ConfirmDialog,
	CREW_ROLE_IDS,
	CREW_ROLE_META,
	EmptyState,
	Field,
	IconButton,
	ListRow,
	Modal,
	NumberInput,
	Pane,
	ReadingColumn,
	ScrollArea,
	SegmentedTabs,
	Select,
	StatusTag,
	TextInput,
	useToast,
} from '../../kit'
import { call } from './api'
import { useSettingsDraft } from './drafts'
import {
	Choice,
	type PreferencesProps,
	Row,
	Save,
	Switch,
	useHeaderSave,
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
function slotRoles(config: MaskedConfig, slot: ModelSlot) {
	if (slot === 'image') return t('画师出图')
	const names = CREW_ROLE_IDS.filter(
		(role) =>
			(config.production.roleModels[role] ?? roleModelDefaults[role]) === slot,
	).map((role) => CREW_ROLE_META[role].label)
	if (
		(config.production.roleModels.painterVariant ??
			roleModelDefaults.painterVariant) === slot
	)
		names.push(t('画师差分'))
	return names.length ? names.join(t('、')) : t('未绑定职务')
}
const slotIcons: Record<ModelSlot, typeof Bot> = {
	fast: PlugZap,
	main: Bot,
	writing: Feather,
	visual: Eye,
	image: Image,
}
interface ModelOption {
	ref: ModelRef
	model: ProviderModel
	group: string
	label: string
}
function same(a: ModelRef | undefined | null, b: ModelRef) {
	return a?.modelId === b.modelId && a.providerId === b.providerId
}
function list(config: MaskedConfig): ModelOption[] {
	return config.providers.flatMap((p) =>
		p.models.map((model) => ({
			ref: { providerId: p.id, modelId: model.id },
			model,
			group: p.name,
			label: p.name + ' · ' + modelDisplayName(model),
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
	const [passed, setPassed] = useState(false)
	const [images, setImages] = useState<CommandOutput<'model.testImage'>>()
	const labels = {
		generate: t('文生图'),
		transparent: t('透明底'),
		edit: t('图片编辑'),
	}
	const { busy, run } = useOperation()
	const trigger = () =>
		void run(async () => {
			setPassed(false)
			if (model.kind === 'image') {
				setImages(undefined)
				setImages(await call('model.testImage', reference))
				return
			}
			await call('model.testText', {
				...reference,
				slot: slot === 'image' ? undefined : slot,
				vision: slot === 'visual',
			})
			setPassed(true)
		})
	return (
		<>
			<Button
				className={slot ? s.slotTest : undefined}
				size="sm"
				variant="ghost"
				icon={Plug}
				loading={busy}
				disabled={disabled}
				onClick={trigger}
			>
				{t('测试')}
			</Button>
			{(images || passed) && (
				<div
					className={slot && passed ? s.slotPassed : s.testResult}
					role="status"
				>
					{passed && (
						<StatusTag size="sm" tone="success">
							{t('通过')}
						</StatusTag>
					)}
					{images &&
						(Object.keys(labels) as (keyof typeof labels)[]).map((k) => {
							const result = images[k]
							return (
								<StatusTag
									key={k}
									size="sm"
									tone={result.ok ? 'success' : 'error'}
								>
									<span className={s.resultText}>
										{labels[k]} ·{' '}
										{result.ok
											? t('通过')
											: result.error.code === 'unsupported'
												? t('不支持')
												: humanizeError(result.error).message}
									</span>
								</StatusTag>
							)
						})}
				</div>
			)}
		</>
	)
}
function SlotRow({
	users,
	slot,
	rows,
	selected,
	choice,
	reason,
	dirty,
	onSelect,
}: {
	users: string
	slot: ModelSlot
	rows: ModelOption[]
	selected: number
	choice?: ModelOption
	reason: (model: ProviderModel) => string
	dirty: boolean
	onSelect: (index: number) => void
}) {
	const Icon = slotIcons[slot]
	const invalidReason = choice ? reason(choice.model) : ''
	return (
		<div className={s.slotRow} data-testid={'slot-' + slot}>
			<div className={s.slotMeta}>
				<span className={s.slotIcon} aria-hidden="true">
					<Icon size={19} strokeWidth={1.8} />
				</span>
				<div className={s.fieldLabelStack}>
					<strong>{slots()[slot]}</strong>
					<span className={s.description}>{users}</span>
					{invalidReason ? (
						<span className={s.problem}>
							<CircleAlert size={14} />
							{invalidReason}
						</span>
					) : (
						choice && <span className={s.description}>{choice.model.name}</span>
					)}
				</div>
			</div>
			<Select
				aria-label={slots()[slot]}
				title={choice?.label}
				options={[
					{ label: t('未指定'), value: '-1' },
					...rows.map(({ model, label, group }, i) => ({
						value: String(i),
						group,
						label: label + (reason(model) ? ' · ' + reason(model) : ''),
						disabled: !!reason(model),
					})),
				]}
				value={String(selected)}
				onChange={(id) => onSelect(Number(id))}
			/>
			{choice && (
				<Test
					model={choice.model}
					reference={choice.ref}
					slot={slot}
					disabled={!!invalidReason || dirty}
				/>
			)}
		</div>
	)
}
function Slots({
	config,
	save,
	onProviders,
}: PreferencesProps & { onProviders: () => void }) {
	const [draft = {}, set] = useSettingsDraft('slots')
	const rows = list(config)
	useHeaderSave({
		dirty: Object.keys(draft).length > 0,
		reset: () => set(undefined),
		save: async () => {
			await save({ assignments: { ...config.assignments, ...draft } })
			set(undefined)
		},
	})
	return (
		<>
			{!rows.length && (
				<Banner
					action={
						<Button size="sm" onClick={onProviders}>
							{t('前往供应商')}
						</Button>
					}
				>
					{t('请先添加供应商和模型。')}
				</Banner>
			)}
			<section aria-label={t('跨供应商分配')} className={s.fields}>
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
								? t('需要文本模型')
								: slot === 'visual' && !model.vision
									? t('需要识图能力')
									: ''
					return (
						<SlotRow
							key={
								slot + ':' + choice?.ref.providerId + ':' + choice?.ref.modelId
							}
							users={slotRoles(config, slot)}
							slot={slot}
							rows={rows}
							selected={selected}
							choice={choice}
							reason={reason}
							dirty={slot in draft}
							onSelect={(index) =>
								set({ ...draft, [slot]: rows[index]?.ref ?? null })
							}
						/>
					)
				})}
			</section>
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
	const [stored, store] = useSettingsDraft('connection', undefined, provider.id)
	const [adding, change] = useState<Partial<ModelProvider>>()
	const draft = close ? adding : stored
	const set = close ? change : store
	const v = { ...provider, ...draft }
	const edit = (patch: Partial<ModelProvider>) => set({ ...draft, ...patch })
	const { busy, run } = useOperation()
	const [tested, mark] = useState(false)
	const dirty = ['name', 'baseUrl', 'apiKey', 'format'].some(
		(k) => v[k as keyof ModelProvider] !== provider[k as keyof ModelProvider],
	)
	const validUrl =
		URL.canParse(v.baseUrl) &&
		['http:', 'https:'].includes(new URL(v.baseUrl).protocol)
	return (
		<div className={s.connectionForm}>
			<div className={s.connectionFields}>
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
					placeholder="https://…/v1"
					aria-invalid={!!v.baseUrl && !validUrl}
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
			{v.baseUrl && !validUrl && (
				<span className={s.problem} role="alert">
					{t('请输入 HTTP 或 HTTPS 接口地址。')}
				</span>
			)}
			<div className={s.connectionActions}>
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
					dirty={dirty}
					valid={!!v.name.trim() && validUrl}
					reset={() => set(undefined)}
					save={async () => {
						await save({ ...v, name: v.name.trim(), baseUrl: v.baseUrl.trim() })
						set(undefined)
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
	const input = useRef<HTMLInputElement>(null)
	useEffect(() => {
		const find = (event: KeyboardEvent) => {
			if (
				!(event.ctrlKey || event.metaKey) ||
				!['k', 'f'].includes(event.key.toLowerCase())
			)
				return
			event.preventDefault()
			event.stopPropagation()
			input.current?.focus()
		}
		input.current?.focus()
		window.addEventListener('keydown', find, true)
		return () => window.removeEventListener('keydown', find, true)
	}, [])
	const [ids, choose] = useState<string[]>([])
	const [kinds, setKinds] = useState<Record<string, 'text' | 'image'>>({})
	const { busy, run } = useOperation()
	const filtered = available.filter((m) =>
		(m.id + ' ' + (m.label ?? '')).toLowerCase().includes(query.toLowerCase()),
	)
	return (
		<Modal
			open
			size="wide"
			title={t('从接口获取')}
			onClose={close}
			closeDisabled={busy}
			footer={
				<div className={s.fetchFooter}>
					<span className={s.muted}>
						{provider.name} ·{' '}
						{t('已选 {{count}} 个模型', { count: ids.length })}
					</span>
					<div className={s.inline}>
						<Button variant="ghost" disabled={busy} onClick={close}>
							{t('取消')}
						</Button>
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
											kind: kinds[id] ?? ('text' as const),
										}))
									await save(next)
									close()
								})
							}
						>
							{t('添加所选')}
						</Button>
					</div>
				</div>
			}
		>
			<div className={s.group}>
				<TextInput
					ref={input}
					type="search"
					aria-label={t('搜索模型')}
					placeholder={t('搜索模型 ID 或显示名称')}
					value={query}
					onChange={search}
				/>
				<ScrollArea className={s.fetchList}>
					{filtered.map((m) => {
						const exists = provider.models.some(
							(p) => p.name === m.id || p.id === m.id,
						)
						return (
							<div key={m.id} className={s.fetchRow}>
								<Checkbox
									className={s.fetchChoice}
									label={
										<span className={s.fieldLabelStack}>
											{m.id}
											{m.label && m.label !== m.id && (
												<span className={s.muted}>{m.label}</span>
											)}
										</span>
									}
									checked={ids.includes(m.id) || exists}
									disabled={exists}
									onChange={(enabled) =>
										choose(
											enabled
												? [...ids, m.id]
												: ids.filter((id) => id !== m.id),
										)
									}
								/>
								{exists ? (
									<span className={s.muted}>{t('已添加')}</span>
								) : (
									<SegmentedTabs
										ariaLabel={m.label || m.id}
										value={kinds[m.id] ?? 'text'}
										items={[
											{ value: 'text', label: t('文本') },
											{ value: 'image', label: t('图片') },
										]}
										onChange={(kind) =>
											setKinds((prev) => ({ ...prev, [m.id]: kind }))
										}
									/>
								)}
							</div>
						)
					})}
					{!filtered.length && (
						<Banner>{t('没有可选模型，请更换关键词或手动添加。')}</Banner>
					)}
				</ScrollArea>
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
			size="wide"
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
						options={{ text: t('文本'), image: t('图片') }}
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
	onAssign,
	p,
	save,
	remove,
}: {
	config: MaskedConfig
	onAssign: () => void
	p: MaskedModelProvider
	save: PreferencesProps['save']
	remove: () => void
}) {
	const [fetched, show] = useState<ModelList>()
	const [edit, select] = useState<ProviderModel | 'add'>()
	const [deleting, ask] = useState<ProviderModel>()
	const { run, busy } = useOperation()
	const toast = useToast()
	const provider = toUpdateProvider(p)
	async function update(next: ModelProvider) {
		await save({
			providers: toUpdateProviders(config.providers, {
				id: p.id,
				provider: next,
			}),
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
			<section className={s.fields}>
				<header className={s.providerHeading}>
					<h3 className={s.heading}>{t('连接设置')}</h3>
					<IconButton icon={Trash2} label={t('删除供应商')} onClick={remove} />
				</header>
				<Connection provider={provider} save={update} />
			</section>
			<section className={s.fields}>
				<header className={s.providerHeading}>
					<h3 className={s.heading}>
						{t('模型列表')} <span className={s.muted}>{p.models.length}</span>
					</h3>
					<div className={s.listActions}>
						{p.models.some((m) => m.kind === 'text') && (
							<Button
								size="sm"
								variant="ghost"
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
						)}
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
				</header>
				{!p.models.length && (
					<div className={s.modelEmpty}>
						<strong>{t('还没有模型')}</strong>
						<p className={s.description}>
							{t('从接口选择模型，或填写接口模型名。')}
						</p>
					</div>
				)}
				{p.models.map((m) => {
					const qualityLabel = {
						low: t('低'),
						medium: t('中'),
						high: t('高'),
					}[m.quality ?? 'high']
					const assigned = assignedSlotsForModel(config, p.id, m.id)
					return (
						<div className={s.modelEntry} key={m.id}>
							<div className={s.modelMeta}>
								<div className={s.inline}>
									<strong className={s.settingName}>
										{modelDisplayName(m)}
									</strong>
									<StatusTag>
										{m.kind === 'text' ? t('文本') : t('图片')}
									</StatusTag>
									{m.vision && (
										<StatusTag>
											<Eye size={12} aria-hidden="true" />
											{t('识图')}
										</StatusTag>
									)}
									{assigned.map((slot) => (
										<StatusTag key={slot}>{slots()[slot]}</StatusTag>
									))}
								</div>
								<div className={s.modelSpecs}>
									{m.label && m.label !== m.name && <span>{m.name}</span>}
									{m.kind === 'text' ? (
										<>
											{m.contextWindow == null ? (
												<span className={s.problem}>
													{t('上下文未知 · 请在编辑中填写')}
												</span>
											) : (
												<span>
													{t('上下文')} {formatTokenCount(m.contextWindow)}
												</span>
											)}
											{m.maxOutputTokens != null && (
												<span>
													{t('最大输出')} {formatTokenCount(m.maxOutputTokens)}
												</span>
											)}
										</>
									) : (
										<span>
											{t('质量')} {qualityLabel} · {t('长边上限')}{' '}
											{m.nativeMaxEdge ?? 1536}
										</span>
									)}
								</div>
							</div>
							<Test
								key={m.name + ':' + m.kind}
								model={m}
								reference={{ providerId: p.id, modelId: m.id }}
							/>
							<IconButton
								icon={Pencil}
								label={t('编辑模型')}
								onClick={() => select(m)}
							/>
							<IconButton
								icon={Trash2}
								label={t('删除模型')}
								onClick={() => ask(m)}
							/>
						</div>
					)
				})}
			</section>
			{p.models.some((m) => m.kind === 'text') &&
				!hasWorkingTextModel(config) && (
					<Banner
						action={
							<Button size="sm" onClick={onAssign} icon={ArrowRight}>
								{t('前往角色模型')}
							</Button>
						}
					>
						{t('下一步：为制作组分配模型并保存。')}
					</Banner>
				)}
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
				message={deleting && modelDisplayName(deleting)}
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
export function Models({
	config,
	save,
	tab,
	adding,
	onAddingChange,
	onTabChange,
}: PreferencesProps & {
	tab: 'providers' | 'slots'
	adding: boolean
	onAddingChange: (open: boolean) => void
	onTabChange: (tab: 'slots' | 'providers') => void
}) {
	const [selected, select] = useState<string>()
	const [remove, ask] = useState(false)
	const { run, busy } = useOperation()
	const active =
		config.providers.find((p) => p.id === selected) ?? config.providers[0]
	const draftProvider: ModelProvider = {
		id: crypto.randomUUID(),
		name: '',
		format: 'openai-completions',
		compat: 'auto',
		baseUrl: '',
		apiKey: '',
		models: [],
	}
	return (
		<>
			{tab === 'slots' ? (
				<Pane key="models-slots" padding="default" testId="settings-content">
					<ReadingColumn width={760} className={s.stack}>
						<Slots
							config={config}
							save={save}
							onProviders={() => onTabChange('providers')}
						/>
					</ReadingColumn>
				</Pane>
			) : active ? (
				<Pane padding="none" scroll={false}>
					<div className={s.providers}>
						<ScrollArea testId="provider-list">
							<nav aria-label={t('供应商')}>
								{config.providers.map((p) => {
									const hasUrlIssue =
										!URL.canParse(p.baseUrl) ||
										!['http:', 'https:'].includes(new URL(p.baseUrl).protocol)
									return (
										<ListRow
											key={p.id}
											className={s.providerItem}
											title={
												<span className={s.providerName}>
													<strong className={s.providerTitle} title={p.name}>
														{p.name}
													</strong>
													{(p.apiKeyLength === 0 || hasUrlIssue) && (
														<span
															className={s.warnIcon}
															title={t('需要检查密钥或地址')}
														>
															<KeyRound
																size={14}
																aria-label={t('需要检查密钥或地址')}
															/>
														</span>
													)}
													<span className={s.description}>
														{p.models.length}
													</span>
												</span>
											}
											subtitle={wireFormats[p.format]}
											selected={active.id === p.id}
											onClick={() => select(p.id)}
										/>
									)
								})}
							</nav>
						</ScrollArea>
						<ScrollArea key={active.id} testId="settings-content">
							<ProviderDetails
								config={config}
								p={active}
								save={save}
								remove={() => ask(true)}
								onAssign={() => onTabChange('slots')}
							/>
						</ScrollArea>
					</div>
				</Pane>
			) : (
				<Pane key="models-empty" padding="default" testId="settings-content">
					<div className={s.emptyProviders}>
						<EmptyState
							icon={Server}
							title={t('接入第一个供应商')}
							text={t('先填写接口与密钥，再从多个供应商中为制作组分配模型。')}
							actions={
								<Button
									variant="primary"
									icon={Plus}
									onClick={() => onAddingChange(true)}
								>
									{t('添加供应商')}
								</Button>
							}
						/>
					</div>
				</Pane>
			)}
			{adding && (
				<Modal
					open
					title={t('添加供应商')}
					size="wide"
					onClose={() => onAddingChange(false)}
				>
					<Connection
						provider={draftProvider}
						close={() => onAddingChange(false)}
						save={async (p) => {
							await save({
								providers: [...toUpdateProviders(config.providers), p],
							})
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
						if (!active) return
						await save({
							providers: toUpdateProviders(config.providers).filter(
								(p) => p.id !== active.id,
							),
						})
						ask(false)
					})
				}
			/>
		</>
	)
}
