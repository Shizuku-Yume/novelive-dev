import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
import type {
	ClientFrame,
	Command,
	CommandInput,
	CrewProposalDto,
	CrewRoleDto,
	EventEnvelope,
	RoleRuleDto,
	SessionEntryDto,
	SessionSummaryDto,
} from '@novelive/creator/contract'
import {
	type ElectronApplication,
	_electron as electron,
	expect,
	type Locator,
	type Page,
	test,
} from '@playwright/test'
import {
	type BibleHubFixture,
	CACHE_IMAGE_DIR,
	createBibleHubFixture,
	FIXTURE_IMAGE_PATHS,
	HUB_VOLUME_ID,
	HUB_WORK_ID,
} from '../fixtures/agent-crew-bible-hub/fixture'
import { skipOnboarding } from './support/profile'

const require = createRequire(
	new URL('../../apps/desktop/package.json', import.meta.url),
)

const EVIDENCE_DIR =
	process.env.NL_SHOTS_DIR ??
	'/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task11'
const TMP_ROOT = join(process.env.TMPDIR ?? '/tmp', 'e2e-bible')

type RecordedCall = Extract<ClientFrame, { type: 'call' }>
type HubDriver = { calls: RecordedCall[] }

/* ————— 真实像素 PNG 编码：让 <img> 在截图里渲染出真实位图 ————— */

const CRC_TABLE = (() => {
	const table = new Int32Array(256)
	for (let n = 0; n < 256; n += 1) {
		let c = n
		for (let k = 0; k < 8; k += 1) {
			c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
		}
		table[n] = c
	}
	return table
})()

function crc32(buf: Buffer): number {
	let crc = -1
	for (let i = 0; i < buf.length; i += 1) {
		crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ buf[i]) & 0xff]
	}
	return (crc ^ -1) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
	const len = Buffer.alloc(4)
	len.writeUInt32BE(data.length)
	const typeBuf = Buffer.from(type, 'ascii')
	const crcBuf = Buffer.alloc(4)
	crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])))
	return Buffer.concat([len, typeBuf, data, crcBuf])
}

/**
 * 生成确定有效的 PNG：纵向双色渐变 + 水平高光条，不同 seed 出不同色相，
 * 让版本缩略图在截图里肉眼可区分。
 */
function encodeTestPng(width: number, height: number, seed: number): Buffer {
	const hue = (seed * 47) % 360
	const baseR = 40 + ((hue * 7) % 140)
	const baseG = 60 + ((hue * 13) % 140)
	const baseB = 90 + ((hue * 29) % 140)
	const raw = Buffer.alloc(height * (1 + width * 4))
	for (let y = 0; y < height; y += 1) {
		const rowStart = y * (1 + width * 4)
		raw[rowStart] = 0
		for (let x = 0; x < width; x += 1) {
			const px = rowStart + 1 + x * 4
			const fade = y / Math.max(1, height - 1)
			const stripe = x % 7 === 0 ? 26 : 0
			raw[px] = Math.min(255, Math.round(baseR + fade * 70 + stripe))
			raw[px + 1] = Math.min(255, Math.round(baseG + fade * 40 + stripe))
			raw[px + 2] = Math.min(255, Math.round(baseB + fade * 20 + stripe))
			raw[px + 3] = 255
		}
	}
	const ihdr = Buffer.alloc(13)
	ihdr.writeUInt32BE(width, 0)
	ihdr.writeUInt32BE(height, 4)
	ihdr[8] = 8 // bit depth
	ihdr[9] = 6 // color type RGBA
	ihdr[10] = 0
	ihdr[11] = 0
	ihdr[12] = 0
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		pngChunk('IHDR', ihdr),
		pngChunk('IDAT', deflateSync(raw, { level: 6 })),
		pngChunk('IEND', Buffer.alloc(0)),
	])
}

/** 把夹具里引用的全部缓存图片写成真实 PNG 文件。 */
async function seedCacheImages(userData: string) {
	for (const [index, relPath] of FIXTURE_IMAGE_PATHS.entries()) {
		const target = join(userData, 'cache', relPath)
		await mkdir(join(target, '..'), { recursive: true })
		await writeFile(target, encodeTestPng(96, 128, index + 1))
	}
}

/* ————— 创作端投影：在真实 Electron 主进程里替换 IPC 传输层 ————— */

