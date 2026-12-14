import {
	type BuiltinProvider,
	getBuiltinModels,
	getBuiltinProviders,
} from '@earendil-works/pi-ai/providers/all'
import type { CrewRoleDto as CrewRole } from '../../contract/refs'

export type CrewTextSlot = 'fast' | 'main' | 'writing' | 'visual'

export type CrewTextFormat =
	| 'openai-completions'
	| 'openai-responses'
	| 'anthropic-messages'

export type CrewTextCompat =
	| 'auto'
	| 'openai'
	| 'deepseek'
	| 'qwen'
	| 'zhipu'
	| 'openrouter'
	| 'anthropic-compat'

export interface CrewModelRef {
	providerId: string
	modelId: string
}

export type CrewRoleModelBinding = CrewTextSlot | CrewModelRef

export interface CrewTextSlotConfig {
	baseUrl: string
	model: string
	format: CrewTextFormat
	compat: CrewTextCompat
	contextWindow?: number | null
	maxOutputTokens?: number | null
	apiKey?: string
}

export interface CrewInheritedTextSlotConfig extends CrewTextSlotConfig {
	inheritFast: boolean
}

export interface CrewProviderModel {
	id: string
	name: string
	label?: string
	kind: 'text' | 'image'
	vision?: boolean
	contextWindow?: number | null
	maxOutputTokens?: number | null
}

export interface CrewModelProvider {
	id: string
	name: string
	format: CrewTextFormat
	compat: CrewTextCompat
	baseUrl: string
	apiKey?: string
	models: readonly CrewProviderModel[]
}

export type CrewProductionRoleKey = CrewRole | 'painterVariant'

export interface CrewConfigLike {
	creationDefaults?: import('../../contract/settings').CreationDefaults
	workflowPresets?: {
		name: string
		steps: import('../../contract/settings').WorkflowStepDto[]
	}[]
	models?: {
		fast?: CrewTextSlotConfig
		main?: CrewInheritedTextSlotConfig
		writing?: CrewInheritedTextSlotConfig
		visual?: CrewInheritedTextSlotConfig
	}
	providers?: readonly CrewModelProvider[]
	assignments?: {
		fast?: CrewModelRef | null
		main?: CrewModelRef | null
		writing?: CrewModelRef | null
		visual?: CrewModelRef | null
		image?: CrewModelRef | null
	}
	production?: {
		writer?: import('../../contract/config-schema').WriterSettings
		roleSettings?: Partial<
			Record<
				CrewRole,
				import('../../contract/settings').RolePreference | undefined
			>
		>
		roleFastModels?: WorkRoleModelOverrides
		roleModels?: Partial<
			Record<CrewProductionRoleKey, CrewRoleModelBinding | undefined>
		>
	}
}

export type WorkRoleModelOverrides = Partial<
	Record<CrewProductionRoleKey, CrewRoleModelBinding | undefined>
>

export interface ResolvedCrewTextModel {
	baseUrl: string
	model: string
	format: CrewTextFormat
	compat: CrewTextCompat
	contextWindow: number | null
	maxOutputTokens?: number | null
	apiKey: string
	vision?: boolean
}

export type ResolvedCrewModelSlot =
	| {
			ok: true
			role: CrewRole
			slot: CrewTextSlot
			isPainterVariant: boolean
			directRef?: CrewModelRef
			resolved: ResolvedCrewTextModel
			provider?: { id: string; name: string }
			modelLabel?: string
			source: 'provider' | 'legacy' | 'unassigned'
			fallbackFrom?: CrewTextSlot
	  }
	| {
			ok: false
			role: 'art_supervisor'
			reason: 'vision_required'
			slot: 'visual'
			userMessage: string
			canSkipSupervisor: true
	  }

export const CREW_ROLE_MODEL_DEFAULTS = {
	producer: 'main',
	archivist: 'fast',
	writer: 'writing',
	reviewer: 'main',
	director: 'main',
	painter: 'main',
	art_supervisor: 'visual',
} as const satisfies Record<CrewRole, CrewTextSlot>

