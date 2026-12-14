import {
	int,
	obj,
	oneOf,
	opt,
	type Static,
	str,
} from '@earendil-works/pi-schema'
import type { ProjectScope } from '@novelive/format/model'
import { defineCrewTool, sanitizeCardText } from '../../../agent-runtime'
import {
	ASSET_VERSION_STATUS_LABELS,
	assetCardLabel,
	listAssetVersionHistory,
	resolveInheritedAssetRegistry,
} from '../../../domain/assets'
import {
	ASSET_KINDS,
	ASSET_STATUSES,
	type AssetRecord,
	type AssetStatus,
	type AssetVersionRecord,
} from '../../../domain/project'
import { artError } from './errors'
import { workScope } from './helpers'
import {
	ASSET_KIND_LABELS,
	ASSET_STATUS_LABELS,
	SCOPE_LEVEL_LABELS,
} from './labels'
import type { ArtToolsContext } from './types'

const assetsReadSchema = obj({
	action: oneOf(['list', 'search', 'inspect_versions'] as const),
	assetId: opt(str({ minLength: 1 })),
	kind: opt(oneOf(ASSET_KINDS)),
	status: opt(oneOf(ASSET_STATUSES)),
	query: opt(str()),
	limit: opt(int({ minimum: 1, maximum: 100 })),
})

type AssetsReadArgs = Static<typeof assetsReadSchema>

interface AssetsReadDetails {
	action: AssetsReadArgs['action']
	assets: AssetRecord[]
	versions: AssetVersionRecord[]
	registryMatches: Array<{
		id: string
		type: string
		status: string
		provenance: string
	}>
	errorMessage?: string
}

export function createAssetsReadTool(ctx: ArtToolsContext) {
	const assetsRead = defineCrewTool<typeof assetsReadSchema, AssetsReadDetails>(
		{
			name: 'assets_read',
			label: '查询美术资产',
			description:
				'查询当前作品及继承资产库中的立绘、背景、CG 清单、状态与候选版本历史。',
			parameters: assetsReadSchema,
			executionMode: 'parallel',
			replay: 'safe',
			async execute(_toolCallId, params: AssetsReadArgs) {
				const limit = params.limit ?? 30
				if (params.action === 'inspect_versions') {
					if (!params.assetId) {
						return artError<AssetsReadDetails>(
							'查询资产版本历史时必须指定要查询的资产。',
							{
								action: 'inspect_versions',
								assets: [],
								versions: [],
								registryMatches: [],
							},
						)
					}
					const asset = ctx.project.store.getAsset(ctx.workId, params.assetId)
					const versions = listAssetVersionHistory(
						ctx.project,
						ctx.workId,
						params.assetId,
					)
					const text =
						versions.length === 0
							? `资产「${params.assetId}」暂无历史版本记录。`
							: versions
									.map(
										(ver, index) =>
											`${index + 1}. 版本 ${ver.versionId}（来源：${ver.origin === 'painter' ? '原画师' : '创作者'}｜状态：${ASSET_VERSION_STATUS_LABELS[ver.status]}）`,
									)
									.join('\n')
					return {
						content: [{ type: 'text', text }],
						details: {
							action: 'inspect_versions',
							assets: asset ? [asset] : [],
							versions,
							registryMatches: [],
						},
					}
				}

				const allAssets = ctx.project.store.listAssets(ctx.workId, {
					...(params.kind ? { kind: params.kind } : {}),
					...(params.status ? { status: params.status } : {}),
				})
				const needle = params.query?.trim().toLowerCase() ?? ''
				const filtered =
					params.action === 'search' && needle.length > 0
						? allAssets
								.filter((asset) => {
									const desc =
										typeof asset.metadata.description === 'string'
											? asset.metadata.description.toLowerCase()
											: ''
									return (
										asset.assetId.toLowerCase().includes(needle) ||
										desc.includes(needle)
									)
								})
								.slice(0, limit)
						: allAssets.slice(0, limit)

				const inherited = await resolveInheritedAssetRegistry(
					ctx.project,
					workScope(ctx),
				)
				const registryMatches = inherited.registry.entries
					.filter((entry) => {
						if (params.kind && entry.type !== params.kind) {
							return false
						}
						if (params.status && entry.status !== params.status) {
							return false
						}
						if (params.action === 'search' && needle.length > 0) {
							return (
								entry.id.toLowerCase().includes(needle) ||
								entry.aliases.some((alias) =>
									alias.toLowerCase().includes(needle),
								)
							)
						}
						return true
					})
					.slice(0, limit)
					.map((entry) => ({
						id: entry.id,
						type: entry.type,
						status: entry.status,
						provenance: inherited.provenance[entry.id] ?? 'work',
					}))

				const text =
					filtered.length === 0 && registryMatches.length === 0
						? '当前筛选条件下暂无美术资产记录。'
						: filtered
								.map(
									(asset, idx) =>
										`${idx + 1}. ${asset.assetId}（${ASSET_KIND_LABELS[asset.kind]}｜${ASSET_STATUS_LABELS[asset.status]}）`,
								)
								.join('\n') ||
							registryMatches
								.map(
									(entry, idx) =>
										`${idx + 1}. ${entry.id}（继承来源：${SCOPE_LEVEL_LABELS[entry.provenance as ProjectScope['level']] ?? '本作品'}｜状态：${ASSET_STATUS_LABELS[entry.status as AssetStatus] ?? entry.status}）`,
								)
								.join('\n')

				return {
					content: [{ type: 'text', text }],
					details: {
						action: params.action,
						assets: filtered,
						versions: [],
						registryMatches,
					},
				}
			},
			present(_args, result, context) {
				if (context.status === 'error' || result?.isError) {
					return {
						kind: 'tool_result',
						status: 'error',
						title: '查询美术资产失败',
						summary: sanitizeCardText(
							result?.details?.errorMessage ?? '读取资产清单时发生异常。',
						),
					}
				}
				if (!result?.details) {
					return {
						kind: 'tool_result',
						status: 'running',
						title: '正在查询美术资产',
						summary: '正在检索资产登记表与版本记录…',
					}
				}
				const { action, assets, versions, registryMatches } = result.details
				if (action === 'inspect_versions') {
					return {
						kind: 'tool_result',
						status: 'success',
						title: '资产版本历史',
						summary:
							versions.length === 0
								? '该资产暂无历史版本记录。'
								: `共查询到 ${versions.length} 个历史版本。`,
						fields: [
							{ label: '版本总数', value: `${versions.length} 个` },
							...(versions[0]
								? [
										{
											label: '最新版本',
											value: (() => {
												const latest = versions[versions.length - 1]
												const statusLabel =
													ASSET_VERSION_STATUS_LABELS[latest.status]
												return `第 ${versions.length} 版（${statusLabel}）`
											})(),
										},
									]
								: []),
						],
					}
				}
				return {
					kind: 'tool_result',
					status: 'success',
					title: '美术资产清单',
					summary: `命中 ${assets.length} 条本地资产记录，继承库匹配 ${registryMatches.length} 条。`,
					fields: [
						{ label: '本地资产数', value: `${assets.length} 项` },
						{ label: '继承登记数', value: `${registryMatches.length} 项` },
						...(assets.length > 0
							? [
									{
										label: '资产示例',
										value: sanitizeCardText(
											assets
												.slice(0, 4)
												.map((item) => assetCardLabel(item.assetId))
												.join('、'),
										),
									},
								]
							: []),
					],
				}
			},
		},
	)
	return assetsRead
}