async function installBibleHubProjection(
	app: ElectronApplication,
	fixture: BibleHubFixture,
	cacheRoot: string,
) {
	await app.evaluate(
		({ BrowserWindow, MessageChannelMain }, data) => {
			const win = BrowserWindow.getAllWindows()[0]
			const { port1, port2 } = new MessageChannelMain()
			const generation = 200
			const calls: RecordedCall[] = []
			let seq = 0
			let idSeq = 1

			const state = structuredClone(data.fixture) as BibleHubFixture
			const cacheRoot = data.cacheRoot
			const fs = (
				process as unknown as {
					getBuiltinModule(name: string): {
						mkdirSync(path: string, opts?: { recursive?: boolean }): void
						writeFileSync(path: string, data: Buffer): void
					}
				}
			).getBuiltinModule('node:fs')
			const pathMod = (
				process as unknown as {
					getBuiltinModule(name: string): unknown
				}
			).getBuiltinModule('node:path') as {
				join(...parts: string[]): string
				dirname(path: string): string
			}

			const emit = (
				scope: 'app' | 'work',
				scopeId: string,
				event: EventEnvelope['event'],
			) => {
				port1.postMessage({
					type: 'event',
					generation,
					envelope: {
						seq: ++seq,
						scope,
						scopeId,
						at: new Date().toISOString(),
						event,
					} satisfies EventEnvelope,
				})
			}

			const emitSummary = (workId: string) => {
				const work = state.works[workId]
				if (!work) return
				emit('work', workId, {
					type: 'crew.summary',
					payload: {
						workId,
						roles: work.overview.roles,
						updatedAt: Date.now(),
					},
				})
			}

			const emitAssetChanged = (
				workId: string,
				assetId: string,
				kind:
					| 'character'
					| 'location'
					| 'cg'
					| 'expression'
					| 'variant'
					| 'style'
					| 'illustration',
				reason:
					| 'painted'
					| 'uploaded'
					| 'restored'
					| 'adopted'
					| 'placeholder'
					| 'stale',
				revision: number,
				cachePath?: string,
			) => {
				emit('work', workId, {
					type: 'asset.changed',
					payload: {
						workId,
						assetId,
						revision,
						kind,
						reason,
						...(cachePath !== undefined ? { cachePath } : {}),
					},
				})
			}

			const emitBibleChanged = (
				workId: string,
				reason: 'patch' | 'confirm',
			) => {
				emit('work', workId, {
					type: 'bible.changed',
					payload: { workId, volumeId: data.volumeId, reason },
				})
			}

			const pluralToCollection: Record<string, string> = {
				characters: 'character',
				locations: 'location',
				relations: 'relation',
				timeline: 'timeline',
				foreshadowing: 'foreshadowing',
				styles: 'style',
				glossary: 'glossary',
			}

			/** 依据资产当前状态推导 production.resolveAsset 的解引结果。 */
			const resolveAssetCachePath = (
				workId: string,
				assetId: string,
			): string | null => {
				const work = state.works[workId]
				if (!work) return null
				const found = work.bibleAssets.assets.find((a) => a.assetId === assetId)
				if (!found) return null
				if (found.status === 'pending') return null
				const active = found.versions.find(
					(v) => v.versionId === found.activeVersionId,
				)
				return active?.cachePath ?? found.cachePath ?? null
			}

			/** 上传/恢复后把依赖该基准资产的表情/变体资产标记为过期。 */
			const markDependentsStale = (workId: string, baseAssetId: string) => {
				const work = state.works[workId]
				if (!work) return [] as string[]
				const staleIds: string[] = []
				for (const candidate of work.bibleAssets.assets) {
					if (candidate.baseAssetId !== baseAssetId) continue
					if (candidate.status === 'stale') {
						staleIds.push(candidate.assetId)
						continue
					}
					candidate.status = 'stale'
					candidate.updatedAt = Date.now()
					staleIds.push(candidate.assetId)
					emitAssetChanged(
						workId,
						candidate.assetId,
						candidate.kind,
						'stale',
						candidate.revision,
					)
				}
				return staleIds
			}

			/** 把某资产除 activeVersion 之外的 adopted 版本降级为 rejected（单定稿语义）。 */
			const demoteOtherAdopted = (
				asset: { versions: { versionId: string; status: string }[] },
				exceptVersionId: string,
			) => {
				for (const ver of asset.versions) {
					if (ver.versionId !== exceptVersionId && ver.status === 'adopted') {
						ver.status = 'rejected'
					}
				}
			}

			;(
				globalThis as typeof globalThis & { hubProjection?: HubDriver }
			).hubProjection = { calls }

			port1.on('message', ({ data: frame }: { data: ClientFrame }) => {
				if (frame.type !== 'call') return
				calls.push(frame)
				const base = { generation, requestId: frame.requestId }
				const respond = (result: unknown) =>
					port1.postMessage({ ...base, type: 'result', result })
				const fail = (code: string, message: string) =>
					port1.postMessage({
						...base,
						type: 'error',
						error: { code, message },
					})

				const input = (frame.payload ?? {}) as Record<string, unknown>
				const workId = typeof input.workId === 'string' ? input.workId : ''
				const work = workId ? state.works[workId] : undefined
				const extras = workId ? state.extras[workId] : undefined

				switch (frame.command) {
					case 'config.get':
						respond(state.config)
						break

					case 'config.update': {
						Object.assign(state.config, input)
						respond(state.config)
						emit('app', '', { type: 'config.changed', payload: {} })
						break
					}

					case 'config.preflight':
						respond({ ok: true, problems: [], roles: [] })
						break

					case 'library.list':
						respond(state.library)
						break

					case 'production.playerStatus': {
						respond({ chapters: extras?.playerChapters ?? [] })
						break
					}

					case 'production.resolveAsset': {
						const assetId = String(input.assetId ?? '')
						const cachePath = resolveAssetCachePath(workId, assetId)
						respond(cachePath ? { cachePath } : null)
						break
					}

					case 'crew.queue':
						respond(state.crewQueue)
						break

					case 'crew.overview': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						respond(work.overview)
						break
					}

					case 'crew.start': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						work.overview.status = 'running'
						state.crewQueue.slotState = 'running'
						state.crewQueue.activeWorkId = workId
						emitSummary(workId)
						respond({
							queued: true,
							workStatus: work.overview.status,
							queue: state.crewQueue,
						})
						break
					}

					case 'crew.stop': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						work.overview.status = 'paused'
						state.crewQueue.slotState = 'stopped'
						if (state.crewQueue.activeWorkId === workId) {
							state.crewQueue.activeWorkId = null
						}
						emitSummary(workId)
						respond({
							stopped: true,
							workStatus: work.overview.status,
							queue: state.crewQueue,
						})
						break
					}

					case 'crew.resume': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						work.overview.status = 'running'
						state.crewQueue.slotState = 'running'
						state.crewQueue.activeWorkId = workId
						emitSummary(workId)
						respond({
							resumed: true,
							workStatus: work.overview.status,
							queue: state.crewQueue,
						})
						break
					}

					case 'crew.prioritize': {
						state.crewQueue.activeWorkId = workId
						state.crewQueue.slotState = 'running'
						respond(state.crewQueue)
						break
					}

					case 'crew.rules.list': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const roleFilter =
							typeof input.role === 'string' ? input.role : undefined
						const rules = roleFilter
							? work.rules.filter(
									(rule) => rule.role === roleFilter || rule.role === 'all',
								)
							: work.rules
						respond({
							rules,
							writerConfig: state.config.production?.writer,
						})
						break
					}

					case 'crew.rules.add': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const rule: RoleRuleDto = {
							ruleId: `rule-added-${++idSeq}`,
							workId,
							role: (input.role as RoleRuleDto['role']) ?? 'writer',
							scopeChapterId:
								typeof input.scopeChapterId === 'string'
									? input.scopeChapterId
									: null,
							text: String(input.text ?? ''),
							enabled: input.enabled !== false,
							sourceSessionId: null,
							createdAt: Date.now(),
						}
						work.rules.push(rule)
						respond({ rule })
						break
					}

					case 'crew.rules.update': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const ruleId = String(input.ruleId ?? '')
						const idx = work.rules.findIndex((r) => r.ruleId === ruleId)
						if (idx < 0) {
							fail('not_found', `找不到规则：${ruleId}`)
							break
						}
						const next: RoleRuleDto = {
							...work.rules[idx],
							...(typeof input.enabled === 'boolean'
								? { enabled: input.enabled }
								: {}),
							...(typeof input.text === 'string' ? { text: input.text } : {}),
						}
						work.rules[idx] = next
						respond({ rule: next })
						break
					}

					case 'crew.rules.remove': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const ruleId = String(input.ruleId ?? '')
						const before = work.rules.length
						work.rules = work.rules.filter((r) => r.ruleId !== ruleId)
						respond({ removed: work.rules.length < before })
						break
					}

					case 'crew.memberModel.list': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						respond({ bindings: work.memberBindings })
						break
					}

					case 'crew.memberModel.set': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const targetRole = input.role as CrewRoleDto | 'painterVariant'
						const nextBinding =
							(input.binding as
								| (typeof work.memberBindings)[number]['binding']
								| undefined) ?? null
						work.memberBindings = work.memberBindings.map((item) =>
							item.role === targetRole
								? {
										...item,
										binding: nextBinding,
										overridden: nextBinding !== null,
									}
								: item,
						)
						const updated = work.memberBindings.find(
							(b) => b.role === targetRole,
						)
						respond({ binding: updated, bindings: work.memberBindings })
						break
					}

					case 'session.list': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						let sessions = work.sessions
						if (typeof input.role === 'string') {
							sessions = sessions.filter((s) => s.role === input.role)
						}
						if (typeof input.status === 'string') {
							sessions = sessions.filter((s) => s.status === input.status)
						}
						if (typeof input.anchorKind === 'string') {
							sessions = sessions.filter(
								(s) => s.anchorKind === input.anchorKind,
							)
						}
						if (typeof input.anchorId === 'string') {
							sessions = sessions.filter((s) => s.anchorId === input.anchorId)
						}
						respond({ sessions })
						break
					}

					case 'session.get': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const sessionId = String(input.sessionId ?? '')
						const session = work.sessions.find((s) => s.sessionId === sessionId)
						if (!session) {
							fail('not_found', `找不到会话：${sessionId}`)
							break
						}
						respond({
							session,
							entries: work.entriesBySession[sessionId] ?? [],
							proposals: work.proposalsBySession[sessionId] ?? [],
						})
						break
					}

					case 'session.open': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const role = input.role as CrewRoleDto
						const anchorKind =
							input.anchorKind as SessionSummaryDto['anchorKind']
						const anchorId = String(input.anchorId ?? '')
						const existing = work.sessions.find(
							(s) =>
								s.role === role &&
								s.anchorKind === anchorKind &&
								s.anchorId === anchorId,
						)
						if (existing) {
							respond({ session: existing, created: false })
							break
						}
						const newSessionId = `sess-topic-${++idSeq}`
						const now = Date.now()
						const created: SessionSummaryDto = {
							sessionId: newSessionId,
							workId,
							role,
							anchorKind,
							anchorId,
							linkedSessionId:
								typeof input.linkedSessionId === 'string'
									? input.linkedSessionId
									: null,
							title:
								typeof input.title === 'string' && input.title.trim()
									? input.title
									: '专项讨论',
							status: 'idle',
							origin: (input.origin as SessionSummaryDto['origin']) ?? 'user',
							steered: false,
							createdAt: now,
							updatedAt: now,
							lastTextPreview: '已创建专项讨论',
							pendingConfirmCount: 0,
						}
						work.sessions.unshift(created)
						work.entriesBySession[newSessionId] = [
							{
								entryId: `entry-topic-${idSeq}`,
								sessionId: newSessionId,
								seq: 1,
								kind: 'message',
								actor: role,
								focus: null,
								createdAt: now,
								messageRole: 'assistant',
								text: `已开启专项讨论「${created.title}」，请说明需要调整的范围与要求。`,
							},
						]
						work.proposalsBySession[newSessionId] = []
						respond({ session: created, created: true })
						break
					}

					case 'session.send': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const sessionId = String(input.sessionId ?? '')
						const session = work.sessions.find((s) => s.sessionId === sessionId)
						if (!session) {
							fail('not_found', `找不到会话：${sessionId}`)
							break
						}
						const entries = work.entriesBySession[sessionId] ?? []
						const nextSeq = entries.length + 1
						const userEntry: SessionEntryDto = {
							entryId: `entry-user-${++idSeq}`,
							sessionId,
							seq: nextSeq,
							kind: 'message',
							actor: 'user',
							focus: (input.focus as SessionEntryDto['focus']) ?? null,
							createdAt: Date.now(),
							messageRole: 'user',
							text: String(input.text ?? ''),
						}
						entries.push(userEntry)
						work.entriesBySession[sessionId] = entries
						const requestedMode =
							typeof input.mode === 'string' ? input.mode : 'auto'
						const responseMode =
							session.status === 'running'
								? requestedMode === 'follow_up'
									? 'follow_up'
									: 'steered'
								: 'started'
						if (responseMode === 'steered') {
							session.steered = true
						}
						session.updatedAt = Date.now()
						respond({
							sessionId,
							mode: responseMode,
							entry: userEntry,
						})

						const replyText = '收到，已按你的要求调整细节。'
						const assistantSeq = entries.length + 1
						const assistantEntry: SessionEntryDto = {
							entryId: `entry-assistant-${++idSeq}`,
							sessionId,
							seq: assistantSeq,
							kind: 'message',
							actor: session.role,
							focus: userEntry.focus,
							createdAt: Date.now(),
							messageRole: 'assistant',
							text: replyText,
						}
						entries.push(assistantEntry)
						setTimeout(() => {
							emit('work', workId, {
								type: 'session.delta',
								payload: {
									sessionId,
									workId,
									role: session.role,
									textDelta: replyText,
									status: 'running',
									entrySeq: assistantSeq,
									updatedAt: Date.now(),
								},
							})
							setTimeout(() => {
								if (session.role !== 'painter') {
									session.status = 'done'
								}
								emit('work', workId, {
									type: 'session.delta',
									payload: {
										sessionId,
										workId,
										role: session.role,
										status: session.status,
										entrySeq: assistantSeq,
										done: true,
										updatedAt: Date.now(),
									},
								})
							}, 40)
						}, 30)
						break
					}

					case 'session.abort': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const sessionId = String(input.sessionId ?? '')
						const session = work.sessions.find((s) => s.sessionId === sessionId)
						if (!session) {
							fail('not_found', `找不到会话：${sessionId}`)
							break
						}
						session.status = 'interrupted'
						session.updatedAt = Date.now()
						respond({ aborted: true, session })
						emitSummary(workId)
						break
					}

					case 'session.retry': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const sessionId = String(input.sessionId ?? '')
						const session = work.sessions.find((s) => s.sessionId === sessionId)
						if (!session) {
							fail('not_found', `找不到会话：${sessionId}`)
							break
						}
						session.status = 'running'
						respond({ session, recovered: true, mode: 'restarted' })
						break
					}

					case 'session.subscribe':
						respond({
							subscribed: true,
							sessionId: String(input.sessionId ?? ''),
						})
						break

					case 'session.unsubscribe':
						respond({
							unsubscribed: true,
							sessionId: String(input.sessionId ?? ''),
						})
						break

					case 'session.proposal.resolve': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const proposalId = String(input.proposalId ?? '')
						const decision = input.decision === 'reject' ? 'reject' : 'approve'
						let resolvedProposal: CrewProposalDto | undefined
						for (const [sid, list] of Object.entries(work.proposalsBySession)) {
							const target = list.find((p) => p.proposalId === proposalId)
							if (target) {
								target.status = decision === 'approve' ? 'approved' : 'rejected'
								target.resolvedAt = Date.now()
								resolvedProposal = target
								const sess = work.sessions.find((s) => s.sessionId === sid)
								if (sess) {
									sess.pendingConfirmCount = 0
									sess.status = 'done'
								}
							}
						}
						if (!resolvedProposal) {
							fail('not_found', `找不到提案：${proposalId}`)
							break
						}
						work.overview.pendingProposals =
							work.overview.pendingProposals.filter(
								(p) => p.proposalId !== proposalId,
							)
						emitSummary(workId)
						respond({ proposal: resolvedProposal })
						break
					}

					case 'session.proposal.undo': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const proposalId = String(input.proposalId ?? '')
						let target: CrewProposalDto | undefined
						for (const list of Object.values(work.proposalsBySession)) {
							const found = list.find((p) => p.proposalId === proposalId)
							if (found) {
								found.status = 'undone'
								target = found
							}
						}
						if (!target) {
							fail('not_found', `找不到提案：${proposalId}`)
							break
						}
						respond({ proposal: target, summary: '已撤销该项调整。' })
						break
					}

					case 'workflow.get': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						respond(work.workflowPlan)
						break
					}

					case 'workflow.update': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const steps = (input.steps as typeof work.workflowPlan.steps) ?? []
						work.workflowPlan = {
							...work.workflowPlan,
							preset: 'custom',
							steps: steps.map((step) => ({
								...step,
								maxRetries: step.maxRetries ?? 2,
								maxReviewRounds: step.maxReviewRounds ?? 3,
								batchingMode:
									step.batchingMode ?? work.workflowPlan.batchingMode,
								sourceScope: 'work',
							})),
						}
						respond(work.workflowPlan)
						break
					}

					case 'workflow.applyPreset': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						respond(work.workflowPlan)
						break
					}

					case 'workflow.chapter.chain': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const chapterId = String(input.chapterId ?? '')
						respond(
							work.chainsByChapter[chapterId] ?? {
								workId,
								chapterId,
								writer: null,
								reviewer: null,
								director: null,
								assets: [],
							},
						)
						break
					}

					case 'workSettings.get': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						respond({
							revision: work.workSettingsRevision,
							settings: work.workSettings,
						})
						break
					}

					case 'workSettings.save': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const patch = (input.patch ?? {}) as Record<string, unknown>
						work.workSettings = {
							...work.workSettings,
							...patch,
						} as typeof work.workSettings
						work.workSettingsRevision = `rev-ws-${++idSeq}`
						respond({
							revision: work.workSettingsRevision,
							settings: work.workSettings,
						})
						break
					}

					case 'bibleAssets.list': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						respond(work.bibleAssets)
						break
					}

					case 'bibleAssets.get': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const assetId = String(input.assetId ?? '')
						const found = work.bibleAssets.assets.find(
							(a) => a.assetId === assetId,
						)
						if (!found) {
							fail('not_found', `找不到资产：${assetId}`)
							break
						}
						respond({ asset: found })
						break
					}

					case 'bibleAssets.replaceUpload': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const assetId = String(input.assetId ?? '')
						const found = work.bibleAssets.assets.find(
							(a) => a.assetId === assetId,
						)
						if (!found) {
							fail('not_found', `找不到资产：${assetId}`)
							break
						}
						const dataBase64 = String(input.dataBase64 ?? '')
						if (!dataBase64) {
							fail('invalid_input', '缺少上传内容')
							break
						}
						const bytes = Buffer.from(dataBase64, 'base64')
						const newVersionId = `ver-upload-${++idSeq}`
						const safeName = assetId.replace(/[^\w-]/g, '_')
						const relCache = `${data.cacheImageDir}/uploads/${safeName}-${idSeq}.png`
						try {
							const target = pathMod.join(cacheRoot, relCache)
							fs.mkdirSync(pathMod.dirname(target), { recursive: true })
							fs.writeFileSync(target, bytes)
						} catch {
							fail('internal', '写入缓存失败')
							break
						}
						const newVersion = {
							versionId: newVersionId,
							workId,
							assetId,
							origin: 'user' as const,
							sessionId: null,
							entryId: null,
							filePath: `assets/${assetId}.png`,
							cachePath: relCache,
							status: 'adopted' as const,
							promptSummary:
								typeof input.filename === 'string'
									? `本地上传：${input.filename}`
									: '本地上传',
							inspectionSummary: null,
							createdAt: Date.now(),
						}
						demoteOtherAdopted(found, newVersionId)
						found.versions.push(newVersion)
						found.activeVersionId = newVersionId
						found.cachePath = relCache
						found.status = 'drawn'
						found.revision += 1
						found.updatedAt = Date.now()
						const staleDependentAssetIds = markDependentsStale(workId, assetId)
						emitAssetChanged(
							workId,
							assetId,
							found.kind,
							'uploaded',
							found.revision,
							relCache,
						)
						respond({
							asset: found,
							version: newVersion,
							staleDependentAssetIds,
						})
						break
					}

					case 'bibleAssets.restoreVersion': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const assetId = String(input.assetId ?? '')
						const versionId = String(input.versionId ?? '')
						const found = work.bibleAssets.assets.find(
							(a) => a.assetId === assetId,
						)
						const target = found?.versions.find(
							(v) => v.versionId === versionId,
						)
						if (!found || !target) {
							fail('not_found', `找不到版本：${assetId}/${versionId}`)
							break
						}
						demoteOtherAdopted(found, versionId)
						target.status = 'adopted'
						found.activeVersionId = versionId
						if (target.cachePath) found.cachePath = target.cachePath
						found.status = 'drawn'
						found.revision += 1
						found.updatedAt = Date.now()
						const staleDependentAssetIds = markDependentsStale(workId, assetId)
						emitAssetChanged(
							workId,
							assetId,
							found.kind,
							'restored',
							found.revision,
							found.cachePath,
						)
						respond({
							asset: found,
							version: target,
							staleDependentAssetIds,
						})
						break
					}

					case 'bibleAssets.adoptCandidate': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const assetId = String(input.assetId ?? '')
						const versionId = String(input.versionId ?? '')
						const found = work.bibleAssets.assets.find(
							(a) => a.assetId === assetId,
						)
						const target = found?.versions.find(
							(v) => v.versionId === versionId,
						)
						if (!found || !target) {
							fail('not_found', `找不到版本：${assetId}/${versionId}`)
							break
						}
						demoteOtherAdopted(found, versionId)
						target.status = 'adopted'
						found.activeVersionId = versionId
						if (target.cachePath) found.cachePath = target.cachePath
						found.status = 'drawn'
						found.revision += 1
						found.updatedAt = Date.now()
						emitAssetChanged(
							workId,
							assetId,
							found.kind,
							'adopted',
							found.revision,
							found.cachePath,
						)
						respond({ asset: found, version: target })
						break
					}

					case 'bibleAssets.updateEntry': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const collection = String(input.collection ?? '') as
							| 'character'
							| 'location'
							| 'relation'
							| 'timeline'
							| 'foreshadowing'
							| 'style'
							| 'glossary'
						const entry = input.entry as { id?: string } | undefined
						const list = work.bibleAssets.bible[collection] as
							| { id: string }[]
							| undefined
						if (!entry?.id || !Array.isArray(list)) {
							fail('invalid_input', '缺少条目或未知集合')
							break
						}
						const idx = list.findIndex((item) => item.id === entry.id)
						if (idx >= 0) list[idx] = entry as never
						else list.push(entry as never)
						const provenanceMap = work.bibleAssets.provenance[collection] as
							| Record<string, 'series' | 'volume' | 'work'>
							| undefined
						if (provenanceMap) provenanceMap[entry.id] = 'work'
						work.overview.revision += 1
						emitBibleChanged(workId, 'patch')
						respond({
							collection,
							entry,
							scopeLevel: 'work',
							workRevision: work.overview.revision,
							staleAssetIds: [],
						})
						break
					}

					case 'bibleAssets.sourcePage': {
						if (!work || !extras) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const chapterFilter =
							typeof input.chapterId === 'string' ? input.chapterId : ''
						const query =
							typeof input.query === 'string' ? input.query.trim() : ''
						const limit =
							typeof input.limit === 'number' && input.limit >= 1
								? Math.min(50, Math.floor(input.limit))
								: 40
						const cursor =
							typeof input.cursor === 'string' && input.cursor
								? Number.parseInt(input.cursor, 36) || 0
								: 0
						const chapterTitle = new Map(
							extras.sourceChapters.map((ch) => [ch.chapterId, ch.title]),
						)
						const filtered = extras.sourceParagraphs.filter((para) => {
							if (chapterFilter && para.chapterId !== chapterFilter) {
								return false
							}
							if (query && !para.text.includes(query)) return false
							return true
						})
						const pageItems = filtered.slice(cursor, cursor + limit)
						const end = cursor + pageItems.length
						respond({
							workId,
							chapters: extras.sourceChapters,
							items: pageItems.map((para) => ({
								chapterId: para.chapterId,
								chapterTitle: chapterTitle.get(para.chapterId) ?? '',
								paragraphId: para.paragraphId,
								text: para.text,
								snippet: para.text.slice(0, 60),
							})),
							nextCursor: end < filtered.length ? end.toString(36) : null,
						})
						break
					}

					case 'bible.get': {
						if (!work || !extras) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const pending = extras.proposals.filter(
							(p) => p.status === 'pending',
						)
						const conflictedEntryIds = new Set<string>()
						for (const proposal of pending) {
							const payload = proposal.payload
							if (payload.kind === 'bible') {
								for (const change of payload.changes) {
									if (change.entry?.id) conflictedEntryIds.add(change.entry.id)
								}
							}
							if (payload.kind === 'glossary') {
								for (const entry of payload.changes) {
									if (entry?.id) conflictedEntryIds.add(entry.id)
								}
							}
						}
						const allEntries = [
							...work.bibleAssets.bible.character,
							...work.bibleAssets.bible.location,
							...work.bibleAssets.bible.relation,
							...work.bibleAssets.bible.timeline,
							...work.bibleAssets.bible.foreshadowing,
							...work.bibleAssets.bible.style,
							...work.bibleAssets.bible.glossary,
						]
						respond({
							revision: extras.bibleRevision,
							characters: work.bibleAssets.bible.character,
							locations: work.bibleAssets.bible.location,
							relations: work.bibleAssets.bible.relation,
							timeline: work.bibleAssets.bible.timeline,
							foreshadowing: work.bibleAssets.bible.foreshadowing,
							styles: work.bibleAssets.bible.style,
							glossary: work.bibleAssets.bible.glossary,
							proposalIds: pending.map((p) => p.id),
							proposals: pending,
							conflictCount: conflictedEntryIds.size,
							unreviewedCount: allEntries.filter(
								(e) =>
									e.status === 'candidate' && !conflictedEntryIds.has(e.id),
							).length,
							proposalActions: {},
							defaultVolumeId: data.volumeId,
						})
						break
					}

					case 'bible.patch': {
						if (!work || !extras) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const categoryKey = pluralToCollection[String(input.category ?? '')]
						const entryId = String(input.entryId ?? '')
						const list = categoryKey
							? (work.bibleAssets.bible[
									categoryKey as keyof typeof work.bibleAssets.bible
								] as { id: string }[])
							: undefined
						const target = list?.find((item) => item.id === entryId) as
							| Record<string, unknown>
							| undefined
						if (!target) {
							fail('not_found', `找不到条目：${entryId}`)
							break
						}
						const changes = (input.changes ?? {}) as Record<string, string>
						for (const [field, value] of Object.entries(changes)) {
							if (field.includes('.')) continue
							if (value === '') delete target[field]
							else target[field] = value
						}
						extras.bibleRevision = `rev-bible-${++idSeq}`
						emitBibleChanged(workId, 'patch')
						respond({ revision: extras.bibleRevision })
						break
					}

					case 'bible.sourceParagraphs': {
						if (!work || !extras) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const refs = Array.isArray(input.refs)
							? (input.refs as { chapterId: string; paragraphId: string }[])
							: []
						const chapterMeta = new Map(
							extras.sourceChapters.map((ch) => [ch.chapterId, ch]),
						)
						const paragraphs = []
						for (const ref of refs) {
							const idx = extras.sourceParagraphs.findIndex(
								(p) =>
									p.chapterId === ref.chapterId &&
									p.paragraphId === ref.paragraphId,
							)
							if (idx < 0) continue
							const para = extras.sourceParagraphs[idx]
							const meta = chapterMeta.get(para.chapterId)
							paragraphs.push({
								chapterId: para.chapterId,
								paragraphId: para.paragraphId,
								chapterIndex: meta?.seq ?? 0,
								chapterTitle: meta?.title ?? '',
								text: para.text,
								before: extras.sourceParagraphs[idx - 1]?.text,
								after: extras.sourceParagraphs[idx + 1]?.text,
								hasScript: true,
							})
						}
						respond({ paragraphs })
						break
					}

					case 'bible.confirmBatch': {
						if (!work || !extras) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						let confirmedCount = 0
						const skipIds: string[] = []
						const pendingConflictIds = new Set<string>()
						for (const proposal of extras.proposals) {
							if (proposal.status !== 'pending') continue
							if (proposal.payload.kind === 'bible') {
								for (const change of proposal.payload.changes) {
									if (change.entry?.id) pendingConflictIds.add(change.entry.id)
								}
							}
						}
						const requested = Array.isArray(input.entries)
							? (input.entries as { kind: string; id: string }[])
							: null
						const collections = Object.values(pluralToCollection)
						for (const collection of collections) {
							const list = work.bibleAssets.bible[
								collection as keyof typeof work.bibleAssets.bible
							] as { id: string; status: string }[]
							if (!Array.isArray(list)) continue
							for (const entry of list) {
								if (entry.status !== 'candidate') continue
								if (requested && !requested.some((r) => r.id === entry.id)) {
									continue
								}
								if (pendingConflictIds.has(entry.id)) {
									skipIds.push(entry.id)
									continue
								}
								entry.status = 'confirmed'
								confirmedCount += 1
							}
						}
						extras.bibleRevision = `rev-bible-${++idSeq}`
						emitBibleChanged(workId, 'confirm')
						respond({
							revision: extras.bibleRevision,
							confirmedCount,
							skippedConflictIds: skipIds,
						})
						break
					}

					case 'canvas.get': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const kind = String(input.kind ?? 'outline') as
							| 'outline'
							| 'illustrations'
							| 'bible'
							| 'visual_finalize'
						const seeded = extras?.canvases[kind]
						respond(
							seeded ?? {
								workId,
								kind,
								confirmed: true,
								title: '工作画布',
								items: [],
							},
						)
						break
					}

					case 'canvas.confirm': {
						if (!work) {
							fail('not_found', `找不到作品：${workId}`)
							break
						}
						const kind = String(input.kind ?? 'outline') as
							| 'outline'
							| 'illustrations'
							| 'bible'
							| 'visual_finalize'
						const canvas = extras?.canvases[kind]
						if (!canvas) {
							fail('not_found', `找不到画布：${kind}`)
							break
						}
						canvas.confirmed = true
						const selected = Array.isArray(input.selectedIds)
							? new Set(input.selectedIds as string[])
							: null
						canvas.items = canvas.items.map((item) => ({
							...item,
							status:
								!selected || selected.has(item.itemId)
									? ('approved' as const)
									: item.status,
						}))
						respond(canvas)
						break
					}

					case 'editor.snapshot':
						respond(state.editorSnapshot)
						break

					case 'events.list':
						respond({
							events: [],
							gap: false,
							snapshot: { ready: true, generation },
						})
						break

					default:
						fail('unsupported', `未在测试投影中处理的命令：${frame.command}`)
				}
			})

			port1.start()
			win.webContents.postMessage('novelive:port', generation, [port2])
			win.webContents.send('novelive:ready', { generation })
		},
		{
			fixture,
			cacheRoot,
			volumeId: HUB_VOLUME_ID,
			cacheImageDir: CACHE_IMAGE_DIR,
		},
	)
}

