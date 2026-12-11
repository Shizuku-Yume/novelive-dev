import { randomUUID } from 'node:crypto'
import type { ProjectScope } from '@novelive/format/model'
import {
	type AnchorKind,
	type AssetDepicts,
	type AssetKind,
	type AssetRecord,
	type AssetVersionRecord,
	type DomainProject,
	isProjectRelativePath,
	type MessageFocus,
} from '../project'
import {
	type AssetRegistryEntry,
	resolveInheritedAssetRegistry,
	upsertWorkAssetRegistryEntry,
	withWorkAssetRegistryLock,
} from './registry'
import { convertToStandardWebp, DomainAssetError } from './webp'

const REGISTRY_ASSET_ID_RE =
	/^(?:cg-[a-z0-9][a-z0-9_-]*|[a-z0-9][a-z0-9_-]*(?:\/[a-z0-9][a-z0-9_-]*){1,2})$/

type RegistryEntryType = AssetRegistryEntry['type']

export interface RegisterPainterCandidateInput {
	workId: string
	volumeId: string
	assetId: string
	kind: AssetKind
	imageData?: Uint8Array
	filePath?: string
	baseAssetId?: string
	sessionId?: string
	entryId?: string
	promptSummary?: string
	inspectionSummary?: string
	adopt?: boolean
	depicts?: AssetDepicts
	aliases?: string[]
	actor?: string
	anchorId?: string
	focus?: MessageFocus
	signal?: AbortSignal
}

export interface RegisterPainterCandidateResult {
	asset: AssetRecord
	version: AssetVersionRecord
	previousVersionId?: string | null
	adopted: boolean
	width?: number
	height?: number
	staleDependentAssetIds: string[]
	syncEntryIds: string[]
}

export interface ReplaceAssetWithLocalUploadInput {
	workId: string
	volumeId: string
	assetId: string
	kind: AssetKind
	imageData: Uint8Array
	baseAssetId?: string
	actor?: string
	note?: string
	depicts?: AssetDepicts
	aliases?: string[]
	anchorId?: string
	focus?: MessageFocus
}

export interface ReplaceAssetWithLocalUploadResult {
	asset: AssetRecord
	version: AssetVersionRecord
	previousVersionId: string | null
	revision: number
	width: number
	height: number
	staleDependentAssetIds: string[]
	syncEntryIds: string[]
}

export interface RestoreAssetVersionInput {
	workId: string
	volumeId: string
	assetId: string
	versionId: string
	actor?: string
	anchorId?: string
	focus?: MessageFocus
}

export interface RestoreAssetVersionResult {
	asset: AssetRecord
	version: AssetVersionRecord
	previousVersionId: string | null
	revision: number
	staleDependentAssetIds: string[]
	syncEntryIds: string[]
}

export function isBaseCostumeSprite(assetId: string, kind: AssetKind): boolean {
	if (kind !== 'character') return false
	const segments = assetId.split('/').filter(Boolean)
	return segments.length === 2
}

function activeAssetPath(
	volumeId: string,
	workId: string,
	assetId: string,
): string {
	return `volumes/${volumeId}/works/${workId}/assets/${assetId}.webp`
}

function versionFilePath(
	volumeId: string,
	workId: string,
	assetId: string,
	versionId: string,
): string {
	const safeAssetSegment = assetId.replaceAll('/', '__')
	return `volumes/${volumeId}/works/${workId}/assets/versions/${safeAssetSegment}/${versionId}.webp`
}

function toRegistryEntryType(kind: AssetKind): RegistryEntryType | undefined {
	if (
		kind === 'character' ||
		kind === 'location' ||
		kind === 'cg' ||
		kind === 'expression' ||
		kind === 'variant'
	) {
		return kind
	}
	return undefined
}

function resolvePainterAnchor(
	kind: AssetKind,
	assetId: string,
	overrideAnchorId?: string,
): { anchorKind: AnchorKind; anchorId: string } {
	const firstSegment = assetId.split('/')[0] ?? assetId
	if (kind === 'character' || kind === 'expression') {
		return {
			anchorKind: 'character',
			anchorId: overrideAnchorId ?? firstSegment,
		}
	}
	if (kind === 'location' || kind === 'variant') {
		return {
			anchorKind: 'location',
			anchorId: overrideAnchorId ?? firstSegment,
		}
	}
	if (kind === 'cg') {
		return {
			anchorKind: 'cg',
			anchorId: overrideAnchorId ?? assetId,
		}
	}
	if (kind === 'style') {
		return {
			anchorKind: 'style',
			anchorId: overrideAnchorId ?? assetId,
		}
	}
	return {
		anchorKind: 'import',
		anchorId: overrideAnchorId ?? assetId,
	}
}

