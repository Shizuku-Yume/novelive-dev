import { compile } from '@earendil-works/pi-schema'
import {
	type Character,
	characterSchema,
	type ForeshadowingEntry,
	foreshadowingEntrySchema,
	formatVersion,
	glossaryEntrySchema,
	type Location,
	locationSchema,
	overlayEntries,
	type ProjectDocument,
	type ProjectScope,
	projectFiles,
	type Relation,
	relationSchema,
	type Style,
	styleSchema,
	type TimelineEntry,
	timelineEntrySchema,
} from '@novelive/format/model'
import {
	type DomainProject,
	DomainProjectError,
	type MessageFocus,
} from '../project'
import {
	type BibleCollectionName,
	type GlossaryEntry,
	scopeLevels,
} from './resolve'
import { propagateVisualStaleness, type VisualBibleSnapshot } from './staleness'

export interface WorkTarget {
	volumeId: string
	workId: string
}

export interface BibleWriteOptions {
	targetScope?: ProjectScope
	actor?: string
	sessionId?: string
	focus?: MessageFocus
	emitSync?: boolean
}

export type BibleEntryByCollection = {
	character: Character
	location: Location
	relation: Relation
	timeline: TimelineEntry
	foreshadowing: ForeshadowingEntry
	style: Style
	glossary: GlossaryEntry
}

export type ManualBibleEditInput<
	C extends BibleCollectionName = BibleCollectionName,
> = {
	[K in BibleCollectionName]: {
		collection: K
		target: WorkTarget
		entry: BibleEntryByCollection[K]
	} & BibleWriteOptions
}[C]

export interface ManualBibleEditResult<
	C extends BibleCollectionName = BibleCollectionName,
> {
	scope: ProjectScope
	entry: BibleEntryByCollection[C]
	previousEntry: BibleEntryByCollection[C] | undefined
	workRevision: number
	staleAssetIds: string[]
	syncEntryIds: string[]
}

interface CompiledEntryValidator {
	check(value: unknown): boolean
	errors(value: unknown): Iterable<{ path: string; message: string }>
}

const entryValidators: Record<BibleCollectionName, CompiledEntryValidator> = {
	character: compile(characterSchema),
	location: compile(locationSchema),
	relation: compile(relationSchema),
	timeline: compile(timelineEntrySchema),
	foreshadowing: compile(foreshadowingEntrySchema),
	style: compile(styleSchema),
	glossary: compile(glossaryEntrySchema),
}

function validateEntry<C extends BibleCollectionName>(
	collection: C,
	entry: BibleEntryByCollection[C],
): BibleEntryByCollection[C] {
	const validator = entryValidators[collection]
	if (!validator.check(entry)) {
		const issues = [...validator.errors(entry)]
			.slice(0, 3)
			.map((err) => `${err.path || '<root>'}: ${err.message}`)
			.join('; ')
		throw new DomainProjectError(
			'invalid_document',
			`Invalid ${collection} bible entry: ${issues}`,
			entry.id,
		)
	}
	return entry
}

function defaultWriteScope(
	target: WorkTarget,
	targetScope?: ProjectScope,
): ProjectScope {
	return (
		targetScope ?? {
			level: 'work',
			volumeId: target.volumeId,
			workId: target.workId,
		}
	)
}

function scopeKey(scope: ProjectScope): string {
	if (scope.level === 'series') return 'series'
	if (scope.level === 'volume') return `volume:${scope.volumeId}`
	return `work:${scope.volumeId}:${scope.workId}`
}