async function calls<K extends Command>(
	app: ElectronApplication,
	command: K,
): Promise<CommandInput<K>[]> {
	const list = await app.evaluate(
		(_electron, name) =>
			(
				globalThis as typeof globalThis & { hubProjection: HubDriver }
			).hubProjection.calls
				.filter((call) => call.command === name)
				.map((call) => call.payload),
		command,
	)
	return list as CommandInput<K>[]
}

/* ————— 截图与一致性断言 ————— */

async function capture(page: Page, filename: string) {
	await mkdir(EVIDENCE_DIR, { recursive: true })
	await page.evaluate(async () => {
		await document.fonts.ready
		const finiteAnims = document
			.getAnimations()
			.filter((anim) => {
				if (anim.playState !== 'running') return false
				const iterations = anim.effect?.getComputedTiming().iterations
				return typeof iterations === 'number' && Number.isFinite(iterations)
			})
			.map((anim) => anim.finished.catch(() => {}))
		const { promise: timeoutPromise, resolve } = Promise.withResolvers<void>()
		setTimeout(resolve, 400)
		await Promise.race([Promise.all(finiteAnims), timeoutPromise])
	})
	await page.screenshot({ path: join(EVIDENCE_DIR, filename) })
}

const RAW_JSON_RE = /\{[\s\S]*"[a-zA-Z0-9_]+"[\s\S]*:/
const RAW_ERROR_RE =
	/tool_loop_stall|model_stream_idle|model_repetition_stall|context_overflow|auth_failed|insufficient_balance|content_policy|model_unsupported|network_error|invalid_config|invalid_state|missing_model|missing_key|waiting_confirm|needs_attention|ECONNREFUSED|TypeError:|SyntaxError:/

async function bodyText(page: Page) {
	return page.evaluate(() => document.body.textContent ?? '')
}

async function assertCleanPage(page: Page) {
	const text = await bodyText(page)
	expect(RAW_JSON_RE.test(text)).toBe(false)
	expect(text).not.toMatch(RAW_ERROR_RE)
	const nativeScrollbarViolations = await page.evaluate(() => {
		const offenders: string[] = []
		for (const el of document.querySelectorAll('*')) {
			const style = getComputedStyle(el)
			// display:none/无盒元素不可能渲染滚动条（如窄布局备选 rail strip）
			if (style.display === 'none' || style.visibility === 'hidden') continue
			const rect = el.getBoundingClientRect()
			if (rect.width === 0 && rect.height === 0) continue
			const overflows =
				style.overflowY === 'auto' ||
				style.overflowY === 'scroll' ||
				style.overflowX === 'auto' ||
				style.overflowX === 'scroll'
			if (!overflows) continue
			if (
				style.scrollbarWidth !== 'none' &&
				!el.hasAttribute('data-scroll-viewport')
			) {
				offenders.push(
					`${el.tagName}.${[...el.classList].slice(0, 2).join('.')}[${el.getAttribute('data-testid') ?? el.getAttribute('aria-label') ?? ''}] overflowY=${style.overflowY} overflowX=${style.overflowX}`,
				)
			}
		}
		return offenders
	})
	expect(nativeScrollbarViolations).toEqual([])
}

/** 断言可见区域里的 <img> 全部加载出了真实像素。 */
async function expectImagesLoaded(scope: Locator) {
	const broken = await scope
		.locator('img')
		.evaluateAll((imgs: HTMLImageElement[]) =>
			imgs
				.filter((img) => {
					const rect = img.getBoundingClientRect()
					if (rect.width === 0 || rect.height === 0) return false
					return !img.complete || img.naturalWidth === 0
				})
				.map((img) => img.getAttribute('src') ?? img.alt),
		)
	expect(broken).toEqual([])
}

/* ————— 启动装置：临时 HOME / user-data，禁止触碰真实配置目录 ————— */

interface Harness {
	app: ElectronApplication
	page: Page
	root: string
	close(): Promise<void>
}

async function launchHarness(): Promise<Harness> {
	await mkdir(TMP_ROOT, { recursive: true })
	const root = await mkdtemp(join(TMP_ROOT, 'run-'))
	const home = join(root, 'home')
	const userData = join(root, 'user-data')
	await mkdir(home, { recursive: true })
	await mkdir(userData, { recursive: true })
	let app: ElectronApplication | undefined
	try {
		skipOnboarding(userData)
		await seedCacheImages(userData)
		const fixture = createBibleHubFixture()
		fixture.works[HUB_WORK_ID].bibleAssets.provenance.character = {
			lin: 'work',
			xiao: 'series',
			yao: 'volume',
		}
		app = await electron.launch({
			executablePath: require('electron'),
			args: ['apps/desktop', `--user-data-dir=${userData}`],
			env: {
				...process.env,
				HOME: home,
				ELECTRON_RENDERER_URL: '',
				NL_REPLAY: 'strict',
			},
		})
		const page = await app.firstWindow()
		await app.evaluate(({ BrowserWindow }) => {
			BrowserWindow.getAllWindows()[0].setContentSize(1400, 900)
		})
		await expect(page.getByText('创作端已就绪')).toBeAttached()
		await installBibleHubProjection(app, fixture, join(userData, 'cache'))
		return {
			app,
			page,
			root,
			close: async () => {
				await app?.close()
				await rm(root, { recursive: true, force: true })
			},
		}
	} catch (error) {
		if (app) await app.close().catch(() => {})
		await rm(root, { recursive: true, force: true })
		throw error
	}
}

async function goHash(page: Page, path: string) {
	await page.evaluate((next) => {
		window.location.hash = next.startsWith('/') ? `#${next}` : next
	}, path)
}

async function hashDecoded(page: Page) {
	return page.evaluate(() => decodeURIComponent(window.location.hash))
}

async function gotoBibleHub(page: Page) {
	await goHash(page, `/work/${HUB_WORK_ID}/bible`)
	await expect(page.getByTestId('bible-tab-characters')).toBeVisible()
	// 等首屏数据（角色档案或索引行）渲染稳定
	await expect(page.getByTestId('bible-index')).toBeVisible()
}

async function setLight(page: Page) {
	const button = page.getByRole('button', { name: '亮色' })
	if (await button.count()) {
		await button.first().click()
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
	}
}

async function selectBibleTab(page: Page, key: string) {
	const tab = page.getByTestId(`bible-tab-${key}`)
	if (await tab.isVisible()) {
		await tab.click()
	} else {
		await page.getByTestId('bible-tabs-more').click()
		await page
			.getByRole('menuitem')
			.and(page.getByTestId(`bible-tab-menu-${key}`))
			.click()
	}
	await expect(tab).toHaveAttribute('aria-selected', 'true')
}

async function expectTabsUnclipped(page: Page) {
	await expect
		.poll(() =>
			page.getByRole('tablist').evaluate((list) => {
				const rail = list.parentElement
				const slot = rail?.parentElement
				if (!rail || !slot) throw new Error('Missing Bible category rail')
				const slotBox = slot.getBoundingClientRect()
				const railBox = rail.getBoundingClientRect()
				const controls = rail.querySelectorAll<HTMLElement>(
					'[role="tab"], button',
				)
				return Array.from(controls)
					.filter((control) => {
						const box = control.getBoundingClientRect()
						return (
							box.left < slotBox.left - 0.5 ||
							box.right > slotBox.right + 0.5 ||
							box.top < railBox.top ||
							box.bottom > railBox.bottom ||
							control.scrollWidth > control.clientWidth + 1
						)
					})
					.map((control) => control.textContent)
			}),
		)
		.toEqual([])
}

test('Bible category rail keeps all tabs reachable in four locales at 1400px', async () => {
	test.setTimeout(60_000)
	const harness = await launchHarness()
	const { app, page } = harness
	try {
		await setLight(page)
		await gotoBibleHub(page)
		const moreLabels = {
			'zh-CN': '更多',
			'zh-TW': '更多',
			en: 'More',
			ja: 'その他',
		} as const
		const categories = [
			'characters',
			'locations',
			'cgs',
			'styles',
			'relations',
			'timeline',
			'foreshadowing',
			'outline',
			'glossary',
			'sources',
		]
		for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja'] as const) {
			await test.step(locale, async () => {
				await page.evaluate(
					(language) =>
						window.novelive.call('config.update', { language }).promise,
					locale,
				)
				await expect(page.locator('html')).toHaveAttribute('lang', locale)
				await expect
					.poll(() => page.evaluate(() => [innerWidth, innerHeight]))
					.toEqual([1400, 900])
				await page.evaluate(async () => {
					await document.fonts.ready
				})
				const list = page.getByRole('tablist')
				await expect
					.poll(() =>
						list
							.locator('xpath=ancestor::header[1]')
							.evaluate((header) => header.getBoundingClientRect().height),
					)
					.toBe(64)
				if (locale === 'en' || locale === 'ja') {
					await expect(
						page.getByTestId('bible-tabs-more'),
					).toHaveAccessibleName(moreLabels[locale])
					expect(await list.getByRole('tab').count()).toBeLessThan(
						categories.length,
					)
				}
				for (const key of categories) {
					await selectBibleTab(page, key)
					await expectTabsUnclipped(page)
				}
				await app.evaluate(({ BrowserWindow }) => {
					BrowserWindow.getAllWindows()[0].setContentSize(1100, 900)
				})
				await expect.poll(() => page.evaluate(() => innerWidth)).toBe(1100)
				const sources = page.getByTestId('bible-tab-sources')
				await expect(sources).toHaveAttribute('aria-selected', 'true')
				await expectTabsUnclipped(page)
				await sources.press('Home')
				const characters = page.getByTestId('bible-tab-characters')
				await expect(characters).toBeFocused()
				await characters.press('End')
				await expect(sources).toBeFocused()
				await expectTabsUnclipped(page)
				await app.evaluate(({ BrowserWindow }) => {
					BrowserWindow.getAllWindows()[0].setContentSize(1400, 900)
				})
			})
		}
	} finally {
		await harness.close()
	}
})

