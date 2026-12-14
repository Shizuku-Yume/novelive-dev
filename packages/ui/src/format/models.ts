import type {
	CommandOutput,
	MaskedConfig,
	MaskedModelProvider,
	ModelProvider,
	ModelSlot,
	ProviderModel,
	TextSlot,
} from '@novelive/creator/contract'
import { msg, scoped } from '../i18n'

const t = scoped('format')

export const defaultImageQuality: MaskedConfig['models']['image']['quality'] =
	'high'
export const defaultImageMaxEdge: MaskedConfig['models']['image']['nativeMaxEdge'] = 1536

export const textSlotOrder: readonly TextSlot[] = [
	'fast',
	'main',
	'writing',
	'visual',
]

export function toUpdateProvider(
	provider: MaskedModelProvider,
	apiKey?: string,
): ModelProvider {
	const { apiKeyMasked, apiKeyLength: _apiKeyLength, ...rest } = provider
	return {
		...rest,
		apiKey: apiKey ?? apiKeyMasked,
	}
}

export function toUpdateProviders(
	providers: MaskedModelProvider[],
	override?: { id: string; provider: ModelProvider },
): ModelProvider[] {
	return providers.map((item) =>
		override && item.id === override.id
			? override.provider
			: toUpdateProvider(item),
	)
}

export function formatTokenCount(
	tokens: number | null | undefined,
	wanUnit?: string,
): string {
	if (!tokens) return ''
	if (wanUnit) {
		if (tokens >= 10_000) {
			const wan = (tokens / 10_000).toFixed(1).replace(/\.0$/, '')
			return `${wan}${wanUnit}`
		}
		return String(tokens)
	}
	if (tokens >= 1_000_000) {
		return `${(tokens / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
	}
	if (tokens >= 1_000) {
		return `${(tokens / 1_000).toFixed(1).replace(/\.0$/, '')}K`
	}
	return String(tokens)
}

export function modelDisplayName(model: ProviderModel): string {
	return model.label?.trim() || model.name
}

export function hasLegacyModels(config: MaskedConfig): boolean {
	if (config.providers.length > 0) return false
	return (
		Boolean(config.models.fast.model.trim()) ||
		Boolean(config.models.main.model.trim()) ||
		Boolean(config.models.writing.model.trim()) ||
		Boolean(config.models.visual.model.trim()) ||
		Boolean(config.models.image.model.trim())
	)
}

export function findAssignedModel(
	config: MaskedConfig,
	slot: ModelSlot,
): { provider: MaskedModelProvider; model: ProviderModel } | undefined {
	const ref = config.assignments[slot]
	if (!ref) return undefined
	const provider = config.providers.find(({ id }) => id === ref.providerId)
	const model = provider?.models.find(({ id }) => id === ref.modelId)
	return provider && model ? { provider, model } : undefined
}

export function assignedSlotsForModel(
	config: MaskedConfig,
	providerId: string,
	modelId: string,
): ModelSlot[] {
	const slots: ModelSlot[] = []
	for (const slot of ['fast', 'main', 'writing', 'visual', 'image'] as const) {
		const ref = config.assignments[slot]
		if (ref && ref.providerId === providerId && ref.modelId === modelId) {
			slots.push(slot)
		}
	}
	return slots
}

export function countConfiguredSlots(config: MaskedConfig): number {
	let count = 0
	for (const slot of ['fast', 'main', 'writing', 'visual', 'image'] as const) {
		if (findAssignedModel(config, slot)) {
			count++
		} else if (config.models[slot].model.trim()) {
			count++
		}
	}
	return count
}

export interface CatalogCapabilities {
	contextWindow: number | null
	vision: boolean
}

/**
 * Resolves text-model capabilities from the pi-ai builtin catalog through the
 * creator runtime (explicit capability declaration, spec §2 — no model-name
 * guessing). `null` means the catalog cannot determine the capability; the
 * caller decides how to surface that (never a fabricated default).
 */
export async function resolveCatalogCapabilities(
	model: string,
	format: ModelProvider['format'],
): Promise<CatalogCapabilities> {
	const suggested = await window.novelive.call(
		'model.suggestCatalogCapabilities',
		{
			model: model.trim(),
			format,
			compat: 'auto',
		},
	).promise
	if (suggested === null) return { contextWindow: null, vision: false }
	return {
		contextWindow: suggested.contextWindow,
		vision: suggested.vision === true,
	}
}

const formats = [
	['openai-completions', msg('OpenAI 兼容')],
	['openai-responses', 'OpenAI Responses'],
	['anthropic-messages', msg('Anthropic 格式')],
] as const

export const formatLabel = (format: string) => {
	const hit = formats.find(([name]) => name === format)?.[1]
	return hit ? t(hit) : t('未知格式')
}

/** 接入点格式下拉选项（welcome 与设置共用） */
export const formatOptions = formats

// WLC-1：创作路径走完时没有任何可用文本模型，制作会在开始时失败——
// 「完成，新建工程」不能装作一切就绪。有可用模型 = 任一文本角色已分配
// 供应商模型（assignments）、任一制作组角色直接绑了供应商模型
// （production.roleModels 的对象形绑定），或旧版 models 槽位填了模型与密钥。
// 只数文本槽位（fast/main/writing/visual）：image 是出图模型，
// 旧版迁移会自动填上它——只配过出图的人拿着它通过检查，
// 制作却在第一个文本任务上失败，正是 WLC-1 要消除的死胡同。
export function hasWorkingTextModel(
	value: CommandOutput<'config.get'> | undefined,
) {
	if (!value || !('models' in value)) return false
	const assigned = (['fast', 'main', 'writing', 'visual'] as const).some(
		(slot) => {
			const ref = value.assignments?.[slot]
			return Boolean(ref?.providerId && ref?.modelId)
		},
	)
	if (assigned) return true
	// 制作组角色的直接绑定：槽位名（'main' 等字符串）由上面的 assignments
	// 检查覆盖，这里只认 {providerId, modelId} 的对象形绑定。
	const roleBound = Object.values(value.production?.roleModels ?? {}).some(
		(binding) =>
			typeof binding === 'object' &&
			binding !== null &&
			Boolean(binding.providerId && binding.modelId),
	)
	if (roleBound) return true
	return (['main', 'fast', 'writing', 'visual'] as const).some((slot) => {
		const entry = value.models?.[slot]
		return Boolean(entry?.model && entry?.apiKeyMasked)
	})
}
