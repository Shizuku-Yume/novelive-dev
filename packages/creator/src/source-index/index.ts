export {
	backfillSourceIndex,
	markSourceIndexBackfilled,
	needsSourceIndexBackfill,
} from './backfill'
export {
	indexOmittedSource,
	OMITTED_CHAPTER_PREFIX,
	type OmittedLayoutChapter,
	type OmittedLayoutLike,
	type OmittedLayoutRange,
	type OmittedSourceSection,
	omittedOriginalChapters,
	projectOmittedSections,
} from './omitted'
export { readChapterParagraphs, SourceIndex } from './store'
export type {
	IndexedParagraph,
	SourceIndexParagraph,
	SourceIndexProject,
	SourceParagraphPage,
	SourceParagraphPageOptions,
	SourceParagraphRow,
	SourceSearchHit,
	SourceSearchOptions,
	SourceSearchPage,
} from './types'
