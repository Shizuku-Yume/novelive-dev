/**
 * Full-text index over every source paragraph of every work in the project.
 *
 * Uses SQLite FTS5 with the `trigram` tokenizer: tokens are overlapping
 * character trigrams covering the whole text (including punctuation), so a
 * query token of three or more characters matches exactly the paragraphs
 * containing it as a substring — for CJK regardless of word boundaries, for
 * latin text case-insensitively inside words.
 *
 * Trigram indexing cannot express tokens shorter than three characters at
 * all (a 1–2 character query never matches). Those tokens are therefore
 * verified as plain substrings over the candidate rows in JS — and so are
 * the long tokens, so multi-token queries keep exact AND-of-substrings
 * semantics no matter how the tokens mix lengths. When no token reaches
 * three characters the scan covers all rows of the work (correct, slower).
 */

export interface SourceParagraphRow {
	chapterId: string
	paragraphId: string
	text: string
	rank: number
}

export interface SourceSearchHit {
	chapterId: string
	paragraphId: string
	text: string
	snippet: string
	rank: number
}

export interface SourceSearchOptions {
	chapterIds?: readonly string[]
	limit?: number
	cursor?: string
}

export interface SourceSearchPage {
	hits: SourceSearchHit[]
	cursor?: string
}

export interface IndexedParagraph {
	rowid: number
	chapterId: string
	paragraphId: string
	text: string
}

export interface SourceParagraphPageOptions {
	anchorParagraphId?: string
	before?: number
	after?: number
	limit?: number
	cursor?: string
}

export interface SourceParagraphPage {
	paragraphs: IndexedParagraph[]
	anchorIndex?: number
	hasBefore: boolean
	hasAfter: boolean
	cursor?: string
}

export type SourceIndexParagraph = { id: string; text: string }
