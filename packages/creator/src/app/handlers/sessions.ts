import { randomUUID } from 'node:crypto'
import { extname } from 'node:path'
import type { ImageContent } from '@earendil-works/pi-ai'
import { projectFiles } from '@novelive/format/model'
import {
	AgentRuntimeError,
	loadSessionTimeline,
	recoverInterruptedSession,
} from '../../agent-runtime'
import { formatAttachmentUrl } from '../../contract'
import {
	assembleRoleSession,
	findOrCreateAnchoredSession,
	getRoleDefinition,
	isAnchorAllowedForRole,
	RoleBoundaryError,
} from '../../crew'
import {
	anchorDisplayLabel,
	type DomainProject,
	DomainProjectError,
	getAssetCandidate,
	type MessageFocus,
	readAttachment,
	type SessionRecord,
	saveAttachment,
} from '../../domain'
import { ExecutionStore } from '../../domain/execution'
import { commitDomainWrite } from '../../domain/project'
import {
	ANCHOR_KIND_LABELS,
	defaultSessionTitle,
	IMAGE_EXT_TO_MIME,
	inferAssetKindFromId,
	isPlainRecord,
	readWorkMemberOverrides,
	toProposalDto,
	toSessionEntryDto,
	toSessionSummaryDto,
} from './dto'
import type {
	CapabilityHandlerModule,
	CrewHandlerContext,
	WorkTurn,
} from './types'

async function loadAttachmentImages(
	project: DomainProject,
	attachmentPaths: readonly string[] | undefined,
): Promise<ImageContent[]> {
	if (!attachmentPaths || attachmentPaths.length === 0) return []
	const images: ImageContent[] = []
	for (const relPath of attachmentPaths) {
		const ext = extname(relPath).toLowerCase()
		const mimeType = IMAGE_EXT_TO_MIME[ext]
		if (!mimeType) {
			throw new DomainProjectError(
				'invalid_attachment',
				`不支持的附件图片格式：${relPath}`,
				relPath,
			)
		}
		const buf = await readAttachment(project, relPath)
		images.push({
			type: 'image',
			mimeType,
			data: buf.toString('base64'),
		})
	}
	return images
}

