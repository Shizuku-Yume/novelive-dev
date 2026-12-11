import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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
	type Page,
	test,
} from '@playwright/test'
import {
	type CrewProjectionFixture,
	createCrewProjectionFixture,
	WORK_ATTENTION,
	WORK_DONE,
	WORK_PAUSED,
	WORK_QUEUED,
	WORK_RUNNING,
	WORK_WAITING,
} from '../fixtures/agent-crew-ui/fixture'
import { skipOnboarding } from './support/profile'

const require = createRequire(
	new URL('../../apps/desktop/package.json', import.meta.url),
)

const EVIDENCE_DIR =
	'/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task09'

type RecordedCall = Extract<ClientFrame, { type: 'call' }>
type CrewDriver = { calls: RecordedCall[] }

async function installCrewProjection(
	app: ElectronApplication,
	fixture: CrewProjectionFixture,
) {
	await app.evaluate(({ BrowserWindow, MessageChannelMain }, data) => {
		const win = BrowserWindow.getAllWindows()[0]
		const { port1, port2 } = new MessageChannelMain()
		const generation = 200
		const calls: RecordedCall[] = []
		let seq = 0
		let idSeq = 1

		const state = structuredClone(data) as CrewProjectionFixture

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

		;(
			globalThis as typeof globalThis & { crewProjection?: CrewDriver }
		).crewProjection = { calls }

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
					state.crewQueue.entries = state.crewQueue.entries.map((entry) =>
						entry.workId === workId ? { ...entry, state: 'running' } : entry,
					)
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
					work.overview.roles = work.overview.roles.map((r) =>
						r.status === 'running'
							? { ...r, status: 'interrupted', detail: '已手动停止' }
							: r,
					)
					state.crewQueue.slotState = 'stopped'
					if (state.crewQueue.activeWorkId === workId) {
						state.crewQueue.activeWorkId = null
					}
					state.crewQueue.entries = state.crewQueue.entries.map((entry) =>
						entry.workId === workId ? { ...entry, state: 'paused' } : entry,
					)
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
					work.overview.roles = work.overview.roles.map((r) =>
						r.role === 'writer' || r.role === 'painter'
							? { ...r, status: 'running', detail: '制作进行中' }
							: r,
					)
					state.crewQueue.slotState = 'running'
					state.crewQueue.activeWorkId = workId
					state.crewQueue.entries = state.crewQueue.entries.map((entry) =>
						entry.workId === workId ? { ...entry, state: 'running' } : entry,
					)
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
					const defaultSlot =
						targetRole === 'archivist' || targetRole === 'painterVariant'
							? 'fast'
							: targetRole === 'writer'
								? 'writing'
								: targetRole === 'art_supervisor'
									? 'visual'
									: 'main'
					work.memberBindings = work.memberBindings.map((item) =>
						item.role === targetRole
							? {
									role: targetRole,
									binding: nextBinding,
									effectiveBinding: nextBinding ?? defaultSlot,
									overridden: nextBinding !== null,
								}
							: item,
					)
					const updated = work.memberBindings.find((b) => b.role === targetRole)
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
						sessions = sessions.filter((s) => s.anchorKind === input.anchorKind)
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
					const anchorKind = input.anchorKind as SessionSummaryDto['anchorKind']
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

					// Emit live delta and persist assistant reply so both delta streaming and session.get reflect it
					const replyText =
						session.role === 'painter'
							? '收到插话指示，将在下一张生成中应用新的色彩调整。'
							: '收到，已按你的要求调整细节。'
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
							const entries = work.entriesBySession[sid] ?? []
							for (const entry of entries) {
								if (
									entry.card?.kind === 'proposal' &&
									entry.card.actions?.some(
										(act) => act.payload?.proposalId === proposalId,
									)
								) {
									entry.card = {
										...entry.card,
										status: decision === 'approve' ? 'approved' : 'rejected',
										actions: [],
									}
								}
							}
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
					work.overview.roles = work.overview.roles.map((r) =>
						r.role === 'producer'
							? {
									...r,
									status: 'idle',
									pendingConfirmCount: 0,
									detail: '第 2 章提案已确认',
								}
							: r,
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
							batchingMode: step.batchingMode ?? work.workflowPlan.batchingMode,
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
					const preset = input.preset === 'full_auto' ? 'full_auto' : 'default'
					work.workflowPlan = {
						...work.workflowPlan,
						preset,
						batchingMode:
							(input.batchingMode as typeof work.workflowPlan.batchingMode) ??
							work.workflowPlan.batchingMode,
						steps: work.workflowPlan.steps.map((step) => ({
							...step,
							gate: preset === 'full_auto' ? 'auto' : step.gate,
						})),
					}
					work.workSettings.workflowPreset = preset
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
						...(patch.accent === null
							? { accent: undefined, accentSource: undefined }
							: typeof patch.accent === 'string'
								? { accent: patch.accent, accentSource: 'manual' }
								: {}),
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
					const asset = work.bibleAssets.assets.find(
						(a) => a.assetId === assetId,
					)
					if (!asset) {
						fail('not_found', `找不到资产：${assetId}`)
						break
					}
					respond({ asset })
					break
				}

				case 'bible.get': {
					if (!work) {
						fail('not_found', `找不到作品：${workId}`)
						break
					}
					respond({
						revision: 'rev-bible-1',
						characters: work.bibleAssets.bible.character,
						locations: work.bibleAssets.bible.location,
						relations: work.bibleAssets.bible.relation,
						timeline: work.bibleAssets.bible.timeline,
						foreshadowing: work.bibleAssets.bible.foreshadowing,
						styles: work.bibleAssets.bible.style,
						glossary: work.bibleAssets.bible.glossary,
						proposalIds: [],
						proposals: [],
						conflictCount: 0,
						unreviewedCount: 0,
						proposalActions: {},
						defaultVolumeId: 'vol01',
					})
					break
				}

				case 'editor.snapshot':
					respond(state.editorSnapshot)
					break

				case 'canvas.get':
					respond({
						workId,
						kind: (input.kind as 'outline') ?? 'outline',
						confirmed: true,
						title: '工作画布',
						items: [],
					})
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
	}, fixture)
}