/* ————— 1. 统一资产与知识总台：全部页签 ————— */

test('Bible hub renders all asset & knowledge tabs cleanly', async () => {
	test.setTimeout(180_000)
	const harness = await launchHarness()
	const { app, page } = harness
	try {
		await setLight(page)
		await gotoBibleHub(page)

		await test.step('characters tab: profile, anchors, colors, changes, sprites & versions', async () => {
			await page.getByTestId('bible-tab-characters').click()
			const dossier = page.getByTestId('bible-dossier')
			await expect(dossier).not.toContainText('本作品')
			await expect(dossier).toContainText('凛')
			await expect(dossier).toContainText('灯塔值守员')
			await expect(dossier).toContainText('寡言、谨慎')
			// 视觉锚点与关键色
			await expect(dossier).toContainText('深蓝防水大衣')
			await expect(dossier).toContainText('左腕旧铜表')
			await expect(dossier).toContainText('铅灰')
			await expect(dossier).toContainText('雾蓝')
			// 时间线式造型变化
			await expect(dossier).toContainText('第 2 章起大衣肘部打上深色补丁')
			// 基准造型 + 表情差分资产块
			await expect(
				page.getByTestId('dossier-asset-lin/base/base'),
			).toBeVisible()
			await expect(
				page.getByTestId('dossier-asset-lin/base/calm'),
			).toBeVisible()
			await expect(
				page.getByTestId('dossier-asset-lin/base/smile'),
			).toBeVisible()
			// 版本缩略图（候选/定稿）
			await expect(
				page.getByTestId('crew-candidate-thumb-lin/base/base-ver-lin-base-1'),
			).toBeVisible()
			// 画像与版本缩略图全部加载出真实像素
			await expectImagesLoaded(dossier)
			await assertCleanPage(page)
			await capture(page, '01-characters-hub.png')
		})

		await test.step('locations tab: description, variants, day/night/weather versions', async () => {
			await page.getByTestId('bible-tab-locations').click()
			const dossier = page.getByTestId('bible-dossier')
			await expect(dossier).toContainText('旧港码头')
			await expect(dossier).toContainText('潮湿石阶与锈蚀铁链')
			await expect(dossier).toContainText('白天')
			await expect(dossier).toContainText('夜晚')
			await expect(
				page.getByTestId('dossier-asset-harbor-dock/day'),
			).toBeVisible()
			await expect(
				page.getByTestId('dossier-asset-harbor-dock/night'),
			).toBeVisible()
			await expect(
				page.getByTestId('dossier-asset-harbor-dock/rain'),
			).toBeVisible()
			// 雨天变体是占位图
			await expect(
				page.getByTestId('dossier-asset-harbor-dock/rain'),
			).toContainText('占位图')
			await expectImagesLoaded(dossier)
			await assertCleanPage(page)

			// 窄视口（980×860）切换到横排 LocationRail strip 时仍不得出现原生滚动条
			await app.evaluate(({ BrowserWindow }) => {
				BrowserWindow.getAllWindows()[0].setContentSize(980, 860)
			})
			await expect
				.poll(() => page.evaluate(() => window.innerWidth))
				.toBeLessThanOrEqual(980)
			await page.evaluate(() => {
				const { promise, resolve } = Promise.withResolvers<void>()
				requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
				return promise
			})
			await assertCleanPage(page)
			await app.evaluate(({ BrowserWindow }) => {
				BrowserWindow.getAllWindows()[0].setContentSize(1400, 900)
			})
			await expect
				.poll(() => page.evaluate(() => window.innerWidth))
				.toBeGreaterThanOrEqual(1350)
			await page.evaluate(() => {
				const { promise, resolve } = Promise.withResolvers<void>()
				requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
				return promise
			})
		})

		await test.step('cgs tab: CG assets, imported illustrations & screening grid', async () => {
			await page.getByTestId('bible-tab-cgs').click()
			await expect(
				page.getByTestId('dossier-asset-cg-ch01-arrival'),
			).toBeVisible()
			// 候选版本缩略图存在
			await expect(
				page.getByTestId('crew-candidate-thumb-cg-ch01-arrival-ver-cg-2'),
			).toBeVisible()
			// 导入的原作插图
			await expect(
				page.getByTestId('dossier-asset-ill-import-01'),
			).toBeVisible()
			// 插图筛选格
			await expect(
				page.getByTestId('illustration-card-ill-item-1'),
			).toBeVisible()
			await expect(
				page.getByTestId('illustration-card-ill-item-2'),
			).toBeVisible()
			await assertCleanPage(page)
			await capture(page, '02-locations-cgs.png')
		})

		await test.step('styles tab: description, supplementary refs, sample versions', async () => {
			await page.getByTestId('bible-tab-styles').click()
			const dossier = page.getByTestId('bible-dossier')
			await expect(dossier).toContainText('水彩胶片')
			await expect(dossier).toContainText('雾景留白要多')
			await expect(dossier).toContainText('补充参考：雾中灯塔的色温层次')
			await expect(page.getByTestId('dossier-asset-style')).toBeVisible()
			await expect(
				page.getByTestId('crew-candidate-thumb-style-ver-style-2'),
			).toBeVisible()
			await expectImagesLoaded(dossier)
			await assertCleanPage(page)
		})

		await test.step('relations / timeline / foreshadowing / glossary tabs render entries', async () => {
			await selectBibleTab(page, 'relations')
			await expect(page.getByTestId('bible-dossier')).toContainText(
				'凛教潇看潮位与雾灯信号',
			)
			await assertCleanPage(page)

			await selectBibleTab(page, 'timeline')
			await expect(page.getByTestId('bible-dossier')).toContainText(
				'雾钟在封航前夜第一次喑响',
			)
			await expect(page.getByTestId('bible-dossier')).toContainText('潮汐信')
			await assertCleanPage(page)

			await selectBibleTab(page, 'foreshadowing')
			await expect(page.getByTestId('bible-dossier')).toContainText(
				'钟楼里除了敲钟人还有别人',
			)
			await assertCleanPage(page)

			await selectBibleTab(page, 'glossary')
			await expect(page.getByTestId('bible-dossier')).toContainText('雾钟')
			await expect(page.getByTestId('bible-dossier')).toContainText('潮汐信')
			await assertCleanPage(page)
		})

		await test.step('outline tab: OutlineEditor rows', async () => {
			await selectBibleTab(page, 'outline')
			const outline = page.getByTestId('shared-dossier-outline')
			await expect(outline).toBeVisible()
			// 行标题渲染在可编辑 input 的 value 里而不是文本节点
			const outlineTitles = await outline
				.locator('tbody input')
				.evaluateAll((inputs: HTMLInputElement[]) =>
					inputs.map((input) => input.value),
				)
			expect(outlineTitles).toContain('第一卷 · 雾港')
			expect(outlineTitles).toContain('第 1 章 · 潮汐与灯塔')
			expect(outlineTitles).toContain('第 3 章 · 喑哑的雾钟')
			await assertCleanPage(page)
		})

		await test.step('sources tab: pagination, keyword search, cursor load-more', async () => {
			await selectBibleTab(page, 'sources')
			const sourcesView = page.getByTestId('bible-sources-view')
			await expect(sourcesView).toBeVisible()
			// 第一页 40 条（夹具 45 段），加载更多按钮可见
			await expect(page.getByTestId('bible-source-item')).toHaveCount(40)
			const loadMore = page.getByTestId('bible-sources-load-more')
			await expect(loadMore).toBeVisible()

			// 游标翻页：点击后追加剩余 5 条
			await loadMore.click()
			await expect(page.getByTestId('bible-source-item')).toHaveCount(45)
			await expect(loadMore).toHaveCount(0)
			const paginationCalls = (await calls(app, 'bibleAssets.sourcePage')).map(
				(payload) => payload,
			)
			expect(
				paginationCalls.some((payload) => payload.cursor === (40).toString(36)),
			).toBe(true)

			// 关键词搜索：雾钟命中子集，且全部包含关键词
			await page.getByTestId('bible-sources-search').fill('雾钟')
			await expect
				.poll(async () => page.getByTestId('bible-source-item').count())
				.toBeLessThan(40)
			const hits = await page.getByTestId('bible-source-item').allTextContents()
			expect(hits.length).toBeGreaterThan(0)
			for (const hit of hits) expect(hit).toContain('雾钟')
			await expect
				.poll(async () =>
					(await calls(app, 'bibleAssets.sourcePage')).some(
						(payload) => payload.query === '雾钟',
					),
				)
				.toBe(true)

			// 清空搜索恢复全量
			await page.getByTestId('bible-sources-search').fill('')
			await expect
				.poll(async () => page.getByTestId('bible-source-item').count())
				.toBe(40)
			await assertCleanPage(page)
			await capture(page, '03-sources-outline.png')
		})
	} finally {
		await harness.close()
	}
})

