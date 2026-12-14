import type { SchemaFragment } from './types'

export const sourceSchema: SchemaFragment = {
	id: 'source',
	statements: [],
	auxiliaryStatements: [
		`CREATE VIRTUAL TABLE IF NOT EXISTS source_paragraph USING fts5(
		text,
		work_id UNINDEXED,
		chapter_id UNINDEXED,
		paragraph_id UNINDEXED,
		tokenize = 'trigram'
	)`,
	],
}
