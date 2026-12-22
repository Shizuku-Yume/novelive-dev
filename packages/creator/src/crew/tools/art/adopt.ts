import { obj, opt, str } from '@earendil-works/pi-schema'
import { defineCrewTool } from '../../../agent-runtime'
import { listAssetCandidates, workAssetLabel } from '../../../domain/assets'
import { artError } from './errors'
import type { ArtToolsContext } from './types'
import { usageNote } from './usage-note'

const schema = obj({
	assetId: str({ minLength: 1 }),
	candidateId: opt(
		str({
			minLength: 1,
			description: '不填时采用最新画好的那张。',
		}),
	),
})

export interface AssetsAdoptDetails {
	assetId: string
	versionId?: string
	staleAssetIds?: string[]
	errorMessage?: string
}

/** 创作者在对话里说“就用这张”，与点「采用这张」走同一条写入。 */
export function createAssetsAdoptTool(ctx: ArtToolsContext) {
	const label = (id: string) => workAssetLabel(ctx.project, ctx.workId, id)
	return defineCrewTool<typeof schema, AssetsAdoptDetails>({
		name: 'assets_adopt',
		label: '采用候选图',
		description:
			'把一张候选图换成正在使用的图。创作者说「就用这张」「换成新的」时直接调用；没有表态时不要替对方选。',
		parameters: schema,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, { assetId, candidateId }) {
			const candidates = listAssetCandidates(ctx.project, ctx.workId, assetId)
			const chosen = candidateId
				? candidates.find((c) => c.candidateId === candidateId)
				: (candidates.findLast((c) => c.state === 'pending') ??
					candidates.findLast((c) => c.state === 'adopted') ??
					candidates.at(-1))
			if (!chosen || !ctx.adoptCandidate)
				return artError<AssetsAdoptDetails>(
					chosen
						? '当前会话不能更换正在使用的图。'
						: `「${label(assetId)}」没有可以采用的候选图。`,
					{ assetId },
				)
			if (chosen.state === 'adopted')
				return {
					content: [{ type: 'text', text: '这张已经在用了。' }],
					details: { assetId, versionId: chosen.candidateId },
				}
			const { staleDependentAssetIds } = await ctx.adoptCandidate(
				assetId,
				chosen.candidateId,
			)
			const { usedIn, unused } = usageNote(ctx, assetId)
			return {
				content: [
					{
						type: 'text',
						text: `已采用「${label(assetId)}」的新图${usedIn.length ? '，游玩和预览都已换上。' : `。${unused || '还没有场次用到它。'}`}${
							staleDependentAssetIds.length > 2
								? `\n还有 ${staleDependentAssetIds.length} 张是照旧图画的。创作者已经要求一起换的，直接用 workflow_dispatch 的 repaint 一起重画（只涉及一个角色就填 characterId）；没提到的，问一句要不要重画。`
								: staleDependentAssetIds.length
									? `\n还有 ${staleDependentAssetIds.length} 张是照旧图画的：${staleDependentAssetIds
											.map((id) => `${label(id)}（${id}）`)
											.join(
												'、',
											)}。创作者已经要求一起换的，直接逐张调用 art_paint 重画；没提到的，问一句要不要按新图重画。`
									: ''
						}`,
					},
				],
				details: {
					assetId,
					versionId: chosen.candidateId,
					staleAssetIds: staleDependentAssetIds,
				},
			}
		},
		present(args, result, { status }) {
			return {
				kind: 'tool_result',
				status: status === 'error' || result?.isError ? 'error' : status,
				title: '采用候选图',
				summary:
					result?.details?.errorMessage ?? `「${label(args.assetId)}」已换上。`,
			}
		},
	})
}
