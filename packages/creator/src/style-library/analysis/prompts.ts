import { promptAssets } from '../../prompts/index.js'

export type LoadedPrompt = {
	id: string
	version: number
	inputs: readonly string[]
	body: string
	render(values: Record<string, string>): string
}

export class UnknownPromptError extends Error {
	constructor(id: string) {
		super(`Unknown prompt asset: ${id}`)
	}
}

export class InvalidPromptError extends Error {
	constructor(id: string, detail: string) {
		super(`Invalid prompt asset ${id}: ${detail}`)
	}
}

export class MissingPromptVariableError extends Error {
	constructor(id: string, variable: string) {
		super(`Prompt ${id} requires input variable {{${variable}}}`)
	}
}

function parseFrontmatter(
	id: string,
	text: string,
): {
	id: string
	version: number
	inputs: readonly string[]
	body: string
} {
	const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text)
	if (!match)
		throw new InvalidPromptError(id, 'missing frontmatter block (--- … ---)')
	const fields: Record<string, string> = {}
	for (const line of match[1].split(/\r?\n/)) {
		const entry = /^([a-z]+):\s*(.+)$/.exec(line.trim())
		if (!entry) continue
		fields[entry[1]] = entry[2].trim()
	}
	const version = Number(fields.version)
	if (!fields.id) throw new InvalidPromptError(id, 'frontmatter missing `id`')
	if (fields.id !== id)
		throw new InvalidPromptError(
			id,
			`frontmatter id ${fields.id} does not match the registry key`,
		)
	if (!Number.isSafeInteger(version) || version < 1)
		throw new InvalidPromptError(
			id,
			'frontmatter `version` must be a positive integer',
		)
	const rawInputs = fields.inputs?.trim()
	let inputs: unknown = []
	if (rawInputs) {
		inputs =
			rawInputs.startsWith('[') && !rawInputs.includes('"')
				? rawInputs
						.slice(1, rawInputs.endsWith(']') ? -1 : undefined)
						.split(',')
						.map((item) => item.trim())
						.filter((item) => item.length > 0)
				: JSON.parse(rawInputs)
	}
	if (!Array.isArray(inputs) || inputs.some((item) => typeof item !== 'string'))
		throw new InvalidPromptError(
			id,
			'frontmatter `inputs` must be an array of strings',
		)
	return {
		id,
		version,
		inputs: inputs as string[],
		body: text.slice(match[0].length),
	}
}

const cache = new Map<string, LoadedPrompt>()

export function loadPrompt(id: string): LoadedPrompt {
	const cached = cache.get(id)
	if (cached) return cached
	const text = promptAssets[id]
	if (text === undefined) throw new UnknownPromptError(id)
	const parsed = parseFrontmatter(id, text)
	const render = (values: Record<string, string>): string =>
		parsed.body.replace(
			/\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g,
			(_raw, name: string) => {
				const value = values[name]
				if (value === undefined) throw new MissingPromptVariableError(id, name)
				return value
			},
		)
	const loaded: LoadedPrompt = {
		id: parsed.id,
		version: parsed.version,
		inputs: parsed.inputs,
		body: parsed.body,
		render,
	}
	cache.set(id, loaded)
	return loaded
}
