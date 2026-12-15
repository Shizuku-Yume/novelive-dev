// Event summaries can contain transport codes or old, serialized tool responses.
// Never echo those identifiers, even when opening an older project.
export function display(value?: string | null, alternative = '') {
	if (
		!value?.trim() ||
		/(?:^\s*[[{]|^scene |#\d{4}\b|\b(?:ch|v)\d{4}\b|cg-ch\d+|\b[a-z]+\/[a-z]+\/[a-z]+|[\da-f]{8}-[\da-f-]{27,}|\b[\da-f]{24,}\b|\b[a-z]+(?:_[a-z\d]+)+\b|\b[A-Z_]{3,}\b|\{"\w+":|\b(?:[a-z]+\.)+[a-z]+\b)/u.test(
			value,
		)
	)
		return alternative
	return value
}

// Strip redundant leading role prefix (e.g. "编剧 · …") and duplicate chapter numbers ("第 2 章「第二章 …」").
export function stripRolePrefix(value: string, roleLabel: string) {
	let text = value.trim()
	if (!text) return ''
	if (roleLabel && text.startsWith(roleLabel)) {
		const after = text.slice(roleLabel.length)
		const match = after.match(/^\s*[·•:：\-—]\s*(.+)$/u)
		if (match?.[1]) text = match[1]
	}
	const dupChapter = text.match(
		/^第\s*\d+\s*章\s*[「『](第[^」』]+章[^」』]*)[」』]$/u,
	)
	if (dupChapter) text = dupChapter[1]
	return text
}