async function updateWorkRegistryForDrawnAsset(
	project: DomainProject,
	input: {
		volumeId: string
		workId: string
		assetId: string
		kind: AssetKind
		activePath: string
		depicts?: AssetDepicts | null
		aliases?: string[]
		signal?: AbortSignal
		fileWriter?: Pick<DomainProject, 'write'>
	},
): Promise<void> {
	const registryType = toRegistryEntryType(input.kind)
	if (!registryType || !REGISTRY_ASSET_ID_RE.test(input.assetId)) return

	const workScope: Extract<ProjectScope, { level: 'work' }> = {
		level: 'work',
		volumeId: input.volumeId,
		workId: input.workId,
	}
	const resolved = await resolveInheritedAssetRegistry(project, workScope)
	input.signal?.throwIfAborted()
	const previous = resolved.registry.entries.find(
		(entry) => entry.id === input.assetId,
	)
	const rawDepicts = input.depicts ?? previous?.depicts
	const depicts = rawDepicts
		? {
				characters: rawDepicts.characters ?? [],
				...(rawDepicts.location !== undefined
					? { location: rawDepicts.location }
					: {}),
			}
		: undefined

	await upsertWorkAssetRegistryEntry(
		project,
		workScope,
		{
			id: input.assetId,
			type: registryType,
			path: input.activePath,
			status: 'drawn',
			depicts,
			aliases: input.aliases ?? previous?.aliases ?? [],
		},
		input.signal,
		input.fileWriter,
	)
	input.signal?.throwIfAborted()
}

function markDependentAssetsStale(
	project: DomainProject,
	workId: string,
	assetId: string,
): string[] {
	const dependents = project.store.listDependentAssets(workId, assetId)
	const staleDependentAssetIds: string[] = []
	for (const dependent of dependents) {
		if (dependent.assetId === assetId) continue
		if (dependent.status === 'placeholder' || dependent.status === 'pending') {
			continue
		}
		project.store.updateAssetStatus(workId, dependent.assetId, 'stale', {
			bumpRevision: true,
		})
		staleDependentAssetIds.push(dependent.assetId)
	}
	return staleDependentAssetIds
}

