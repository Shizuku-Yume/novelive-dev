import {
	arr,
	bool,
	compile,
	int,
	lit,
	map,
	nullable,
	obj,
	oneOf,
	opt,
	type Schema,
	type Static,
	str,
	union,
} from '@earendil-works/pi-schema'
import {
	assetRegistrySchema,
	characterSchema,
	entityId,
	foreshadowingEntrySchema,
	glossaryEntrySchema,
	locationSchema,
	relationSchema,
	styleSchema,
	timelineEntrySchema,
	workId,
} from '@novelive/format/model'
import { nonEmptyId, uiCardFieldSchema } from './refs'

// 画布与设定集资产分片：canvas 快照、资产版本、bible 资产 DTO 与命令。

export const canvasKindSchema = oneOf([
	'outline',
	'illustrations',
	'bible',
	'visual_finalize',
])
export type CanvasKindDto = Static<typeof canvasKindSchema>

export const canvasItemSchema = obj({
	itemId: nonEmptyId,
	kind: str(),
	title: str(),
	subtitle: opt(str()),
	status: oneOf([
		'draft',
		'ready',
		'pending',
		'approved',
		'rejected',
		'stale',
		'needs_attention',
	]),
	selected: opt(bool()),
	cachePath: opt(str()),
	attachmentUrl: opt(str()),
	assetId: opt(str()),
	chapterId: opt(entityId),
	seq: opt(int({ minimum: 1 })),
	revision: opt(int({ minimum: 0 })),
	meta: opt(arr(uiCardFieldSchema)),
})
export type CanvasItemDto = Static<typeof canvasItemSchema>

export const canvasSnapshotSchema = obj({
	workId,
	kind: canvasKindSchema,
	confirmed: bool(),
	title: str(),
	summary: opt(str()),
	items: arr(canvasItemSchema),
})
export type CanvasSnapshotDto = Static<typeof canvasSnapshotSchema>

export const assetVersionSchema = obj({
	versionId: nonEmptyId,
	workId,
	assetId: nonEmptyId,
	origin: oneOf(['painter', 'user']),
	sessionId: nullable(str()),
	entryId: nullable(str()),
	filePath: nonEmptyId,
	cachePath: opt(str()),
	status: oneOf(['candidate', 'adopted', 'rejected']),
	promptSummary: nullable(str()),
	inspectionSummary: nullable(str()),
	createdAt: int({ minimum: 0 }),
})
export type AssetVersionDto = Static<typeof assetVersionSchema>

export const bibleAssetSchema = obj({
	assetId: nonEmptyId,
	workId,
	kind: oneOf([
		'character',
		'location',
		'cg',
		'expression',
		'variant',
		'style',
		'illustration',
	]),
	scopeLevel: oneOf(['series', 'volume', 'work']),
	scopeId: nonEmptyId,
	baseAssetId: nullable(str()),
	filePath: nonEmptyId,
	cachePath: opt(str()),
	status: oneOf([
		'drawn',
		'pending',
		'placeholder',
		'stale',
		'needs_attention',
	]),
	activeVersionId: nullable(str()),
	revision: int({ minimum: 0 }),
	provenance: opt(oneOf(['series', 'volume', 'work'])),
	depicts: opt(
		nullable(
			obj({
				characters: opt(arr(str())),
				location: opt(str()),
			}),
		),
	),
	versions: arr(assetVersionSchema),
	updatedAt: int({ minimum: 0 }),
})
export type BibleAssetDto = Static<typeof bibleAssetSchema>

// --- Asset Events ---

export const assetChangedEventSchema = obj({
	type: lit('asset.changed'),
	payload: obj({
		workId,
		assetId: nonEmptyId,
		revision: int({ minimum: 0 }),
		kind: oneOf([
			'character',
			'location',
			'cg',
			'expression',
			'variant',
			'style',
			'illustration',
		]),
		reason: oneOf([
			'painted',
			'uploaded',
			'restored',
			'adopted',
			'placeholder',
			'stale',
		]),
		cachePath: opt(str()),
	}),
})
export type AssetChangedEvent = Static<typeof assetChangedEventSchema>
export const assetChangedEvent = compile(assetChangedEventSchema)

export const assetEventSchemas = {
	'asset.changed': assetChangedEventSchema,
} as const satisfies Record<string, Schema>

// --- Bible Asset detail & entry update schemas ---

const bibleCollectionSchema = oneOf([
	'character',
	'location',
	'relation',
	'timeline',
	'foreshadowing',
	'style',
	'glossary',
])