async function persistScopedOverride<T extends { id: string }>(
	project: DomainProject,
	writeScope: ProjectScope,
	docForScope: (
		scope: ProjectScope,
	) => ProjectDocument<{ formatVersion: typeof formatVersion; entries: T[] }>,
	entry: T,
): Promise<T | undefined> {
	const levels = await Promise.all(
		scopeLevels(writeScope).map(
			async (levelScope) =>
				(await project.readOptional(docForScope(levelScope)))?.entries ?? [],
		),
	)
	const previousEntry = overlayEntries(...levels).find(
		(item) => item.id === entry.id,
	)
	const doc = docForScope(writeScope)
	const existingLocal = await project.readOptional(doc)
	const nextEntries = upsertEntry(existingLocal?.entries ?? [], entry)
	await project.write(doc, {
		formatVersion,
		entries: nextEntries,
	})
	return previousEntry
}

function upsertEntry<T extends { id: string }>(
	entries: readonly T[],
	next: T,
): T[] {
	const index = entries.findIndex((item) => item.id === next.id)
	if (index === -1) return [...entries, next]
	const updated = [...entries]
	updated[index] = next
	return updated
}

export async function applyManualBibleEdit<C extends BibleCollectionName>(
	project: DomainProject,
	input: ManualBibleEditInput<C>,
): Promise<ManualBibleEditResult<C>> {
	const writeScope = defaultWriteScope(input.target, input.targetScope)
	const entryLockKey = `bible:${input.target.workId}:${input.collection}:${input.entry.id}`

	return project.locks.withLock(entryLockKey, async () => {
		const isSharedCollectionFile =
			input.collection !== 'character' && input.collection !== 'location'
		const runEdit = async (): Promise<ManualBibleEditResult<C>> => {
			const validatedEntry = validateEntry(input.collection, input.entry)
			let previousEntry: BibleEntryByCollection[C] | undefined
			const narrowed = input as ManualBibleEditInput
			switch (narrowed.collection) {
				case 'character':
					previousEntry = (await persistScopedOverride(
						project,
						writeScope,
						(scope) => projectFiles.character(scope, narrowed.entry.id),
						validatedEntry as Character,
					)) as BibleEntryByCollection[C] | undefined
					break
				case 'location':
					previousEntry = (await persistScopedOverride(
						project,
						writeScope,
						(scope) => projectFiles.location(scope, narrowed.entry.id),
						validatedEntry as Location,
					)) as BibleEntryByCollection[C] | undefined
					break
				case 'relation':
					previousEntry = (await persistScopedOverride(
						project,
						writeScope,
						(scope) => projectFiles.relations(scope),
						validatedEntry as Relation,
					)) as BibleEntryByCollection[C] | undefined
					break
				case 'timeline':
					previousEntry = (await persistScopedOverride(
						project,
						writeScope,
						(scope) => projectFiles.timeline(scope),
						validatedEntry as TimelineEntry,
					)) as BibleEntryByCollection[C] | undefined
					break
				case 'foreshadowing':
					previousEntry = (await persistScopedOverride(
						project,
						writeScope,
						(scope) => projectFiles.foreshadowing(scope),
						validatedEntry as ForeshadowingEntry,
					)) as BibleEntryByCollection[C] | undefined
					break
				case 'style':
					previousEntry = (await persistScopedOverride(
						project,
						writeScope,
						(scope) => projectFiles.style(scope),
						validatedEntry as Style,
					)) as BibleEntryByCollection[C] | undefined
					break
				case 'glossary':
					previousEntry = (await persistScopedOverride(
						project,
						writeScope,
						(scope) => projectFiles.glossary(scope),
						validatedEntry as GlossaryEntry,
					)) as BibleEntryByCollection[C] | undefined
					break
			}
			let staleAssetIds: string[] = []
			if (input.collection === 'character') {
				const beforeSnapshot: VisualBibleSnapshot = {
					character: previousEntry ? [previousEntry as Character] : [],
					location: [],
				}
				const afterSnapshot: VisualBibleSnapshot = {
					character: [validatedEntry as Character],
					location: [],
				}
				staleAssetIds = await propagateVisualStaleness(project, {
					workId: input.target.workId,
					volumeId: input.target.volumeId,
					before: beforeSnapshot,
					after: afterSnapshot,
				})
			} else if (input.collection === 'location') {
				const beforeSnapshot: VisualBibleSnapshot = {
					character: [],
					location: previousEntry ? [previousEntry as Location] : [],
				}
				const afterSnapshot: VisualBibleSnapshot = {
					character: [],
					location: [validatedEntry as Location],
				}
				staleAssetIds = await propagateVisualStaleness(project, {
					workId: input.target.workId,
					volumeId: input.target.volumeId,
					before: beforeSnapshot,
					after: afterSnapshot,
				})
			}

			const workRevision = project.store.bumpWorkRevision(input.target.workId)

			const syncEntries =
				input.emitSync === false
					? []
					: project.store.emitSyncEntry({
							workId: input.target.workId,
							sessionId: input.sessionId,
							targetRole: 'archivist',
							actor: input.actor ?? 'user',
							summary: {
								kind: 'bible_edit',
								collection: input.collection,
								entryId: validatedEntry.id,
								scope: writeScope.level,
								workRevision,
								staleAssetIds,
							},
							focus: input.focus,
							alsoNotifyProducer: true,
						})

			return {
				scope: writeScope,
				entry: validatedEntry,
				previousEntry,
				workRevision,
				staleAssetIds,
				syncEntryIds: syncEntries.map((entry) => entry.entryId),
			}
		}

		if (isSharedCollectionFile) {
			const fileLockKey = `bible-file:${input.target.workId}:${scopeKey(writeScope)}:${input.collection}`
			return project.locks.withLock(fileLockKey, runEdit)
		}
		return runEdit()
	})
}