async function prepareSessionTurn(
	ctx: CrewHandlerContext,
	project: DomainProject,
	workId: string,
	session: SessionRecord,
	turn: WorkTurn,
	promptInput: {
		text: string
		focus?: MessageFocus | null
		images?: ImageContent[]
	},
): Promise<(executionId?: string) => void> {
	const { signal } = turn.controller
	if (!ctx.deps.resolveModel) {
		throw new AgentRuntimeError({
			code: 'invalid_state',
			title: '模型配置未就绪',
			message: '当前尚未配置可用的对话模型，请前往设置页完成模型配置。',
			suggestion: '打开设置配置对应角色模型后重试。',
			actions: ['open_settings'],
			retryable: false,
		})
	}
	const work = project.store.getWork(workId)
	const volumeId = work?.volumeId ?? 'vol-1'
	const overrides = readWorkMemberOverrides(work?.metadata)
	const runtime = ctx.getRoleRuntime(workId, project)
	const scheduler = ctx.ensureScheduler(workId, project)

	const resolvedModel = await ctx.deps.resolveModel(session.role, {
		workId,
		sessionId: session.sessionId,
		workOverrides: overrides,
	})
	signal.throwIfAborted()
	const baseToolCtx = ctx.deps.toolContextFactory
		? await ctx.deps.toolContextFactory({
				project,
				workId,
				volumeId,
				role: session.role,
				sessionId: session.sessionId,
			})
		: { project, workId, volumeId }
	signal.throwIfAborted()
	const workDoc = await project.readOptional(
		projectFiles.work(volumeId, workId),
	)
	signal.throwIfAborted()
	const assembled = assembleRoleSession({
		role: session.role,
		anchorKind: session.anchorKind,
		anchorId: session.anchorId,
		context: {
			...baseToolCtx,
			project,
			workId,
			volumeId,
			sessionId: session.sessionId,
			controlHooks: {
				...('controlHooks' in baseToolCtx
					? baseToolCtx.controlHooks
					: undefined),
				onPause: (w) => {
					// The tool cannot await settlement of the run it belongs to.
					void scheduler.hardStopWork(w).catch(() => {})
				},
				onResume: async (w) => {
					await scheduler.resumeWork(w)
				},
				onPriorityChange: async (w, priority) => {
					scheduler.queue.setPriority(w, priority)
				},
			},
		},
		promptVars: {
			targetLanguage: workDoc?.language ?? 'zh-CN',
		},
		focus: promptInput?.focus,
	})

	const wrappedTools = assembled.tools.map((tool) => {
		if (tool.name !== 'art_paint' && tool.name !== 'art_inspect') {
			return tool
		}
		return {
			...tool,
			execute: async (
				toolCallId: string,
				params: unknown,
				toolSignal?: AbortSignal,
				onUpdate?: Parameters<typeof tool.execute>[3],
			) => {
				toolSignal?.throwIfAborted()
				const result = await tool.execute(
					toolCallId,
					params,
					toolSignal,
					onUpdate,
				)
				toolSignal?.throwIfAborted()
				const details = isPlainRecord(result?.details)
					? result.details
					: undefined
				const assetId =
					typeof details?.assetId === 'string'
						? details.assetId
						: isPlainRecord(params) && typeof params.assetId === 'string'
							? params.assetId
							: undefined
				if (assetId) {
					const asset = project.store.getAsset(workId, assetId)
					if (
						tool.name === 'art_paint' &&
						result?.isError !== true &&
						details?.checkPassed === true
					) {
						const versionId =
							typeof details.versionId === 'string'
								? details.versionId
								: undefined
						const version = versionId
							? getAssetCandidate(project, versionId)
							: undefined
						const filePath = version?.filePath ?? asset?.filePath ?? ''
						const cachePath = await ctx.copyProjectImageToCache(
							project,
							filePath,
						)
						toolSignal?.throwIfAborted()
						ctx.publishWorkEvent(workId, {
							type: 'asset.changed',
							payload: {
								workId,
								assetId,
								revision: asset?.revision ?? 1,
								kind: asset?.kind ?? inferAssetKindFromId(assetId),
								reason: 'painted',
								...(cachePath ? { cachePath } : {}),
							},
						})
					} else if (tool.name === 'art_inspect' && asset) {
						const verdict =
							typeof details?.verdict === 'string' ? details.verdict : undefined
						if (
							verdict === 'pass' ||
							(verdict === 'reject' && asset.status === 'needs_attention')
						) {
							const cachePath = await ctx.copyProjectImageToCache(
								project,
								asset.filePath,
							)
							toolSignal?.throwIfAborted()
							ctx.publishWorkEvent(workId, {
								type: 'asset.changed',
								payload: {
									workId,
									assetId,
									revision: asset.revision,
									kind: asset.kind,
									reason: verdict === 'pass' ? 'adopted' : 'placeholder',
									...(cachePath ? { cachePath } : {}),
								},
							})
						}
					}
				}
				return result
			},
		}
	})

	return (executionId) => {
		signal.throwIfAborted()
		ctx.activeSessionTurns.set(session.sessionId, turn.controller)
		ctx.deps.onActiveChange?.(workId, true)
		turn.run = runtime
			.runSession({
				sessionId: session.sessionId,
				model: resolvedModel.model,
				apiKey: resolvedModel.apiKey,
				systemPrompt: assembled.systemPrompt,
				tools: wrappedTools,
				...(executionId
					? { continueExisting: true, executionId }
					: {
							prompt: promptInput,
							resumeExecutionId: new ExecutionStore(project).interruptedTurn(
								session.sessionId,
							),
						}),
				streamFn: ctx.deps.streamFn,
				fetch: ctx.deps.fetch,
				chapterId:
					promptInput?.focus?.chapterId ??
					(session.anchorKind === 'chapter' ? session.anchorId : undefined),
				signal,
			})
			.then(
				() => undefined,
				() => undefined,
			)
			.finally(() => {
				ctx.activeSessionTurns.delete(session.sessionId)
				const anyRunning = runtime.registry.listActive(workId).length > 0
				if (!anyRunning) ctx.deps.onActiveChange?.(workId, false)
			})
	}
}