const bibleEntryPayloadSchema = union([
	characterSchema,
	locationSchema,
	relationSchema,
	timelineEntrySchema,
	foreshadowingEntrySchema,
	styleSchema,
	glossaryEntrySchema,
])

export const bibleAssetsListOutputSchema = obj({
	workId,
	volumeId: entityId,
	bible: obj({
		character: arr(characterSchema),
		location: arr(locationSchema),
		relation: arr(relationSchema),
		timeline: arr(timelineEntrySchema),
		foreshadowing: arr(foreshadowingEntrySchema),
		style: arr(styleSchema),
		glossary: arr(glossaryEntrySchema),
	}),
	provenance: obj({
		character: map(oneOf(['series', 'volume', 'work'])),
		location: map(oneOf(['series', 'volume', 'work'])),
		relation: map(oneOf(['series', 'volume', 'work'])),
		timeline: map(oneOf(['series', 'volume', 'work'])),
		foreshadowing: map(oneOf(['series', 'volume', 'work'])),
		style: map(oneOf(['series', 'volume', 'work'])),
		glossary: map(oneOf(['series', 'volume', 'work'])),
	}),
	assets: arr(bibleAssetSchema),
	registry: assetRegistrySchema,
	registryProvenance: map(oneOf(['series', 'volume', 'work'])),
})
export type BibleAssetsListOutput = Static<typeof bibleAssetsListOutputSchema>

// --- Canvas / Bible Assets Commands ---

export const canvasCommands = {
	'canvas.get': {
		input: obj({
			workId,
			kind: canvasKindSchema,
		}),
		output: canvasSnapshotSchema,
	},
	'canvas.confirm': {
		input: obj({
			workId,
			kind: canvasKindSchema,
			selectedIds: opt(arr(nonEmptyId)),
			note: opt(str()),
		}),
		output: canvasSnapshotSchema,
	},
}

export const bibleAssetsCommands = {
	'bibleAssets.list': {
		input: obj({
			workId,
			filter: opt(oneOf(['all', 'stale', 'placeholder', 'needs_attention'])),
		}),
		output: bibleAssetsListOutputSchema,
	},
	'bibleAssets.get': {
		input: obj({
			workId,
			assetId: nonEmptyId,
		}),
		output: obj({
			asset: bibleAssetSchema,
		}),
	},
	'bibleAssets.replaceUpload': {
		input: obj({
			workId,
			assetId: nonEmptyId,
			kind: opt(
				oneOf([
					'character',
					'location',
					'cg',
					'expression',
					'variant',
					'style',
					'illustration',
				]),
			),
			filename: opt(str({ minLength: 1 })),
			dataBase64: str({ minLength: 1 }),
			note: opt(str()),
		}),
		output: obj({
			asset: bibleAssetSchema,
			version: assetVersionSchema,
			staleDependentAssetIds: arr(str()),
		}),
	},
	'bibleAssets.restoreVersion': {
		input: obj({
			workId,
			assetId: nonEmptyId,
			versionId: nonEmptyId,
		}),
		output: obj({
			asset: bibleAssetSchema,
			version: assetVersionSchema,
			staleDependentAssetIds: arr(str()),
		}),
	},
	'bibleAssets.adoptCandidate': {
		input: obj({
			workId,
			assetId: nonEmptyId,
			versionId: nonEmptyId,
		}),
		output: obj({
			asset: bibleAssetSchema,
			version: assetVersionSchema,
		}),
	},
	'bibleAssets.sourcePage': {
		input: obj({
			workId,
			chapterId: opt(entityId),
			query: opt(str()),
			cursor: opt(str()),
			limit: opt(int({ minimum: 1, maximum: 50 })),
		}),
		output: obj({
			workId,
			chapters: arr(
				obj({
					chapterId: entityId,
					title: str(),
					seq: int({ minimum: 1 }),
				}),
			),
			items: arr(
				obj({
					chapterId: entityId,
					chapterTitle: str(),
					paragraphId: nonEmptyId,
					text: str(),
					snippet: str(),
				}),
			),
			nextCursor: nullable(str()),
		}),
	},
	'bibleAssets.updateEntry': {
		input: obj({
			workId,
			collection: bibleCollectionSchema,
			entry: bibleEntryPayloadSchema,
			targetScope: opt(oneOf(['series', 'volume', 'work'])),
		}),
		output: obj({
			collection: bibleCollectionSchema,
			entry: bibleEntryPayloadSchema,
			scopeLevel: oneOf(['series', 'volume', 'work']),
			workRevision: int({ minimum: 0 }),
			staleAssetIds: arr(str()),
		}),
	},
}
