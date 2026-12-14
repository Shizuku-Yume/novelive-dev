import { createHash, randomUUID } from 'node:crypto'
import type { ProjectScope } from '@novelive/format/model'
import sharp from 'sharp'
import type { ContentRef } from '../../contract'

import {
	type AnchorKind,
	type AssetDepicts,
	type AssetKind,
	type AssetRecord,
	commitDomainWrite,
	type DomainProject,
	isProjectRelativePath,
	type MessageFocus,
} from '../project'
import {
	type AssetCandidate,
	candidateFilesForTarget,
	createAssetCandidateGroup,
	decideAssetCandidateTarget,
	getActiveAssetCandidateGroup,
	getAssetCandidate,
	insertAssetCandidate,
	requireOpenCandidateTarget,
} from './candidates'
import { assetCardLabel } from './labels'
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

interface AssetTarget {
	workId: string
	volumeId: string
	assetId: string
	kind: AssetKind
	baseAssetId?: string
	depicts?: AssetDepicts | null
	aliases?: string[]
	actor?: string
	sessionId?: string
	anchorId?: string
	focus?: MessageFocus
	signal?: AbortSignal
	metadata?: Record<string, unknown>
}

export type RegisterPainterCandidateInput = AssetTarget & {
	groupId?: string
	targetRevision?: number
	candidateId?: string
	styleRef?: ContentRef | null
	baseRef?: ContentRef | null
	promptSummary?: string
	inspectionSummary?: string
	onRecord?: (candidate: AssetCandidate) => void
} & (
		| { imageData: Uint8Array; filePath?: never }
		| { filePath: string; imageData?: never }
	)

export interface RegisterPainterCandidateResult {
	asset: AssetRecord
	candidate: AssetCandidate
}

export interface ReplaceAssetWithLocalUploadInput extends AssetTarget {
	imageData: Uint8Array
	targetRevision: number
	filePath?: string
	expectedContentId?: string | null
	onRecord?: () => void
	note?: string
}

