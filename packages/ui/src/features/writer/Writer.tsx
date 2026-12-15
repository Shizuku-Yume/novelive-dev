import type {
	WriterReplacement,
	WriterSampling,
} from '@novelive/creator/contract'
import {
	Check,
	ChevronDown,
	ChevronUp,
	Copy,
	Download,
	Feather,
	Notebook,
	Plus,
	RotateCcw,
	Trash2,
	Upload,
} from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { humanizeError } from '../../format/errors'
import {
	Banner,
	Button,
	Card,
	CompactSelect,
	ConfirmDialog,
	EmptyState,
	Field,
	FileDrop,
	IconButton,
	ListRow,
	Modal,
	NumberInput,
	Pane,
	RoleAvatar,
	ScrollArea,
	SegmentedTabs,
	Slider,
	SortableDragHandle,
	SortableList,
	StatusTag,
	Textarea,
	TextInput,
	Toggle,
	useToast,
	WorkbenchPage,
} from '../../kit'
import {
	type Block,
	blank,
	type Catalog,
	call,
	describeIssue,
	download,
	type Preset,
	parseFile,
	prose,
	rulesFromFile,
	sources,
	type Trial,
	validate,
} from './api'
import s from './Writer.module.css'

type Rule = WriterReplacement & { key: string }
const keyed = (r: WriterReplacement): Rule => ({
	...r,
	key: crypto.randomUUID(),
})
export type MaterialsSaveSpec = {
	dirty: boolean
	disabled?: boolean
	save: () => Promise<void>
	reset: () => void
}
export function Writer({
	materials,
	workId,
	back,
}: {
	materials: (
		onSaveState: (spec: MaterialsSaveSpec | null) => void,
	) => ReactNode
	workId?: string
	back: () => void
}) {
	const { t } = useTranslation('writer')
	const toast = useToast()
	const [catalog, set] = useState<Catalog>()
	const [draft, edit] = useState<Preset>()
	const [rules, setRules] = useState<Rule[]>([])
	const [active, expand] = useState('')
	const [mode, change] = useState<'blocks' | 'materials' | 'regex'>('blocks')
	const [file, open] = useState<'preset' | 'rules'>()
	const [deleting, ask] = useState(false)
	const [sample, write] = useState('')
	const [result, show] = useState<Trial>()
	const [error, fail] = useState('')
	const [busy, mark] = useState(false)
	const [materialsSaveState, setMaterialsSaveState] = useState({
		active: false,
		dirty: false,
		disabled: true,
	})
	const materialsHandlersRef = useRef<{
		save: () => Promise<void>
		reset: () => void
	} | null>(null)
	const onMaterialsSave = useCallback((spec: MaterialsSaveSpec | null) => {
		if (!spec) {
			materialsHandlersRef.current = null
			setMaterialsSaveState((prev) =>
				prev.active ? { active: false, dirty: false, disabled: true } : prev,
			)
			return
		}
		materialsHandlersRef.current = { save: spec.save, reset: spec.reset }
		const disabled = !spec.dirty || Boolean(spec.disabled)
		setMaterialsSaveState((prev) =>
			prev.active && prev.dirty === spec.dirty && prev.disabled === disabled
				? prev
				: { active: true, dirty: spec.dirty, disabled },
		)
	}, [])
	const saved = catalog?.presets.find((p) => p.id === draft?.id)
	const [dirty, touch] = useState(false)
	const select = useCallback((p?: Preset) => {
		edit(p)
		setRules(p?.writerSettings.replacements.map(keyed) ?? [])
		expand(p?.blocks[0]?.id ?? '')
		fail('')
		show(undefined)
		touch(false)
	}, [])
	useEffect(() => {
		let active = true
		void call('writer.presets.list', {}).then((c) => {
			if (active) {
				set(c)
				select(c.presets.find((p) => p.id === c.defaultId) ?? c.presets[0])
			}
		})
		return () => {
			active = false
		}
	}, [select])
	async function run(job: () => Promise<void>) {
		mark(true)
		fail('')
		try {
			await job()
		} catch (error) {
			console.error('Writer', error)
			fail(
				error instanceof Error && error.name === 'ImportError'
					? error.message
					: humanizeError(error).message,
			)
		} finally {
			mark(false)
		}
	}
	async function reload(id?: string) {
		const c = await call('writer.presets.list', {})
		set(c)
		select(c.presets.find((p) => p.id === id) ?? c.presets[0])
		open(undefined)
	}
	function update(patch: Partial<Preset>) {
		if (!draft) return
		edit({ ...draft, ...patch })
		touch(true)
		show(undefined)
		fail('')
	}
	function replace(next: Rule[]) {
		setRules(next)
		if (draft)
			update({
				writerSettings: {
					...draft.writerSettings,
					replacements: next.map(({ key: _, ...rule }) => rule),
				},
			})
	}
	function add() {
		select(blank(t('新预设')))
		touch(true)
		change('blocks')
	}
	async function importFile(input: File) {
		const json = await input.text()
		try {
			const data = parseFile(json)
			if (file === 'rules') {
				replace([...rules, ...rulesFromFile(data).map(keyed)])
				open(undefined)
				return
			}
			const issue = validate(data as Preset)
			if (issue) throw new Error(issue)
		} catch (error) {
			if (!(error instanceof Error)) throw error
			error.name = 'ImportError'
			throw error
		}
		const imported = await call('writer.presets.import', { json })
		await reload(imported.id)
	}
	const sections = { blocks: t('落笔'), materials: t('备料'), regex: t('正则') }
	const position = {
		system_start: t('系统首段'),
		before_body: t('正文前'),
		message_depth: t('指定深度'),
		end: t('末尾'),
	}
	const roles = { system: t('系统'), user: t('用户') }
	const preset = draft
	const w = preset?.writerSettings
	const issue = preset && validate(preset)
	const changeBlock = (item: Block, patch: Partial<Block>) =>
		update({
			blocks: preset?.blocks.map((b) =>
				b === item ? { ...item, ...patch } : b,
			),
		})
	const changeRule = (item: Rule, patch: Partial<Rule>) =>
		replace(rules.map((r) => (r === item ? { ...r, ...patch } : r)))
	const importButton = (
		<Button
			icon={Upload}
			size="sm"
			disabled={busy || dirty}
			onClick={() => open('preset')}
		>
			{t('导入')}
		</Button>
	)
	function sampleField(
		key: keyof WriterSampling,
		label: string,
		min: number,
		max: number,
		step: number,
		sliderDefault: number,
		clampMax?: number,
	) {
		const current = w?.sampling?.[key] ?? undefined
		const setVal = (value: number | undefined) => {
			if (w)
				update({
					writerSettings: {
						...w,
						sampling: { ...w.sampling, [key]: value ?? null },
					},
				})
		}
		return (
			<div className={s.sampleRow}>
				<span className={s.sampleLabel}>{label}</span>
				<Slider
					className={s.sampleSlider}
					aria-label={label}
					value={Math.min(max, Math.max(min, current ?? sliderDefault))}
					min={min}
					max={max}
					step={step}
					showReadout={false}
					onChange={(value) => setVal(value)}
				/>
				<NumberInput
					className={s.sampleNumber}
					ariaLabel={label}
					value={current}
					placeholder={t('默认')}
					min={min}
					max={clampMax}
					step={step}
					onChange={setVal}
				/>
			</div>
		)
	}
	const inMaterials = mode === 'materials'
	const headerDirty = inMaterials ? materialsSaveState.dirty : dirty
	const headerDisabled = inMaterials
		? !materialsSaveState.active || materialsSaveState.disabled
		: !dirty || !!issue
	const handleHeaderReset = () => {
		if (inMaterials) materialsHandlersRef.current?.reset()
		else select(saved)
	}
	const handleHeaderSave = () => {
		if (inMaterials) {
			const fn = materialsHandlersRef.current?.save
			if (fn) void run(fn)
			return
		}
		if (!preset) return
		void run(async () => {
			const p = await call('writer.presets.save', { preset })
			await reload(p.id)
			toast(t('已保存'))
		})
	}
	return (
		<WorkbenchPage
			title={t('编剧预设')}
			onBack={back}
			context={t('设置')}
			testId="writer"
			actions={
				preset && (
					<div className={s.inline}>
						{headerDirty && (
							<Button
								variant="ghost"
								icon={RotateCcw}
								disabled={busy}
								onClick={handleHeaderReset}
							>
								{t('还原')}
							</Button>
						)}
						<Button
							variant="primary"
							loading={busy}
							icon={Check}
							disabled={headerDisabled}
							onClick={handleHeaderSave}
						>
							{t('保存')}
						</Button>
					</div>
				)
			}
		>
			<Pane
				width={240}
				padding="compact"
				scroll={false}
				contentClassName={s.column}
			>
				<div className={s.between}>
					<strong>{t('预设')}</strong>
					<Button size="sm" disabled={dirty || busy} icon={Plus} onClick={add}>
						{t('新建')}
					</Button>
				</div>
				<ScrollArea className={s.list}>
					{catalog?.presets.map((item) => (
						<ListRow
							key={item.id}
							title={item.name}
							leading={<Notebook size={16} />}
							trailing={
								item.id === catalog.defaultId ? (
									<StatusTag>{t('默认')}</StatusTag>
								) : null
							}
							disabled={dirty || busy}
							selected={preset?.id === item.id}
							onClick={() => select(item)}
						/>
					))}
					{preset && !saved && <ListRow title={preset.name} selected />}
				</ScrollArea>
				<div className={s.between}>
					<Button
						variant="ghost"
						size="sm"
						disabled={
							busy || dirty || !saved || saved.id === catalog?.defaultId
						}
						onClick={() =>
							saved &&
							void run(async () => {
								await call('writer.presets.default', { id: saved.id })
								await reload(saved.id)
							})
						}
					>
						{t('设为默认')}
					</Button>
					<IconButton
						icon={Copy}
						disabled={busy || dirty || !saved}
						label={t('复制')}
						onClick={() =>
							saved &&
							void run(async () => {
								const copy = await call('writer.presets.copy', {
									id: saved.id,
									name: saved.name + ' · ' + t('副本'),
								})
								await reload(copy.id)
							})
						}
					/>
					<IconButton
						icon={Trash2}
						disabled={busy || dirty || !saved}
						label={t('删除')}
						onClick={() => ask(true)}
					/>
				</div>
				<div className={s.between}>
					{importButton}
					<Button
						size="sm"
						icon={Download}
						disabled={busy || dirty || !saved}
						onClick={() => saved && void run(() => download(saved.id))}
					>
						{t('导出')}
					</Button>
				</div>
			</Pane>
			<Pane
				padding="none"
				scroll={false}
				contentClassName={s.editorColumn}
				testId="writer-editor"
			>
				{!preset || !w ? (
					<div className={s.editorBody}>
						{error && !file && <Banner kind="error">{error}</Banner>}
						<EmptyState
							icon={Feather}
							title={t('写下第一份预设')}
							text={t('新建一份预设，或从文件导入已有的写作习惯。')}
							actions={
								<Button variant="primary" onClick={add}>
									{t('创建预设')}
								</Button>
							}
						/>
					</div>
				) : (
					<>
						<div className={s.editorBar}>
							<TextInput
								aria-label={t('预设名称')}
								className={s.presetName}
								value={preset.name}
								onChange={(name) => update({ name })}
							/>
							<SegmentedTabs
								size="sm"
								value={mode}
								items={(Object.keys(sections) as (keyof typeof sections)[]).map(
									(value) => ({ value, label: sections[value] }),
								)}
								onChange={change}
							/>
						</div>
						<ScrollArea className={s.list} viewportClassName={s.editorBody}>
							<div className={s.stack}>
								{error && !file && <Banner kind="error">{error}</Banner>}
								{issue && <Banner kind="warning">{issue}</Banner>}
								{mode === 'materials' ? (
									materials(onMaterialsSave)
								) : mode === 'blocks' ? (
									<>
										<div className={s.between}>
											<h2 className={s.title}>{t('落笔提示块')}</h2>
											<Button
												size="sm"
												icon={Plus}
												onClick={() => {
													const b = blank('').blocks[0]
													update({ blocks: [...preset.blocks, b] })
													expand(b.id)
												}}
											>
												{t('添加提示块')}
											</Button>
										</div>
										<SortableList
											items={preset.blocks}
											getId={(b) => b.id}
											onReorder={(blocks) => update({ blocks })}
											testId="prompt-blocks"
											renderItem={(b, ctx) => {
												const isOpen = active === b.id
												return (
													<div className={s.item}>
														<div className={s.blockHead}>
															<SortableDragHandle
																{...ctx.handleProps}
																label={t('排序') + ' ' + b.name}
															/>
															<Toggle
																aria-label={b.name}
																on={b.enabled}
																onChange={(enabled) =>
																	changeBlock(b, { enabled })
																}
															/>
															<ListRow
																className={s.blockTitle}
																title={b.name}
																onClick={() => expand(isOpen ? '' : b.id)}
															/>
															<span className={s.muted}>
																{roles[b.role]} · {position[b.position]}{' '}
																{b.depth}
															</span>
															<IconButton
																size="sm"
																icon={isOpen ? ChevronUp : ChevronDown}
																label={isOpen ? t('收起') : t('展开')}
																onClick={() => expand(isOpen ? '' : b.id)}
															/>
														</div>
														{isOpen && (
															<Card padding="compact" className={s.group}>
																<div className={s.inline}>
																	<TextInput
																		className={s.grow}
																		aria-label={t('块名称')}
																		value={b.name}
																		onChange={(name) =>
																			changeBlock(b, { name })
																		}
																	/>
																	<CompactSelect
																		aria-label={t('内容来源')}
																		value={b.source}
																		options={(
																			Object.keys(
																				sources(),
																			) as Block['source'][]
																		).map((value) => ({
																			value,
																			label: sources()[value],
																		}))}
																		onChange={(source) =>
																			changeBlock(b, { source, content: '' })
																		}
																	/>
																	<IconButton
																		icon={Trash2}
																		label={t('删除提示块')}
																		onClick={() =>
																			update({
																				blocks: preset.blocks.filter(
																					(item) => item !== b,
																				),
																			})
																		}
																	/>
																</div>
																{b.source === 'custom' ? (
																	<Textarea
																		aria-label={t('提示内容')}
																		rows={3}
																		value={b.content}
																		onChange={(content) =>
																			changeBlock(b, { content })
																		}
																	/>
																) : b.source === 'style' ||
																	b.source === 'constraints' ? (
																	<Textarea
																		aria-label={sources()[b.source]}
																		rows={3}
																		value={w[b.source]}
																		onChange={(value) =>
																			update({
																				writerSettings: {
																					...w,
																					[b.source]: value,
																				},
																			})
																		}
																	/>
																) : (
																	<span className={s.muted}>
																		{t('编写时按来源自动插入。')}
																	</span>
																)}
																<div className={s.inline}>
																	<SegmentedTabs
																		size="sm"
																		value={b.role}
																		items={[
																			{ value: 'system', label: roles.system },
																			{ value: 'user', label: roles.user },
																		]}
																		onChange={(role) =>
																			changeBlock(b, {
																				role,
																				...(role === 'user' &&
																				b.position === 'system_start'
																					? { position: 'before_body' }
																					: {}),
																			})
																		}
																	/>
																	<SegmentedTabs
																		size="sm"
																		value={b.position}
																		items={(
																			Object.keys(
																				position,
																			) as Block['position'][]
																		).map((value) => ({
																			value,
																			label: position[value],
																		}))}
																		onChange={(position) =>
																			changeBlock(b, {
																				position,
																				depth:
																					position === 'message_depth'
																						? (b.depth ?? 1)
																						: undefined,
																				...(position === 'system_start'
																					? { role: 'system' }
																					: {}),
																			})
																		}
																	/>
																</div>
																{b.position === 'message_depth' && (
																	<Field label={t('深度')}>
																		<NumberInput
																			value={b.depth}
																			min={0}
																			onChange={(depth) =>
																				changeBlock(b, { depth })
																			}
																		/>
																	</Field>
																)}
															</Card>
														)}
													</div>
												)
											}}
										/>
									</>
								) : (
									<>
										<div className={s.between}>
											<h2 className={s.title}>{t('输出替换')}</h2>
											<div className={s.inline}>
												<Button
													size="sm"
													variant="ghost"
													icon={Upload}
													onClick={() => open('rules')}
												>
													{t('导入正则')}
												</Button>
												<Button
													size="sm"
													icon={Plus}
													onClick={() =>
														replace([
															...rules,
															keyed({
																find: '',
																replace: '',
																name: '',
																enabled: true,
																scope: 'body',
																flags: 'g',
															}),
														])
													}
												>
													{t('添加正则')}
												</Button>
											</div>
										</div>
										{!rules.length && (
											<Banner>
												{t(
													'按顺序替换正文或完整剧本。添加规则后试写可查看差异。',
												)}
											</Banner>
										)}
										<SortableList
											items={rules}
											getId={(rule) => rule.key}
											onReorder={(next) => replace(next)}
											testId="regex-list"
											renderItem={(rule, ctx) => (
												<div className={s.item}>
													<div className={s.group}>
														<div className={s.regexRow}>
															<SortableDragHandle
																{...ctx.handleProps}
																label={t('排序') + ' ' + rule.name}
															/>
															<Toggle
																aria-label={t('启用正则')}
																on={rule.enabled ?? true}
																onChange={(enabled) =>
																	changeRule(rule, { enabled })
																}
															/>
															<TextInput
																className={s.grow}
																aria-label={t('规则名称')}
																placeholder={t('规则名称')}
																value={rule.name ?? ''}
																onChange={(name) => changeRule(rule, { name })}
															/>
															<span className={s.muted}>{t('标志')}</span>
															<TextInput
																className={s.flagsInput}
																aria-label={t('标志')}
																value={rule.flags ?? 'g'}
																onChange={(flags) =>
																	changeRule(rule, { flags })
																}
															/>
															<IconButton
																icon={Trash2}
																label={t('删除正则')}
																onClick={() =>
																	replace(rules.filter((r) => r !== rule))
																}
															/>
														</div>
														<div className={s.regexRow}>
															<TextInput
																className={s.grow}
																aria-label={t('匹配')}
																placeholder={t('匹配')}
																value={rule.find}
																onChange={(find) => changeRule(rule, { find })}
															/>
															<span className={s.muted} aria-hidden="true">
																→
															</span>
															<TextInput
																className={s.grow}
																aria-label={t('替换为')}
																placeholder={t('替换为')}
																value={rule.replace}
																onChange={(replace) =>
																	changeRule(rule, { replace })
																}
															/>
															<SegmentedTabs
																size="sm"
																value={rule.scope ?? 'body'}
																items={[
																	{ value: 'body', label: t('正文') },
																	{
																		value: 'full_script',
																		label: t('完整剧本'),
																	},
																]}
																onChange={(scope) =>
																	changeRule(rule, { scope })
																}
															/>
														</div>
													</div>
												</div>
											)}
										/>
									</>
								)}
							</div>
						</ScrollArea>
					</>
				)}
			</Pane>
			{preset && (
				<Pane width={320} contentClassName={s.stack}>
					<div className={s.group}>
						<h2 className={s.title}>{t('采样')}</h2>
						{sampleField('temperature', t('温度'), 0, 2, 0.05, 0.75, 2)}
						{sampleField('topP', t('核采样'), 0, 1, 0.05, 0.9, 1)}
						{sampleField('maxOutputTokens', t('最大输出'), 1, 16384, 1, 1)}
					</div>
					<Field label={t('试写原文')}>
						<Textarea
							rows={4}
							placeholder={t('输入准备改写的原文片段')}
							value={sample}
							onChange={(v) => {
								write(v)
								show(undefined)
							}}
						/>
					</Field>
					<Button
						icon={Feather}
						loading={busy}
						disabled={!sample.trim() || !!issue}
						onClick={() =>
							void run(async () => {
								show(undefined)
								show(
									await call('writer.presets.test', {
										workId,
										preset,
										sampleText: sample.trim(),
									}),
								)
							})
						}
					>
						{t('试写')}
					</Button>
					{result && (
						<div className={s.group} data-testid="trial">
							<div className={s.inline}>
								<RoleAvatar role={'writer' as const} size="sm" decorative />
								<strong>{t('编剧')}</strong>
							</div>
							{mode === 'regex' && (
								<div className={s.resultBox}>
									<span className={s.muted}>{t('替换前')}</span>
									<div className={s.result}>{prose(result.beforeText)}</div>
								</div>
							)}
							<div className={s.resultBox}>
								<span className={s.muted}>
									{mode === 'regex' ? t('替换后') : t('试写结果')}
								</span>
								<div className={s.result}>{prose(result.afterText)}</div>
							</div>
							{!result.validation.ok &&
								result.validation.issues.map((message, i) => (
									<Banner key={message} kind="warning">
										{t('校验问题 {{n}}', { n: i + 1 })} ·{' '}
										{describeIssue(message)}
									</Banner>
								))}
						</div>
					)}
				</Pane>
			)}
			<Modal
				open={!!file}
				title={file === 'rules' ? t('导入正则') : t('导入预设')}
				closeDisabled={busy}
				onClose={() => {
					open(undefined)
					fail('')
				}}
			>
				<div className={s.group}>
					{error && <Banner kind="error">{error}</Banner>}
					<FileDrop
						title={t('选择或拖入文件')}
						description={t('使用 UTF-8 编码的 JSON 文件')}
						accept=".json"
						multiple={false}
						disabled={busy}
						onFiles={(files) => void run(() => importFile(files[0]))}
					/>
				</div>
			</Modal>
			<ConfirmDialog
				open={deleting}
				danger
				title={t('删除预设')}
				message={saved?.name}
				busy={busy}
				onCancel={() => ask(false)}
				onConfirm={() =>
					saved &&
					void run(async () => {
						await call('writer.presets.delete', { id: saved.id })
						ask(false)
						await reload()
					})
				}
			/>
		</WorkbenchPage>
	)
}