/* ————— 2. 统一状态筛选条 ————— */

test('Bible hub unified filter bar filters entries and assets', async () => {
	test.setTimeout(180_000)
	const harness = await launchHarness()
	const { app, page } = harness
	try {
		await setLight(page)
		await gotoBibleHub(page)

		const index = page.getByTestId('bible-index')

		await test.step('filter counts reflect seeded fixture', async () => {
			// all 只数当前页签：角色分类 = 凛/潇/遥 3 条
			await expect(page.getByTestId('bible-filter-all')).toContainText('3')
			// stale = 1（潇的过期表情）
			await expect(page.getByTestId('bible-filter-stale')).toContainText('1')
			// 占位变体在地点下；待确认只数匹配的角色条目（遥）。
			await expect(page.getByTestId('bible-filter-placeholder')).toHaveCount(0)
			await expect(page.getByTestId('bible-filter-pending')).toContainText('1')
			// conflict = 1（凛的未决冲突提案）
			await expect(page.getByTestId('bible-filter-conflict')).toContainText('1')
		})

		await test.step('stale filter keeps only entries with stale assets', async () => {
			await page.getByTestId('bible-filter-stale').click()
			await expect(page.getByTestId('bible-filter-stale')).toHaveAttribute(
				'aria-pressed',
				'true',
			)
			await expect(index).toContainText('潇')
			await expect(index).not.toContainText('凛')
			await expect(index).not.toContainText('遥')
			await expect(page.getByTestId('bible-dossier')).toContainText('系列继承')
			// 档案区里展示的资产只剩过期项
			await expect(
				page.getByTestId('dossier-asset-xiao/base/calm'),
			).toBeVisible()
			await expect(
				page.getByTestId('dossier-asset-xiao/base/calm'),
			).toContainText('待重绘')
			await expect(
				page.getByTestId('dossier-asset-xiao/base/base'),
			).toHaveCount(0)
		})

		await test.step('outline opens and confirms the full editable list while stale is selected', async () => {
			await selectBibleTab(page, 'outline')
			const outline = page.getByTestId('shared-dossier-outline')
			await expect(
				outline.getByRole('textbox', { name: /^章节标题/ }),
			).toHaveCount(4)
			await expect(page.getByTestId('bible-filter-stale')).toHaveCount(0)
			const secondChapter = outline.getByRole('textbox', {
				name: '章节标题 第 2 章',
			})
			await expect(secondChapter).toHaveValue('第 2 章 · 海雾中的邮差')
			await secondChapter.fill('海雾邮差')
			await outline
				.getByRole('button', { name: '确认目录', exact: true })
				.click()
			await expect
				.poll(async () => (await calls(app, 'canvas.confirm')).at(-1))
				.toMatchObject({
					kind: 'outline',
					selectedIds: ['out-vol-1', 'out-ch01', 'out-ch02', 'out-ch03'],
					note: expect.stringContaining('海雾邮差'),
				})
			await selectBibleTab(page, 'characters')
			await expect(page.getByTestId('bible-filter-stale')).toHaveAttribute(
				'aria-pressed',
				'true',
			)
			await page.getByTestId('bible-filter-all').click()
			await expect(index).toContainText('凛')
		})

		await test.step('placeholder filter shows the location with a placeholder variant', async () => {
			await selectBibleTab(page, 'locations')
			await expect(page.getByTestId('bible-filter-all')).toContainText('2')
			await expect(page.getByTestId('bible-filter-pending')).toHaveCount(0)
			await expect(page.getByTestId('bible-filter-conflict')).toHaveCount(0)
			const placeholder = page.getByTestId('bible-filter-placeholder')
			await expect(placeholder).toContainText('1')
			await placeholder.click()
			await expect(index).toContainText('旧港码头')
			await expect(index).not.toContainText('北角灯塔')
			await expect(
				page.getByTestId('dossier-asset-harbor-dock/rain'),
			).toBeVisible()
			await expect(
				page.getByTestId('dossier-asset-harbor-dock/day'),
			).toHaveCount(0)
			await selectBibleTab(page, 'characters')
			await expect(placeholder).toContainText('0')
			await expect(placeholder).toHaveAttribute('aria-pressed', 'true')
			await expect(index).not.toContainText('凛')
			await page.getByTestId('bible-filter-all').click()
			await expect(index).toContainText('凛')
		})

		await test.step('pending filter shows candidate entries and candidate-version assets', async () => {
			await page.getByTestId('bible-filter-pending').click()
			await expect(page.getByTestId('bible-dossier')).toContainText('分卷继承')
			// 候选条目遥保留，确认条目凛/潇隐藏
			await expect(index).toContainText('遥')
			await expect(index).not.toContainText('凛')
			// CG 页签：带候选版本的 cg-ch01-arrival 与待绘制 cg-ch02-fogbell 都在
			await page.getByTestId('bible-tab-cgs').click()
			await expect(page.getByTestId('bible-filter-pending')).toContainText('4')
			await expect(page.getByTestId('bible-filter-conflict')).toHaveCount(0)
			await page.getByTestId('bible-overflow-menu').click()
			await expect(
				page.getByRole('menuitem', { name: '全卷 1 处冲突待处理' }),
			).toBeVisible()
			await page.keyboard.press('Escape')
			await expect(
				page.getByTestId('dossier-asset-cg-ch01-arrival'),
			).toBeVisible()
			await expect(
				page.getByTestId('dossier-asset-cg-ch02-fogbell'),
			).toBeVisible()
			// 已定稿且无候选的导入插图被过滤掉
			await expect(page.getByTestId('dossier-asset-ill-import-01')).toHaveCount(
				0,
			)
		})

		await test.step('conflict filter shows only conflicted entries', async () => {
			await selectBibleTab(page, 'characters')
			await page.getByTestId('bible-filter-conflict').click()
			await expect(index).toContainText('凛')
			await expect(index).not.toContainText('潇')
			await expect(index).not.toContainText('遥')
			// 冲突对比块内联渲染在档案里
			await expect(page.getByTestId('bible-dossier')).toContainText('外冷内热')
			await capture(page, '04-filter-bar.png')
		})

		await test.step('back to all restores the full index', async () => {
			await page.getByTestId('bible-filter-all').click()
			await expect(index).toContainText('凛')
			await expect(index).toContainText('潇')
			await expect(index).toContainText('遥')
			await assertCleanPage(page)
		})
	} finally {
		await harness.close()
	}
})

