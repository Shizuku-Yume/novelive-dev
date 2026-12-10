import {
	type AnchorKindDto,
	type BibleAssetDto,
	type BibleAssetsListOutput,
	type CanvasSnapshotDto,
	type CrewRoleDto,
	commandError,
	type MessageFocusDto,
	type MessageFocusKindDto,
} from '@novelive/creator/contract'
import { Check } from 'lucide-react'
import {
	startTransition,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../../components'
import type {
	DossierJumpRole,
	DossierScopeLevel,
	OutlineRowDraft,
} from '../../features/shared-dossier'
import {
	type AssetLabelInfo,
	assetLabelInfoFromBible,
	formatAssetLabel,
} from '../../format/asset'
import type { HumanizedError } from '../../format/errors'
import { scoped } from '../../i18n'
import { crewRoute } from '../../routes/production'
import { bibleError } from './bible-error'
import type { Bible } from './bibleHelpers'
import type { CategoryKey } from './categories'

const t = scoped('bible')

export type BibleStatusFilter =
	| 'all'
	| 'stale'
	| 'placeholder'
	| 'pending'
	| 'conflict'

export type BibleCollectionKey =
	| 'character'
	| 'location'
	| 'relation'
	| 'timeline'
	| 'foreshadowing'
	| 'style'
	| 'glossary'

export interface StaleAssetNotice {
	sourceAssetId: string
	sourceLabel: string
	staleAssetIds: string[]
	staleLabels: string[]
}

export interface JumpToAgentParams {
	role: CrewRoleDto
	anchorKind: AnchorKindDto
	anchorId: string
	title?: string
	focusKind?: MessageFocusKindDto
	focusId?: string
	focusLabel?: string
}

export function assetMatchesStatusFilter(
	asset: BibleAssetDto,
	filter: BibleStatusFilter,
): boolean {
	switch (filter) {
		case 'all':
			return true
		case 'stale':
			return asset.status === 'stale'
		case 'placeholder':
			return (
				asset.status === 'placeholder' || asset.status === 'needs_attention'
			)
		case 'pending':
			return (
				asset.status === 'pending' ||
				asset.versions.some((version) => version.status === 'candidate')
			)
		case 'conflict':
			return false
	}
}

export function canvasItemMatchesStatusFilter(
	item: CanvasSnapshotDto['items'][number],
	filter: BibleStatusFilter,
): boolean {
	switch (filter) {
		case 'all':
			return true
		case 'stale':
			return item.status === 'stale'
		case 'placeholder':
			return item.status === 'needs_attention'
		case 'pending':
			return (
				item.status === 'pending' ||
				item.status === 'ready' ||
				item.status === 'draft'
			)
		case 'conflict':
			return false
	}
}

function inferAssetKind(
	assetId: string,
	assets: readonly BibleAssetDto[],
): BibleAssetDto['kind'] | undefined {
	const found = assets.find((item) => item.assetId === assetId)
	if (found) return found.kind
	if (assetId.startsWith('cg-')) return 'cg'
	if (assetId === 'style' || assetId.startsWith('style/')) return 'style'
	if (assetId.startsWith('ill-') || assetId.startsWith('illustration')) {
		return 'illustration'
	}
	return undefined
}

export function assetAnchorFor(
	assetId: string,
	kind?: BibleAssetDto['kind'],
): { anchorKind: AnchorKindDto; anchorId: string } {
	const resolvedKind =
		kind ??
		(assetId.startsWith('cg-')
			? 'cg'
			: assetId === 'style' || assetId.startsWith('style/')
				? 'style'
				: 'character')
	switch (resolvedKind) {
		case 'character':
		case 'expression':
			return {
				anchorKind: 'character',
				anchorId: assetId.split('/')[0] || assetId,
			}
		case 'location':
		case 'variant':
			return {
				anchorKind: 'location',
				anchorId: assetId.split('/')[0] || assetId,
			}
		case 'cg':
			return {
				anchorKind: 'cg',
				anchorId: assetId,
			}
		case 'style':
			return {
				anchorKind: 'style',
				anchorId: assetId || 'style',
			}
		case 'illustration':
			return {
				anchorKind: 'style',
				anchorId: assetId || 'style',
			}
	}
}

async function fileToBase64(file: File): Promise<string> {
	const buffer = await file.arrayBuffer()
	const bytes = new Uint8Array(buffer)
	const chunkSize = 0x8000
	let binary = ''
	for (let index = 0; index < bytes.length; index += chunkSize) {
		const slice = bytes.subarray(index, index + chunkSize)
		binary += String.fromCharCode(...slice)
	}
	return btoa(binary)
}

export function useBibleAssetsHub({
	workId,
	volumeId,
	category,
	bible,
	onBibleMutate,
	onError,
	onAssetUpdated,
}: {
	workId: string | undefined
	volumeId: string
	category: CategoryKey
	bible: Bible | undefined
	onBibleMutate: () => void
	onError: (err: HumanizedError | undefined) => void
	onAssetUpdated?: (assetId: string, cachePath: string | null) => void
}) {
	const toast = useToast()
	const navigate = useNavigate()

	const [assetsOutput, setAssetsOutput] =
		useState<BibleAssetsListOutput | null>(null)
	const [outlineCanvas, setOutlineCanvas] = useState<CanvasSnapshotDto | null>(
		null,
	)
	const [illustrationsCanvas, setIllustrationsCanvas] =
		useState<CanvasSnapshotDto | null>(null)
	const [canvasConfirmBusy, setCanvasConfirmBusy] = useState(false)
	const [statusFilter, setStatusFilter] = useState<BibleStatusFilter>('all')
	const [staleNotice, setStaleNotice] = useState<StaleAssetNotice | null>(null)
	const [producerOpen, setProducerOpen] = useState(false)
	const [producerFocus, setProducerFocus] = useState<MessageFocusDto | null>(
		null,
	)

	const onErrorRef = useRef(onError)
	onErrorRef.current = onError
	const onAssetUpdatedRef = useRef(onAssetUpdated)
	onAssetUpdatedRef.current = onAssetUpdated

	const refreshAssets = useCallback(async () => {
		if (!workId) return null
		try {
			const res = await window.novelive.call('bibleAssets.list', { workId })
				.promise
			setAssetsOutput(res)
			return res
		} catch (failure: unknown) {
			if (!commandError.check(failure) || failure.code !== 'cancelled') {
				onErrorRef.current(bibleError(failure))
			}
			return null
		}
	}, [workId])

	const refreshCanvas = useCallback(
		async (kind: 'outline' | 'illustrations') => {
			if (!workId) return null
			try {
				const res = await window.novelive.call('canvas.get', { workId, kind })
					.promise
				if (kind === 'outline') setOutlineCanvas(res)
				else setIllustrationsCanvas(res)
				return res
			} catch (failure: unknown) {
				if (
					commandError.check(failure) &&
					(failure.code === 'not_found' || failure.code === 'cancelled')
				) {
					return null
				}
				return null
			}
		},
		[workId],
	)

	// 初始拉取 bibleAssets.list 与画布状态，并订阅 asset.changed / bible.changed
	useEffect(() => {
		if (!workId) return
		let active = true
		const loadAll = () => {
			void refreshAssets()
			void refreshCanvas('outline')
			void refreshCanvas('illustrations')
		}
		loadAll()
		const offReady = window.novelive.on('creator.ready', () => {
			if (active) loadAll()
		})
		const offEvent = window.novelive.on('event', (envelope) => {
			if (!active || envelope.scope !== 'work' || envelope.scopeId !== workId)
				return
			const event = envelope.event
			if (event.type === 'asset.changed') {
				if (event.payload.cachePath !== undefined) {
					onAssetUpdatedRef.current?.(
						event.payload.assetId,
						event.payload.cachePath ?? null,
					)
				}
				startTransition(() => {
					void refreshAssets()
				})
				return
			}
			if (event.type === 'bible.changed') {
				startTransition(() => {
					void refreshAssets()
					void refreshCanvas('outline')
				})
			}
		})
		return () => {
			active = false
			offReady()
			offEvent()
		}
	}, [workId, refreshAssets, refreshCanvas])

	// 切到剧情骨架 / CG 与插图页签时按需刷新画布
	useEffect(() => {
		if (!workId) return
		if (category === 'outline') void refreshCanvas('outline')
		else if (category === 'cgs') void refreshCanvas('illustrations')
	}, [workId, category, refreshCanvas])

	const assets = assetsOutput?.assets ?? []

	const assetInfo = useMemo<AssetLabelInfo>(() => {
		const chars = bible?.characters ?? assetsOutput?.bible.character ?? []
		const locs = bible?.locations ?? assetsOutput?.bible.location ?? []
		return assetLabelInfoFromBible({
			characters: chars,
			locations: locs,
		})
	}, [bible?.characters, bible?.locations, assetsOutput?.bible])

	const provenanceFor = useCallback(
		(
			collection: BibleCollectionKey,
			entryId: string,
		): DossierScopeLevel | undefined => {
			return assetsOutput?.provenance[collection]?.[entryId]
		},
		[assetsOutput],
	)

	const buildStaleNotice = useCallback(
		(sourceAssetId: string, staleIds: readonly string[]): StaleAssetNotice => ({
			sourceAssetId,
			sourceLabel: formatAssetLabel(sourceAssetId, assetInfo),
			staleAssetIds: [...staleIds],
			staleLabels: staleIds.map((id) => formatAssetLabel(id, assetInfo)),
		}),
		[assetInfo],
	)

	const replaceUpload = useCallback(
		async (assetId: string, file: File) => {
			if (!workId) return
			onError(undefined)
			try {
				const dataBase64 = await fileToBase64(file)
				const kind = inferAssetKind(assetId, assets)
				const res = await window.novelive.call('bibleAssets.replaceUpload', {
					workId,
					assetId,
					...(kind ? { kind } : {}),
					filename: file.name,
					dataBase64,
				}).promise
				onAssetUpdated?.(assetId, res.asset.cachePath ?? null)
				await refreshAssets()
				toast(t('已替换上传版本。'), Check)
				if (res.staleDependentAssetIds.length > 0) {
					setStaleNotice(buildStaleNotice(assetId, res.staleDependentAssetIds))
				}
			} catch (failure: unknown) {
				onError(bibleError(failure))
			}
		},
		[
			workId,
			assets,
			onError,
			onAssetUpdated,
			refreshAssets,
			toast,
			buildStaleNotice,
		],
	)

	const restoreVersion = useCallback(
		async (assetId: string, versionId: string) => {
			if (!workId) return
			onError(undefined)
			try {
				const res = await window.novelive.call('bibleAssets.restoreVersion', {
					workId,
					assetId,
					versionId,
				}).promise
				onAssetUpdated?.(assetId, res.asset.cachePath ?? null)
				await refreshAssets()
				toast(t('已恢复所选版本。'), Check)
				if (res.staleDependentAssetIds.length > 0) {
					setStaleNotice(buildStaleNotice(assetId, res.staleDependentAssetIds))
				}
			} catch (failure: unknown) {
				onError(bibleError(failure))
			}
		},
		[workId, onError, onAssetUpdated, refreshAssets, toast, buildStaleNotice],
	)

	const adoptCandidate = useCallback(
		async (assetId: string, versionId: string) => {
			if (!workId) return
			onError(undefined)
			try {
				const res = await window.novelive.call('bibleAssets.adoptCandidate', {
					workId,
					assetId,
					versionId,
				}).promise
				onAssetUpdated?.(assetId, res.asset.cachePath ?? null)
				await refreshAssets()
				toast(t('已设为定稿版本'), Check)
			} catch (failure: unknown) {
				onError(bibleError(failure))
			}
		},
		[workId, onError, onAssetUpdated, refreshAssets, toast],
	)

	const saveEntry = useCallback(
		async (
			collection: BibleCollectionKey,
			entry: BibleAssetsListOutput['bible'][BibleCollectionKey][number],
		) => {
			if (!workId) return
			onError(undefined)
			const res = await window.novelive.call('bibleAssets.updateEntry', {
				workId,
				collection,
				entry,
			}).promise
			await refreshAssets()
			onBibleMutate()
			toast(t('已保存修改。'), Check)
			if (res.staleAssetIds.length > 0) {
				const label =
					'name' in entry && typeof entry.name === 'string' && entry.name.trim()
						? entry.name
						: formatAssetLabel(entry.id, assetInfo)
				setStaleNotice({
					sourceAssetId: entry.id,
					sourceLabel: label,
					staleAssetIds: [...res.staleAssetIds],
					staleLabels: res.staleAssetIds.map((id) =>
						formatAssetLabel(id, assetInfo),
					),
				})
			}
		},
		[workId, onError, refreshAssets, onBibleMutate, toast, assetInfo],
	)

	const confirmOutline = useCallback(
		async (note: string, rows: readonly OutlineRowDraft[]) => {
			if (!workId) return
			setCanvasConfirmBusy(true)
			onError(undefined)
			try {
				const editedLines = rows
					.filter((row) => row.title.trim() && row.title !== row.originalTitle)
					.map((row) =>
						t('章节标题调整（第 {{seq}} 项）：{{title}}', {
							seq: row.seq ?? row.itemId,
							title: row.title.trim(),
						}),
					)
				const combinedNote = [note.trim(), ...editedLines]
					.filter(Boolean)
					.join('\n')
				const res = await window.novelive.call('canvas.confirm', {
					workId,
					kind: 'outline',
					selectedIds: rows.map((row) => row.itemId),
					...(combinedNote ? { note: combinedNote } : {}),
				}).promise
				setOutlineCanvas(res)
				toast(t('已确认剧情骨架'), Check)
			} catch (failure: unknown) {
				onError(bibleError(failure))
			} finally {
				setCanvasConfirmBusy(false)
			}
		},
		[workId, onError, toast],
	)

	const confirmIllustrations = useCallback(
		async (selectedIds: string[], note: string) => {
			if (!workId) return
			setCanvasConfirmBusy(true)
			onError(undefined)
			try {
				const res = await window.novelive.call('canvas.confirm', {
					workId,
					kind: 'illustrations',
					selectedIds,
					...(note.trim() ? { note: note.trim() } : {}),
				}).promise
				setIllustrationsCanvas(res)
				await refreshAssets()
				toast(t('已确认插图筛选'), Check)
			} catch (failure: unknown) {
				onError(bibleError(failure))
			} finally {
				setCanvasConfirmBusy(false)
			}
		},
		[workId, onError, refreshAssets, toast],
	)

	const jumpToAgent = useCallback(
		async ({
			role,
			anchorKind,
			anchorId,
			title,
			focusKind,
			focusId,
			focusLabel,
		}: JumpToAgentParams) => {
			if (!workId) return
			let sessionId: string | undefined
			try {
				const opened = await window.novelive.call('session.open', {
					workId,
					role,
					anchorKind,
					anchorId: anchorId || volumeId || workId,
					...(title ? { title } : {}),
					origin: 'user',
				}).promise
				sessionId = opened?.session.sessionId
			} catch {
				// session.open 失败时仍带 anchor + focus 导航过去，由剧组页继续建会话
			}
			navigate(
				crewRoute(workId, {
					role,
					session: sessionId,
					anchorKind,
					anchorId: anchorId || volumeId || workId,
					focusKind,
					focusId,
					focusLabel,
				}),
			)
		},
		[workId, volumeId, navigate],
	)

	const jumpToAssetRole = useCallback(
		(role: DossierJumpRole, assetId: string, label: string) => {
			const kind = inferAssetKind(assetId, assets)
			const { anchorKind, anchorId } = assetAnchorFor(assetId, kind)
			void jumpToAgent({
				role,
				anchorKind,
				anchorId,
				title: label,
				focusKind: 'asset',
				focusId: assetId,
				focusLabel: label,
			})
		},
		[assets, jumpToAgent],
	)

	const jumpToEntryArchivist = useCallback(
		(
			entryCategory: CategoryKey,
			entryId: string,
			label: string,
			focusKindOverride?: MessageFocusKindDto,
		) => {
			const focusKindMap: Record<CategoryKey, MessageFocusKindDto> = {
				characters: 'character',
				locations: 'location',
				styles: 'style',
				relations: 'relation',
				timeline: 'timeline',
				foreshadowing: 'foreshadowing',
				glossary: 'glossary',
				cgs: 'cg',
				outline: 'custom',
				sources: 'paragraph',
			}
			void jumpToAgent({
				role: 'archivist',
				anchorKind: 'bible',
				anchorId: volumeId,
				title: label,
				focusKind: focusKindOverride ?? focusKindMap[entryCategory],
				focusId: entryId,
				focusLabel: label,
			})
		},
		[volumeId, jumpToAgent],
	)

	const openProducerWithFocus = useCallback(
		(focus?: MessageFocusDto | null) => {
			setProducerFocus(focus ?? null)
			setProducerOpen(true)
		},
		[],
	)

	const closeProducer = useCallback(() => {
		setProducerOpen(false)
	}, [])

	const openFullCrewFromProducer = useCallback(
		(sessionId?: string, focus?: MessageFocusDto | null) => {
			if (!workId) return
			setProducerOpen(false)
			navigate(
				crewRoute(workId, {
					role: 'producer',
					session: sessionId,
					focusKind: focus?.kind,
					focusId: focus?.id,
					focusLabel: focus?.label,
				}),
			)
		},
		[workId, navigate],
	)

	return {
		assetsOutput,
		assets,
		assetInfo,
		outlineCanvas,
		illustrationsCanvas,
		canvasConfirmBusy,
		statusFilter,
		setStatusFilter,
		staleNotice,
		dismissStaleNotice: () => setStaleNotice(null),
		provenanceFor,
		refreshAssets,
		refreshCanvas,
		replaceUpload,
		restoreVersion,
		adoptCandidate,
		saveEntry,
		confirmOutline,
		confirmIllustrations,
		jumpToAgent,
		jumpToAssetRole,
		jumpToEntryArchivist,
		producerOpen,
		producerFocus,
		openProducerWithFocus,
		closeProducer,
		openFullCrewFromProducer,
	}
}
