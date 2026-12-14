import { randomUUID } from 'node:crypto'
import {
	arr,
	bool,
	num,
	obj,
	oneOf,
	opt,
	type Static,
	str,
} from '@earendil-works/pi-schema'
import {
	defineCrewTool,
	persistUiCard,
	sanitizeCardText,
	type UiCard,
	type UiCardField,
} from '../../../agent-runtime'
import {
	assetCardLabel,
	assetVersionDisplayLabel,
	upsertWorkAssetRegistryEntry,
	withWorkAssetRegistryLock,
} from '../../../domain/assets'
import type {
	AssetRecord,
	AssetVersionRecord,
	ProposalRecord,
} from '../../../domain/project'
import { withAssetWriteLock } from '../../../domain/script'
import { findOrCreateProducerSession, roleDisplayName } from '../crew-sync'
import { artError } from './errors'
import {
	defaultAssetFilePath,
	readOptionalProjectBytes,
	workScope,
} from './helpers'
import { CHECK_LABELS } from './labels'
import { generatePlaceholderWebp } from './technical-check'
import type { ArtToolsContext } from './types'

const styleItemVerdictSchema = obj({
	pass: bool(),
	reason: str(),
})

const artInspectSchema = obj({
	assetId: str({ minLength: 1 }),
	versionId: opt(str({ minLength: 1 })),
	verdict: oneOf(['pass', 'reject', 'desensitize_proposal'] as const),
	scores: obj({
		identity: num({ minimum: 0, maximum: 1 }),
		anchors: num({ minimum: 0, maximum: 1 }),
		description: num({ minimum: 0, maximum: 1 }),
		style: num({ minimum: 0, maximum: 1 }),
		artifacts: num({ minimum: 0, maximum: 1 }),
	}),
	styleItems: obj({
		lineWeight: styleItemVerdictSchema,
		skin: styleItemVerdictSchema,
		shadowDepth: styleItemVerdictSchema,
		fragmentTexture: styleItemVerdictSchema,
	}),
	failedChecks: arr(
		oneOf([
			'identity',
			'anchors',
			'description',
			'style',
			'artifacts',
		] as const),
	),
	feedback: str(),
	retriesExhausted: opt(bool()),
	desensitizeProposal: opt(
		obj({
			reason: str({ minLength: 1 }),
			originalVisual: str({ minLength: 1 }),
			proposedVisual: str({ minLength: 1 }),
		}),
	),
})

type ArtInspectArgs = Static<typeof artInspectSchema>

interface ArtInspectDetails {
	assetId: string
	assetLabel?: string
	versionId?: string
	verdict: ArtInspectArgs['verdict']
	feedback: string
	placeholderGenerated?: boolean
	proposal?: ProposalRecord
	proposalTitle?: string
	proposalSummary?: string
	proposalFields?: UiCardField[]
	errorMessage?: string
}