/* ————— 3. 双模式人工维护：文本编辑 + 新增条目 ————— */

test('Bible hub manual text edit and add-entry flows update entries end-to-end', async () => {
	test.setTimeout(180_000)
	const harness = await launchHarness()
	const { app, page } = harness
	try {
		await setLight(page)
		await gotoBibleHub(page)

		await test.step('edit character profile text and save', async () => {
			await page.getByTestId('bible-tab-characters').click()
			const dossier = page.getByTestId('bible-dossier')
			await expect(dossier).toContainText('凛')

			await dossier.getByRole('button', { name: '编辑', exact: true }).click()
			await page.getByLabel('身份定位').fill('灯塔值守员 · 雾季巡夜人')
			await page.getByLabel('性格特征').fill('寡言、谨慎，雾天会多巡一遍泊位。')
			await page
				.getByLabel('外形描述')
				.fill('深蓝色防水邮差大衣，短发，左腕旧铜表，腰间多了一串雾笛钥匙。')
			await page.getByRole('button', { name: '保存修改' }).click()

			await expect
				.poll(async () =>
					(await calls(app, 'bibleAssets.updateEntry')).some(
						(payload) =>
							payload.collection === 'character' &&
							payload.entry.id === 'lin' &&
							'identity' in payload.entry &&
							payload.entry.identity === '灯塔值守员 · 雾季巡夜人',
					),
				)
				.toBe(true)
			// 更新文本立刻渲染
			await expect(dossier).toContainText('灯塔值守员 · 雾季巡夜人')
			await expect(dossier).toContainText('雾天会多巡一遍泊位')
			await expect(dossier).toContainText('腰间多了一串雾笛钥匙')
			// 编辑表单已关闭
			await expect(page.getByRole('button', { name: '保存修改' })).toHaveCount(
				0,
			)
			await assertCleanPage(page)
		})

		await test.step('add a new character through the add-entry modal', async () => {
			await page.getByTestId('bible-add-entry-btn').click()
			const modal = page.getByTestId('bible-add-entry-modal')
			await expect(modal).toBeVisible()

			await modal.getByLabel('角色名').fill('林雾')
			await modal.getByLabel('身份').fill('渡口摆渡人')
			await modal.getByLabel('性格').fill('热络健谈')
			await modal
				.getByLabel('外貌描述')
				.fill('蓑衣斗笠，嗓门大，笑起来眼角全是褶子。')
			await page.getByTestId('bible-add-entry-submit').click()

			await expect
				.poll(async () =>
					(await calls(app, 'bibleAssets.updateEntry')).some(
						(payload) =>
							payload.collection === 'character' &&
							'name' in payload.entry &&
							payload.entry.name === '林雾' &&
							payload.entry.status === 'confirmed',
					),
				)
				.toBe(true)
			await expect(modal).toHaveCount(0)
			// 新条目出现在索引与档案区
			await expect(page.getByTestId('bible-index')).toContainText('林雾')
			await expect(page.getByTestId('bible-dossier')).toContainText(
				'渡口摆渡人',
			)
			await assertCleanPage(page)
		})

		await test.step('add a new glossary term through the add-entry modal', async () => {
			await selectBibleTab(page, 'glossary')
			await expect(page.getByTestId('bible-dossier')).toContainText('雾钟')
			await page.getByTestId('bible-add-entry-btn').click()
			const modal = page.getByTestId('bible-add-entry-modal')
			await expect(modal).toBeVisible()

			await modal
				.getByLabel(/译名|写法|术语名|名称/)
				.first()
				.fill('封航令')
			const originalField = modal.getByLabel(/原文名|原文/)
			if (await originalField.count()) {
				await originalField.first().fill('封航令')
			}
			await page.getByTestId('bible-add-entry-submit').click()

			await expect
				.poll(async () =>
					(await calls(app, 'bibleAssets.updateEntry')).some(
						(payload) =>
							payload.collection === 'glossary' &&
							'written' in payload.entry &&
							payload.entry.written === '封航令',
					),
				)
				.toBe(true)
			await expect(page.getByTestId('bible-dossier')).toContainText('封航令')
			await assertCleanPage(page)
		})
	} finally {
		await harness.close()
	}
})

