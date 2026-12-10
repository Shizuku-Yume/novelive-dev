import {
	type CrewRoleDto,
	type MaskedConfig,
	type MemberModelBindingDto,
	type MemberModelRoleKeyDto,
	type ModelRef,
	type RoleModelBinding,
	type RoleRuleDto,
	type RuleRoleDto,
	roleModelDefaults,
	type TextSlot,
	validateReplacementRegex,
	type WriterReplacement,
	type WriterSampling,
	type WriterSettings,
} from '@novelive/creator/contract'
import { Check, CircleAlert, Plus, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button, IconButton } from '../../../components/Button'
import { Banner } from '../../../components/Extended'
import { ErrorNotice, LoadingState } from '../../../components/Feedback'
import {
	Field,
	Select,
	Textarea,
	TextInput,
	Toggle,
} from '../../../components/Form'
import { CREW_ROLE_META, RoleBadge } from '../../../components/RoleBadge'
import { SideDrawer } from '../../../components/SideDrawer'
import { StatusTag } from '../../../components/StatusTag'
import { useToast } from '../../../components/Toast'
import {
	formatErrorText,
	type HumanizedError,
	humanizeError,
} from '../../../format/errors'
import { msg, scoped } from '../../../i18n'
import styles from './MemberDrawer.module.css'

const t = scoped('crew')

export interface MemberDrawerProps {
	open: boolean
	workId: string
	role: CrewRoleDto
	chapters?: readonly { chapterId: string; title: string; seq: number }[]
	onClose: () => void
	onUpdated?: () => void
}

const ROLE_DUTIES: Record<CrewRoleDto, string> = {
	producer: msg('统筹卷进度、阶段门禁与各成员协作调度。'),
	archivist: msg('整理原作大纲、人物地点设定集与术语一致性。'),
	writer: msg('将原文章节改编为互动演出剧本与分支台词。'),
	reviewer: msg('核验剧本对原作的忠实度、文风与连续性。'),
	director: msg('编排镜头舞台调度、角色站位与美术素材清单。'),
	painter: msg('绘制立绘、表情差分、场景背景与剧情 CG。'),
	art_supervisor: msg('审查画风统一性、画面瑕疵与敏感内容合规。'),
}

const SLOT_ORDER: readonly TextSlot[] = ['main', 'fast', 'writing', 'visual']

const SLOT_LABELS: Record<TextSlot, string> = {
	main: msg('主模型'),
	fast: msg('快速模型'),
	writing: msg('写作模型'),
	visual: msg('视觉模型'),
}

interface ReplacementDraft {
	id: number
	name: string
	find: string
	flags: string
	replace: string
	enabled: boolean
}

function encodeBinding(binding: RoleModelBinding | null | undefined): string {
	if (!binding) return ''
	if (typeof binding === 'string') return `slot:${binding}`
	return `ref:${binding.providerId}::${binding.modelId}`
}

function decodeBinding(encoded: string): RoleModelBinding | null {
	if (!encoded) return null
	if (encoded.startsWith('slot:')) {
		const slot = encoded.slice(5)
		if (
			slot === 'main' ||
			slot === 'fast' ||
			slot === 'writing' ||
			slot === 'visual'
		) {
			return slot
		}
		return null
	}
	if (encoded.startsWith('ref:')) {
		const rest = encoded.slice(4)
		const sep = rest.indexOf('::')
		if (sep > 0) {
			return {
				providerId: rest.slice(0, sep),
				modelId: rest.slice(sep + 2),
			}
		}
	}
	return null
}

function isModelRefBinding(
	binding: RoleModelBinding | null | undefined,
): binding is ModelRef {
	return typeof binding === 'object' && binding !== null
}

