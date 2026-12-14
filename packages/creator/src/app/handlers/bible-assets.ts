import type { DomainProject } from '../../domain'
import {
	type AssetCandidateGroup,
	type AssetReference,
	abandonAssetCandidateTarget,
	adoptFormalAssetCandidate,
	assetCardLabel,
	DomainProjectError,
	type FormalAssetWriteResult,
	getAssetCandidateGroup,
	listAssetReferences,
	listOpenAssetCandidateGroups,
	replaceAssetWithLocalUpload,
	resolveInheritedAssetRegistry,
	resolveInheritedBible,
	uploadAssetReference,
} from '../../domain'
import { bibleCitations } from '../../domain/source'
import { toBibleAssetDto } from './dto'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'

async function referenceDto(
	ctx: CrewHandlerContext,
	project: DomainProject,
	reference: AssetReference,
) {
	const cachePath = await ctx.copyProjectImageToCache(
		project,
		reference.filePath,
	)
	return {
		referenceId: reference.referenceId,
		filename: reference.filename,
		...(cachePath ? { cachePath } : {}),
	}
}

async function groupDto(
	ctx: CrewHandlerContext,
	project: DomainProject,
	group: AssetCandidateGroup,
) {
	return {
		...group,
		targets: await Promise.all(
			group.targets.map(async (target) => ({
				...target,
				candidates: await Promise.all(
					target.candidates.map(async (candidate) => {
						const cachePath = await ctx.copyProjectImageToCache(
							project,
							candidate.filePath,
						)
						return {
							candidateId: candidate.candidateId,
							targetRevision: candidate.targetRevision,
							baseRef: candidate.baseRef,
							styleRef: candidate.styleRef,
							state: candidate.state,
							...(cachePath ? { cachePath } : {}),
						}
					}),
				),
			})),
		),
	}
}

async function finishFormalWrite(
	ctx: CrewHandlerContext,
	project: DomainProject,
	result: FormalAssetWriteResult,
	reason: 'uploaded' | 'adopted',
) {
	const asset = await toBibleAssetDto(ctx, project, result.asset)
	ctx.publishWorkEvent(asset.workId, {
		type: 'asset.changed',
		payload: {
			workId: asset.workId,
			assetId: asset.assetId,
			revision: result.revision,
			kind: asset.kind,
			reason,
			...(asset.cachePath ? { cachePath: asset.cachePath } : {}),
		},
	})
	for (const assetId of result.staleDependentAssetIds) {
		const dependent = project.store.getAsset(asset.workId, assetId)
		if (!dependent) continue
		ctx.publishWorkEvent(asset.workId, {
			type: 'asset.changed',
			payload: {
				workId: asset.workId,
				assetId,
				revision: dependent.revision,
				kind: dependent.kind,
				reason: 'stale',
			},
		})
	}
	return {
		asset,
		currentContent: result.currentContent,
		staleDependentAssetIds: result.staleDependentAssetIds,
	}
}

export const bibleAssetsHandlerModule: CapabilityHandlerModule<CrewHandlerContext> =
	{
		capability: 'bibleAssets',
		register(registry, ctx) {
			registry.register('bibleAssets.list', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const resolvedBible = await resolveInheritedBible(project, {
						level: 'work',
						volumeId: work.volumeId,
						workId: input.workId,
					})
					const resolvedRegistry = await resolveInheritedAssetRegistry(
						project,
						{
							level: 'work',
							volumeId: work.volumeId,
							workId: input.workId,
						},
					)
					const allAssets = project.store.listAssets(input.workId)
					const filteredAssets =
						input.filter && input.filter !== 'all'
							? allAssets.filter((a) => a.status === input.filter)
							: allAssets
					const assetDtos = await Promise.all(
						filteredAssets.map((a) =>
							toBibleAssetDto(
								ctx,
								project,
								a,
								resolvedRegistry.provenance[a.assetId] ?? a.scopeLevel,
							),
						),
					)
					return {
						workId: input.workId,
						volumeId: work.volumeId,
						bible: {
							character: resolvedBible.character,
							location: resolvedBible.location,
							relation: resolvedBible.relation,
							timeline: resolvedBible.timeline,
							foreshadowing: resolvedBible.foreshadowing,
							style: resolvedBible.style,
							glossary: resolvedBible.glossary,
						},
						citations: bibleCitations(resolvedBible, work.revision),
						provenance: resolvedBible.provenance,
						assets: assetDtos,
						registry: resolvedRegistry.registry,
						registryProvenance: resolvedRegistry.provenance,
					}
				}),
			)

			registry.register('bibleAssets.get', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const asset = project.store.getAsset(input.workId, input.assetId)
					if (!asset) {
						throw new DomainProjectError(
							'not_found',
							`找不到美术资产「${assetCardLabel(input.assetId)}」`,
							input.assetId,
						)
					}
					return {
						asset: await toBibleAssetDto(ctx, project, asset),
						candidateGroupIds: listOpenAssetCandidateGroups(
							project,
							input.workId,
							input.assetId,
						),
						references: await Promise.all(
							listAssetReferences(project, input.workId, input.assetId).map(
								(ref) => referenceDto(ctx, project, ref),
							),
						),
					}
				}),
			)

			registry.register('bibleAssets.replaceUpload', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const existing = project.store.getAsset(input.workId, input.assetId)
					const kind = existing?.kind ?? input.kind
					if (!kind)
						throw new DomainProjectError(
							'invalid_document',
							'新素材需要指定素材类型。',
						)
					const imageData = Buffer.from(input.dataBase64, 'base64')
					const result = await replaceAssetWithLocalUpload(project, {
						anchorId: input.anchorId,
						workId: input.workId,
						volumeId: work.volumeId,
						assetId: input.assetId,
						kind,
						targetRevision: input.targetRevision,
						imageData,
						actor: 'user',
						...(input.note ? { note: input.note } : {}),
					})
					return finishFormalWrite(ctx, project, result, 'uploaded')
				}),
			)

			registry.register('bibleAssets.uploadReference', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work)
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					const reference = await uploadAssetReference(project, {
						workId: input.workId,
						volumeId: work.volumeId,
						assetId: input.assetId,
						filename: input.filename,
						targetRevision: input.targetRevision,
						imageData: Buffer.from(input.dataBase64, 'base64'),
					})
					return { reference: await referenceDto(ctx, project, reference) }
				}),
			)

			registry.register('bibleAssets.listReferences', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					return {
						references: await Promise.all(
							listAssetReferences(project, input.workId, input.assetId).map(
								(ref) => referenceDto(ctx, project, ref),
							),
						),
					}
				}),
			)

			registry.register('bibleAssets.candidateGroup', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					return groupDto(
						ctx,
						project,
						getAssetCandidateGroup(project, input.workId, input.groupId),
					)
				}),
			)

			registry.register('bibleAssets.abandonCandidate', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					return groupDto(
						ctx,
						project,
						await abandonAssetCandidateTarget(
							project,
							input.workId,
							input.groupId,
							input.assetId,
						),
					)
				}),
			)

			registry.register('bibleAssets.adoptCandidate', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work)
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					const result = await adoptFormalAssetCandidate(project, {
						...input,
						volumeId: work.volumeId,
						actor: 'user',
					})
					return finishFormalWrite(ctx, project, result, 'adopted')
				}),
			)
		},
	}