export interface FormalAssetWriteResult {
	asset: AssetRecord
	currentContent: ContentRef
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
		registryStatus: 'drawn' | 'placeholder' | 'needs_attention'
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
			status: input.registryStatus,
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

export function contentRefForBytes(
	path: string,
	bytes: Uint8Array,
): ContentRef {
	return {
		contentId: createHash('sha256').update(bytes).digest('hex'),
		path,
	}
}

export async function captureBaseContent(
	project: DomainProject,
	workId: string,
	baseAssetId: string | undefined,
): Promise<ContentRef | null> {
	if (baseAssetId === undefined) return null
	const base = project.store.getAsset(workId, baseAssetId)
	if (!base || !(await project.exists(base.filePath))) return null
	return contentRefForBytes(
		base.filePath,
		await project.readFile(base.filePath),
	)
}

export async function registerPainterCandidate(
	project: DomainProject,
	input: RegisterPainterCandidateInput,
): Promise<RegisterPainterCandidateResult> {
	return project.locks.withLock(
		`asset:${input.workId}:${input.assetId}`,
		async () => {
			const candidateId = input.candidateId ?? randomUUID()
			const activePath = activeAssetPath(
				input.volumeId,
				input.workId,
				input.assetId,
			)
			const files = new Map<string, Uint8Array>()
			let filePath: string
			if (input.imageData !== undefined) {
				const converted = await convertToStandardWebp(input.imageData)
				filePath = `volumes/${input.volumeId}/works/${input.workId}/candidates/${candidateId}.webp`
				files.set(filePath, converted.buffer)
			} else {
				filePath = input.filePath
				if (
					!isProjectRelativePath(filePath) ||
					!(await project.exists(filePath))
				) {
					throw new DomainAssetError(
						'file_missing',
						'候选图文件不存在',
						filePath,
					)
				}
				// Do not leave candidates pointing at a mutable official path.
				const candidatePath = `volumes/${input.volumeId}/works/${input.workId}/candidates/${candidateId}.webp`
				files.set(candidatePath, await project.readFile(filePath))
				filePath = candidatePath
			}
			const baseRef =
				input.baseRef === undefined
					? await captureBaseContent(project, input.workId, input.baseAssetId)
					: input.baseRef
			return commitDomainWrite(project, {
				files,
				record() {
					input.signal?.throwIfAborted()
					const groupId =
						input.groupId ??
						getActiveAssetCandidateGroup(project, input.workId) ??
						createAssetCandidateGroup(project, input.workId, [input.assetId])
					const asset =
						project.store.getAsset(input.workId, input.assetId) ??
						project.store.upsertAsset({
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
					const candidate: AssetCandidate = {
						candidateId,
						groupId,
						workId: input.workId,
						assetId: input.assetId,
						filePath,
						baseAssetId: input.baseAssetId ?? asset.baseAssetId,
						styleRef: input.styleRef ?? null,
						baseRef,
						targetRevision:
							input.targetRevision === 0 &&
							asset.status === 'pending' &&
							asset.revision === 1
								? 1
								: (input.targetRevision ?? asset.revision),
						sessionId: input.sessionId ?? null,
						promptSummary: input.promptSummary ?? null,
						inspectionSummary: input.inspectionSummary ?? null,
						state: 'pending',
						createdAt: Date.now(),
					}
					insertAssetCandidate(project, candidate)
					input.onRecord?.(candidate)
					return { asset, candidate }
				},
			})
		},
	)
}

export async function assetThumbnail(bytes: Uint8Array): Promise<string> {
	const buffer = await sharp(bytes)
		.resize({
			width: 240,
			height: 160,
			fit: 'inside',
			withoutEnlargement: true,
		})
		.webp()
		.toBuffer()
	return `data:image/webp;base64,${buffer.toString('base64')}`
}

async function writeFormalAssetLocked(
	project: DomainProject,
	input: AssetTarget & {
		bytes: Uint8Array
		targetRevision?: number
		filePath?: string
		expectedContentId?: string | null
		origin: 'candidate' | 'replacement' | 'placeholder'
		onRecord?: () => void
		needsAttention?: boolean
		note?: string
		candidate?: AssetCandidate
	},
): Promise<FormalAssetWriteResult> {
	const existing = project.store.getAsset(input.workId, input.assetId)
	if (
		input.targetRevision !== undefined &&
		input.targetRevision !== (existing?.revision ?? 0)
	) {
		throw new DomainAssetError(
			'candidate_stale',
			'素材在文件读取期间已更新，请刷新后再提交',
			input.assetId,
		)
	}
	const activePath =
		input.filePath ??
		activeAssetPath(input.volumeId, input.workId, input.assetId)
	const currentContent = contentRefForBytes(activePath, input.bytes)
	const files = new Map<string, string | Uint8Array | null>([
		[activePath, input.bytes],
	])
	if (input.candidate) {
		for (const path of candidateFilesForTarget(
			project,
			input.workId,
			input.candidate.groupId,
			input.assetId,
		)) {
			files.set(path, null)
		}
	}
	const afterThumbnail = await assetThumbnail(input.bytes)
	const previousPath = existing?.filePath ?? activePath
	const previousBytes = (await project.exists(previousPath))
		? await project.readFile(previousPath)
		: null
	if (
		input.expectedContentId !== undefined &&
		input.expectedContentId !==
			(previousBytes
				? contentRefForBytes(previousPath, previousBytes).contentId
				: null)
	) {
		throw new DomainAssetError(
			'candidate_stale',
			'当前图像已更新，请重新核对',
			input.assetId,
		)
	}
	const beforeThumbnail = previousBytes
		? await assetThumbnail(previousBytes)
		: null
	const assetStatus =
		input.origin === 'placeholder'
			? input.needsAttention
				? 'needs_attention'
				: 'placeholder'
			: 'drawn'
	await updateWorkRegistryForDrawnAsset(project, {
		volumeId: input.volumeId,
		workId: input.workId,
		assetId: input.assetId,
		kind: input.kind,
		activePath,
		depicts: input.depicts ?? existing?.depicts,
		aliases: input.aliases,
		signal: input.signal,
		registryStatus: assetStatus,
		fileWriter: {
			async write(file, value) {
				files.set(file.path, `${JSON.stringify(value, null, '\t')}\n`)
			},
		},
	})
	return commitDomainWrite(project, {
		files,
		record() {
			input.signal?.throwIfAborted()
			const asset = project.store.upsertAsset({
				workId: input.workId,
				assetId: input.assetId,
				kind: input.kind,
				scopeLevel: 'work',
				scopeId: input.workId,
				baseAssetId: input.baseAssetId ?? existing?.baseAssetId,
				filePath: activePath,
				status: assetStatus,
				currentContent,
				revision: (existing?.revision ?? 0) + 1,
				depicts: input.depicts ?? existing?.depicts,
				metadata: { ...existing?.metadata, ...input.metadata },
			})
			input.onRecord?.()
			if (input.candidate) {
				decideAssetCandidateTarget(
					project,
					input.workId,
					input.candidate.groupId,
					input.assetId,
					'adopted',
					input.candidate.candidateId,
				)
			}
			const staleDependentAssetIds =
				existing?.currentContent?.contentId === currentContent.contentId
					? []
					: markDependentAssetsStale(project, input.workId, input.assetId)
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
				actor: input.actor ?? 'user',
				focus: input.focus,
				alsoNotifyProducer: true,
				summary: {
					kind:
						input.origin === 'candidate'
							? 'asset_adopted'
							: input.origin === 'replacement'
								? 'asset_replaced'
								: 'asset_placeholder_fallback',
					assetId: input.assetId,
					currentContent,
					revision: asset.revision,
					staleDependentAssetIds,
					...(input.note ? { note: input.note } : {}),
				},
			})
			const card = {
				cardId: randomUUID(),
				kind: 'asset_preview',
				status: 'success',
				title:
					input.origin === 'placeholder' ? '已写入占位图' : '已写入正式素材',
				summary: assetCardLabel(input.assetId),
				assetIds: [input.assetId],
				change: {
					kind: 'image',
					before: beforeThumbnail,
					after: afterThumbnail,
				},
			}
			if (syncEntries.length === 0) {
				project.store.sessions.recordChange({
					workId: input.workId,
					role: 'painter',
					anchorKind: anchor.anchorKind,
					anchorId: anchor.anchorId,
					title: card.title,
					summary: card.summary,
					change: {
						kind: 'image',
						before: beforeThumbnail,
						after: afterThumbnail,
					},
				})
			}
			for (const { sessionId } of syncEntries) {
				project.store.appendSessionEntry({
					sessionId,
					kind: 'card',
					actor: input.actor ?? 'user',
					focus: input.focus ?? null,
					content: { format: 'ui-card-v1', card },
				})
			}
			return {
				asset,
				currentContent,
				revision: asset.revision,
				staleDependentAssetIds,
				syncEntryIds: syncEntries.map((entry) => entry.entryId),
			}
		},
	})
}

export async function replaceAssetWithLocalUpload(
	project: DomainProject,
	input: ReplaceAssetWithLocalUploadInput,
): Promise<FormalAssetWriteResult> {
	const converted = await convertToStandardWebp(input.imageData)
	return project.locks.withLock(`asset:${input.workId}:${input.assetId}`, () =>
		withWorkAssetRegistryLock(project, input.workId, () =>
			writeFormalAssetLocked(project, {
				...input,
				bytes: converted.buffer,
				origin: 'replacement',
			}),
		),
	)
}

export async function writeAssetPlaceholder(
	project: DomainProject,
	input: AssetTarget & {
		bytes: Uint8Array
		targetRevision?: number
		note?: string
		onRecord?: () => void
		needsAttention?: boolean
	},
): Promise<FormalAssetWriteResult> {
	return project.locks.withLock(`asset:${input.workId}:${input.assetId}`, () =>
		withWorkAssetRegistryLock(project, input.workId, () =>
			writeFormalAssetLocked(project, { ...input, origin: 'placeholder' }),
		),
	)
}

export async function adoptFormalAssetCandidate(
	project: DomainProject,
	input: Omit<AssetTarget, 'kind'> & {
		candidateId: string
		targetRevision?: number
		inspectionSummary?: string
	},
): Promise<FormalAssetWriteResult> {
	return project.locks.withLock(`asset:${input.workId}:${input.assetId}`, () =>
		withWorkAssetRegistryLock(project, input.workId, () =>
			adoptFormalAssetCandidateLocked(project, input),
		),
	)
}

async function adoptFormalAssetCandidateLocked(
	project: DomainProject,
	input: Omit<AssetTarget, 'kind'> & {
		candidateId: string
		targetRevision?: number
		inspectionSummary?: string
	},
): Promise<FormalAssetWriteResult> {
	{
		const candidate = getAssetCandidate(project, input.candidateId)
		const asset = project.store.getAsset(input.workId, input.assetId)
		if (
			!asset ||
			!candidate ||
			candidate.workId !== input.workId ||
			candidate.assetId !== input.assetId
		) {
			throw new DomainAssetError(
				'candidate_not_found',
				'找不到该资产的候选图',
				input.candidateId,
			)
		}
		if (candidate.state !== 'pending') {
			throw new DomainAssetError(
				'candidate_closed',
				'该候选图已处理',
				input.candidateId,
			)
		}
		requireOpenCandidateTarget(
			project,
			input.workId,
			candidate.groupId,
			input.assetId,
		)
		const currentBase = await captureBaseContent(
			project,
			input.workId,
			candidate.baseAssetId ?? undefined,
		)
		if (currentBase?.contentId !== candidate.baseRef?.contentId) {
			throw new DomainAssetError(
				'candidate_stale',
				'基准图已变，旧差分不能采用',
				input.candidateId,
			)
		}
		if (
			input.targetRevision !== undefined &&
			candidate.targetRevision !== input.targetRevision
		) {
			throw new DomainAssetError(
				'candidate_stale',
				'采用的目标修订与候选图不符',
				input.candidateId,
			)
		}
		const bytes = await project.readFile(candidate.filePath)
		return writeFormalAssetLocked(project, {
			...input,
			candidate,
			bytes,
			origin: 'candidate',
			kind: asset.kind,
			targetRevision: candidate.targetRevision,
			baseAssetId: candidate.baseAssetId ?? undefined,
			metadata: {
				...input.metadata,
				promptSummary: candidate.promptSummary,
				styleRef: candidate.styleRef,
				baseRef: candidate.baseRef,
				inspectionSummary:
					input.inspectionSummary ?? candidate.inspectionSummary,
			},
		})
	}
}