function formatSlotTarget(slot: TextSlot, config: MaskedConfig | null): string {
	const slotName = t(SLOT_LABELS[slot])
	if (!config) return slotName
	const assigned = config.assignments[slot]
	if (assigned) {
		const provider = config.providers.find(
			(item) => item.id === assigned.providerId,
		)
		const model = provider?.models.find((item) => item.id === assigned.modelId)
		if (provider && model) {
			return `${slotName} (${provider.name} · ${model.label?.trim() || model.name})`
		}
	}
	const legacyName = config.models[slot]?.model.trim()
	return legacyName ? `${slotName} (${legacyName})` : slotName
}

function describeBinding(
	binding: RoleModelBinding,
	config: MaskedConfig | null,
): string {
	if (typeof binding === 'string') {
		return formatSlotTarget(binding, config)
	}
	const provider = config?.providers.find(
		(item) => item.id === binding.providerId,
	)
	const model = provider?.models.find((item) => item.id === binding.modelId)
	if (provider && model) {
		return `${provider.name} · ${model.label?.trim() || model.name}`
	}
	return `${binding.providerId} / ${binding.modelId}`
}

function parseOptionalFloat(
	raw: string,
	min: number,
	max: number,
): { valid: boolean; value?: number } {
	const trimmed = raw.trim()
	if (!trimmed) return { valid: true }
	const parsed = Number(trimmed)
	if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
		return { valid: false }
	}
	return { valid: true, value: parsed }
}

function parseOptionalInt(raw: string): { valid: boolean; value?: number } {
	const trimmed = raw.trim()
	if (!trimmed) return { valid: true }
	const parsed = Number(trimmed)
	if (!Number.isInteger(parsed) || parsed < 1) {
		return { valid: false }
	}
	return { valid: true, value: parsed }
}

function toReplacementDrafts(
	replacements: readonly WriterReplacement[],
	nextIdRef: { current: number },
): ReplacementDraft[] {
	return replacements.map((item) => ({
		id: nextIdRef.current++,
		name: item.name ?? '',
		find: item.find,
		flags: item.flags ?? 'g',
		replace: item.replace,
		enabled: item.enabled !== false,
	}))
}