export const PAINTER_VARIANT_DEFAULT_SLOT: CrewTextSlot = 'fast'

export const ROLE_MODEL_FALLBACK_CHAIN: Readonly<
	Record<CrewRole, readonly CrewTextSlot[]>
> = {
	producer: ['main'],
	archivist: ['fast', 'main'],
	writer: ['writing', 'main'],
	reviewer: ['main'],
	director: ['main'],
	painter: ['main'],
	art_supervisor: ['visual', 'main'],
}

export const PAINTER_VARIANT_FALLBACK_CHAIN: readonly CrewTextSlot[] = [
	'fast',
	'main',
]

const COMPAT_VENDORS: Record<
	Exclude<CrewTextCompat, 'auto'>,
	BuiltinProvider
> = {
	openai: 'openai',
	deepseek: 'deepseek',
	qwen: 'qwen-token-plan',
	zhipu: 'zai',
	openrouter: 'openrouter',
	'anthropic-compat': 'anthropic',
}

function isModelRef(
	binding: CrewRoleModelBinding | null | undefined,
): binding is CrewModelRef {
	return (
		typeof binding === 'object' &&
		binding !== null &&
		typeof binding.providerId === 'string' &&
		typeof binding.modelId === 'string'
	)
}

function findProviderModel(
	providers: readonly CrewModelProvider[] | undefined,
	ref: CrewModelRef | null | undefined,
): { provider: CrewModelProvider; model: CrewProviderModel } | undefined {
	if (!providers || !ref) return undefined
	const provider = providers.find(({ id }) => id === ref.providerId)
	const model = provider?.models.find(({ id }) => id === ref.modelId)
	return provider && model ? { provider, model } : undefined
}

function providerTextHit(
	config: CrewConfigLike,
	slot: CrewTextSlot,
): { provider: CrewModelProvider; model: CrewProviderModel } | undefined {
	const hit = findProviderModel(config.providers, config.assignments?.[slot])
	return hit && hit.model.kind === 'text' ? hit : undefined
}

function emptyLegacySlot(slot: CrewTextSlot): CrewTextSlotConfig {
	return {
		baseUrl: '',
		model: '',
		format: 'openai-completions',
		compat: 'auto',
		contextWindow: null,
		apiKey: '',
		...(slot === 'visual' ? {} : {}),
	}
}

function readLegacyTextSlot(
	config: CrewConfigLike,
	slot: CrewTextSlot,
): CrewTextSlotConfig {
	const fast = config.models?.fast ?? emptyLegacySlot('fast')
	if (slot === 'fast') {
		return fast
	}
	const entry = config.models?.[slot]
	if (!entry) {
		return emptyLegacySlot(slot)
	}
	if (!entry.inheritFast) {
		return entry
	}
	return {
		...entry,
		format: fast.format,
		compat: fast.compat,
		baseUrl: fast.baseUrl,
		apiKey: fast.apiKey ?? '',
	}
}

function isSlotConfigured(config: CrewConfigLike, slot: CrewTextSlot): boolean {
	if (providerTextHit(config, slot)) return true
	const legacy = readLegacyTextSlot(config, slot)
	return Boolean(legacy.model.trim())
}

function catalogSupportsVision(
	model: Pick<ResolvedCrewTextModel, 'model' | 'format' | 'compat'>,
): boolean {
	if (!model.model.trim()) return false
	const preferred: BuiltinProvider =
		model.compat === 'auto'
			? model.format === 'anthropic-messages'
				? 'anthropic'
				: 'openai'
			: COMPAT_VENDORS[model.compat]
	const matches = [
		preferred,
		...getBuiltinProviders().filter((id) => id !== preferred),
	].flatMap((id) =>
		getBuiltinModels(id).filter((entry) => entry.id === model.model),
	)
	const hit =
		matches.find(
			(entry) => entry.provider === preferred && entry.api === model.format,
		) ??
		matches.find((entry) => entry.provider === preferred) ??
		matches.find((entry) => entry.api === model.format) ??
		matches[0]
	return Boolean(hit && Array.isArray(hit.input) && hit.input.includes('image'))
}

