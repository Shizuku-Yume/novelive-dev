import type { CommandInput, CommandOutput } from '../../contract'
import { listClearedGates } from '../../crew'
import {
	assetCardLabel,
	type DomainProject,
	DomainProjectError,
	resolveInheritedBible,
} from '../../domain'
import { approveCrewProposal } from './proposals'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'

async function buildCanvasSnapshot(
	ctx: CrewHandlerContext,
	project: DomainProject,
	workId: string,
	kind: CommandInput<'canvas.get'>['kind'],
): Promise<CommandOutput<'canvas.get'>> {
	const work = project.store.getWork(workId)
	if (!work) {
		throw new DomainProjectError('not_found', '找不到作品', workId)
	}
	const clearedGates = listClearedGates(project, workId)
	if (kind === 'outline') {
		const chapters = project.store.listChapters(workId)
		return {
			workId,
			kind,
			confirmed: clearedGates.has('outline'),
			title: '分卷与章节大纲',
			summary: `共 ${chapters.length} 章，请核对章节顺序与范围。`,
			items: chapters.map((ch) => ({
				itemId: ch.chapterId,
				kind: 'chapter',
				title: ch.title,
				subtitle: `第 ${ch.seq} 章`,
				status: ch.published ? 'approved' : 'ready',
				chapterId: ch.chapterId,
				seq: ch.seq,
				revision: ch.revision,
			})),
		}
	}
	if (kind === 'illustrations') {
		const assets = project.store.listAssets(workId, {
			kind: 'illustration',
		})
		const items = await Promise.all(
			assets.map(async (asset) => {
				const cachePath = await ctx.copyProjectImageToCache(
					project,
					asset.filePath,
				)
				return {
					itemId: asset.assetId,
					kind: 'illustration',
					title:
						typeof asset.metadata.label === 'string'
							? asset.metadata.label
							: assetCardLabel(asset.assetId),
					status:
						asset.status === 'drawn'
							? ('approved' as const)
							: asset.status === 'needs_attention'
								? ('needs_attention' as const)
								: ('ready' as const),
					selected: asset.metadata.selected !== false,
					...(cachePath ? { cachePath } : {}),
					assetId: asset.assetId,
					revision: asset.revision,
				}
			}),
		)
		return {
			workId,
			kind,
			confirmed: clearedGates.has('illustrations'),
			title: '原作插图筛选',
			summary:
				items.length > 0
					? `共发现 ${items.length} 张原作插图。`
					: '当前工程无待筛选的原作插图。',
			items,
		}
	}
	if (kind === 'bible') {
		const bible = await resolveInheritedBible(project, {
			level: 'work',
			volumeId: work.volumeId,
			workId,
		})
		const items: CommandOutput<'canvas.get'>['items'] = [
			...bible.character.map((c) => ({
				itemId: `character:${c.id}`,
				kind: 'character',
				title: c.name,
				subtitle: '角色设定',
				status: 'ready' as const,
			})),
			...bible.location.map((l) => ({
				itemId: `location:${l.id}`,
				kind: 'location',
				title: l.name,
				subtitle: '场景设定',
				status: 'ready' as const,
			})),
			...bible.style.map((s) => ({
				itemId: `style:${s.id}`,
				kind: 'style',
				title:
					s.description.trim().length > 0
						? s.description.trim().slice(0, 40)
						: '画风设定',
				subtitle: '画风设定',
				status: 'ready' as const,
			})),
		]
		return {
			workId,
			kind,
			confirmed: clearedGates.has('bible'),
			title: '作品设定集核对',
			summary: `共 ${items.length} 项核心设定条目。`,
			items,
		}
	}
	// visual_finalize
	const assets = project.store
		.listAssets(workId)
		.filter(
			(a) =>
				a.kind === 'style' || a.kind === 'character' || a.kind === 'location',
		)
	const items = await Promise.all(
		assets.map(async (asset) => {
			const cachePath = await ctx.copyProjectImageToCache(
				project,
				asset.filePath,
			)
			return {
				itemId: asset.assetId,
				kind: asset.kind,
				title: assetCardLabel(asset.assetId),
				status:
					asset.status === 'drawn'
						? ('approved' as const)
						: asset.status === 'stale'
							? ('stale' as const)
							: asset.status === 'needs_attention'
								? ('needs_attention' as const)
								: ('draft' as const),
				...(cachePath ? { cachePath } : {}),
				assetId: asset.assetId,
				revision: asset.revision,
			}
		}),
	)
	return {
		workId,
		kind,
		confirmed: clearedGates.has('first_chapter_visual'),
		title: '首章视觉与画风定稿',
		summary: '确认画风基准与首章主要角色立绘定稿后即可推进后续章节制作。',
		items,
	}
}

export const canvasHandlerModule: CapabilityHandlerModule<CrewHandlerContext> =
	{
		capability: 'canvas',
		register(registry, ctx) {
			registry.register('canvas.get', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					return buildCanvasSnapshot(ctx, project, input.workId, input.kind)
				}),
			)

			registry.register('canvas.confirm', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const gateKey =
						input.kind === 'visual_finalize'
							? 'first_chapter_visual'
							: input.kind
					await approveCrewProposal(ctx, {
						kind: 'canvas_gate',
						project,
						workId: input.workId,
						gateKey,
					})
					if (input.kind === 'illustrations' && input.selectedIds) {
						const selectedSet = new Set(input.selectedIds)
						for (const asset of project.store.listAssets(input.workId, {
							kind: 'illustration',
						})) {
							project.store.upsertAsset({
								workId: asset.workId,
								assetId: asset.assetId,
								kind: asset.kind,
								scopeLevel: asset.scopeLevel,
								scopeId: asset.scopeId,
								baseAssetId: asset.baseAssetId,
								filePath: asset.filePath,
								status: asset.status,
								activeVersionId: asset.activeVersionId,
								depicts: asset.depicts,
								metadata: {
									...asset.metadata,
									selected: selectedSet.has(asset.assetId),
								},
							})
						}
					}
					return buildCanvasSnapshot(ctx, project, input.workId, input.kind)
				}),
			)
		},
	}