export function MemberDrawer({
	open,
	workId,
	role,
	chapters = [],
	onClose,
	onUpdated,
}: MemberDrawerProps) {
	const toast = useToast()
	const roleMeta = CREW_ROLE_META[role]

	const [loading, setLoading] = useState(false)
	const [loadError, setLoadError] = useState<HumanizedError>()

	const [bindings, setBindings] = useState<MemberModelBindingDto[]>([])
	const [config, setConfig] = useState<MaskedConfig | null>(null)
	const [configReadable, setConfigReadable] = useState(true)
	const [savingModelKey, setSavingModelKey] =
		useState<MemberModelRoleKeyDto | null>(null)

	const [rules, setRules] = useState<RoleRuleDto[]>([])
	const [togglingRuleId, setTogglingRuleId] = useState<string | null>(null)
	const [deletingRuleId, setDeletingRuleId] = useState<string | null>(null)
	const [addingRule, setAddingRule] = useState(false)
	const [newRuleScope, setNewRuleScope] = useState<RuleRoleDto>(role)
	const [newRuleChapterId, setNewRuleChapterId] = useState('')
	const [newRuleText, setNewRuleText] = useState('')

	// Writer config state (only active when role === 'writer')
	const nextReplacementId = useRef(1)
	const [writerStyle, setWriterStyle] = useState('')
	const [writerConstraints, setWriterConstraints] = useState('')
	const [writerTemp, setWriterTemp] = useState('')
	const [writerTopP, setWriterTopP] = useState('')
	const [writerMaxTokens, setWriterMaxTokens] = useState('')
	const [writerReplacements, setWriterReplacements] = useState<
		ReplacementDraft[]
	>([])
	const [savingWriter, setSavingWriter] = useState(false)

	const applyWriterSource = useCallback(
		(writer: WriterSettings | undefined) => {
			if (!writer) return
			setWriterStyle(writer.style)
			setWriterConstraints(writer.constraints)
			setWriterTemp(
				writer.sampling?.temperature !== undefined &&
					writer.sampling?.temperature !== null
					? String(writer.sampling.temperature)
					: '',
			)
			setWriterTopP(
				writer.sampling?.topP !== undefined && writer.sampling?.topP !== null
					? String(writer.sampling.topP)
					: '',
			)
			setWriterMaxTokens(
				writer.sampling?.maxOutputTokens !== undefined &&
					writer.sampling?.maxOutputTokens !== null
					? String(writer.sampling.maxOutputTokens)
					: '',
			)
			setWriterReplacements(
				toReplacementDrafts(writer.replacements, nextReplacementId),
			)
		},
		[],
	)

	const loadReqRef = useRef(0)

	const loadData = useCallback(async () => {
		const reqId = ++loadReqRef.current
		if (!workId) {
			setLoading(false)
			return
		}
		setLoading(true)
		setLoadError(undefined)

		const modelsReq = window.novelive.call('crew.memberModel.list', { workId })
		const configReq = window.novelive.call('config.get', {})
		const rulesReq = window.novelive.call('crew.rules.list', { workId, role })

		try {
			const [modelsRes, configRes, rulesRes] = await Promise.all([
				modelsReq.promise,
				configReq.promise,
				rulesReq.promise,
			])
			if (reqId !== loadReqRef.current) return
			setBindings(modelsRes.bindings)
			if ('configError' in configRes) {
				setConfig(null)
				setConfigReadable(false)
			} else {
				setConfig(configRes)
				setConfigReadable(true)
			}
			setRules(rulesRes.rules)
			if (role === 'writer') {
				const resolvedWriter =
					rulesRes.writerConfig ??
					(!('configError' in configRes)
						? configRes.production.writer
						: undefined)
				applyWriterSource(resolvedWriter)
			}
		} catch (failure) {
			if (reqId !== loadReqRef.current) return
			setLoadError(humanizeError(failure))
		} finally {
			if (reqId === loadReqRef.current) {
				setLoading(false)
			}
		}
	}, [workId, role, applyWriterSource])

	useEffect(() => {
		if (!open) {
			loadReqRef.current += 1
			return
		}
		setNewRuleScope(role)
		setNewRuleChapterId('')
		setNewRuleText('')
		void loadData()
		return () => {
			loadReqRef.current += 1
		}
	}, [open, role, loadData])

	const chapterLabelMap = useMemo(() => {
		const map = new Map<string, string>()
		for (const chapter of chapters) {
			map.set(
				chapter.chapterId,
				t('第 {{seq}} 章 · {{title}}', {
					seq: chapter.seq,
					title: chapter.title,
				}),
			)
		}
		return map
	}, [chapters])

	const buildModelOptions = useCallback(
		(
			targetKey: MemberModelRoleKeyDto,
			currentBinding: RoleModelBinding | null,
		) => {
			const defaultSlot = roleModelDefaults[targetKey]
			const globalBinding = config?.production.roleModels[targetKey]
			const globalEffective: RoleModelBinding = globalBinding ?? defaultSlot
			const options: { value: string; label: string; group?: string }[] = [
				{
					value: '',
					label: `${t('继承全局默认')} · ${describeBinding(globalEffective, config)}`,
				},
			]

			const slotsGroup = t('内置模型槽位')
			const orderedSlots: TextSlot[] = [
				defaultSlot,
				...SLOT_ORDER.filter((slot) => slot !== defaultSlot),
			]
			for (const slot of orderedSlots) {
				options.push({
					value: `slot:${slot}`,
					label: formatSlotTarget(slot, config),
					group: slotsGroup,
				})
			}

			const preferVision = targetKey === 'art_supervisor'
			for (const provider of config?.providers ?? []) {
				const textModels = provider.models.filter(
					(item) => item.kind === 'text',
				)
				const sorted = preferVision
					? [...textModels].sort(
							(a, b) => Number(Boolean(b.vision)) - Number(Boolean(a.vision)),
						)
					: textModels
				for (const model of sorted) {
					const displayName = model.label?.trim() || model.name
					options.push({
						value: `ref:${provider.id}::${model.id}`,
						label: model.vision ? `${displayName} · ${t('识图')}` : displayName,
						group: provider.name,
					})
				}
			}

			if (isModelRefBinding(currentBinding)) {
				const encoded = encodeBinding(currentBinding)
				if (!options.some((item) => item.value === encoded)) {
					options.push({
						value: encoded,
						label: `${currentBinding.providerId} / ${currentBinding.modelId}`,
					})
				}
			}
			return options
		},
		[config],
	)

	const handleModelChange = async (
		targetKey: MemberModelRoleKeyDto,
		encoded: string,
	) => {
		const nextBinding = decodeBinding(encoded)
		setSavingModelKey(targetKey)
		try {
			const result = await window.novelive.call('crew.memberModel.set', {
				workId,
				role: targetKey,
				binding: nextBinding,
			}).promise
			setBindings(result.bindings)
			toast(t('下一轮会话自动生效'), Check)
			onUpdated?.()
		} catch (failure) {
			toast(formatErrorText(humanizeError(failure)), CircleAlert)
		} finally {
			setSavingModelKey(null)
		}
	}

	const primaryBinding = bindings.find((item) => item.role === role)
	const variantBinding =
		role === 'painter'
			? bindings.find((item) => item.role === 'painterVariant')
			: undefined

	const parsedTemp = parseOptionalFloat(writerTemp, 0, 2)
	const parsedTopP = parseOptionalFloat(writerTopP, 0, 1)
	const parsedMaxTokens = parseOptionalInt(writerMaxTokens)
	const samplingValid =
		parsedTemp.valid && parsedTopP.valid && parsedMaxTokens.valid
	const replacementErrors = writerReplacements.map((row) =>
		row.find.length > 0 ? validateReplacementRegex(row.find, row.flags) : null,
	)
	const hasInvalidReplacement = writerReplacements.some(
		(row, index) => !row.find || replacementErrors[index] !== null,
	)

	const handleSaveWriter = async () => {
		if (!samplingValid || hasInvalidReplacement || !configReadable) return
		setSavingWriter(true)
		const sampling: WriterSampling = {
			...(parsedTemp.value !== undefined
				? { temperature: parsedTemp.value }
				: {}),
			...(parsedTopP.value !== undefined ? { topP: parsedTopP.value } : {}),
			...(parsedMaxTokens.value !== undefined
				? { maxOutputTokens: parsedMaxTokens.value }
				: {}),
		}
		const writerPayload: WriterSettings = {
			style: writerStyle,
			constraints: writerConstraints,
			...(Object.keys(sampling).length > 0 ? { sampling } : {}),
			replacements: writerReplacements.map((row) => ({
				...(row.name.trim() ? { name: row.name.trim() } : {}),
				find: row.find,
				flags: row.flags.trim(),
				replace: row.replace,
				...(row.enabled ? {} : { enabled: false }),
			})),
		}
		try {
			const savedConfig = await window.novelive.call('config.update', {
				production: { writer: writerPayload },
			}).promise
			setConfig(savedConfig)
			applyWriterSource(savedConfig.production.writer)
			toast(t('编剧默认配置已保存'), Check)
			onUpdated?.()
		} catch (failure) {
			toast(formatErrorText(humanizeError(failure)), CircleAlert)
		} finally {
			setSavingWriter(false)
		}
	}

	const handleToggleRule = async (rule: RoleRuleDto, enabled: boolean) => {
		setTogglingRuleId(rule.ruleId)
		try {
			const res = await window.novelive.call('crew.rules.update', {
				workId,
				ruleId: rule.ruleId,
				enabled,
			}).promise
			setRules((current) =>
				current.map((item) => (item.ruleId === rule.ruleId ? res.rule : item)),
			)
			onUpdated?.()
		} catch (failure) {
			toast(formatErrorText(humanizeError(failure)), CircleAlert)
		} finally {
			setTogglingRuleId(null)
		}
	}

	const handleRemoveRule = async (ruleId: string) => {
		setDeletingRuleId(ruleId)
		try {
			const res = await window.novelive.call('crew.rules.remove', {
				workId,
				ruleId,
			}).promise
			if (res.removed) {
				setRules((current) => current.filter((item) => item.ruleId !== ruleId))
				toast(t('已删除规则'), Check)
				onUpdated?.()
			}
		} catch (failure) {
			toast(formatErrorText(humanizeError(failure)), CircleAlert)
		} finally {
			setDeletingRuleId(null)
		}
	}

	const handleAddRule = async () => {
		const trimmed = newRuleText.trim()
		if (!trimmed) return
		setAddingRule(true)
		try {
			const res = await window.novelive.call('crew.rules.add', {
				workId,
				role: newRuleScope,
				scopeChapterId: newRuleChapterId || null,
				text: trimmed,
				enabled: true,
			}).promise
			setRules((current) => [...current, res.rule])
			setNewRuleText('')
			toast(t('已添加长期规则'), Check)
			onUpdated?.()
		} catch (failure) {
			toast(formatErrorText(humanizeError(failure)), CircleAlert)
		} finally {
			setAddingRule(false)
		}
	}

	const imageSlotSummary = useMemo(() => {
		if (!config) return ''
		const assigned = config.assignments.image
		if (assigned) {
			const provider = config.providers.find(
				(item) => item.id === assigned.providerId,
			)
			const model = provider?.models.find(
				(item) => item.id === assigned.modelId,
			)
			if (provider && model) {
				return `${provider.name} · ${model.label?.trim() || model.name}`
			}
		}
		return config.models.image.model.trim()
	}, [config])

	const scopeOptions = useMemo(
		() => [
			{ value: role, label: roleMeta.label },
			{ value: 'all' as const, label: t('全组') },
		],
		[role, roleMeta.label],
	)

	const chapterOptions = useMemo(
		() => [
			{ value: '', label: t('全作品') },
			...chapters.map((ch) => ({
				value: ch.chapterId,
				label: t('第 {{seq}} 章 · {{title}}', {
					seq: ch.seq,
					title: ch.title,
				}),
			})),
		],
		[chapters],
	)

	return (
		<SideDrawer
			mode="inline"
			width={400}
			open={open}
			onClose={onClose}
			title={t('成员规则与模型')}
			subtitle={roleMeta.label}
			testId="crew-member-drawer"
		>
			<div className={styles.root}>
				<div className={styles.profileCard} data-testid="member-drawer-profile">
					<RoleBadge role={role} size="lg" active />
					<div className={styles.profileMeta}>
						<h3 className={styles.profileName}>{roleMeta.label}</h3>
						<p className={styles.profileDuty}>{t(ROLE_DUTIES[role])}</p>
					</div>
				</div>

				{loading && bindings.length === 0 && (
					<LoadingState text={t('正在加载成员配置…')} />
				)}

				{loadError && (
					<ErrorNotice
						error={loadError}
						onRetry={() => {
							void loadData()
						}}
					/>
				)}

				{!configReadable && (
					<Banner kind="warning">
						{t('全局模型配置文件当前不可读，仅可调整模型覆盖与长期规则。')}
					</Banner>
				)}

				<section className={styles.section} data-testid="member-drawer-models">
					<div className={styles.sectionHead}>
						<span className={`label-caps label-caps-zh ${styles.sectionTitle}`}>
							{t('模型热切换')}
						</span>
						{primaryBinding && (
							<StatusTag
								size="sm"
								tone={primaryBinding.overridden ? 'active' : 'neutral'}
								testId="member-model-override-tag"
							>
								{primaryBinding.overridden
									? t('本作品覆盖')
									: t('继承全局默认')}
							</StatusTag>
						)}
					</div>

					{primaryBinding && (
						<div className={styles.modelCard}>
							<div className={styles.modelCurrentRow}>
								<span className={styles.modelCurrentText}>
									{t('当前生效：{{model}}', {
										model: describeBinding(
											primaryBinding.effectiveBinding,
											config,
										),
									})}
								</span>
							</div>
							<Field label={t('成员模型绑定')}>
								<Select
									value={encodeBinding(primaryBinding.binding)}
									options={buildModelOptions(role, primaryBinding.binding)}
									disabled={savingModelKey !== null}
									aria-label={t('成员模型绑定')}
									data-testid="member-model-select"
									onChange={(value) => {
										void handleModelChange(role, value)
									}}
								/>
							</Field>
						</div>
					)}

					{role === 'painter' && variantBinding && (
						<div
							className={styles.variantSubBlock}
							data-testid="member-drawer-painter-variant"
						>
							<div className={styles.sectionHead}>
								<span
									className={`label-caps label-caps-zh ${styles.sectionTitle}`}
								>
									{t('差分快速模型（painterVariant）')}
								</span>
								<StatusTag
									size="sm"
									tone={variantBinding.overridden ? 'active' : 'neutral'}
								>
									{variantBinding.overridden
										? t('本作品覆盖')
										: t('继承全局默认')}
								</StatusTag>
							</div>
							<div className={styles.modelCurrentRow}>
								<span className={styles.modelCurrentText}>
									{t('当前生效：{{model}}', {
										model: describeBinding(
											variantBinding.effectiveBinding,
											config,
										),
									})}
								</span>
							</div>
							<Field label={t('差分快速模型')}>
								<Select
									value={encodeBinding(variantBinding.binding)}
									options={buildModelOptions(
										'painterVariant',
										variantBinding.binding,
									)}
									disabled={savingModelKey !== null}
									aria-label={t('差分快速模型')}
									data-testid="member-variant-model-select"
									onChange={(value) => {
										void handleModelChange('painterVariant', value)
									}}
								/>
							</Field>
							{imageSlotSummary && (
								<span className={styles.hintNote}>
									{t('生图模型（全局 image 槽位）：{{model}}', {
										model: imageSlotSummary,
									})}
								</span>
							)}
						</div>
					)}
				</section>

				{role === 'writer' && (
					<section
						className={styles.section}
						data-testid="member-drawer-writer-config"
					>
						<div className={styles.sectionHead}>
							<span
								className={`label-caps label-caps-zh ${styles.sectionTitle}`}
							>
								{t('编剧参数与替换规则')}
							</span>
						</div>

						<Field label={t('文风模板')}>
							<Textarea
								value={writerStyle}
								onChange={setWriterStyle}
								rows={3}
								maxRows={7}
								placeholder={t('描写口吻、叙事节奏与句式倾向…')}
								disabled={savingWriter || !configReadable}
							/>
						</Field>

						<Field label={t('写作约束')}>
							<Textarea
								value={writerConstraints}
								onChange={setWriterConstraints}
								rows={3}
								maxRows={7}
								placeholder={t('禁用套话、格式要求与边界约束…')}
								disabled={savingWriter || !configReadable}
							/>
						</Field>

						<div className={styles.samplingGrid}>
							<Field label={t('温度')}>
								<TextInput
									type="number"
									min={0}
									max={2}
									step="any"
									value={writerTemp}
									onChange={setWriterTemp}
									placeholder={t('默认')}
									disabled={savingWriter || !configReadable}
								/>
								{!parsedTemp.valid && (
									<span role="alert" className={styles.fieldError}>
										{t('请输入 0~2')}
									</span>
								)}
							</Field>
							<Field label="Top-P">
								<TextInput
									type="number"
									min={0}
									max={1}
									step="any"
									value={writerTopP}
									onChange={setWriterTopP}
									placeholder={t('默认')}
									disabled={savingWriter || !configReadable}
								/>
								{!parsedTopP.valid && (
									<span role="alert" className={styles.fieldError}>
										{t('请输入 0~1')}
									</span>
								)}
							</Field>
							<Field label={t('最大 Token')}>
								<TextInput
									type="number"
									min={1}
									step={1}
									value={writerMaxTokens}
									onChange={setWriterMaxTokens}
									placeholder={t('默认')}
									disabled={savingWriter || !configReadable}
								/>
								{!parsedMaxTokens.valid && (
									<span role="alert" className={styles.fieldError}>
										{t('须为正整数')}
									</span>
								)}
							</Field>
						</div>

						<div className={styles.replacementsBlock}>
							<div className={styles.replacementsHead}>
								<span
									className={`label-caps label-caps-zh ${styles.sectionTitle}`}
								>
									{t('输出替换规则')}
								</span>
								<Button
									size="sm"
									variant="ghost"
									icon={Plus}
									disabled={savingWriter || !configReadable}
									onClick={() =>
										setWriterReplacements((current) => [
											...current,
											{
												id: nextReplacementId.current++,
												name: '',
												find: '',
												flags: 'g',
												replace: '',
												enabled: true,
											},
										])
									}
								>
									{t('添加替换')}
								</Button>
							</div>

							{writerReplacements.map((row, index) => {
								const regexErr = replacementErrors[index]
								return (
									<div
										key={row.id}
										className={[
											styles.replacementItem,
											row.enabled ? '' : styles.replacementMuted,
										]
											.filter(Boolean)
											.join(' ')}
									>
										<div className={styles.replacementTop}>
											<Toggle
												on={row.enabled}
												disabled={savingWriter || !configReadable}
												aria-label={t('启用替换规则 {{index}}', {
													index: index + 1,
												})}
												onChange={(enabled) =>
													setWriterReplacements((current) =>
														current.map((entry) =>
															entry.id === row.id
																? { ...entry, enabled }
																: entry,
														),
													)
												}
											/>
											<TextInput
												className={styles.replacementName}
												value={row.name}
												placeholder={t('规则名称（可选）')}
												disabled={savingWriter || !configReadable}
												onChange={(name) =>
													setWriterReplacements((current) =>
														current.map((entry) =>
															entry.id === row.id ? { ...entry, name } : entry,
														),
													)
												}
											/>
											<IconButton
												icon={X}
												label={t('移除替换规则')}
												size={26}
												iconSize={13}
												disabled={savingWriter || !configReadable}
												onClick={() =>
													setWriterReplacements((current) =>
														current.filter((entry) => entry.id !== row.id),
													)
												}
											/>
										</div>
										<div className={styles.replacementGrid}>
											<TextInput
												className={styles.monoInput}
												value={row.find}
												placeholder={t('正则匹配')}
												disabled={savingWriter || !configReadable}
												onChange={(find) =>
													setWriterReplacements((current) =>
														current.map((entry) =>
															entry.id === row.id ? { ...entry, find } : entry,
														),
													)
												}
											/>
											<TextInput
												className={styles.monoInput}
												value={row.flags}
												placeholder="g"
												disabled={savingWriter || !configReadable}
												aria-label={t('正则标志')}
												onChange={(flags) =>
													setWriterReplacements((current) =>
														current.map((entry) =>
															entry.id === row.id ? { ...entry, flags } : entry,
														),
													)
												}
											/>
											<TextInput
												className={styles.monoInput}
												value={row.replace}
												placeholder={t('替换为')}
												disabled={savingWriter || !configReadable}
												onChange={(replace) =>
													setWriterReplacements((current) =>
														current.map((entry) =>
															entry.id === row.id
																? { ...entry, replace }
																: entry,
														),
													)
												}
											/>
										</div>
										{regexErr && (
											<span role="alert" className={styles.fieldError}>
												{t('正则无效：{{reason}}', { reason: regexErr })}
											</span>
										)}
									</div>
								)
							})}
						</div>

						<div className={styles.sectionActions}>
							<Button
								size="sm"
								variant="primary"
								loading={savingWriter}
								disabled={
									!configReadable || !samplingValid || hasInvalidReplacement
								}
								data-testid="member-drawer-save-writer"
								onClick={() => {
									void handleSaveWriter()
								}}
							>
								{t('保存编剧参数')}
							</Button>
						</div>
					</section>
				)}

				<section className={styles.section} data-testid="member-drawer-rules">
					<div className={styles.sectionHead}>
						<span className={`label-caps label-caps-zh ${styles.sectionTitle}`}>
							{t('成员长期规则')}
						</span>
						<span className={styles.hintNote}>
							{t('{{count}} 条', { count: rules.length })}
						</span>
					</div>

					<div className={styles.ruleList}>
						{rules.length === 0 ? (
							<p className={styles.ruleEmpty}>
								{t('暂无适用此成员的长期规则，可在下方添加。')}
							</p>
						) : (
							rules.map((rule) => {
								const scopeLabel =
									rule.role === 'all'
										? t('全组')
										: CREW_ROLE_META[rule.role].label
								const chapterLabel = rule.scopeChapterId
									? (chapterLabelMap.get(rule.scopeChapterId) ??
										rule.scopeChapterId)
									: t('全作品')
								return (
									<div
										key={rule.ruleId}
										data-testid={`member-rule-${rule.ruleId}`}
										className={[
											styles.ruleRow,
											rule.enabled ? '' : styles.ruleDisabled,
										]
											.filter(Boolean)
											.join(' ')}
									>
										<div className={styles.ruleBody}>
											<div className={styles.ruleMeta}>
												<span className={styles.scopeChip}>{scopeLabel}</span>
												<span className={styles.scopeChip}>{chapterLabel}</span>
											</div>
											<p className={styles.ruleText}>{rule.text}</p>
										</div>
										<div className={styles.ruleControls}>
											<Toggle
												on={rule.enabled}
												disabled={
													togglingRuleId === rule.ruleId ||
													deletingRuleId === rule.ruleId
												}
												aria-label={t('启用规则')}
												onChange={(enabled) => {
													void handleToggleRule(rule, enabled)
												}}
											/>
											<IconButton
												icon={X}
												label={t('删除规则')}
												size={26}
												iconSize={13}
												disabled={
													togglingRuleId === rule.ruleId ||
													deletingRuleId === rule.ruleId
												}
												onClick={() => {
													void handleRemoveRule(rule.ruleId)
												}}
											/>
										</div>
									</div>
								)
							})
						)}
					</div>

					<div
						className={styles.addRuleForm}
						data-testid="member-drawer-add-rule"
					>
						<div className={styles.addRuleScopes}>
							<Field label={t('规则作用成员')}>
								<Select
									value={newRuleScope}
									options={scopeOptions}
									disabled={addingRule}
									aria-label={t('规则作用成员')}
									onChange={(value) => setNewRuleScope(value as RuleRoleDto)}
								/>
							</Field>
							<Field label={t('适用范围')}>
								<Select
									value={newRuleChapterId}
									options={chapterOptions}
									disabled={addingRule}
									aria-label={t('适用范围')}
									onChange={setNewRuleChapterId}
								/>
							</Field>
						</div>
						<Field label={t('规则内容')}>
							<Textarea
								value={newRuleText}
								onChange={setNewRuleText}
								rows={2}
								maxRows={6}
								placeholder={t(
									'例如：保持冷峻克制的叙述语调，禁止加入现代网络用语。',
								)}
								disabled={addingRule}
							/>
						</Field>
						<div className={styles.sectionActions}>
							<Button
								variant="primary"
								size="sm"
								icon={Plus}
								loading={addingRule}
								disabled={!newRuleText.trim()}
								onClick={() => {
									void handleAddRule()
								}}
							>
								{t('添加规则')}
							</Button>
						</div>
					</div>
				</section>
			</div>
		</SideDrawer>
	)
}
