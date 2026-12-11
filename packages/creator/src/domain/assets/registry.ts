import {
	type AssetRegistry,
	formatVersion,
	overlayEntries,
	type ProjectScope,
	projectFiles,
} from '@novelive/format/model'
import type { DomainProject } from '../project'

export type AssetRegistryEntry = AssetRegistry['entries'][number]

export interface ResolvedAssetRegistry {
	registry: AssetRegistry
	provenance: Record<string, ProjectScope['level']>
}

function scopeLevels(scope: ProjectScope): ProjectScope[] {
	if (scope.level === 'series') {
		return [{ level: 'series' }]
	}
	if (scope.level === 'volume') {
		return [{ level: 'series' }, { level: 'volume', volumeId: scope.volumeId }]
	}
	return [
		{ level: 'series' },
		{ level: 'volume', volumeId: scope.volumeId },
		scope,
	]
}

export async function resolveInheritedAssetRegistry(
	project: DomainProject,
	scope: ProjectScope,
): Promise<ResolvedAssetRegistry> {
	const scopes = scopeLevels(scope)
	const levels = await Promise.all(
		scopes.map(async (levelScope) => ({
			scope: levelScope,
			entries:
				(await project.readOptional(projectFiles.assetRegistry(levelScope)))
					?.entries ?? [],
		})),
	)
	const provenance: Record<string, ProjectScope['level']> = {}
	for (const level of levels) {
		for (const entry of level.entries) {
			provenance[entry.id] = level.scope.level
		}
	}
	return {
		registry: {
			formatVersion,
			entries: overlayEntries(...levels.map((level) => level.entries)),
		},
		provenance,
	}
}

export function withWorkAssetRegistryLock<T>(
	project: DomainProject,
	workId: string,
	apply: () => Promise<T>,
): Promise<T> {
	return project.locks.withLock(`asset-registry:${workId}`, apply)
}

export async function upsertWorkAssetRegistryEntry(
	project: DomainProject,
	scope: Extract<ProjectScope, { level: 'work' }>,
	entry: AssetRegistryEntry,
	signal?: AbortSignal,
	fileWriter?: Pick<DomainProject, 'write'>,
): Promise<AssetRegistry> {
	// Rollback callers hold this lock until both file and database changes settle.
	if (!fileWriter) {
		return withWorkAssetRegistryLock(project, scope.workId, () =>
			upsertWorkAssetRegistryEntry(project, scope, entry, signal, project),
		)
	}
	const doc = projectFiles.assetRegistry(scope)
	const existing = await project.readOptional(doc)
	signal?.throwIfAborted()
	const current = existing?.entries ?? []
	const index = current.findIndex((item) => item.id === entry.id)
	const nextEntries =
		index === -1
			? [...current, entry]
			: current.map((item, idx) => (idx === index ? entry : item))
	const nextRegistry: AssetRegistry = {
		formatVersion,
		entries: nextEntries,
	}
	signal?.throwIfAborted()
	await fileWriter.write(doc, nextRegistry, signal)
	return nextRegistry
}