export function createArtInspectTool(ctx: ArtToolsContext) {
	const artInspect = defineCrewTool<typeof artInspectSchema, ArtInspectDetails>(
		{
			name: 'art_inspect',
			label: '美术视觉验收',
			description:
				'仅限美术总监调用：提交视觉审核评分与画风细项核查；通过则采用版本，拒绝且耗尽重试则生成占位图，需要降敏则向总控制片提交确认提案。',
			parameters: artInspectSchema,
			executionMode: 'sequential',
			replay: 'never',
			async execute(_toolCallId, params: ArtInspectArgs, signal) {
				if (ctx.role !== 'art_supervisor') {
					return artError<ArtInspectDetails>(
						`权限不足：美术视觉验收仅限美术总监执行，当前角色为「${roleDisplayName(ctx.role)}」。`,
						{
							assetId: params.assetId,
							versionId: params.versionId,
							verdict: params.verdict,
							feedback: params.feedback,
						},
					)
				}

				return withAssetWriteLock(
					ctx.project,
					ctx.workId,
					params.assetId,
					async () => {
						signal?.throwIfAborted()
						const existingAsset = ctx.project.store.getAsset(
							ctx.workId,
							params.assetId,
						)
						if (params.verdict !== 'desensitize_proposal') {
							if (!existingAsset) {
								return artError<ArtInspectDetails>(
									`未找到资产「${params.assetId}」，无法完成验收。`,
									{
										assetId: params.assetId,
										versionId: params.versionId,
										verdict: params.verdict,
										feedback: params.feedback,
										errorMessage: `未找到资产「${assetCardLabel(params.assetId)}」，无法完成验收。`,
									},
								)
							}
							if (!params.versionId) {
								return artError<ArtInspectDetails>(
									'执行通过或驳回验收时必须提供候选版本编号（versionId）。',
									{
										assetId: params.assetId,
										verdict: params.verdict,
										feedback: params.feedback,
										errorMessage: '执行通过或驳回验收时必须提供候选版本编号。',
									},
								)
							}
						}

						let version: AssetVersionRecord | undefined
						if (params.versionId) {
							version = ctx.project.store.getAssetVersion(params.versionId)
							if (
								!version ||
								version.workId !== ctx.workId ||
								version.assetId !== params.assetId
							) {
								return artError<ArtInspectDetails>(
									`未找到资产「${params.assetId}」对应的候选版本「${params.versionId}」。`,
									{
										assetId: params.assetId,
										versionId: params.versionId,
										verdict: params.verdict,
										feedback: params.feedback,
										errorMessage: `未找到资产「${assetCardLabel(params.assetId)}」对应的候选版本。`,
									},
								)
							}
						}

						if (params.verdict === 'pass') {
							const scoreValues = Object.values(params.scores)
							const allStylePass = Object.values(params.styleItems).every(
								(item) => item.pass,
							)
							if (
								scoreValues.some((score) => score < 0.5) ||
								!allStylePass ||
								params.failedChecks.length > 0
							) {
								return artError<ArtInspectDetails>(
									'验收结论不一致：存在低于 0.5 的维度评分、未通过的画风细项或失败检查项，不能判定为通过。',
									{
										assetId: params.assetId,
										versionId: params.versionId,
										verdict: params.verdict,
										feedback: params.feedback,
									},
								)
							}

							const activePath = defaultAssetFilePath(
								ctx.volumeId,
								ctx.workId,
								params.assetId,
							)
							const targetVersionId = params.versionId as string
							const targetVersion = version as AssetVersionRecord
							const versionBytes = await readOptionalProjectBytes(
								ctx.project,
								targetVersion.filePath,
							)
							const { kind } = existingAsset as AssetRecord
							await withWorkAssetRegistryLock(ctx.project, ctx.workId, () =>
								ctx.project.withFileRollback(signal, async (files) => {
									if (versionBytes)
										await files.writeFile(activePath, versionBytes)
									if (
										kind === 'character' ||
										kind === 'expression' ||
										kind === 'location' ||
										kind === 'variant' ||
										kind === 'cg'
									) {
										await upsertWorkAssetRegistryEntry(
											ctx.project,
											workScope(ctx),
											{
												id: params.assetId,
												type: kind,
												path: activePath,
												status: 'drawn',
												aliases: [],
											},
											signal,
											files,
										)
										signal?.throwIfAborted()
									}
									ctx.project.store.runInTransaction(() => {
										signal?.throwIfAborted()
										const adopted = ctx.project.store.adoptAssetVersion(
											ctx.workId,
											params.assetId,
											targetVersionId,
											{ activeFilePath: activePath },
										)
										ctx.project.store.upsertAsset({
											workId: ctx.workId,
											assetId: params.assetId,
											kind: adopted.asset.kind,
											scopeLevel: adopted.asset.scopeLevel,
											scopeId: adopted.asset.scopeId,
											baseAssetId: adopted.asset.baseAssetId ?? undefined,
											filePath: activePath,
											status: 'drawn',
											activeVersionId: targetVersionId,
											revision: adopted.asset.revision,
											depicts: adopted.asset.depicts ?? undefined,
											metadata: {
												...adopted.asset.metadata,
												inspectionSummary: sanitizeCardText(
													params.feedback || '美术总监视觉验收通过。',
												),
												auditScores: params.scores,
												styleItems: params.styleItems,
											},
										})
									})
								}),
							)

							return {
								content: [
									{
										type: 'text',
										text: `资产「${assetCardLabel(params.assetId)}」版本「${targetVersionId}」验收通过，已设为当前可用版本。`,
									},
								],
								details: {
									assetId: params.assetId,
									versionId: params.versionId,
									verdict: 'pass',
									feedback: params.feedback,
								},
							}
						}

						if (params.verdict === 'reject') {
							const targetAsset = existingAsset as AssetRecord
							const targetVersionId = params.versionId as string
							signal?.throwIfAborted()
							// 占位图生成是耗时的纯计算：先把字节渲染出来，再把驳回版本、
							// 占位文件与资产状态放进同一回滚文件写入器 + SQLite 事务提交；
							// 这样中止落在生成期间时不会留下已驳回的版本或半截资产状态。
							let placeholderBytes: Buffer | undefined
							if (params.retriesExhausted) {
								const placeholderKind =
									targetAsset.kind === 'character' ||
									targetAsset.kind === 'expression'
										? 'character'
										: targetAsset.kind === 'location' ||
												targetAsset.kind === 'variant'
											? 'location'
											: 'cg'
								placeholderBytes =
									await generatePlaceholderWebp(placeholderKind)
								signal?.throwIfAborted()
							}
							const placeholderGenerated = placeholderBytes !== undefined
							await ctx.project.withFileRollback(signal, async (files) => {
								if (placeholderBytes) {
									await files.writeFile(targetAsset.filePath, placeholderBytes)
								}
								ctx.project.store.runInTransaction(() => {
									signal?.throwIfAborted()
									ctx.project.store.rejectAssetVersion(targetVersionId)
									if (placeholderGenerated) {
										ctx.project.store.updateAssetStatus(
											ctx.workId,
											params.assetId,
											'needs_attention',
											{ bumpRevision: true },
										)
									}
									const latest = ctx.project.store.getAsset(
										ctx.workId,
										params.assetId,
									)
									if (latest) {
										ctx.project.store.upsertAsset({
											workId: ctx.workId,
											assetId: latest.assetId,
											kind: latest.kind,
											scopeLevel: latest.scopeLevel,
											scopeId: latest.scopeId,
											baseAssetId: latest.baseAssetId ?? undefined,
											filePath: latest.filePath,
											status: latest.status,
											activeVersionId: latest.activeVersionId ?? undefined,
											revision: latest.revision,
											depicts: latest.depicts ?? undefined,
											metadata: {
												...latest.metadata,
												inspectionSummary: sanitizeCardText(params.feedback),
												failedChecks: params.failedChecks,
												auditScores: params.scores,
												styleItems: params.styleItems,
											},
										})
									}
								})
							})

							return {
								content: [
									{
										type: 'text',
										text: placeholderGenerated
											? `已驳回版本「${params.versionId}」，因重试次数已耗尽，已生成「需要处理」占位图并标记资产需人工关注。`
											: `已驳回资产「${params.assetId}」版本「${params.versionId}」：${sanitizeCardText(params.feedback)}`,
									},
								],
								details: {
									assetId: params.assetId,
									versionId: params.versionId,
									verdict: 'reject',
									feedback: params.feedback,
									placeholderGenerated,
								},
							}
						}

						if (!params.desensitizeProposal) {
							return artError<ArtInspectDetails>(
								'提交降敏确认提案时必须提供 desensitizeProposal（含原因、原视觉描述与降敏后方案）。',
								{
									assetId: params.assetId,
									versionId: params.versionId,
									verdict: params.verdict,
									feedback: params.feedback,
									errorMessage:
										'提交降敏确认提案时必须提供降敏调整方案（含原因、原视觉描述与降敏后方案）。',
								},
							)
						}

						const producerSession = findOrCreateProducerSession(
							ctx.project,
							ctx.workId,
						)
						const proposalId = randomUUID()
						const title = `确认降敏调整「${assetCardLabel(params.assetId)}」`
						const summary = sanitizeCardText(params.desensitizeProposal.reason)
						const fields: UiCardField[] = [
							{ label: '目标资产', value: assetCardLabel(params.assetId) },
							{ label: '降敏原因', value: summary },
							{
								label: '原视觉方案',
								value: sanitizeCardText(
									params.desensitizeProposal.originalVisual,
								),
							},
							{
								label: '建议调整方案',
								value: sanitizeCardText(
									params.desensitizeProposal.proposedVisual,
								),
							},
						]

						const confirmCard: UiCard = {
							cardId: proposalId,
							kind: 'proposal',
							status: 'pending_confirm',
							title: sanitizeCardText(title),
							summary,
							fields,
							assetIds: [params.assetId],
							actions: [
								{
									id: 'desensitize_confirm',
									label: '确认降敏调整',
									kind: 'danger',
									actionType: 'desensitize_confirm',
									payload: { proposalId, assetId: params.assetId },
								},
								{
									id: 'approve',
									label: '确认执行',
									kind: 'primary',
									actionType: 'approve_proposal',
									payload: { proposalId },
								},
								{
									id: 'reject',
									label: '拒绝',
									kind: 'secondary',
									actionType: 'reject_proposal',
									payload: { proposalId },
								},
							],
						}
						const cardEntry = persistUiCard(
							ctx.project,
							producerSession.sessionId,
							confirmCard,
							{ actor: 'assistant' },
						)
						const proposal = ctx.project.store.createProposal({
							proposalId,
							workId: ctx.workId,
							sessionId: producerSession.sessionId,
							entryId: cardEntry.entryId,
							actionKind: 'art.desensitize',
							tier: 'confirm',
							status: 'pending',
							targetKind: 'asset',
							targetId: params.assetId,
							targetRevision: existingAsset?.revision ?? 0,
							summary: {
								title,
								summary,
								fields,
								payload: {
									assetId: params.assetId,
									...(params.versionId ? { versionId: params.versionId } : {}),
									...params.desensitizeProposal,
								},
							},
						})
						ctx.project.store.updateSessionStatus(
							producerSession.sessionId,
							'waiting_confirm',
						)
						ctx.project.store.emitSyncEntry({
							workId: ctx.workId,
							sessionId: producerSession.sessionId,
							actor: ctx.role,
							summary: {
								kind: 'art_desensitize_proposal',
								proposalId: proposal.proposalId,
								assetId: params.assetId,
								reason: summary,
							},
						})

						return {
							content: [
								{
									type: 'text',
									text: `已生成降敏确认提案「${title}」（编号 ${proposal.proposalId}），等待创作者确认后执行。`,
								},
							],
							details: {
								assetId: params.assetId,
								...(params.versionId ? { versionId: params.versionId } : {}),
								verdict: 'desensitize_proposal',
								feedback: params.feedback,
								proposal,
								proposalTitle: title,
								proposalSummary: summary,
								proposalFields: fields,
							},
						}
					},
				)
			},
			present(args, result, context): UiCard {
				if (context.status === 'error' || result?.isError) {
					return {
						kind: 'review',
						status: 'error',
						title: '美术验收失败',
						summary: sanitizeCardText(
							result?.details?.errorMessage ?? '提交美术验收结论时发生异常。',
						),
						assetIds: [args.assetId],
					}
				}
				if (!result?.details) {
					return {
						kind: 'review',
						status: 'running',
						title: '正在提交美术验收结论',
						summary: `正在处理资产「${assetCardLabel(args.assetId)}」的验收结果…`,
						assetIds: [args.assetId],
					}
				}

				const { details } = result
				if (details.verdict === 'desensitize_proposal') {
					const proposalId = details.proposal?.proposalId
					return {
						...(proposalId ? { cardId: proposalId } : {}),
						kind: 'proposal',
						status: 'pending_confirm',
						title: sanitizeCardText(
							details.proposalTitle ??
								`确认降敏调整「${assetCardLabel(details.assetId)}」`,
						),
						summary: sanitizeCardText(
							details.proposalSummary ?? details.feedback,
						),
						fields: details.proposalFields,
						assetIds: [details.assetId],
						...(proposalId
							? {
									actions: [
										{
											id: 'desensitize_confirm',
											label: '确认降敏调整',
											kind: 'danger',
											actionType: 'desensitize_confirm',
											payload: {
												proposalId,
												assetId: details.assetId,
											},
										},
										{
											id: 'approve',
											label: '确认执行',
											kind: 'primary',
											actionType: 'approve_proposal',
											payload: { proposalId },
										},
										{
											id: 'reject',
											label: '拒绝',
											kind: 'secondary',
											actionType: 'reject_proposal',
											payload: { proposalId },
										},
									],
								}
							: {}),
					}
				}

				const passed = details.verdict === 'pass'
				const failedText = args.failedChecks
					.map((check) => CHECK_LABELS[check])
					.join('、')
				return {
					kind: 'review',
					status: passed ? 'success' : 'warning',
					title: passed ? '美术验收通过' : '美术验收驳回',
					summary: passed
						? `资产「${details.assetLabel ?? assetCardLabel(details.assetId)}」版本已通过审核并正式采用。`
						: details.placeholderGenerated
							? `版本已驳回且重试耗尽，已生成占位图并标记资产为「需要处理」。`
							: `版本已驳回：${sanitizeCardText(details.feedback)}`,
					assetIds: [details.assetId],
					fields: [
						{
							label: '资产',
							value: details.assetLabel ?? assetCardLabel(details.assetId),
						},
						...(details.versionId
							? [
									{
										label: '验收版本',
										value: assetVersionDisplayLabel(
											ctx.project,
											ctx.workId,
											details.assetId,
											details.versionId,
										),
									},
								]
							: []),
						{
							label: '验收意见',
							value: sanitizeCardText(
								details.feedback || (passed ? '符合标准' : '需重绘'),
							),
						},
						...(failedText
							? [{ label: '未通过项', value: sanitizeCardText(failedText) }]
							: []),
					],
				}
			},
		},
	)
	return artInspect
}