/* ————— 4. 双模式人工维护：上传替换 + 过期提示 + 恢复版本 + 采用候选 ————— */

test('Bible hub image upload, staleness notice, restore and adopt versions', async () => {
	test.setTimeout(180_000)
	const harness = await launchHarness()
	const { app, page } = harness
	try {
		await setLight(page)
		await gotoBibleHub(page)
		await page.getByTestId('bible-tab-characters').click()
		await expect(page.getByTestId('dossier-asset-lin/base/base')).toBeVisible()

		await test.step('upload a real PNG over the base costume sprite', async () => {
			const uploadBuffer = encodeTestPng(64, 96, 99)
			const uploadInput = page.getByTestId('dossier-upload-input-lin/base/base')
			await uploadInput.setInputFiles({
				name: 'custom-costume.png',
				mimeType: 'image/png',
				buffer: uploadBuffer,
			})

			await expect
				.poll(async () =>
					(await calls(app, 'bibleAssets.replaceUpload')).some(
						(payload) =>
							payload.assetId === 'lin/base/base' &&
							payload.filename === 'custom-costume.png' &&
							typeof payload.dataBase64 === 'string' &&
							payload.dataBase64.length > 100,
					),
				)
				.toBe(true)

			// base64 载荷与上传字节一致
			const uploadCall = (await calls(app, 'bibleAssets.replaceUpload')).find(
				(payload) => payload.assetId === 'lin/base/base',
			)
			expect(uploadCall).toBeTruthy()
			const decoded = Buffer.from(String(uploadCall?.dataBase64), 'base64')
			expect(decoded.equals(uploadBuffer)).toBe(true)

			// 新的「本地上传」版本出现并为定稿
			const baseBlock = page.getByTestId('dossier-asset-lin/base/base')
			await expect(baseBlock).toContainText('本地上传')
			await expect(baseBlock).toContainText('已定稿')
		})

		await test.step('staleness notice appears with painter jump and stale expressions', async () => {
			const notice = page.getByTestId('bible-stale-notice')
			await expect(notice).toBeVisible()
			await expect(notice).toContainText('过期')
			await expect(page.getByTestId('bible-stale-jump-painter')).toBeVisible()
			// 依赖的表情差分被标记为待重绘
			await expect(
				page.getByTestId('dossier-asset-lin/base/calm'),
			).toContainText('待重绘')
			await expect(
				page.getByTestId('dossier-asset-lin/base/smile'),
			).toContainText('待重绘')
			await capture(page, '05-upload-and-stale-notice.png')
		})

		await test.step('restore the previous painter version', async () => {
			await page
				.getByTestId('dossier-version-menu-lin/base/base-ver-lin-base-1')
				.click()
			await page
				.getByTestId('dossier-restore-version-lin/base/base-ver-lin-base-1')
				.click()
			await expect
				.poll(async () =>
					(await calls(app, 'bibleAssets.restoreVersion')).some(
						(payload) =>
							payload.assetId === 'lin/base/base' &&
							payload.versionId === 'ver-lin-base-1',
					),
				)
				.toBe(true)
			// 旧版本重新成为定稿
			const thumb = page.getByTestId(
				'crew-candidate-thumb-lin/base/base-ver-lin-base-1',
			)
			await expect(thumb).toHaveAttribute('aria-pressed', 'true')
		})

		await test.step('adopt a pending candidate version on a CG asset', async () => {
			await page.getByTestId('bible-tab-cgs').click()
			await expect(
				page.getByTestId('dossier-asset-cg-ch01-arrival'),
			).toBeVisible()
			await page
				.getByTestId('dossier-version-menu-cg-ch01-arrival-ver-cg-2')
				.click()
			await page
				.getByTestId('dossier-adopt-version-cg-ch01-arrival-ver-cg-2')
				.click()
			await expect
				.poll(async () =>
					(await calls(app, 'bibleAssets.adoptCandidate')).some(
						(payload) =>
							payload.assetId === 'cg-ch01-arrival' &&
							payload.versionId === 'ver-cg-2',
					),
				)
				.toBe(true)
			const thumb = page.getByTestId(
				'crew-candidate-thumb-cg-ch01-arrival-ver-cg-2',
			)
			await expect(thumb).toHaveAttribute('aria-pressed', 'true')
			await assertCleanPage(page)
		})
	} finally {
		await harness.close()
	}
})

