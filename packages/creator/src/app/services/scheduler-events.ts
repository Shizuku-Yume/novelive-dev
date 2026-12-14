import type { RoleSessionRuntime } from '../../agent-runtime'
import type { CrewWorkflowSchedulerOptions, SchedulerEvent } from '../../crew'
import { createDisplayTextResolver, type DomainProject } from '../../domain'
import { type CrewAssetCache, inferAssetKindFromId } from './asset-cache'
import {
	CREW_TOOL_DISPLAY_OPTIONS,
	type CrewEventProjector,
} from './event-projector'

interface AssetSnapshotEntry {
	revision: number
	status: string
	contentId: string | null
	filePath: string
}

export interface CrewSchedulerEventServiceOptions {
	assetCache: CrewAssetCache
	eventProjector: CrewEventProjector
	getRuntime: (workId: string) => RoleSessionRuntime | undefined
	getOpenProject: (workId: string) => DomainProject | undefined
}

export interface CrewSchedulerEventService {
	handleEvent(event: SchedulerEvent): void
	wrapPaintAsset(
		paintAsset: NonNullable<CrewWorkflowSchedulerOptions['paintAsset']>,
	): NonNullable<CrewWorkflowSchedulerOptions['paintAsset']>
	clearWork(workId: string): Promise<void>
	clearAll(): Promise<void>
}

