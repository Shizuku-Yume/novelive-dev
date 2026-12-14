import {
	type BuiltinProvider,
	getBuiltinModels,
	getBuiltinProviders,
} from '@earendil-works/pi-ai/providers/all'
import type { MaskedConfig } from '../contract/config-schema'

type Settings = MaskedConfig['models']['fast']

const vendors: Record<Exclude<Settings['compat'], 'auto'>, BuiltinProvider> = {
	openai: 'openai',
	deepseek: 'deepseek',
	qwen: 'qwen-token-plan',
	zhipu: 'zai',
	openrouter: 'openrouter',
	'anthropic-compat': 'anthropic',
}

export function vendor(config: Pick<Settings, 'format' | 'compat'>) {
	return config.compat === 'auto'
		? config.format === 'anthropic-messages'
			? 'anthropic'
			: 'openai'
		: vendors[config.compat]
}

export function catalogModel(
	config: Pick<Settings, 'model' | 'format' | 'compat'>,
) {
	const preferred = vendor(config)
	const matches = [
		preferred,
		...getBuiltinProviders().filter((id) => id !== preferred),
	].flatMap((id) =>
		getBuiltinModels(id).filter((model) => model.id === config.model),
	)
	return (
		matches.find(
			(model) => model.provider === preferred && model.api === config.format,
		) ??
		matches.find((model) => model.provider === preferred) ??
		matches.find((model) => model.api === config.format) ??
		matches[0]
	)
}

export function catalogCapabilities(
	config: Pick<Settings, 'model' | 'format' | 'compat'>,
): { contextWindow: number | null; vision: true | null } | null {
	const entry = catalogModel(config)
	if (!entry) return null
	return {
		contextWindow:
			entry.contextWindow !== undefined && entry.contextWindow > 0
				? entry.contextWindow
				: null,
		vision:
			Array.isArray(entry.input) && entry.input.includes('image') ? true : null,
	}
}
