import type { AgentMessage } from '@earendil-works/pi-agent-core'
import type {
	WriterReplacement,
	WriterSettings,
} from '../../contract/config-schema'
import type {
	WriterBlock,
	WriterCatalog,
	WriterPreset,
} from '../../contract/writer'

export const preparationTools = [
	'source_read',
	'source_search',
	'bible_read',
	'bible_search',
	'script_read_chapter',
	'script_read_context',
	'rules_list',
	'writer_config_read',
]

export function selectedPreset(
	catalog: WriterCatalog | undefined,
	workPresetId: string | undefined,
	override: WriterSettings | undefined,
	defaults: WriterSettings | undefined,
): WriterPreset {
	const preset =
		catalog?.presets.find((p) => p.id === workPresetId) ??
		catalog?.presets.find((p) => p.id === catalog.defaultId)
	return {
		id: preset?.id ?? 'builtin',
		name: preset?.name ?? '编剧',
		blocks: preset?.blocks ?? [],
		writerSettings: override ??
			preset?.writerSettings ??
			defaults ?? { style: '', constraints: '', replacements: [] },
	}
}

type Sources = Record<Exclude<WriterBlock['source'], 'custom'>, string>
export function composeWriting(preset: WriterPreset, sources: Sources) {
	const active = preset.blocks
		.filter((b) => b.enabled)
		.map((b) => ({
			...b,
			text: b.source === 'custom' ? b.content : sources[b.source],
		}))
		.filter((b) => b.text.trim())
	const prefix = active
		.filter((b) => b.position === 'system_start')
		.map((b) => b.text)
		.join('\n\n')
	return {
		prefix,
		sampling: preset.writerSettings.sampling,
		inject(messages: AgentMessage[]) {
			const slots = new Map<number, AgentMessage[]>()
			for (const b of active) {
				if (b.position === 'system_start') continue
				const depth =
					b.position === 'end'
						? 0
						: b.position === 'before_body'
							? 1
							: (b.depth ?? 0)
				let i = Math.max(0, messages.length - depth)
				// Preserve the provider's indivisible tool call/result pairs.
				while (i > 0 && messages[i]?.role === 'toolResult') i--
				const slot = slots.get(i) ?? []
				slot.push({ role: b.role, content: b.text, timestamp: Date.now() })
				slots.set(i, slot)
			}
			const result: AgentMessage[] = []
			for (const [i, message] of messages.entries())
				result.push(...(slots.get(i) ?? []), message)
			return [...result, ...(slots.get(messages.length) ?? [])]
		},
	}
}

const readable =
	/^(\s*(?:@caption\s+|(?:[^\s:@]+(?:\s+\(inner\))?(?:\s+as\s+[^:]+?)?)?:[ \t]*))(.*?)([ \t]+(?:wait|cont))?([ \t]+#[^\s]+)?([ \t]*)$/u
export function replaceDraft(
	text: string,
	rules: readonly WriterReplacement[] = [],
): string {
	for (const rule of rules) {
		if (rule.enabled === false) continue
		const regex = new RegExp(rule.find, rule.flags || 'g')
		if (rule.scope === 'full_script') text = text.replace(regex, rule.replace)
		else
			text = text
				.split(/(\r?\n)/)
				.map((line) => {
					const match = readable.exec(line)
					if (!match) return line
					return (
						match[1] +
						match[2].replace(regex, rule.replace) +
						match.slice(3).join('')
					)
				})
				.join('')
	}
	return text
}