export async function registerPainterCandidate(
	project: DomainProject,
	input: RegisterPainterCandidateInput,
): Promise<RegisterPainterCandidateResult> {
	if (!input.imageData && !input.filePath) {
		throw new DomainAssetError(
			'invalid_image',
			'Painter candidate requires either imageData or filePath',
			input.assetId,
		)
	}

	return project.locks.withLock(
		`asset:${input.workId}:${input.assetId}`,
		async () => {
			input.signal?.throwIfAborted()
			const versionId = randomUUID()
			const activePath = activeAssetPath(
				input.volumeId,
				input.workId,
				input.assetId,
			)
			let versionPath: string
			let webpBytes: Buffer | undefined
			let width: number | undefined
			let height: number | undefined

			if (input.imageData) {
				const converted = await convertToStandardWebp(input.imageData)
				webpBytes = converted.buffer
				width = converted.width
				height = converted.height
				versionPath = versionFilePath(
					input.volumeId,
					input.workId,
					input.assetId,
					versionId,
				)
			} else {
				const candidatePath = input.filePath as string
				if (!isProjectRelativePath(candidatePath)) {
					throw new DomainAssetError(
						'file_missing',
						`Candidate file path is not a valid project-relative path: ${candidatePath}`,
						candidatePath,
					)
				}
				if (!(await project.exists(candidatePath))) {
					throw new DomainAssetError(
						'file_missing',
						`Candidate file does not exist: ${candidatePath}`,
						candidatePath,
					)
				}
				versionPath = candidatePath
			}

			const register = () =>
				project.withFileRollback(input.signal, async (files) => {
					if (webpBytes) await files.writeFile(versionPath, webpBytes)
					if (input.adopt) {
						await files.writeFile(
							activePath,
							webpBytes ?? (await project.readFile(versionPath)),
						)
						await updateWorkRegistryForDrawnAsset(project, {
							volumeId: input.volumeId,
							workId: input.workId,
							assetId: input.assetId,
							kind: input.kind,
							activePath,
							depicts: input.depicts,
							aliases: input.aliases,
							signal: input.signal,
							fileWriter: files,
						})
					}
					input.signal?.throwIfAborted()
					return project.store.runInTransaction(() => {
						let asset = project.store.getAsset(input.workId, input.assetId)
						if (!asset) {
							asset = project.store.upsertAsset({
								workId: input.workId,
								assetId: input.assetId,
								kind: input.kind,
								scopeLevel: 'work',
								scopeId: input.workId,
								baseAssetId: input.baseAssetId,
								filePath: activePath,
								status: 'pending',
								depicts: input.depicts,
							})
						}

						const version = project.store.insertAssetVersion({
							versionId,
							workId: input.workId,
							assetId: input.assetId,
							origin: 'painter',
							sessionId: input.sessionId,
							entryId: input.entryId,
							filePath: versionPath,
							status: 'candidate',
							promptSummary: input.promptSummary,
							inspectionSummary: input.inspectionSummary,
						})

						if (!input.adopt) {
							return {
								asset,
								version,
								adopted: false,
								width,
								height,
								staleDependentAssetIds: [],
								syncEntryIds: [],
							}
						}

						const adopted = project.store.adoptAssetVersion(
							input.workId,
							input.assetId,
							versionId,
							{ activeFilePath: activePath },
						)
						const staleDependentAssetIds = markDependentAssetsStale(
							project,
							input.workId,
							input.assetId,
						)
						const anchor = resolvePainterAnchor(
							input.kind,
							input.assetId,
							input.anchorId,
						)
						const syncEntries = project.store.emitSyncEntry({
							workId: input.workId,
							sessionId: input.sessionId,
							targetRole: 'painter',
							anchorKind: anchor.anchorKind,
							anchorId: anchor.anchorId,
							actor: input.actor ?? 'painter',
							summary: {
								kind: 'asset_adopted',
								assetId: input.assetId,
								versionId,
								origin: 'painter',
								revision: adopted.asset.revision,
								staleDependentAssetIds,
							},
							focus: input.focus,
							alsoNotifyProducer: true,
						})
						return {
							asset: adopted.asset,
							version: adopted.version,
							previousVersionId: adopted.previousVersionId,
							adopted: true,
							width,
							height,
							staleDependentAssetIds,
							syncEntryIds: syncEntries.map((entry) => entry.entryId),
						}
					})
				})
			return input.adopt
				? withWorkAssetRegistryLock(project, input.workId, register)
				: register()
		},
	)
}

export async function replaceAssetWithLocalUpload(
	project: DomainProject,
	input: ReplaceAssetWithLocalUploadInput,
): Promise<ReplaceAssetWithLocalUploadResult> {
	return project.locks.withLock(
		`asset:${input.workId}:${input.assetId}`,
		async () => {
			const converted = await convertToStandardWebp(input.imageData)
			const versionId = randomUUID()
			const versionPath = versionFilePath(
				input.volumeId,
				input.workId,
				input.assetId,
				versionId,
			)
			const activePath = activeAssetPath(
				input.volumeId,
				input.workId,
				input.assetId,
			)

			await project.writeFile(versionPath, converted.buffer)
			await project.writeFile(activePath, converted.buffer)

			if (!project.store.getAsset(input.workId, input.assetId)) {
				project.store.upsertAsset({
					workId: input.workId,
					assetId: input.assetId,
					kind: input.kind,
					scopeLevel: 'work',
					scopeId: input.workId,
					baseAssetId: input.baseAssetId,
					filePath: activePath,
					status: 'placeholder',
					depicts: input.depicts,
				})
			}

			project.store.insertAssetVersion({
				versionId,
				workId: input.workId,
				assetId: input.assetId,
				origin: 'user',
				filePath: versionPath,
				status: 'candidate',
				promptSummary: input.note,
			})

			const adopted = project.store.adoptAssetVersion(
				input.workId,
				input.assetId,
				versionId,
				{ activeFilePath: activePath },
			)

			await updateWorkRegistryForDrawnAsset(project, {
				volumeId: input.volumeId,
				workId: input.workId,
				assetId: input.assetId,
				kind: input.kind,
				activePath,
				depicts: input.depicts,
				aliases: input.aliases,
			})

			const staleDependentAssetIds = markDependentAssetsStale(
				project,
				input.workId,
				input.assetId,
			)

			const anchor = resolvePainterAnchor(
				input.kind,
				input.assetId,
				input.anchorId,
			)
			const syncEntries = project.store.emitSyncEntry({
				workId: input.workId,
				targetRole: 'painter',
				anchorKind: anchor.anchorKind,
				anchorId: anchor.anchorId,
				actor: input.actor ?? 'user',
				summary: {
					kind: 'asset_replaced',
					assetId: input.assetId,
					versionId,
					origin: 'user',
					revision: adopted.asset.revision,
					staleDependentAssetIds,
					...(input.note ? { note: input.note } : {}),
				},
				focus: input.focus,
				alsoNotifyProducer: true,
			})

			return {
				asset: adopted.asset,
				version: adopted.version,
				previousVersionId: adopted.previousVersionId,
				revision: adopted.asset.revision,
				width: converted.width,
				height: converted.height,
				staleDependentAssetIds,
				syncEntryIds: syncEntries.map((entry) => entry.entryId),
			}
		},
	)
}