export function createSchedulerEventService(
	options: CrewSchedulerEventServiceOptions,
): CrewSchedulerEventService {
	const assetSnapshots = new Map<string, Map<string, AssetSnapshotEntry>>()

	function captureAssetSnapshot(project: DomainProject, workId: string): void {
		const map = new Map<string, AssetSnapshotEntry>()
		for (const asset of project.store.listAssets(workId)) {
			map.set(asset.assetId, {
				revision: asset.revision,
				status: asset.status,
				contentId: asset.currentContent?.contentId ?? null,
				filePath: asset.filePath,
			})
		}
		assetSnapshots.set(workId, map)
	}

	async function flushAssetChanges(
		project: DomainProject,
		workId: string,
	): Promise<void> {
		const previous = assetSnapshots.get(workId)
		const currentAssets = project.store.listAssets(workId)
		// 在异步复制开始前冻结本轮对照。工程释放后不可再访问旧连接或广播旧图。
		captureAssetSnapshot(project, workId)
		for (const asset of currentAssets) {
			const prev = previous?.get(asset.assetId)
			const changed =
				!prev ||
				prev.revision !== asset.revision ||
				prev.contentId !== (asset.currentContent?.contentId ?? null) ||
				(prev.status !== asset.status &&
					(asset.status === 'drawn' ||
						asset.status === 'placeholder' ||
						asset.status === 'needs_attention' ||
						asset.status === 'stale'))
			if (!changed) continue
			const reason =
				asset.status === 'needs_attention' || asset.status === 'placeholder'
					? 'placeholder'
					: asset.status === 'stale'
						? 'stale'
						: (asset.currentContent?.contentId ?? null)
							? 'adopted'
							: 'painted'
			const cachePath = await options.assetCache.copyProjectImageToCache(
				project,
				asset.filePath,
			)
			if (
				!assetSnapshots.has(workId) ||
				options.getOpenProject(workId) !== project
			)
				return
			options.eventProjector.publishWorkEvent(workId, {
				type: 'asset.changed',
				payload: {
					workId,
					assetId: asset.assetId,
					revision: asset.revision,
					kind: asset.kind,
					reason,
					...(cachePath ? { cachePath } : {}),
				},
			})
		}
	}

	// 事件回调本身是同步的，但工程释放必须等它已经发起的缓存写入结束。
	const pending = new Map<string, Set<Promise<void>>>()
	const errors = new Map<string, unknown[]>()
	function scheduleProjection(project: DomainProject, workId: string) {
		const jobs = pending.get(workId) ?? new Set<Promise<void>>()
		pending.set(workId, jobs)
		const job = flushAssetChanges(project, workId).catch((error) => {
			const failures = errors.get(workId) ?? []
			failures.push(error)
			errors.set(workId, failures)
		})
		jobs.add(job)
		void job.then(() => {
			jobs.delete(job)
			if (!jobs.size) pending.delete(workId)
		})
	}
	async function drain(ids: string[]) {
		await Promise.all(ids.flatMap((id) => [...(pending.get(id) ?? [])]))
		const failures = ids.flatMap((id) => errors.get(id) ?? [])
		for (const id of ids) errors.delete(id)
		if (failures.length)
			throw new AggregateError(failures, '图片缓存事件处理失败。')
	}

	function handleEvent(event: SchedulerEvent): void {
		const runtime = options.getRuntime(event.workId)
		runtime?.publishWorkRoleSummary(event.workId)
		const proj = runtime?.project ?? options.getOpenProject(event.workId)
		switch (event.type) {
			case 'step_started':
				if (proj && !assetSnapshots.has(event.workId)) {
					captureAssetSnapshot(proj, event.workId)
				}
				break
			case 'step_completed':
				if (
					proj &&
					(event.role === 'painter' || event.role === 'art_supervisor')
				) {
					scheduleProjection(proj, event.workId)
				}
				break
			case 'gate_paused': {
				const resolveGateText = proj
					? createDisplayTextResolver(
							proj,
							event.workId,
							CREW_TOOL_DISPLAY_OPTIONS,
						)
					: undefined
				options.eventProjector.publishAlert(event.workId, {
					kind: 'confirm',
					title: resolveGateText
						? resolveGateText(event.card.title)
						: event.card.title,
					role: 'producer',
					anchorKind: 'work',
					anchorId: event.workId,
					cardId: event.card.cardId,
					...(event.card.cardId ? { proposalId: event.card.cardId } : {}),
					...(event.chapterId ? { chapterId: event.chapterId } : {}),
					summary: resolveGateText
						? resolveGateText(event.card.summary)
						: event.card.summary,
				})
				break
			}
			case 'chapter_published': {
				const chapter = proj?.store.getChapter(event.workId, event.chapterId)
				options.eventProjector.publishWorkEvent(event.workId, {
					type: 'chapter.changed',
					payload: {
						workId: event.workId,
						chapterId: event.chapterId,
						...(chapter ? { chapterRevision: chapter.revision } : {}),
						reason: 'republish',
					},
				})
				options.eventProjector.publishAlert(event.workId, {
					kind: 'chapter_ready',
					chapterId: event.chapterId,
					...(chapter ? { chapterTitle: chapter.title } : {}),
					summary: chapter
						? `第 ${chapter.seq} 章「${chapter.title}」已发布，可以前往游玩。`
						: '新章节已发布，可以前往游玩。',
				})
				break
			}
			case 'work_needs_attention':
				options.eventProjector.publishAlert(event.workId, {
					kind: 'attention',
					role: 'producer',
					summary: event.detail,
				})
				break
			case 'work_completed':
				if (proj) {
					scheduleProjection(proj, event.workId)
				}
				options.eventProjector.publishAlert(event.workId, {
					kind: event.needsAttention ? 'attention' : 'work_done',
					summary: event.needsAttention
						? '制作已完成，部分内容需要人工确认或处理。'
						: '全部章节制作完成。',
				})
				break
			default:
				break
		}
	}

	function wrapPaintAsset(
		paintAsset: NonNullable<CrewWorkflowSchedulerOptions['paintAsset']>,
	): NonNullable<CrewWorkflowSchedulerOptions['paintAsset']> {
		return async (paintInput) => {
			paintInput.signal?.throwIfAborted()
			const outcome = await paintAsset(paintInput)
			paintInput.signal?.throwIfAborted()
			if (outcome.ok) {
				const proj = options.getOpenProject(paintInput.painterSession.workId)
				if (proj) {
					const asset = proj.store.getAsset(
						paintInput.painterSession.workId,
						paintInput.task.assetId,
					)
					const cachePath = await options.assetCache.copyProjectImageToCache(
						proj,
						outcome.filePath || asset?.filePath || '',
					)
					paintInput.signal?.throwIfAborted()
					options.eventProjector.publishWorkEvent(
						paintInput.painterSession.workId,
						{
							type: 'asset.changed',
							payload: {
								workId: paintInput.painterSession.workId,
								assetId: paintInput.task.assetId,
								revision: asset?.revision ?? 1,
								kind:
									asset?.kind ?? inferAssetKindFromId(paintInput.task.assetId),
								reason: 'painted',
								...(cachePath ? { cachePath } : {}),
							},
						},
					)
				}
			}
			return outcome
		}
	}

	return {
		handleEvent,
		wrapPaintAsset,
		clearWork(workId: string) {
			assetSnapshots.delete(workId)
			return drain([workId])
		},
		clearAll() {
			assetSnapshots.clear()
			return drain([...new Set([...pending.keys(), ...errors.keys()])])
		},
	}
}
