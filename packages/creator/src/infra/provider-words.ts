/** 供应商的原话，整理成一行给创作者看：去掉网址、密钥和 JSON 外壳。 */
export function providerWords(messages: readonly string[]): string | undefined {
	const raw = messages.find((text) => /\p{L}/u.test(text))
	if (!raw) return undefined
	const text = (/"message"\s*:\s*"((?:[^"\\]|\\.)+)"/.exec(raw)?.[1] ?? raw)
		.split(/\n\s*at\s/)[0]
		.replace(/\w+:\/\/\S+/g, '')
		.replace(
			/\b(?:bearer\s+\S+|(?:sk|key|token)[-_]\S+)|\b(?:api[-_ ]?key|authorization|secret|password|token)\s*[:=]\s*\S+/gi,
			'',
		)
		.replace(/[{}[\]"\\/_\s]+/g, ' ')
		.replace(/(?<=\w)\.(?=\w)/g, ' ')
		.trim()
	return text.length > 160 ? `${text.slice(0, 160)}…` : text || undefined
}