async function calls<K extends Command>(
	app: ElectronApplication,
	command: K,
): Promise<CommandInput<K>[]> {
	const list = await app.evaluate(
		(_electron, name) =>
			(
				globalThis as typeof globalThis & { crewProjection: CrewDriver }
			).crewProjection.calls
				.filter((call) => call.command === name)
				.map((call) => call.payload),
		command,
	)
	return list as CommandInput<K>[]
}

async function capture(page: Page, filename: string) {
	await mkdir(EVIDENCE_DIR, { recursive: true })
	await page.evaluate(() => document.fonts.ready)
	await page.screenshot({
		path: join(EVIDENCE_DIR, filename),
	})
}

const RAW_LEAK_RE =
	/\{"|tool_loop_stall|network_error|model_stream_idle|model_repetition_stall|waiting_confirm|needs_attention|invalid_state/

async function assertNoRawLeaks(page: Page) {
	const text = await page.evaluate(() => document.body.textContent ?? '')
	expect(text).not.toMatch(RAW_LEAK_RE)
}

test('Agent Crew UI & Sidebar v3 end-to-end flows in light and dark themes', async () => {
	const profile = await mkdtemp(join(tmpdir(), 'novelive-crew-ui-'))
	const fixture = createCrewProjectionFixture()
	try {
		skipOnboarding(profile)
		const app = await electron.launch({
			executablePath: require('electron'),
			args: ['apps/desktop', `--user-data-dir=${profile}`],
			env: { ...process.env, ELECTRON_RENDERER_URL: '', NL_REPLAY: 'strict' },
		})
		try {
			const page = await app.firstWindow()
			await app.evaluate(({ BrowserWindow }) => {
				BrowserWindow.getAllWindows()[0].setContentSize(1400, 900)
			})
			await expect(page.getByText('创作端已就绪')).toBeAttached()
			await installCrewProjection(app, fixture)

			await test.step('1. Library status badges & click targets', async () => {
				await page.getByRole('button', { name: '亮色' }).click()
				await expect(page.locator('html')).toHaveAttribute(
					'data-theme',
					'light',
				)

				const expectedStatuses: [string, string][] = [
					[WORK_RUNNING, '制作中'],
					[WORK_WAITING, '待确认'],
					[WORK_QUEUED, '排队中'],
					[WORK_PAUSED, '已暂停'],
					[WORK_ATTENTION, '需要处理'],
					[WORK_DONE, '已完成'],
				]
				for (const [id, label] of expectedStatuses) {
					await expect(
						page.getByTestId(`library-work-status-${id}`),
					).toHaveText(label)
				}

				await expect(page.getByText('确认点 2')).toHaveCount(0)

				const waitingLink = page.locator(
					`a[href="#/work/${WORK_WAITING}/crew?role=producer"]`,
				)
				await expect(waitingLink).toBeVisible()
				const runningLink = page.locator(
					`a[href="#/work/${WORK_RUNNING}/play"]`,
				)
				await expect(runningLink).toBeVisible()
				await assertNoRawLeaks(page)
				await capture(page, 'library-light.png')
			})

			await test.step('2. Sidebar v3 expand/collapse & global production-slot footer', async () => {
				const slotFooter = page.getByTestId('global-slot-footer')
				await expect(slotFooter).toBeVisible()
				await slotFooter.click()

				await expect
					.poll(() => page.evaluate(() => window.location.hash))
					.toContain(`/work/${WORK_RUNNING}/crew`)
				await expect(page.getByTestId('crew-top-bar')).toBeVisible()

				const workNav = page.getByRole('navigation', { name: '作品导航' })
				await expect(workNav).toBeVisible()
				const navOrder = await workNav.evaluate((nav) => {
					const items = Array.from(
						nav.querySelectorAll('a, [data-testid="sidebar-crew-link"]'),
					)
					return items.map((el) => el.textContent?.trim() ?? '')
				})
				// 「制作」跟在 3 个作品导航项之后，其后是展开的 7 个角色链接。
				const crewIdx = navOrder.findIndex((text) => text.includes('制作'))
				expect(crewIdx).toBe(3)
				expect(
					navOrder.slice(0, 3).map((s) => s.replace(/\d+$/, '').trim()),
				).toEqual(['游玩', '编辑', '设定集'])

				const crewToggle = page.getByTestId('sidebar-crew-toggle')
				await expect(crewToggle).toHaveAttribute('aria-expanded', 'true')
				const roles: CrewRoleDto[] = [
					'producer',
					'archivist',
					'writer',
					'reviewer',
					'director',
					'painter',
					'art_supervisor',
				]
				for (const role of roles) {
					await expect(
						page.getByTestId(`sidebar-crew-role-${role}`),
					).toBeVisible()
				}
				// 状态词固定为 空闲/制作中/已停止/待确认：detail 不再进状态副行，
				// 空闲角色不写副行
				await expect(
					page.getByTestId('sidebar-crew-role-writer'),
				).toContainText('制作中')
				await expect(
					page.getByTestId('sidebar-crew-role-writer'),
				).not.toContainText('起草第 2 章第 2 场')
				await expect(
					page.getByTestId('sidebar-crew-role-painter'),
				).toContainText('制作中')
				await expect(
					page.getByTestId('sidebar-crew-role-painter'),
				).not.toContainText('绘制凛的日常立绘')
				await expect(
					page.getByTestId('sidebar-crew-role-producer'),
				).toContainText('待确认')
				await expect(
					page.getByTestId('sidebar-crew-role-producer'),
				).not.toContainText('待确认第 2 章开场提案')
				await expect(
					page.getByTestId('sidebar-crew-role-archivist'),
				).not.toContainText('空闲')

				await capture(page, 'crew-producer-light.png')

				await crewToggle.click()
				await expect(crewToggle).toHaveAttribute('aria-expanded', 'false')
				await crewToggle.click()
				await expect(crewToggle).toHaveAttribute('aria-expanded', 'true')

				await page.getByTestId('sidebar-crew-role-writer').click()
				await expect
					.poll(() => page.evaluate(() => window.location.hash))
					.toContain('role=writer')
				// 选中角色行向读屏暴露 aria-current="page"
				await expect(
					page.getByTestId('sidebar-crew-role-writer'),
				).toHaveAttribute('aria-current', 'page')
				// 灰底滑动指示器只认一级项，不跟到角色子行（单层选中）
				await expect(workNav.locator('span[data-visible="true"]')).toHaveCount(
					0,
				)

				// 角色行是真实链接：键盘聚焦 + Enter 与点击等价
				await page.getByTestId('sidebar-crew-role-painter').focus()
				await page.keyboard.press('Enter')
				await expect
					.poll(() => page.evaluate(() => window.location.hash))
					.toContain('role=painter')
				await expect(
					page.getByTestId('sidebar-crew-role-painter'),
				).toHaveAttribute('aria-current', 'page')
				await page.getByTestId('sidebar-crew-role-writer').click()
				await expect
					.poll(() => page.evaluate(() => window.location.hash))
					.toContain('role=writer')
			})

			await test.step('3. 50px slim top bar, session rail anchor grouping & explicit-scope topic creation', async () => {
				const topBar = page.getByTestId('crew-top-bar')
				await expect(topBar).toBeVisible()
				const topBox = await topBar.boundingBox()
				if (!topBox) throw new Error('Missing crew-top-bar bounding box')
				expect(topBox.height).toBeGreaterThanOrEqual(44)
				expect(topBox.height).toBeLessThanOrEqual(56)
				await expect(
					topBar.locator('[data-testid^="sidebar-crew-role-"]'),
				).toHaveCount(0)
				await expect(page.getByTestId('crew-back-producer')).toBeVisible()

				const railToggle = page.getByTestId('crew-rail-toggle')
				await railToggle.click()
				await expect(railToggle).toHaveAttribute('aria-expanded', 'true')

				const rail = page.getByTestId('crew-session-rail')
				await expect(rail).toBeVisible()
				await expect(rail.getByText('进行中与待处理')).toBeVisible()
				await expect(
					rail.locator('.label-caps').filter({ hasText: /^已完成$/ }),
				).toBeVisible()
				await expect(
					page.getByTestId('crew-session-item-sess-writer-ch01'),
				).toBeVisible()
				await expect(
					page.getByTestId('crew-session-item-sess-writer-ch02'),
				).toBeVisible()

				// 选中玻璃卡的 x 范围必须与选中条目一致（列表有水平 padding，
				// 指示器只滑 y 会错位 8px）
				await expect
					.poll(async () =>
						rail.evaluate((root) => {
							const active = root.querySelector<HTMLElement>(
								'[data-testid^="crew-session-item-"][data-active="true"]',
							)
							const indicator = root.querySelector<HTMLElement>(
								'span[data-visible="true"][aria-hidden="true"]',
							)
							if (!active || !indicator) return null
							const item = active.getBoundingClientRect()
							const card = indicator.getBoundingClientRect()
							return {
								dx: Math.round(card.x - item.x),
								dr: Math.round(card.right - item.right),
							}
						}),
					)
					.toEqual({ dx: 0, dr: 0 })

				// Switch to painter and check asset domain grouping
				await page.getByTestId('sidebar-crew-role-painter').click()
				await expect(rail.getByText('画风', { exact: true })).toBeVisible()
				await expect(rail.getByText('角色', { exact: true })).toBeVisible()
				await expect(rail.getByText('地点', { exact: true })).toBeVisible()
				await expect(rail.getByText('章节 CG', { exact: true })).toBeVisible()

				// Explicit-scope topic creation (no blank untargeted chat)
				await page.getByTestId('crew-new-topic-btn').click()
				const topicForm = page.getByTestId('crew-topic-form')
				await expect(topicForm).toBeVisible()
				await topicForm.getByRole('button', { name: '视觉统一' }).click()
				await topicForm.getByLabel('讨论主题').fill('统一海岸线雾气与灯箱色温')
				await topicForm.getByRole('button', { name: '发起讨论' }).click()

				await expect
					.poll(async () =>
						(await calls(app, 'session.open')).some(
							(payload) =>
								payload.anchorKind === 'rule_topic' &&
								payload.title === '[视觉统一] 统一海岸线雾气与灯箱色温',
						),
					)
					.toBe(true)
				await expect(page.getByTestId('crew-timeline')).toContainText(
					'统一海岸线雾气与灯箱色温',
				)

				await page.getByTestId('crew-back-producer').click()
				await expect
					.poll(() => page.evaluate(() => window.location.hash))
					.toContain('role=producer')
			})

			await test.step('4. Linear timeline, strongly-typed UiCards & proposal resolution', async () => {
				const timeline = page.getByTestId('crew-timeline')
				await expect(timeline).toBeVisible()
				await expect(timeline).toContainText('已完成第 1 章全链路核对')
				await expect(timeline).toContainText('审稿结论 · 第 1 章通过')
				await expect(timeline).toContainText('建议重做第 2 章开场镜头')
				await expect(timeline).toContainText('重复工具调用已自动拦截')
				await expect(timeline).toContainText('模型接口连接中断')
				await assertNoRawLeaks(page)

				await timeline.getByRole('button', { name: '确认重做' }).click()
				await expect
					.poll(async () =>
						(await calls(app, 'session.proposal.resolve')).some(
							(payload) =>
								payload.proposalId === 'prop-redo-ch02' &&
								payload.decision === 'approve',
						),
					)
					.toBe(true)
			})

			await test.step('5. Session chain navigation', async () => {
				await page.getByTestId('sidebar-crew-role-writer').click()
				await page.getByTestId('crew-session-item-sess-writer-ch01').click()

				const chainBar = page.getByTestId('crew-chain-bar')
				await expect(chainBar).toBeVisible()
				await expect(chainBar).toContainText('常规流程调度')
				await expect(chainBar).not.toContainText('由制片派发')

				await expect(page.getByTestId('crew-chain-node-writer')).toBeVisible()
				await expect(page.getByTestId('crew-chain-node-reviewer')).toBeVisible()
				await expect(page.getByTestId('crew-chain-node-director')).toBeVisible()
				await expect(
					page.getByTestId('crew-chain-asset-lin/casual-painter'),
				).toBeVisible()
				await expect(
					page.getByTestId('crew-chain-asset-cg-ch01-arrival-painter'),
				).toBeVisible()

				await capture(page, 'crew-writer-rail-chain-light.png')

				await page.getByTestId('crew-chain-node-director').click()
				await expect
					.poll(() => page.evaluate(() => window.location.hash))
					.toContain('role=director')
				await expect(page.getByTestId('crew-timeline')).toContainText(
					'冷灰蓝慢推镜',
				)

				await page.getByTestId('crew-chain-asset-lin/casual-painter').click()
				await expect
					.poll(() => page.evaluate(() => window.location.hash))
					.toContain('role=painter')
			})

			await test.step('6. FocusChip, @ picker, direct chat, live session.delta & painter interrupt choice', async () => {
				// Switch back to writer ch01 for FocusChip + live streaming
				await page.getByTestId('sidebar-crew-role-writer').click()
				await page.getByTestId('crew-session-item-sess-writer-ch01').click()

				await page.getByTestId('crew-focus-trigger').click()
				const focusPicker = page.getByTestId('crew-focus-picker')
				await expect(focusPicker).toBeVisible()
				await focusPicker.getByRole('option').first().click()
				await expect(page.getByTestId('crew-active-focus-chip')).toBeVisible()

				const composerInput = page.getByTestId('crew-composer-input')
				await composerInput.fill('请把码头对白改得更克制一些')
				await page.getByTestId('crew-composer-send').click()

				await expect
					.poll(async () =>
						(await calls(app, 'session.send')).some(
							(payload) =>
								payload.text === '请把码头对白改得更克制一些' &&
								Boolean(payload.focus),
						),
					)
					.toBe(true)
				await expect(page.getByTestId('crew-timeline')).toContainText(
					'收到，已按你的要求调整细节。',
				)

				// Switch to running painter session for interrupt-redraw vs next-image choice
				await page.getByTestId('sidebar-crew-role-painter').click()
				await page
					.getByTestId('crew-session-item-sess-painter-char-lin')
					.click()

				const interruptChoice = page.getByTestId(
					'crew-painter-interrupt-choice',
				)
				await expect(interruptChoice).toBeVisible()
				await expect(interruptChoice).toContainText('打断重画')
				await expect(interruptChoice).toContainText('下一张生效')

				await interruptChoice
					.locator('button, [role="radio"]')
					.filter({ hasText: /下一张生效/ })
					.first()
					.click()
				await composerInput.fill('下一张大衣改为深海军蓝')
				await page.getByTestId('crew-composer-send').click()

				await expect
					.poll(async () =>
						(await calls(app, 'session.send')).some(
							(payload) =>
								payload.text === '下一张大衣改为深海军蓝' &&
								payload.mode === 'steer',
						),
					)
					.toBe(true)

				const abortCountBefore = (await calls(app, 'session.abort')).length
				await interruptChoice
					.locator('button, [role="radio"]')
					.filter({ hasText: /打断重画/ })
					.first()
					.click()
				await composerInput.fill('立即打断并按晴天光影重画')
				await page.getByTestId('crew-composer-send').click()
				await expect
					.poll(async () => (await calls(app, 'session.abort')).length)
					.toBeGreaterThan(abortCountBefore)
				await expect
					.poll(async () =>
						(await calls(app, 'session.send')).some(
							(payload) => payload.text === '立即打断并按晴天光影重画',
						),
					)
					.toBe(true)
			})

			await test.step('7. Hard non-LLM stop & resume', async () => {
				const stopBtn = page.getByTestId('crew-stop-resume-btn')
				await expect(stopBtn).toContainText('停止')
				const sendsBeforeStop = (await calls(app, 'session.send')).length

				await stopBtn.click()
				await expect
					.poll(async () =>
						(await calls(app, 'crew.stop')).some(
							(payload) => payload.workId === WORK_RUNNING,
						),
					)
					.toBe(true)
				expect((await calls(app, 'session.send')).length).toBe(sendsBeforeStop)
				await expect(stopBtn).toContainText('继续制作')

				await stopBtn.click()
				await expect
					.poll(async () =>
						(await calls(app, 'crew.resume')).some(
							(payload) => payload.workId === WORK_RUNNING,
						),
					)
					.toBe(true)
			})

			await test.step('8. Member rules/model drawer & work settings/export drawer', async () => {
				await page.getByTestId('sidebar-crew-role-writer').click()
				await page.getByTestId('crew-member-drawer-btn').click()

				const memberDrawer = page.getByTestId('crew-member-drawer')
				await expect(memberDrawer).toBeVisible()
				await expect(page.getByTestId('member-drawer-models')).toBeVisible()
				await expect(
					page.getByTestId('member-drawer-writer-config'),
				).toBeVisible()
				await expect(page.getByTestId('member-drawer-rules')).toBeVisible()

				await page.getByTestId('member-model-select').selectOption('slot:main')
				await expect
					.poll(async () =>
						(await calls(app, 'crew.memberModel.set')).some(
							(payload) =>
								payload.role === 'writer' && payload.binding === 'main',
						),
					)
					.toBe(true)

				const addRuleForm = page.getByTestId('member-drawer-add-rule')
				await expect(addRuleForm).toBeVisible()
				await addRuleForm
					.locator('textarea')
					.fill('场景过渡保持留白，不直白点破人物动机。')
				await addRuleForm.getByRole('button', { name: '添加规则' }).click()
				await expect
					.poll(async () =>
						(await calls(app, 'crew.rules.add')).some(
							(payload) =>
								payload.text === '场景过渡保持留白，不直白点破人物动机。',
						),
					)
					.toBe(true)
				await expect(page.getByTestId('member-drawer-rules')).toContainText(
					'场景过渡保持留白，不直白点破人物动机。',
				)

				await capture(page, 'crew-member-drawer-light.png')
				await memberDrawer.getByRole('button', { name: '关闭' }).click()
				await expect(memberDrawer).toBeHidden()
				// Open Work Settings drawer from top bar
				await page.getByTestId('crew-work-settings-btn').click()
				const settingsDrawer = page.getByTestId('work-settings-drawer')
				await expect(settingsDrawer).toBeVisible()
				await expect(page.getByTestId('work-settings-adaptation')).toBeVisible()
				await expect(page.getByTestId('work-settings-visual')).toBeVisible()
				await expect(page.getByTestId('work-settings-workflow')).toBeVisible()
				await expect(page.getByTestId('work-settings-export')).toBeVisible()
				await expect(page.getByTestId('work-settings-export-btn')).toBeVisible()

				await settingsDrawer
					.getByLabel('改编总纲要求')
					.fill('保留海雾港口的克制氛围，强化雾钟意象。')
				await page.getByTestId('work-settings-save-btn').click()
				await expect
					.poll(async () =>
						(await calls(app, 'workSettings.save')).some(
							(payload) =>
								payload.patch.requirements ===
								'保留海雾港口的克制氛围，强化雾钟意象。',
						),
					)
					.toBe(true)

				await capture(page, 'crew-work-settings-light.png')
				await settingsDrawer
					.getByRole('button', { name: '关闭' })
					.first()
					.click()
				await expect(settingsDrawer).toBeHidden()
			})

			await test.step('9. Dark theme rendering, zero native scrollbars & zero raw JSON/codes', async () => {
				const lightBg = await page.evaluate(
					() => getComputedStyle(document.body).backgroundColor,
				)
				await page.getByRole('button', { name: '暗色' }).click()
				await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

				await expect
					.poll(() =>
						page.evaluate(
							() => getComputedStyle(document.body).backgroundColor,
						),
					)
					.not.toBe(lightBg)

				for (const viewport of await page
					.locator('[data-scroll-viewport]')
					.all()) {
					await expect(viewport).toHaveCSS('scrollbar-width', 'none')
				}
				const nativeScrollbarViolations = await page.evaluate(() => {
					const offenders: string[] = []
					for (const el of document.querySelectorAll('*')) {
						const style = getComputedStyle(el)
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
							offenders.push(el.tagName)
						}
					}
					return offenders
				})
				expect(nativeScrollbarViolations).toEqual([])

				await assertNoRawLeaks(page)
				await capture(page, 'crew-dark.png')
			})
		} finally {
			await app.close()
		}
	} finally {
		await rm(profile, { recursive: true, force: true })
	}
})