export async function restoreAssetVersion(
	project: DomainProject,
	input: RestoreAssetVersionInput,
): Promise<RestoreAssetVersionResult> {
	return project.locks.withLock(
		`asset:${input.workId}:${input.assetId}`,
		async () => {
			const existingAsset = project.store.getAsset(input.workId, input.assetId)
			if (!existingAsset) {
				throw new DomainAssetError(
					'asset_not_found',
					`Asset not found: ${input.assetId}`,
					input.assetId,
				)
			}

			const targetVersion = project.store.getAssetVersion(input.versionId)
			if (
				!targetVersion ||
				targetVersion.workId !== input.workId ||
				targetVersion.assetId !== input.assetId
			) {
				throw new DomainAssetError(
					'version_not_found',
					`Asset version not found for ${input.assetId}: ${input.versionId}`,
					input.versionId,
				)
			}

			if (!(await project.exists(targetVersion.filePath))) {
				throw new DomainAssetError(
					'file_missing',
					`Asset version file missing on disk: ${targetVersion.filePath}`,
					targetVersion.filePath,
				)
			}

			const versionBytes = await project.readFile(targetVersion.filePath)
			const activePath = activeAssetPath(
				input.volumeId,
				input.workId,
				input.assetId,
			)
			await project.writeFile(activePath, versionBytes)

			const adopted = project.store.adoptAssetVersion(
				input.workId,
				input.assetId,
				input.versionId,
				{ activeFilePath: activePath },
			)

			await updateWorkRegistryForDrawnAsset(project, {
				volumeId: input.volumeId,
				workId: input.workId,
				assetId: input.assetId,
				kind: existingAsset.kind,
				activePath,
				depicts: existingAsset.depicts,
			})

			const staleDependentAssetIds = markDependentAssetsStale(
				project,
				input.workId,
				input.assetId,
			)

			const anchor = resolvePainterAnchor(
				existingAsset.kind,
				input.assetId,
				input.anchorId,
			)
			const syncEntries = project.store.emitSyncEntry({
				workId: input.workId,
				targetRole: 'painter',
				anchorKind: anchor.anchorKind,
				anchorId: anchor.anchorId,
				actor: input.actor ?? 'user',
				summary: {
					kind: 'asset_restored',
					assetId: input.assetId,
					versionId: input.versionId,
					origin: targetVersion.origin,
					revision: adopted.asset.revision,
					staleDependentAssetIds,
				},
				focus: input.focus,
				alsoNotifyProducer: true,
			})

			return {
				asset: adopted.asset,
				version: adopted.version,
				previousVersionId: adopted.previousVersionId,
				revision: adopted.asset.revision,
				staleDependentAssetIds,
				syncEntryIds: syncEntries.map((entry) => entry.entryId),
			}
		},
	)
}

export function listAssetVersionHistory(
	project: DomainProject,
	workId: string,
	assetId: string,
): AssetVersionRecord[] {
	return project.store.listAssetVersions(workId, assetId)
}