export const sessionsHandlerModule: CapabilityHandlerModule<CrewHandlerContext> =
	{
		capability: 'sessions',
		register(registry, ctx) {
			registry.register('session.list', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const sessions = project.store.listSessions(input.workId, {
						...(input.role ? { role: input.role } : {}),
						...(input.status ? { status: input.status } : {}),
						...(input.anchorKind ? { anchorKind: input.anchorKind } : {}),
						...(input.anchorId ? { anchorId: input.anchorId } : {}),
					})
					const pendingProposals = project.store.listProposals(input.workId, {
						status: 'pending',
					})
					const pendingBySession = new Map<string, number>()
					for (const p of pendingProposals) {
						pendingBySession.set(
							p.sessionId,
							(pendingBySession.get(p.sessionId) ?? 0) + 1,
						)
					}
					return {
						sessions: sessions.map((s) =>
							toSessionSummaryDto(project, s, pendingBySession),
						),
					}
				}),
			)

			registry.register('session.get', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const session = project.store.getSession(input.sessionId)
					if (!session || session.workId !== input.workId) {
						throw new DomainProjectError(
							'not_found',
							'找不到会话',
							input.sessionId,
						)
					}
					const entries = loadSessionTimeline(project, input.sessionId).map(
						(entry) => toSessionEntryDto(project, input.workId, entry),
					)
					const proposals = project.store
						.listProposals(input.workId, { sessionId: input.sessionId })
						.map((p) => toProposalDto(project, p))
					return {
						session: toSessionSummaryDto(project, session),
						entries,
						proposals,
					}
				}),
			)

			registry.register('session.open', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					if (!isAnchorAllowedForRole(input.role, input.anchorKind)) {
						const def = getRoleDefinition(input.role)
						const err = new RoleBoundaryError(
							input.role,
							'write_domain',
							`anchor:${input.anchorKind}`,
						)
						err.message = `角色「${def.title}」不支持锚点类型「${ANCHOR_KIND_LABELS[input.anchorKind]}」（允许：${def.anchors.map((kind) => ANCHOR_KIND_LABELS[kind]).join('、')}）`
						throw err
					}
					const existing = project.store.findSessionByAnchor(
						input.workId,
						input.role,
						input.anchorKind,
						input.anchorId,
					)
					if (existing) {
						return {
							session: toSessionSummaryDto(project, existing),
							created: false,
						}
					}
					const created = findOrCreateAnchoredSession(project, {
						workId: input.workId,
						role: input.role,
						anchorKind: input.anchorKind,
						anchorId: input.anchorId,
						origin: input.origin ?? 'user',
						title:
							input.title ??
							defaultSessionTitle(
								input.role,
								input.anchorKind,
								await anchorDisplayLabel(
									project,
									input.workId,
									input.anchorKind,
									input.anchorId,
								),
							),
						...(input.linkedSessionId !== undefined
							? { linkedSessionId: input.linkedSessionId }
							: {}),
					})
					return {
						session: toSessionSummaryDto(project, created),
						created: true,
					}
				}),
			)

			registry.register('session.send', async (input) =>
				ctx.withWorkTurn(input.workId, async (turn) => {
					const { signal } = turn.controller
					const project = await ctx.openProjectForWork(input.workId)
					signal.throwIfAborted()
					const session = project.store.getSession(input.sessionId)
					turn.sessionId = input.sessionId
					if (!session || session.workId !== input.workId) {
						throw new DomainProjectError(
							'not_found',
							'找不到会话',
							input.sessionId,
						)
					}
					const runtime = ctx.getRoleRuntime(input.workId, project)
					const images = await loadAttachmentImages(
						project,
						input.attachmentPaths,
					)
					signal.throwIfAborted()
					const promptPayload = {
						text: input.text,
						focus: (input.focus ?? null) as MessageFocus | null,
						...(images.length > 0 ? { images } : {}),
					}

					if (runtime.registry.isRunning(input.sessionId)) {
						const requestedMode = input.mode ?? 'auto'
						if (requestedMode === 'follow_up') {
							await runtime.followUp(input.sessionId, promptPayload, signal)
							const entries = project.store.listSessionEntries(input.sessionId)
							const latest = entries.at(-1)
							if (!latest) {
								throw new DomainProjectError('not_found', '无法写入追问消息')
							}
							return {
								sessionId: input.sessionId,
								mode: 'follow_up' as const,
								entry: toSessionEntryDto(project, input.workId, latest),
							}
						}
						await runtime.steer(input.sessionId, promptPayload, signal)
						const entries = project.store.listSessionEntries(input.sessionId)
						const latest = entries.at(-1)
						if (!latest) {
							throw new DomainProjectError('not_found', '无法写入插话消息')
						}
						return {
							sessionId: input.sessionId,
							mode: 'steered' as const,
							entry: toSessionEntryDto(project, input.workId, latest),
						}
					}

					const start = ctx.deps.resolveModel
						? await prepareSessionTurn(
								ctx,
								project,
								input.workId,
								session,
								turn,
								promptPayload,
							)
						: undefined
					signal.throwIfAborted()
					const entryId = randomUUID()
					const chapterId =
						input.focus?.chapterId ??
						(session.anchorKind === 'chapter' ? session.anchorId : undefined)
					const entry = await commitDomainWrite(project, {
						files: [],
						executions: start
							? [
									{
										executionId: randomUUID(),
										taskId: entryId,
										workId: input.workId,
										sessionId: input.sessionId,
										tailEntryId: entryId,
										inputRef: {
											chapterId,
											inputChapterRevision: chapterId
												? project.store.getChapter(input.workId, chapterId)
														?.revision
												: undefined,
											upstreamResultRefs: [],
										},
									},
								]
							: undefined,
						record: () =>
							project.store.appendSessionEntry({
								entryId,
								sessionId: input.sessionId,
								kind: 'message',
								actor: 'user',
								focus: promptPayload.focus,
								content: {
									format: 'pi-message-v1',
									message: {
										role: 'user',
										content: [
											{ type: 'text', text: input.text },
											...(input.attachmentPaths ?? []).map(
												(attachmentPath) => ({
													type: 'attachment_ref',
													attachmentPath,
													mimeType:
														IMAGE_EXT_TO_MIME[
															extname(attachmentPath).toLowerCase()
														] ?? 'image/png',
												}),
											),
										],
										timestamp: Date.now(),
									},
								},
							}),
						dispatch: start,
					})
					return {
						sessionId: input.sessionId,
						mode: start ? ('started' as const) : ('queued' as const),
						entry: toSessionEntryDto(project, input.workId, entry),
					}
				}),
			)

			registry.register('session.retry', async (input) =>
				ctx.withWorkTurn(input.workId, async (turn) => {
					const { signal } = turn.controller
					const project = await ctx.openProjectForWork(input.workId)
					signal.throwIfAborted()
					const session = project.store.getSession(input.sessionId)
					turn.sessionId = input.sessionId
					if (!session || session.workId !== input.workId) {
						throw new DomainProjectError(
							'not_found',
							'找不到会话',
							input.sessionId,
						)
					}
					const runtime = ctx.getRoleRuntime(input.workId, project)
					const isRunning =
						runtime.registry.isRunning(input.sessionId) ||
						ctx.activeSessionTurns.has(input.sessionId)
					const start =
						!isRunning && ctx.deps.resolveModel
							? await prepareSessionTurn(
									ctx,
									project,
									input.workId,
									session,
									turn,
									{
										text: '请从上次中断处继续执行未完成的任务。',
									},
								)
							: undefined
					signal.throwIfAborted()
					const recovered =
						runtime.registry.isRunning(input.sessionId) ||
						ctx.activeSessionTurns.has(input.sessionId)
							? null
							: await recoverInterruptedSession(
									project,
									input.sessionId,
									undefined,
									signal,
								)
					signal.throwIfAborted()
					const shouldRestart = Boolean(
						start &&
							!runtime.registry.isRunning(input.sessionId) &&
							!ctx.activeSessionTurns.has(input.sessionId),
					)
					if (shouldRestart) start?.()
					const updated = project.store.getSession(input.sessionId) ?? session
					runtime.publishWorkRoleSummary(input.workId)
					return {
						session: toSessionSummaryDto(project, updated),
						recovered: recovered !== null,
						mode: shouldRestart
							? ('restarted' as const)
							: ('recovered' as const),
					}
				}),
			)

			registry.register('session.abort', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const session = project.store.getSession(input.sessionId)
					if (!session || session.workId !== input.workId) {
						throw new DomainProjectError(
							'not_found',
							'找不到会话',
							input.sessionId,
						)
					}
					const turnController = ctx.activeSessionTurns.get(input.sessionId)
					turnController?.abort()
					const runtime = ctx.getRoleRuntime(input.workId, project)
					const aborted = runtime.abort(input.sessionId)
					if (!aborted && session.status === 'running') {
						project.store.updateSessionStatus(input.sessionId, 'interrupted')
					}
					runtime.publishWorkRoleSummary(input.workId)
					const updated = project.store.getSession(input.sessionId) ?? session
					return {
						aborted: aborted || turnController !== undefined,
						session: toSessionSummaryDto(project, updated),
					}
				}),
			)

			registry.register('session.subscribe', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const session = project.store.getSession(input.sessionId)
					if (!session || session.workId !== input.workId) {
						throw new DomainProjectError(
							'not_found',
							'找不到会话',
							input.sessionId,
						)
					}
					// Only one active stream subscription per sessionId; unsubscribe previous if re-subscribing
					const existing = ctx.subscribedSessions.get(input.sessionId)
					if (existing) {
						existing.unsubscribe()
						ctx.sessionDeltaTail.delete(input.sessionId)
					}
					const unsubscribe = ctx.streamBus.subscribeSession(
						input.sessionId,
						(delta) => ctx.publishSessionDeltaEvent(delta),
					)
					ctx.subscribedSessions.set(input.sessionId, {
						workId: input.workId,
						unsubscribe,
					})
					return {
						subscribed: true as const,
						sessionId: input.sessionId,
					}
				}),
			)

			registry.register('session.unsubscribe', async (input) =>
				ctx.runWrapped(async () => {
					const existing = ctx.subscribedSessions.get(input.sessionId)
					if (existing) {
						existing.unsubscribe()
						ctx.subscribedSessions.delete(input.sessionId)
						// 退订即丢弃未拼完的尾部，重订阅后的新文本不得接上旧片段
						ctx.sessionDeltaTail.delete(input.sessionId)
					}
					return {
						unsubscribed: true as const,
						sessionId: input.sessionId,
					}
				}),
			)

			registry.register('session.attachment.upload', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const bytes = Buffer.from(input.dataBase64, 'base64')
					const saved = await saveAttachment(project, {
						data: bytes,
						filename: input.filename,
						...(input.mimeType ? { mimeType: input.mimeType } : {}),
					})
					return {
						attachmentId: saved.attachmentId,
						relativePath: saved.relativePath,
						url: formatAttachmentUrl(input.workId, saved.relativePath),
						bytes: saved.bytes,
						mimeType: saved.mimeType,
					}
				}),
			)
		},
	}
