import {
	type CommandOutput,
	commandError,
	type MaskedConfig,
	type RoleRuleDto,
	type RuleRoleDto,
	ruleRoles,
	type WorkSettingsV2Patch,
	type WorkStyleReference,
} from '@novelive/creator/contract'
import { Plus, Sparkles, Trash2 } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { localeNames } from '../../i18n'
import {
	Banner,
	Button,
	Checkbox,
	ColorInput,
	ConfirmDialog,
	CREW_ROLE_META,
	Field,
	FollowGlobalField,
	IconButton,
	KvRow,
	ListRow,
	SegmentedTabs,
	Select,
	Spinner,
	StatusTag,
	Textarea,
	TextInput,
	Toggle,
	useToast,
} from '../../kit'
import type { LibrarySelection } from '../library'
import { call } from './api'
import { presetName, writerPresetOptions } from './labels'
import {
	Choice,
	Group,
	type PreferencesProps,
	useHeaderSave,
	useOperation,
} from './Preferences'
import s from './Preferences.module.css'
import { Presets } from './Workflow'

type Values = NonNullable<MaskedConfig['creationDefaults']>
type Work = CommandOutput<'workSettings.get'>
function defaults(config: MaskedConfig): Required<Values> {
	return {
		adaptation: 'balanced',
		stagingDensity: 'standard',
		language: 'zh-CN',
		requirements: '',
		outputResolution: '2K',
		fidelityReview: true,
		styleReview: false,
		batchingMode: 'chapter_by_chapter',
		workflowPreset: 'default',
		customMarks: {},
		...config.creationDefaults,
	}
}
function Fields({
	config,
	work,
	draft,
	set,
}: {
	config: MaskedConfig
	work?: Work
	draft: WorkSettingsV2Patch
	set: (patch: WorkSettingsV2Patch) => void
}) {
	const { t } = useTranslation('settings')
	const [catalog, load] = useState<CommandOutput<'workflow.presets.list'>>()
	useEffect(() => {
		void call('workflow.presets.list', {}).then(load)
	}, [])
	const global = defaults(config)
	const adaptation = {
		faithful: t('忠实'),
		balanced: t('均衡'),
		condensed: t('精简'),
	}
	const density = {
		loose: t('疏朗'),
		standard: t('标准'),
		aggressive: t('密集'),
	}
	const mode = {
		chapter_by_chapter: t('逐章制作'),
		write_volume_then_paint: t('全卷写完再画'),
	}
	function render<K extends keyof Values>(
		key: K,
		label: string,
		format: (v: Required<Values>[K]) => string,
		control: (
			value: Required<Values>[K],
			change: (value: Required<Values>[K]) => void,
		) => ReactNode,
	) {
		const base = global[key]
		const follows = draft.followGlobal?.includes(key)
		const value = (
			follows ? base : (draft[key] ?? work?.overrides[key] ?? base)
		) as Required<Values>[K]
		const input = control(value, (next) => set({ ...draft, [key]: next }))
		if (!work)
			return (
				<KvRow
					label={label}
					labelWidth="wide"
					align={key === 'requirements' ? 'start' : 'center'}
				>
					<div className={s.end}>{input}</div>
				</KvRow>
			)
		return (
			<FollowGlobalField
				key={key}
				testId={'work-' + key}
				label={label}
				globalValue={format(base)}
				isCustom={
					!follows &&
					(draft[key] !== undefined || work.overrides[key] !== undefined)
				}
				onModeChange={(own) => {
					const next = { ...draft }
					delete next[key]
					const remaining = draft.followGlobal?.filter((k) => k !== key) ?? []
					set(
						own
							? { ...next, [key]: value, followGlobal: remaining }
							: { ...next, followGlobal: [...remaining, key] },
					)
				}}
			>
				{input}
			</FollowGlobalField>
		)
	}
	const bool = (key: 'fidelityReview' | 'styleReview', label: string) =>
		render(
			key,
			label,
			(b) => (b ? t('开启') : t('关闭')),
			(value, change) => (
				<Toggle aria-label={label} on={value} onChange={change} />
			),
		)
	return (
		<>
			<Group title={t('改编')}>
				{render(
					'adaptation',
					t('改编方向'),
					(v) => adaptation[v],
					(value, onChange) => (
						<Choice
							label={t('改编方向')}
							value={value}
							options={adaptation}
							onChange={onChange}
						/>
					),
				)}
				{render(
					'language',
					t('目标语言'),
					(v) => localeNames[v as keyof typeof localeNames] ?? v,
					(value, onChange) => (
						<Choice
							label={t('目标语言')}
							value={value}
							options={localeNames}
							onChange={onChange}
						/>
					),
				)}
				{render(
					'stagingDensity',
					t('演出密度'),
					(v) => density[v],
					(value, onChange) => (
						<Choice
							label={t('演出密度')}
							value={value}
							options={density}
							onChange={onChange}
						/>
					),
				)}
				{render(
					'requirements',
					t('改编要求'),
					(v) => v || t('无'),
					(value, onChange) => (
						<Textarea
							aria-label={t('改编要求')}
							value={value}
							onChange={onChange}
						/>
					),
				)}
			</Group>
			<Group title={t('制作')}>
				{render(
					'outputResolution',
					t('输出分辨率'),
					(v) => v,
					(value, onChange) => (
						<Choice
							label={t('输出分辨率')}
							value={value}
							options={{ '2K': '2K', '4K': '4K' }}
							onChange={onChange}
						/>
					),
				)}
				{catalog &&
					render(
						'workflowPreset',
						t('流程预设'),
						presetName,
						(value, onChange) => (
							<Presets value={value} catalog={catalog} onChange={onChange} />
						),
					)}
				{render(
					'batchingMode',
					t('制作节奏'),
					(v) => mode[v],
					(value, onChange) => (
						<Choice
							label={t('制作节奏')}
							value={value}
							options={mode}
							onChange={onChange}
						/>
					),
				)}
				{bool('fidelityReview', t('忠实度检查'))}
				{bool('styleReview', t('文风审稿'))}
			</Group>
		</>
	)
}
export function Creation({ config, save }: PreferencesProps) {
	const [draft, set] = useState<Values>({})
	useHeaderSave({
		dirty: Object.keys(draft).length > 0,
		reset: () => set({}),
		save: async () => {
			await save({ creationDefaults: draft })
			set({})
		},
	})
	return <Fields config={config} draft={draft} set={set} />
}
function useWork(workId: string) {
	const [work, load] = useState<Work>()
	const [draft, set] = useState<WorkSettingsV2Patch>({})
	const { t } = useTranslation('settings')
	const toast = useToast()
	useEffect(() => {
		void call('workSettings.get', { workId }).then(load)
	}, [workId])
	async function save() {
		if (work && Object.keys(draft).length) {
			load(
				await call('workSettings.save', {
					workId,
					revision: work.revision,
					patch: draft,
				}),
			)
			set({})
			toast(t('已保存'))
		}
	}
	return { work, draft, set, save, load }
}
function useBook(workId: string) {
	const [book, set] =
		useState<CommandOutput<'crew.series'>['volumes'][number]['works'][number]>()
	useEffect(() => {
		void call('crew.series', { workId }).then((series) =>
			set(
				series.volumes.flatMap((v) => v.works).find((w) => w.workId === workId),
			),
		)
	}, [workId])
	return { book, set }
}
export function WorkPreferences({
	config,
	work: entry,
	onSelectWork,
}: PreferencesProps & {
	work: LibrarySelection
	onSelectWork: (work: LibrarySelection) => void
}) {
	const { t } = useTranslation('settings')
	const { work, draft, set, save, load: setWork } = useWork(entry.workId)
	const { book, set: updateBook } = useBook(entry.workId)
	const [title, rename] = useState<string>()
	const [presets, load] = useState<CommandOutput<'writer.presets.list'>>()
	const [preset, select] = useState<string>()
	useEffect(() => {
		void call('writer.presets.list', { workId: entry.workId }).then(load)
	}, [entry.workId])
	const dirty =
		Boolean(work && book) &&
		(Object.keys(draft).length > 0 ||
			title !== undefined ||
			preset !== undefined)
	const invalidTitle = Boolean(book && !(title ?? book.title).trim())
	useHeaderSave(
		work && book
			? {
					dirty,
					disabled: invalidTitle,
					reset: () => {
						set({})
						rename(undefined)
						select(undefined)
					},
					save: async () => {
						await save()
						if (title !== undefined && title.trim() !== book.title) {
							const result = await call('work.rename', {
								workId: entry.workId,
								expectedOutlineRevision: book.outlineRevision,
								title: title.trim(),
							})
							updateBook({ ...book, ...result })
							onSelectWork({ ...entry, title: result.title })
							rename(undefined)
						}
						if (preset !== undefined) {
							await call('writer.presets.select', {
								workId: entry.workId,
								id: preset || null,
							})
							setWork(await call('workSettings.get', { workId: entry.workId }))
							load(await call('writer.presets.list', { workId: entry.workId }))
							select(undefined)
						}
					},
				}
			: null,
	)
	if (!work || !book) return <Spinner />
	return (
		<>
			<Group>
				<KvRow label={t('作品名称')} labelWidth="wide">
					<TextInput
						aria-label={t('作品名称')}
						value={title ?? book.title}
						onChange={rename}
					/>
				</KvRow>
				{presets && presets.presets.length > 0 && (
					<KvRow label={t('编剧预设')} labelWidth="wide">
						<Select
							aria-label={t('编剧预设')}
							value={preset ?? presets.overrideId ?? ''}
							options={writerPresetOptions(presets, true)}
							onChange={select}
						/>
					</KvRow>
				)}
			</Group>
			<Fields config={config} work={work} draft={draft} set={set} />
		</>
	)
}
export function WorkAppearance({
	workId,
	config,
}: PreferencesProps & { workId: string }) {
	const { t } = useTranslation('settings')
	const { work, draft, set, save } = useWork(workId)
	const [name, rename] = useState('')
	const [reference, select] = useState<WorkStyleReference>()
	const [styles, load] = useState<CommandOutput<'styleLibrary.list'>['styles']>(
		[],
	)
	const { run, busy } = useOperation()
	useEffect(() => {
		void call('styleLibrary.list', {}).then(({ styles }) =>
			load(styles.filter((item) => item.status === 'ready')),
		)
		void call('styleLibrary.workReference', { workId }).then(
			select,
			(error) => {
				if (!commandError.check(error) || error.code !== 'not_found')
					throw error
			},
		)
	}, [workId])
	useHeaderSave(
		work
			? {
					dirty: Object.keys(draft).length > 0,
					reset: () => set({}),
					save,
				}
			: null,
	)
	if (!work) return <Spinner />
	const accent =
		draft.accent === undefined ? work.settings.accent : draft.accent
	const base = defaults(config).customMarks
	const marks = draft.customMarks ?? work.overrides.customMarks ?? base
	const update = (key: string, values: Partial<(typeof marks)[string]>) =>
		set({
			...draft,
			customMarks: {
				...marks,
				[key]: { ...(marks[key] ?? { css: '', perChar: false }), ...values },
			},
		})
	return (
		<>
			<Group title={t('画风参考')}>
				<ListRow
					leading={<Sparkles size={16} />}
					title={t('自由创作')}
					subtitle={t('不绑定画风参考，由制作组按作品氛围自由发挥。')}
					selected={!reference}
					trailing={
						!reference ? (
							<StatusTag tone="success">{t('当前默认')}</StatusTag>
						) : undefined
					}
				/>
				{reference && (
					<ListRow
						title={reference.name}
						subtitle={[
							reference.description,
							...reference.negativePrompts,
						].join(' · ')}
						selected
						trailing={<StatusTag tone="success">{t('本作已选')}</StatusTag>}
					/>
				)}
				{styles
					.filter(
						(style) =>
							style.id !== reference?.styleId ||
							style.version !== reference.version ||
							style.name !== reference.name ||
							(style.userDescription || style.generatedDescription) !==
								reference.description ||
							style.negativePrompts.join(' · ') !==
								reference.negativePrompts.join(' · '),
					)
					.map((style) => (
						<ListRow
							key={style.id}
							title={style.name}
							subtitle={[
								style.userDescription || style.generatedDescription,
								...style.negativePrompts,
							].join(' · ')}
							trailing={
								<Button
									disabled={busy}
									onClick={() =>
										void run(async () =>
											select(
												await call('styleLibrary.selectForWork', {
													workId,
													styleId: style.id,
												}),
											),
										)
									}
								>
									{t('用于本作')}
								</Button>
							}
						/>
					))}
				{!reference && !styles.length && (
					<ListRow
						title={t('暂无可用画风')}
						subtitle={t('请先在画风库确认样本，再回来选择。')}
					/>
				)}
			</Group>
			<Group title={t('作品外观')}>
				<KvRow label={t('主色')} labelWidth="wide">
					<div className={s.between}>
						<div className={s.inline}>
							<ColorInput
								aria-label={t('主色')}
								value={accent ?? '#5a7a99'}
								onChange={(accent) => set({ ...draft, accent })}
							/>
							<span className={s.muted}>{accent ?? t('从主视觉派生')}</span>
						</div>
						<Button
							disabled={!accent}
							onClick={() => set({ ...draft, accent: null })}
						>
							{t('恢复派生取色')}
						</Button>
					</div>
				</KvRow>
			</Group>
			<Group title={t('自定义标记')}>
				{Object.entries(marks).map(([key, mark]) => (
					<div className={s.markRow} key={key}>
						<div className={s.between}>
							<strong>{key}</strong>
							<div className={s.inline}>
								<Checkbox
									checked={mark.perChar}
									label={t('逐字应用')}
									onChange={(perChar) => update(key, { perChar })}
								/>
								<IconButton
									icon={Trash2}
									label={t('删除标记')}
									onClick={() => {
										const next = { ...marks }
										delete next[key]
										set({ ...draft, customMarks: next })
									}}
								/>
							</div>
						</div>
						<Textarea
							aria-label={t('样式声明')}
							placeholder={t('填写 CSS 样式声明')}
							value={mark.css}
							onChange={(css) => update(key, { css })}
						/>
					</div>
				))}
				<div className={s.markRow}>
					<div className={s.inline}>
						<TextInput
							className={s.grow}
							aria-label={t('标记名称')}
							value={name}
							placeholder={t('标记名称')}
							onChange={rename}
						/>
						<Button
							icon={Plus}
							disabled={!name.trim() || name.trim() in marks}
							onClick={() => {
								update(name.trim(), {})
								rename('')
							}}
						>
							{t('添加标记')}
						</Button>
					</div>
				</div>
			</Group>
		</>
	)
}
export function WorkRules({ workId }: { workId: string }) {
	const { t } = useTranslation('settings')
	const [rules, set] = useState<RoleRuleDto[]>([])
	const [scopeFilter, setScopeFilter] = useState<'all' | 'work' | 'chapter'>(
		'all',
	)
	const [adding, setAdding] = useState(false)
	const [role, choose] = useState<RuleRoleDto>('all')
	const [chapterId, select] = useState('')
	const [text, edit] = useState('')
	const [remove, ask] = useState<RoleRuleDto>()
	const { book } = useBook(workId)
	const { busy, run } = useOperation()
	useEffect(() => {
		void call('crew.rules.list', { workId }).then((result) => set(result.rules))
	}, [workId])
	const label = (role: RuleRoleDto) =>
		role === 'all' ? t('全组') : CREW_ROLE_META[role].label
	const chapters = book?.chapters ?? []
	const visibleRules = rules.filter((rule) =>
		scopeFilter === 'all'
			? true
			: scopeFilter === 'work'
				? !rule.scopeChapterId
				: Boolean(rule.scopeChapterId),
	)
	return (
		<>
			<div className={s.between}>
				<SegmentedTabs
					size="sm"
					ariaLabel={t('规则范围')}
					value={scopeFilter}
					onChange={setScopeFilter}
					items={[
						{ value: 'all', label: t('全部') },
						{ value: 'work', label: t('全作规则') },
						{ value: 'chapter', label: t('章节规则') },
					]}
				/>
				<Button
					icon={Plus}
					variant={adding ? 'ghost' : 'secondary'}
					onClick={() => setAdding(!adding)}
				>
					{adding ? t('取消') : t('添加规则')}
				</Button>
			</div>
			{adding && (
				<Group title={t('新增规则')}>
					<div className={s.cardPad}>
						<div className={s.group}>
							<div className={s.pair}>
								<Field label={t('适用职务')}>
									<Select
										value={role}
										options={ruleRoles.map((value) => ({
											value,
											label: label(value),
										}))}
										onChange={choose}
									/>
								</Field>
								<Field label={t('适用章节')}>
									<Select
										value={chapterId}
										options={[
											{ value: '', label: t('全作') },
											...chapters.map((c) => ({
												label: c.title,
												value: c.chapterId,
											})),
										]}
										onChange={select}
									/>
								</Field>
							</div>
							<Textarea
								aria-label={t('规则内容')}
								placeholder={t('把首章修改或其他创作要求写成规则。')}
								value={text}
								onChange={edit}
							/>
							<div className={s.end}>
								<Button
									variant="ghost"
									onClick={() => {
										setAdding(false)
										edit('')
									}}
								>
									{t('取消')}
								</Button>
								<Button
									variant="primary"
									loading={busy}
									disabled={!text.trim()}
									onClick={() =>
										void run(async () => {
											const { rule } = await call('crew.rules.add', {
												workId,
												role,
												scopeChapterId: chapterId || null,
												text: text.trim(),
											})
											set([...rules, rule])
											edit('')
											setAdding(false)
										})
									}
								>
									{t('保存规则')}
								</Button>
							</div>
						</div>
					</div>
				</Group>
			)}
			<Group title={t('本作规则')}>
				{!visibleRules.length && (
					<div className={s.cardPad}>
						<Banner>{t('暂无规则。选定职务或章节即可添加。')}</Banner>
					</div>
				)}
				{visibleRules.map((rule) => (
					<ListRow
						key={rule.ruleId}
						title={rule.text}
						subtitle={[
							label(rule.role),
							chapters.find((c) => c.chapterId === rule.scopeChapterId)
								?.title ?? t('全作'),
							rule.sourceSessionId ? t('从首章修改学到') : null,
						]
							.filter(Boolean)
							.join(' · ')}
						trailing={
							<div className={s.inline}>
								<Toggle
									aria-label={t('启用规则')}
									on={rule.enabled}
									onChange={(enabled) =>
										void run(async () => {
											const result = await call('crew.rules.update', {
												workId,
												ruleId: rule.ruleId,
												enabled,
											})
											set(rules.map((r) => (r === rule ? result.rule : r)))
										})
									}
								/>
								<IconButton
									icon={Trash2}
									label={t('删除规则')}
									onClick={() => ask(rule)}
								/>
							</div>
						}
					/>
				))}
			</Group>
			<ConfirmDialog
				danger
				open={!!remove}
				title={t('删除规则')}
				message={remove?.text}
				onCancel={() => ask(undefined)}
				busy={busy}
				onConfirm={() =>
					void run(async () => {
						if (!remove) return
						await call('crew.rules.remove', { workId, ruleId: remove.ruleId })
						set(rules.filter((r) => r !== remove))
						ask(undefined)
					})
				}
			/>
		</>
	)
}