export function saveCharacterOverride(
	project: DomainProject,
	target: WorkTarget,
	entry: Character,
	options?: BibleWriteOptions,
): Promise<ManualBibleEditResult<'character'>> {
	return applyManualBibleEdit(project, {
		collection: 'character',
		target,
		entry,
		...options,
	})
}

export function saveLocationOverride(
	project: DomainProject,
	target: WorkTarget,
	entry: Location,
	options?: BibleWriteOptions,
): Promise<ManualBibleEditResult<'location'>> {
	return applyManualBibleEdit(project, {
		collection: 'location',
		target,
		entry,
		...options,
	})
}

export function saveRelationOverride(
	project: DomainProject,
	target: WorkTarget,
	entry: Relation,
	options?: BibleWriteOptions,
): Promise<ManualBibleEditResult<'relation'>> {
	return applyManualBibleEdit(project, {
		collection: 'relation',
		target,
		entry,
		...options,
	})
}

export function saveTimelineOverride(
	project: DomainProject,
	target: WorkTarget,
	entry: TimelineEntry,
	options?: BibleWriteOptions,
): Promise<ManualBibleEditResult<'timeline'>> {
	return applyManualBibleEdit(project, {
		collection: 'timeline',
		target,
		entry,
		...options,
	})
}

export function saveForeshadowingOverride(
	project: DomainProject,
	target: WorkTarget,
	entry: ForeshadowingEntry,
	options?: BibleWriteOptions,
): Promise<ManualBibleEditResult<'foreshadowing'>> {
	return applyManualBibleEdit(project, {
		collection: 'foreshadowing',
		target,
		entry,
		...options,
	})
}

export function saveStyleOverride(
	project: DomainProject,
	target: WorkTarget,
	entry: Style,
	options?: BibleWriteOptions,
): Promise<ManualBibleEditResult<'style'>> {
	return applyManualBibleEdit(project, {
		collection: 'style',
		target,
		entry,
		...options,
	})
}

export function saveGlossaryOverride(
	project: DomainProject,
	target: WorkTarget,
	entry: GlossaryEntry,
	options?: BibleWriteOptions,
): Promise<ManualBibleEditResult<'glossary'>> {
	return applyManualBibleEdit(project, {
		collection: 'glossary',
		target,
		entry,
		...options,
	})
}