export function hasCrewModelVision(resolved: ResolvedCrewTextModel): boolean {
	if (resolved.vision !== undefined) {
		return resolved.vision === true
	}
	return catalogSupportsVision(resolved)
}

function textModelFromProviderHit(hit: {
	provider: CrewModelProvider
	model: CrewProviderModel
}): ResolvedCrewTextModel {
	return {
		format: hit.provider.format,
		compat: hit.provider.compat,
		baseUrl: hit.provider.baseUrl,
		apiKey: hit.provider.apiKey ?? '',
		model: hit.model.name,
		contextWindow: hit.model.contextWindow ?? null,
		...(hit.model.maxOutputTokens !== undefined
			? { maxOutputTokens: hit.model.maxOutputTokens }
			: {}),
		vision: Boolean(hit.model.vision),
	}
}

function buildSlotBinding(
	config: CrewConfigLike,
	role: CrewRole,
	slot: CrewTextSlot,
	isPainterVariant: boolean,
	fallbackFrom?: CrewTextSlot,
): Extract<ResolvedCrewModelSlot, { ok: true }> {
	const hit = providerTextHit(config, slot)
	if (hit) {
		return {
			ok: true,
			role,
			slot,
			isPainterVariant,
			resolved: textModelFromProviderHit(hit),
			provider: { id: hit.provider.id, name: hit.provider.name },
			modelLabel: hit.model.label?.trim() || undefined,
			source: 'provider',
			...(fallbackFrom && fallbackFrom !== slot ? { fallbackFrom } : {}),
		}
	}
	const legacy = readLegacyTextSlot(config, slot)
	const resolved: ResolvedCrewTextModel = {
		baseUrl: legacy.baseUrl,
		model: legacy.model,
		format: legacy.format,
		compat: legacy.compat,
		contextWindow: legacy.contextWindow ?? null,
		...(legacy.maxOutputTokens !== undefined
			? { maxOutputTokens: legacy.maxOutputTokens }
			: {}),
		apiKey: legacy.apiKey ?? '',
		...(slot === 'visual' && legacy.model.trim() ? { vision: true } : {}),
	}
	return {
		ok: true,
		role,
		slot,
		isPainterVariant,
		resolved,
		source: legacy.model.trim() ? 'legacy' : 'unassigned',
		...(fallbackFrom && fallbackFrom !== slot ? { fallbackFrom } : {}),
	}
}

function visionRequiredResult(): Extract<ResolvedCrewModelSlot, { ok: false }> {
	return {
		ok: false,
		role: 'art_supervisor',
		reason: 'vision_required',
		slot: 'visual',
		userMessage:
			'美术监修需要具备识图（视觉输入）能力的模型，但当前「视觉」与「主模型」均未配置视觉模型。请前往「设置 → 模型」配置视觉模型，或在当前作品设置中跳过美术监修步骤。',
		canSkipSupervisor: true,
	}
}