/* ————— 5. Anchor+Focus 一键跳转剧组 + 侧栏制片召唤 ————— */

test('Bible hub anchor+focus crew jumps and side producer drawer', async () => {
	test.setTimeout(180_000)
	const harness = await launchHarness()
	const { app, page } = harness
	try {
		await setLight(page)
		await gotoBibleHub(page)
		await page.getByTestId('bible-tab-characters').click()

		await test.step('archivist jump navigates with anchor+focus and pre-filled FocusChip', async () => {
			await page.getByRole('button', { name: '交给制作组' }).click()
			await expect(page.getByTestId('bible-jump-archivist-lin')).toBeVisible()
			await page.getByTestId('bible-jump-archivist-lin').click()
			await expect
				.poll(async () =>
					(await calls(app, 'session.open')).some(
						(payload) =>
							payload.role === 'archivist' &&
							payload.anchorKind === 'bible' &&
							payload.anchorId === HUB_VOLUME_ID,
					),
				)
				.toBe(true)
			await expect.poll(() => hashDecoded(page)).toContain('role=archivist')
			const hash = await hashDecoded(page)
			expect(hash).toContain(`/work/${HUB_WORK_ID}/crew`)
			expect(hash).toContain(`anchor=bible:${HUB_VOLUME_ID}`)
			expect(hash).toContain('focus=character:lin')
			// FocusChip 在作曲区预填
			const chip = page.getByTestId('crew-active-focus-chip')
			await expect(chip).toBeVisible()
			await expect(chip).toContainText('凛')
			await capture(page, '06-crew-jump-focus-chip.png')
		})

		await test.step('painter jump from sprite asset carries asset focus', async () => {
			await gotoBibleHub(page)
			await page.getByTestId('bible-tab-characters').click()
			await expect(
				page.getByTestId('dossier-asset-lin/base/base'),
			).toBeVisible()
			await page.getByTestId('dossier-asset-menu-lin/base/base').click()
			await page.getByTestId('dossier-jump-painter-lin/base/base').click()

			await expect.poll(() => hashDecoded(page)).toContain('role=painter')
			const hash = await hashDecoded(page)
			expect(hash).toContain('anchor=character:lin')
			expect(hash).toContain('focus=asset:lin/base/base')
			const chip = page.getByTestId('crew-active-focus-chip')
			await expect(chip).toBeVisible()
		})

		await test.step('art supervisor jump carries asset focus too', async () => {
			await gotoBibleHub(page)
			await page.getByTestId('bible-tab-characters').click()
			await expect(
				page.getByTestId('dossier-asset-lin/base/base'),
			).toBeVisible()
			await page.getByTestId('dossier-asset-menu-lin/base/base').click()
			await page.getByTestId('dossier-jump-supervisor-lin/base/base').click()

			await expect
				.poll(() => hashDecoded(page))
				.toContain('role=art_supervisor')
			const hash = await hashDecoded(page)
			expect(hash).toContain('anchor=character:lin')
			expect(hash).toContain('focus=asset:lin/base/base')
			await expect(page.getByTestId('crew-active-focus-chip')).toBeVisible()
		})

		await test.step('side producer drawer opens with focus and sends cross-cutting message', async () => {
			await gotoBibleHub(page)
			await page.getByTestId('bible-tab-characters').click()
			await expect(page.getByTestId('bible-summon-producer-btn')).toBeVisible()
			await page.getByTestId('bible-summon-producer-btn').click()

			const drawer = page.getByTestId('side-producer-drawer')
			await expect(drawer).toBeVisible()
			// 预填焦点（当前选中角色凛）
			const focusChip = page.getByTestId('side-producer-focus-chip')
			await expect(focusChip).toBeVisible()
			await expect(focusChip).toContainText('凛')

			await page
				.getByTestId('side-producer-input')
				.fill('请统一检查凛与潇在雾季服装上的连贯性。')
			await page.getByTestId('side-producer-send').click()

			await expect
				.poll(async () =>
					(await calls(app, 'session.send')).some(
						(payload) =>
							payload.text === '请统一检查凛与潇在雾季服装上的连贯性。' &&
							payload.focus?.kind === 'character' &&
							payload.focus?.id === 'lin',
					),
				)
				.toBe(true)
			await capture(page, '07-side-producer-drawer.png')
			await assertCleanPage(page)
		})
	} finally {
		await harness.close()
	}
})