function resolveArtSupervisorBinding(
	config: CrewConfigLike,
	requestedBinding: CrewRoleModelBinding | undefined,
): ResolvedCrewModelSlot {
	if (isModelRef(requestedBinding)) {
		const hit = findProviderModel(config.providers, requestedBinding)
		if (hit && hit.model.kind === 'text') {
			const resolved = textModelFromProviderHit(hit)
			if (!hasCrewModelVision(resolved)) {
				return visionRequiredResult()
			}
			return {
				ok: true,
				role: 'art_supervisor',
				slot: 'visual',
				isPainterVariant: false,
				directRef: requestedBinding,
				resolved,
				provider: { id: hit.provider.id, name: hit.provider.name },
				modelLabel: hit.model.label?.trim() || undefined,
				source: 'provider',
			}
		}
	}

	if (typeof requestedBinding === 'string' && requestedBinding !== 'visual') {
		const candidate = buildSlotBinding(
			config,
			'art_supervisor',
			requestedBinding,
			false,
		)
		if (
			candidate.source === 'unassigned' ||
			!hasCrewModelVision(candidate.resolved)
		) {
			return visionRequiredResult()
		}
		return candidate
	}

	if (isSlotConfigured(config, 'visual')) {
		const visualBinding = buildSlotBinding(
			config,
			'art_supervisor',
			'visual',
			false,
		)
		if (hasCrewModelVision(visualBinding.resolved)) {
			return visualBinding
		}
	}

	if (isSlotConfigured(config, 'main')) {
		const mainBinding = buildSlotBinding(
			config,
			'art_supervisor',
			'main',
			false,
			'visual',
		)
		if (hasCrewModelVision(mainBinding.resolved)) {
			return {
				...mainBinding,
				resolved: {
					...mainBinding.resolved,
					vision: true,
				},
			}
		}
	}

	return visionRequiredResult()
}

export function resolveCrewRoleModel(
	config: CrewConfigLike,
	role: CrewRole,
	options?: {
		workOverrides?: WorkRoleModelOverrides
		workFastOverrides?: WorkRoleModelOverrides
		stepBinding?: CrewRoleModelBinding
		fast?: boolean
		isPainterVariant?: boolean
	},
): ResolvedCrewModelSlot {
	const isPainterVariant =
		role === 'painter' && Boolean(options?.isPainterVariant)
	const roleKey: CrewProductionRoleKey = isPainterVariant
		? 'painterVariant'
		: role
	const binding =
		options?.stepBinding ??
		(options?.fast && !isPainterVariant
			? (options.workFastOverrides?.[roleKey] ??
				config.production?.roleFastModels?.[roleKey])
			: undefined) ??
		options?.workOverrides?.[roleKey] ??
		config.production?.roleModels?.[roleKey]

	if (role === 'art_supervisor') {
		return resolveArtSupervisorBinding(config, binding)
	}

	const defaultSlot = isPainterVariant
		? PAINTER_VARIANT_DEFAULT_SLOT
		: CREW_ROLE_MODEL_DEFAULTS[role]
	const fallbackChain = isPainterVariant
		? PAINTER_VARIANT_FALLBACK_CHAIN
		: ROLE_MODEL_FALLBACK_CHAIN[role]

	if (isModelRef(binding)) {
		const hit = findProviderModel(config.providers, binding)
		if (hit && hit.model.kind === 'text') {
			return {
				ok: true,
				role,
				slot: defaultSlot,
				isPainterVariant,
				directRef: binding,
				resolved: textModelFromProviderHit(hit),
				provider: { id: hit.provider.id, name: hit.provider.name },
				modelLabel: hit.model.label?.trim() || undefined,
				source: 'provider',
			}
		}
	}

	if (typeof binding === 'string' && binding !== defaultSlot) {
		const effectiveSlot =
			!isSlotConfigured(config, binding) &&
			(binding === 'fast' || binding === 'writing') &&
			isSlotConfigured(config, 'main')
				? 'main'
				: binding
		return buildSlotBinding(
			config,
			role,
			effectiveSlot,
			isPainterVariant,
			effectiveSlot !== binding ? binding : undefined,
		)
	}

	for (const candidateSlot of fallbackChain) {
		if (isSlotConfigured(config, candidateSlot)) {
			return buildSlotBinding(
				config,
				role,
				candidateSlot,
				isPainterVariant,
				candidateSlot !== defaultSlot ? defaultSlot : undefined,
			)
		}
	}

	return buildSlotBinding(config, role, defaultSlot, isPainterVariant)
}
