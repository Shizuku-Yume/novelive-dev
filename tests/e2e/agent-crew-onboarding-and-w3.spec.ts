import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import type {
	CanvasKindDto,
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
	createOnboardingW3Fixture,
	IMPORTED_WORK_ID,
	type OnboardingW3Fixture,
	PROJECT_DIR,
	WORK_RUNNING,
} from '../fixtures/agent-crew-onboarding-w3/fixture'
import { skipOnboarding } from './support/profile'

const require = createRequire(
	new URL('../../apps/desktop/package.json', import.meta.url),
)

const EVIDENCE_DIR =
	process.env.NL_EVIDENCE_DIR ||
	'/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task10'
const TMP_ROOT = '/tmp/ac-10'

type RecordedCall = Extract<ClientFrame, { type: 'call' }>
type W3Driver = {
	calls: RecordedCall[]
	setModelsConfigured(configured: boolean): void
}

async function installOnboardingProjection(
	app: ElectronApplication,
	fixture: OnboardingW3Fixture,
) {
	await app.evaluate(({ BrowserWindow, MessageChannelMain, ipcMain }, data) => {
		try {
			ipcMain.removeHandler('novelive:pick-files')
		} catch {}
		ipcMain.handle('novelive:pick-files', (_event, kind: string) =>
			kind === 'source' || kind === 'txt' ? [data.sourcePath] : [],
		)
		try {
			ipcMain.removeHandler('novelive:pick-folder')
		} catch {}
		ipcMain.handle('novelive:pick-folder', () => PROJECT_DIR)

		const win = BrowserWindow.getAllWindows()[0]
		const { port1, port2 } = new MessageChannelMain()
		const generation = 310
		const calls: RecordedCall[] = []
		let seq = 0
		let idSeq = 1
		const state = structuredClone(data) as OnboardingW3Fixture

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

		const driver: W3Driver = {
			calls,
			setModelsConfigured(configured: boolean) {
				state.modelsConfigured = configured
				state.config = structuredClone(
					configured ? state.configuredConfig : state.unconfiguredConfig,
				)
				emit('app', '', { type: 'config.changed', payload: {} })
			},
		}
		;(globalThis as typeof globalThis & { crewW3?: W3Driver }).crewW3 = driver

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
			const requireWork = () => {
				if (!work) {
					fail('not_found', `找不到作品：${workId}`)
					return undefined
				}
				return work
			}

			switch (frame.command) {
				case 'config.get':
					respond(state.config)
					break
				case 'config.update':
					Object.assign(state.config, input)
					respond(state.config)
					emit('app', '', { type: 'config.changed', payload: {} })
					break
				case 'config.preflight':
					respond(
						state.modelsConfigured
							? state.preflightConfigured
							: state.preflightUnconfigured,
					)
					break
				case 'library.list':
					respond(state.library)
					break
				case 'import.file': {
					const title = String(input.title ?? '') || '雾港守望'
					const folder = String(input.folder ?? '') || state.config.projectDir
					const projectDir = `${folder.replace(/\/$/, '')}/雾港守望`
					if (
						!state.library.works.some(
							(item) => item.workId === state.importedWorkId,
						)
					) {
						state.library.works.unshift({
							workId: state.importedWorkId,
							title,
							published: 0,
							chapters: 4,
							project: {
								directory: projectDir,
								seriesId: 'series-tide',
								seriesTitle: '雾港物语',
								volumeId: 'vol01',
								volumeTitle: '第一卷 · 雾港',
								volumeIndex: 1,
							},
							reviewPending: false,
							imported: false,
							lastActivityAt: Date.now(),
						})
					}
					const chapters = [
						{ title: '潮汐与灯塔', start: 0, end: 1 },
						{ title: '海雾中的邮差', start: 1, end: 2 },
						{ title: '旧钟楼的来信', start: 2, end: 3 },
					]
					const layout = {
						title,
						language: String(input.language ?? 'zh-CN'),
						autoFinalize: false,
						confirmFirstChapter: true,
						chapters,
						volumes: [{ title: '第一卷 · 雾港', start: 0 }],
					}
					respond({
						status: 'ready',
						format: 'txt',
						workIds: [state.importedWorkId],
						projectDir,
						workId: state.importedWorkId,
						paragraphs: 3,
						layout,
						suggested: layout,
						findings: [],
						visualIdea: { references: [] },
						illustrations: [],
						selectedIllustrations: [],
					})
					emit('app', '', { type: 'library.changed', payload: {} })
					break
				}
				case 'crew.queue':
					respond(state.crewQueue)
					break
				case 'crew.overview': {
					const target = requireWork()
					if (!target) break
					respond(target.overview)
					break
				}
				case 'crew.start':
				case 'crew.resume': {
					const target = requireWork()
					if (!target) break
					target.overview.status = 'running'
					state.crewQueue.slotState = 'running'
					state.crewQueue.activeWorkId = workId
					emitSummary(workId)
					respond({
						queued: frame.command === 'crew.start' ? true : undefined,
						resumed: frame.command === 'crew.resume' ? true : undefined,
						workStatus: target.overview.status,
						queue: state.crewQueue,
					})
					break
				}
				case 'crew.stop': {
					const target = requireWork()
					if (!target) break
					target.overview.status = 'paused'
					state.crewQueue.slotState = 'stopped'
					state.crewQueue.activeWorkId = null
					emitSummary(workId)
					respond({
						stopped: true,
						workStatus: target.overview.status,
						queue: state.crewQueue,
					})
					break
				}
				case 'crew.prioritize':
					state.crewQueue.activeWorkId = workId
					respond(state.crewQueue)
					break
				case 'crew.rules.list': {
					const target = requireWork()
					if (!target) break
					const role = typeof input.role === 'string' ? input.role : ''
					respond({
						rules: role
							? target.rules.filter(
									(rule) => rule.role === role || rule.role === 'all',
								)
							: target.rules,
						writerConfig: state.config.production.writer,
					})
					break
				}
				case 'crew.rules.add': {
					const target = requireWork()
					if (!target) break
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
					target.rules.push(rule)
					respond({ rule })
					break
				}
				case 'crew.rules.update': {
					const target = requireWork()
					if (!target) break
					const ruleId = String(input.ruleId ?? '')
					const index = target.rules.findIndex((r) => r.ruleId === ruleId)
					if (index < 0) {
						fail('not_found', `找不到规则：${ruleId}`)
						break
					}
					target.rules[index] = {
						...target.rules[index],
						...(typeof input.text === 'string' ? { text: input.text } : {}),
						...(typeof input.enabled === 'boolean'
							? { enabled: input.enabled }
							: {}),
					}
					respond({ rule: target.rules[index] })
					break
				}
				case 'crew.rules.remove': {
					const target = requireWork()
					if (!target) break
					const before = target.rules.length
					target.rules = target.rules.filter(
						(rule) => rule.ruleId !== String(input.ruleId ?? ''),
					)
					respond({ removed: target.rules.length < before })
					break
				}
				case 'crew.memberModel.list': {
					const target = requireWork()
					if (!target) break
					respond({ bindings: target.memberBindings })
					break
				}
				case 'crew.memberModel.set': {
					const target = requireWork()
					if (!target) break
					const role =
						input.role as (typeof target.memberBindings)[number]['role']
					target.memberBindings = target.memberBindings.map((binding) =>
						binding.role === role
							? {
									...binding,
									binding:
										(input.binding as typeof binding.binding | undefined) ??
										null,
									overridden: input.binding != null,
								}
							: binding,
					)
					respond({
						binding: target.memberBindings.find((item) => item.role === role),
						bindings: target.memberBindings,
					})
					break
				}
				case 'session.list': {
					const target = requireWork()
					if (!target) break
					let sessions = target.sessions
					if (typeof input.role === 'string')
						sessions = sessions.filter((s) => s.role === input.role)
					if (typeof input.status === 'string')
						sessions = sessions.filter((s) => s.status === input.status)
					if (typeof input.anchorKind === 'string')
						sessions = sessions.filter((s) => s.anchorKind === input.anchorKind)
					if (typeof input.anchorId === 'string')
						sessions = sessions.filter((s) => s.anchorId === input.anchorId)
					respond({ sessions })
					break
				}
				case 'session.get': {
					const target = requireWork()
					if (!target) break
					const sessionId = String(input.sessionId ?? '')
					const session = target.sessions.find(
						(item) => item.sessionId === sessionId,
					)
					if (!session) {
						fail('not_found', `找不到会话：${sessionId}`)
						break
					}
					respond({
						session,
						entries: target.entriesBySession[sessionId] ?? [],
						proposals: target.proposalsBySession[sessionId] ?? [],
					})
					break
				}
				case 'session.open': {
					const target = requireWork()
					if (!target) break
					const role = input.role as CrewRoleDto
					const anchorKind = input.anchorKind as SessionSummaryDto['anchorKind']
					const anchorId = String(input.anchorId ?? '')
					const existing = target.sessions.find(
						(item) =>
							item.role === role &&
							item.anchorKind === anchorKind &&
							item.anchorId === anchorId,
					)
					if (existing) {
						respond({ session: existing, created: false })
						break
					}
					const now = Date.now()
					const created: SessionSummaryDto = {
						sessionId: `sess-open-${++idSeq}`,
						workId,
						role,
						anchorKind,
						anchorId,
						linkedSessionId: null,
						title: String(input.title ?? '专项讨论'),
						status: 'idle',
						origin: 'user',
						steered: false,
						createdAt: now,
						updatedAt: now,
						lastTextPreview: '已创建专项讨论',
						pendingConfirmCount: 0,
					}
					target.sessions.unshift(created)
					target.entriesBySession[created.sessionId] = []
					respond({ session: created, created: true })
					break
				}
				case 'session.send': {
					const target = requireWork()
					if (!target) break
					const sessionId = String(input.sessionId ?? '')
					const session = target.sessions.find(
						(item) => item.sessionId === sessionId,
					)
					if (!session) {
						fail('not_found', `找不到会话：${sessionId}`)
						break
					}
					const entries = target.entriesBySession[sessionId] ?? []
					const entry: SessionEntryDto = {
						entryId: `entry-user-${++idSeq}`,
						sessionId,
						seq: entries.length + 1,
						kind: 'message',
						actor: 'user',
						focus: (input.focus as SessionEntryDto['focus']) ?? null,
						createdAt: Date.now(),
						messageRole: 'user',
						text: String(input.text ?? ''),
					}
					entries.push(entry)
					target.entriesBySession[sessionId] = entries
					session.updatedAt = Date.now()
					respond({
						sessionId,
						mode: session.status === 'running' ? 'steered' : 'started',
						entry,
					})
					break
				}
				case 'session.retry': {
					const target = requireWork()
					if (!target) break
					const sessionId = String(input.sessionId ?? '')
					const session = target.sessions.find(
						(item) => item.sessionId === sessionId,
					)
					if (!session) {
						fail('not_found', `找不到会话：${sessionId}`)
						break
					}
					session.status = 'running'
					respond({ session, recovered: true, mode: 'restarted' })
					break
				}
				case 'session.abort': {
					const target = requireWork()
					if (!target) break
					const sessionId = String(input.sessionId ?? '')
					const session = target.sessions.find(
						(item) => item.sessionId === sessionId,
					)
					if (!session) {
						fail('not_found', `找不到会话：${sessionId}`)
						break
					}
					session.status = 'interrupted'
					respond({ aborted: true, session })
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
					const target = requireWork()
					if (!target) break
					const proposalId = String(input.proposalId ?? '')
					let proposal: CrewProposalDto | undefined
					for (const list of Object.values(target.proposalsBySession)) {
						proposal ??= list.find((item) => item.proposalId === proposalId)
					}
					if (!proposal) {
						fail('not_found', `找不到提案：${proposalId}`)
						break
					}
					proposal.status =
						input.decision === 'reject' ? 'rejected' : 'approved'
					proposal.resolvedAt = Date.now()
					target.overview.pendingProposals =
						target.overview.pendingProposals.filter(
							(item) => item.proposalId !== proposalId,
						)
					emitSummary(workId)
					respond({ proposal })
					break
				}
				case 'session.proposal.undo': {
					const target = requireWork()
					if (!target) break
					const proposalId = String(input.proposalId ?? '')
					let proposal: CrewProposalDto | undefined
					for (const list of Object.values(target.proposalsBySession)) {
						proposal ??= list.find((item) => item.proposalId === proposalId)
					}
					if (!proposal) {
						fail('not_found', `找不到提案：${proposalId}`)
						break
					}
					proposal.status = 'undone'
					respond({ proposal, summary: '已撤销该项调整。' })
					break
				}
				case 'workflow.get': {
					const target = requireWork()
					if (!target) break
					respond(target.workflowPlan)
					break
				}
				case 'workflow.update': {
					const target = requireWork()
					if (!target) break
					target.workflowPlan = {
						...target.workflowPlan,
						preset: 'custom',
						steps: (input.steps as typeof target.workflowPlan.steps) ?? [],
					}
					respond(target.workflowPlan)
					break
				}
				case 'workflow.applyPreset': {
					const target = requireWork()
					if (!target) break
					target.workflowPlan = {
						...target.workflowPlan,
						preset: input.preset === 'full_auto' ? 'full_auto' : 'default',
					}
					respond(target.workflowPlan)
					break
				}
				case 'workflow.chapter.chain': {
					const target = requireWork()
					if (!target) break
					const chapterId = String(input.chapterId ?? '')
					respond(
						target.chainsByChapter[chapterId] ?? {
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
				case 'canvas.get': {
					const target = requireWork()
					if (!target) break
					respond(target.canvases[input.kind as CanvasKindDto])
					break
				}
				case 'canvas.confirm': {
					const target = requireWork()
					if (!target) break
					const kind = input.kind as CanvasKindDto
					const canvas = target.canvases[kind]
					canvas.confirmed = true
					if (kind === 'illustrations' && Array.isArray(input.selectedIds)) {
						const selected = new Set(input.selectedIds.map(String))
						canvas.items = canvas.items.map((item) => ({
							...item,
							selected: selected.has(item.itemId),
						}))
					}
					const gate =
						kind === 'visual_finalize' ? 'first_chapter_visual' : kind
					if (!target.workflowPlan.clearedGates.includes(gate))
						target.workflowPlan.clearedGates.push(gate)
					respond(canvas)
					break
				}
				case 'workSettings.get': {
					const target = requireWork()
					if (!target) break
					respond({
						revision: target.workSettingsRevision,
						settings: target.workSettings,
					})
					break
				}
				case 'workSettings.save': {
					const target = requireWork()
					if (!target) break
					target.workSettings = {
						...target.workSettings,
						...(input.patch as object),
					}
					target.workSettingsRevision = `rev-ws-${++idSeq}`
					respond({
						revision: target.workSettingsRevision,
						settings: target.workSettings,
					})
					break
				}
				case 'work.getSettings':
					respond({
						revision: state.editorSnapshot.settingsRevision,
						settings: state.editorSnapshot.settings,
					})
					break
				case 'work.saveSettings':
					respond({
						revision: state.editorSnapshot.settingsRevision,
						settings: state.editorSnapshot.settings,
					})
					break
				case 'bibleAssets.list': {
					const target = requireWork()
					if (!target) break
					respond(target.bibleAssets)
					break
				}
				case 'bibleAssets.get': {
					const target = requireWork()
					if (!target) break
					const asset = target.bibleAssets.assets.find(
						(item) => item.assetId === String(input.assetId ?? ''),
					)
					if (!asset) {
						fail('not_found', '找不到资产')
						break
					}
					respond({ asset })
					break
				}
				case 'bibleAssets.adoptCandidate': {
					const target = requireWork()
					if (!target) break
					const asset = target.bibleAssets.assets.find(
						(item) => item.assetId === String(input.assetId ?? ''),
					)
					const version = asset?.versions.find(
						(item) => item.versionId === String(input.versionId ?? ''),
					)
					if (!asset || !version) {
						fail('not_found', '找不到候选版本')
						break
					}
					for (const item of asset.versions) {
						if (item.versionId === version.versionId) item.status = 'adopted'
						else if (item.status === 'adopted') item.status = 'candidate'
					}
					asset.activeVersionId = version.versionId
					asset.status = 'drawn'
					asset.revision += 1
					emit('work', workId, {
						type: 'asset.changed',
						payload: {
							workId,
							assetId: asset.assetId,
							revision: asset.revision,
							kind: asset.kind,
							reason: 'adopted',
						},
					})
					respond({ asset, version })
					break
				}
				case 'bibleAssets.restoreVersion': {
					const target = requireWork()
					if (!target) break
					const asset = target.bibleAssets.assets.find(
						(item) => item.assetId === String(input.assetId ?? ''),
					)
					const version = asset?.versions.find(
						(item) => item.versionId === String(input.versionId ?? ''),
					)
					if (!asset || !version) {
						fail('not_found', '找不到历史版本')
						break
					}
					asset.activeVersionId = version.versionId
					asset.revision += 1
					respond({ asset, version, staleDependentAssetIds: [] })
					break
				}
				case 'bibleAssets.replaceUpload': {
					const target = requireWork()
					if (!target) break
					const asset = target.bibleAssets.assets.find(
						(item) => item.assetId === String(input.assetId ?? ''),
					)
					if (!asset) {
						fail('not_found', '找不到资产')
						break
					}
					const version = {
						versionId: `ver-user-${++idSeq}`,
						workId,
						assetId: asset.assetId,
						origin: 'user' as const,
						sessionId: null,
						entryId: null,
						filePath: asset.filePath,
						status: 'adopted' as const,
						promptSummary: null,
						inspectionSummary: null,
						createdAt: Date.now(),
					}
					asset.versions.unshift(version)
					asset.activeVersionId = version.versionId
					asset.revision += 1
					respond({ asset, version, staleDependentAssetIds: [] })
					break
				}
				case 'bibleAssets.updateEntry': {
					const target = requireWork()
					if (!target) break
					respond({
						collection: input.collection,
						entry: input.entry,
						scopeLevel: 'work',
						workRevision: target.overview.revision,
						staleAssetIds: [],
					})
					break
				}
				case 'session.attachment.upload':
					respond({
						attachmentId: `att-${++idSeq}`,
						relativePath: `attachments/att-${idSeq}.png`,
						url: `novelive://attachment/${workId}/attachments/att-${idSeq}.png`,
						bytes: String(input.dataBase64 ?? '').length,
						mimeType: String(input.mimeType ?? 'image/png'),
					})
					break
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
	}, fixture)
}

async function calls<K extends Command>(
	app: ElectronApplication,
	command: K,
): Promise<CommandInput<K>[]> {
	const list = await app.evaluate(
		(_electron, name) =>
			(globalThis as typeof globalThis & { crewW3: W3Driver }).crewW3.calls
				.filter((call) => call.command === name)
				.map((call) => call.payload),
		command,
	)
	return list as CommandInput<K>[]
}

async function setModelsConfigured(
	app: ElectronApplication,
	configured: boolean,
) {
	await app.evaluate(
		(_electron, value) =>
			(
				globalThis as typeof globalThis & { crewW3: W3Driver }
			).crewW3.setModelsConfigured(value),
		configured,
	)
}

interface Harness {
	app: ElectronApplication
	page: Page
	close(): Promise<void>
}

async function launchHarness(options?: {
	modelsConfigured?: boolean
}): Promise<Harness> {
	await mkdir(TMP_ROOT, { recursive: true })
	const root = await mkdtemp(join(TMP_ROOT, 'e2e-w3-'))
	const home = join(root, 'home')
	const userData = join(root, 'user-data')
	await mkdir(home, { recursive: true })
	await mkdir(userData, { recursive: true })
	let app: ElectronApplication | undefined
	try {
		skipOnboarding(userData)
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
		const fixture = createOnboardingW3Fixture({
			modelsConfigured: options?.modelsConfigured ?? true,
		})
		await installOnboardingProjection(app, fixture)
		return {
			app,
			page,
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

async function expectHash(page: Page, expected: string | RegExp) {
	if (expected instanceof RegExp) {
		await expect
			.poll(() => page.evaluate(() => window.location.hash))
			.toMatch(expected)
	} else {
		await expect
			.poll(() => page.evaluate(() => window.location.hash))
			.toContain(expected)
	}
}

async function gotoCrew(page: Page, query = '') {
	await goHash(page, `/work/${WORK_RUNNING}/crew${query}`)
	await expect(page.getByTestId('crew-top-bar')).toBeVisible()
	await expect(page.getByTestId('crew-timeline')).toBeVisible()
}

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

async function setLight(page: Page) {
	await page.getByRole('button', { name: '亮色' }).click()
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
}

async function setDark(page: Page) {
	await page.getByRole('button', { name: '暗色' }).click()
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
}

const RAW_JSON_RES = [
	/"[a-zA-Z0-9_]+"\s*:/,
	/^\s*\{[\s\S]*\}\s*$/m,
	/\[\s*\{[\s\S]*\}\s*\]/,
]
const RAW_ERROR_RE =
	/tool_loop_stall|model_stream_idle|model_repetition_stall|context_overflow|auth_failed|insufficient_balance|content_policy|model_unsupported|network_error|invalid_config|invalid_state|missing_model|missing_key|ECONNREFUSED|TypeError:|SyntaxError:/

async function bodyText(page: Page) {
	return page.evaluate(() => document.body.textContent ?? '')
}

async function assertNoRawLeaks(texts: readonly string[]) {
	for (const text of texts) {
		for (const pattern of RAW_JSON_RES) expect(text).not.toMatch(pattern)
		expect(text).not.toMatch(RAW_ERROR_RE)
	}
}

async function auditDesignCompliance(page: Page) {
	const result = await page.evaluate(() => {
		const visible = (el: Element) => {
			const style = getComputedStyle(el)
			const rect = el.getBoundingClientRect()
			return (
				style.display !== 'none' &&
				style.visibility !== 'hidden' &&
				rect.width > 0 &&
				rect.height > 0
			)
		}
		const labelFor = (el: Element) =>
			el.getAttribute('data-testid') ??
			el.getAttribute('aria-label') ??
			`${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 2).join('.')}`
		const scrollViolations: string[] = []
		for (const el of [...document.querySelectorAll('body *')]) {
			if (!visible(el)) continue
			const style = getComputedStyle(el)
			const scrollY =
				(style.overflowY === 'auto' || style.overflowY === 'scroll') &&
				el.scrollHeight > el.clientHeight + 1
			const scrollX =
				(style.overflowX === 'auto' || style.overflowX === 'scroll') &&
				el.scrollWidth > el.clientWidth + 1
			if (!scrollY && !scrollX) continue
			const controlled =
				el.hasAttribute('data-scroll-viewport') ||
				[...el.classList].some((name) => name.startsWith('nl-scroll'))
			if (style.scrollbarWidth !== 'none' && !controlled) {
				scrollViolations.push(labelFor(el))
			}
		}
		const pillTextViolations: string[] = []
		for (const el of [...document.querySelectorAll('body *')]) {
			if (!visible(el)) continue
			const text = (el.textContent ?? '').trim()
			if (!text || text.length > 32) continue
			const marker = `${el.getAttribute('data-testid') ?? ''} ${[...el.classList].join(' ')}`
			if (!/chip|badge|tag|status/i.test(marker)) continue
			if (/progress|slider|switch|radio|track|thumb/i.test(marker)) continue
			const style = getComputedStyle(el)
			const radii = [
				style.borderTopLeftRadius,
				style.borderTopRightRadius,
				style.borderBottomRightRadius,
				style.borderBottomLeftRadius,
			]
			if (radii.some((value) => Number.parseFloat(value) >= 999)) {
				pillTextViolations.push(labelFor(el))
			}
		}
		const focusViolations: string[] = []
		const active = document.activeElement
		for (const el of [
			...document.querySelectorAll<HTMLElement>('input, textarea, select'),
		].slice(0, 40)) {
			if (!visible(el)) continue
			el.focus()
			const style = getComputedStyle(el)
			if (style.outlineStyle === 'solid' && style.outlineWidth !== '0px') {
				focusViolations.push(labelFor(el))
			}
		}
		if (active instanceof HTMLElement) active.focus()
		return { scrollViolations, pillTextViolations, focusViolations }
	})
	expect(result.scrollViolations).toEqual([])
	expect(result.pillTextViolations).toEqual([])
	expect(result.focusViolations).toEqual([])
}

test('未配置模型时导入页给出中文引导，配置后选原文直接进制作组', async () => {
	const harness = await launchHarness({ modelsConfigured: false })
	const { app, page } = harness
	try {
		await setLight(page)
		await goHash(page, '/import')
		const guard = page.getByTestId('import-model-guard')
		await expect(guard).toBeVisible()
		await expect(guard).toContainText('尚未完成配置')
		await guard.getByText('查看明细').click()
		await expect(guard).toContainText('未分配模型')
		await expect(guard).not.toContainText('missing_model')
		await expect(guard).not.toContainText('{')
		await expect(page.getByTestId('import-create-btn')).toBeDisabled()
		await capture(page, '01-import-model-guard-light.png')

		await page.getByTestId('import-model-guard-cta').click()
		await expectHash(page, '#/settings/models')

		await setModelsConfigured(app, true)
		await goHash(page, '/import')
		await expect(guard).toHaveCount(0)
		await page.getByRole('button', { name: '选择原文' }).click()
		await expect(page.getByTestId('import-create-btn')).toBeEnabled()
		await page.getByTestId('import-create-btn').click()

		await expectHash(page, new RegExp(`#\\/work\\/${IMPORTED_WORK_ID}\\/crew`))
		await expect(page.getByTestId('crew-timeline')).toBeVisible()
		const importCalls = await calls(app, 'import.file')
		expect(importCalls).toHaveLength(1)
		expect(importCalls[0]?.sourcePath).toBe(
			createOnboardingW3Fixture().sourcePath,
		)
		expect(importCalls[0]?.title).toBe('雾港守望')
	} finally {
		await harness.close()
	}
})

test('旧制作、视觉、首章确认与运行记录路由已彻底移除并本地化回退', async () => {
	const harness = await launchHarness()
	const { page } = harness
	try {
		for (const suffix of ['production', 'visual', 'confirm/first', 'runs']) {
			await goHash(page, `/work/${WORK_RUNNING}/${suffix}`)
			await expectHash(page, '#/')
			await expect(
				page.getByText('页面不存在，已返回书库').last(),
			).toBeVisible()
			const text = await bodyText(page)
			expect(text).not.toContain('视觉工作台')
			expect(text).not.toContain('第一章确认')
			expect(text).not.toContain('运行记录')
		}
	} finally {
		await harness.close()
	}
})

test('制片主线卡片、右侧画布、口头定稿、撤销与高花费确认全部走 IPC', async () => {
	const harness = await launchHarness()
	const { app, page } = harness
	try {
		await setLight(page)
		await gotoCrew(page, '?role=producer')

		await test.step('1. Check producer cards and open/confirm outline canvas', async () => {
			await expect(page.getByTestId('crew-canvas-card-outline')).toBeVisible()
			await expect(
				page.getByTestId('crew-canvas-card-illustrations'),
			).toBeVisible()
			await expect(page.getByTestId('crew-canvas-card-bible')).toBeVisible()
			await expect(
				page.getByTestId('crew-canvas-card-visual_finalize'),
			).toBeVisible()
			await expect(page.getByText('改编方向确认')).toBeVisible()
			await expect(page.getByText('画风选择与第一章角色定稿')).toBeVisible()

			await page.getByTestId('crew-canvas-card-outline').click()
			const drawer = page.getByTestId('crew-canvas-drawer')
			await expect(drawer).toHaveAttribute('data-canvas-kind', 'outline')
			await expect(page.getByTestId('shared-dossier-outline')).toBeVisible()
			const confirm = drawer.getByTestId('crew-canvas-confirm')
			await expect(confirm).toHaveText('确认目录')
			await expect(drawer.getByText('待确认', { exact: true })).toHaveCount(1)
			await expect(drawer.getByText('共 3 章', { exact: true })).toBeVisible()
			const title = drawer.getByLabel('章节标题 第 1 章')
			await title.fill('潮汐与灯塔 · 修订')
			await expect(drawer.getByText('已改', { exact: true })).toHaveCount(1)
			await page.getByTestId('crew-canvas-confirm').click()
			await expect
				.poll(async () => (await calls(app, 'canvas.confirm')).length)
				.toBe(1)
			const [outlineConfirm] = await calls(app, 'canvas.confirm')
			expect(outlineConfirm?.kind).toBe('outline')
			expect(outlineConfirm?.note).toContain('潮汐与灯塔 → 潮汐与灯塔 · 修订')
			await expect(
				page.locator('[role="status"][aria-live="polite"] > *'),
			).toHaveCount(0, { timeout: 5000 })
			await expect(confirm).toHaveCount(0)
			await expect(drawer.getByText('已确认', { exact: true })).toHaveCount(1)
			await capture(page, '02-crew-canvas-outline-light.png')
			await title.fill('潮汐与灯塔 · 二次修订')
			await expect(confirm).toHaveText('更新目录')
			await title.fill('潮汐与灯塔')
			await expect(confirm).toHaveCount(0)
			await page.getByTestId('crew-canvas-close').click()
			await expect(drawer).toBeHidden()
		})

		await test.step('2. Illustrations canvas selection & confirm', async () => {
			const drawer = page.getByTestId('crew-canvas-drawer')
			await page.getByTestId('crew-canvas-card-illustrations').click()
			await expect(drawer).toHaveAttribute('data-canvas-kind', 'illustrations')
			await expect(
				page.getByTestId('shared-dossier-illustrations'),
			).toBeVisible()
			const excluded = drawer.getByRole('button', {
				name: '雾港全景彩页',
				exact: true,
			})
			await expect(excluded).toHaveAttribute('aria-pressed', 'true')
			await excluded.press('Space')
			await expect(excluded).toHaveAttribute('aria-pressed', 'false')
			const selected = drawer.getByTestId('illustration-card-illu-2')
			await selected.hover()
			await selected.getByRole('button', { name: '查看与裁切焦点' }).click()
			const cropDialog = page.getByRole('dialog', { name: '凛的人物设定图' })
			await cropDialog.getByLabel('裁切区域与参考焦点备注').fill('衣领与发饰')
			await cropDialog.getByRole('button', { name: '保存裁切焦点备注' }).click()
			await expect(selected.getByText('焦点：衣领与发饰')).toBeVisible()
			await page.getByTestId('crew-canvas-confirm').click()
			await expect
				.poll(async () => (await calls(app, 'canvas.confirm')).length)
				.toBe(2)
			const illustrationConfirm = (await calls(app, 'canvas.confirm'))[1]
			expect(illustrationConfirm?.kind).toBe('illustrations')
			expect(illustrationConfirm?.selectedIds).not.toContain('illu-1')
			expect(illustrationConfirm?.selectedIds).toContain('illu-2')
			expect(illustrationConfirm?.note).toContain(
				'凛的人物设定图（裁切焦点：衣领与发饰）',
			)
			await page.getByTestId('crew-canvas-close').click()
			await expect(drawer).toBeHidden()
		})

		await test.step('3. Bible canvas tabs', async () => {
			const drawer = page.getByTestId('crew-canvas-drawer')
			await page.getByTestId('crew-canvas-card-bible').click()
			await expect(drawer).toHaveAttribute('data-canvas-kind', 'bible')
			await expect(page.getByTestId('shared-dossier-character')).toBeVisible()
			await expect(page.getByTestId('shared-dossier-character')).toContainText(
				'灯塔值守员',
			)
			await page.getByRole('tab', { name: /地点/ }).click()
			await expect(page.getByTestId('shared-dossier-location')).toContainText(
				'旧港码头',
			)
			await page.getByRole('tab', { name: /画风/ }).click()
			await expect(page.getByTestId('shared-dossier-style')).toContainText(
				'水彩胶片',
			)
			await page.getByRole('tab', { name: /术语/ }).click()
			await expect(drawer).toContainText('雾钟')
			await page.getByTestId('crew-canvas-close').click()
			await expect(drawer).toBeHidden()
		})

		await test.step('4. Visual finalize adoption, confirm, and spoken approval', async () => {
			const drawer = page.getByTestId('crew-canvas-drawer')
			await page.getByTestId('crew-canvas-card-visual_finalize').click()
			await expect(drawer).toHaveAttribute(
				'data-canvas-kind',
				'visual_finalize',
			)
			await page
				.getByTestId('crew-candidate-thumb-lin/casual-ver-lin-3')
				.click()
			await expect
				.poll(
					async () => (await calls(app, 'bibleAssets.adoptCandidate')).length,
				)
				.toBe(1)
			expect((await calls(app, 'bibleAssets.adoptCandidate'))[0]).toMatchObject(
				{
					assetId: 'lin/casual',
					versionId: 'ver-lin-3',
				},
			)
			await page.getByTestId('crew-canvas-confirm').click()
			await expect
				.poll(async () =>
					(await calls(app, 'canvas.confirm')).some(
						(call) => call.kind === 'visual_finalize',
					),
				)
				.toBe(true)
			await expect(
				page.locator('[role="status"][aria-live="polite"] > *'),
			).toHaveCount(0, { timeout: 5000 })
			await capture(page, '03-crew-canvas-visual-light.png')

			await page.getByTestId('crew-composer-input').fill('第 3 张对了')
			await page.getByTestId('crew-composer-send').click()
			await expect
				.poll(async () =>
					(await calls(app, 'session.send')).some(
						(call) => call.text === '第 3 张对了',
					),
				)
				.toBe(true)
		})

		await test.step('5. Inline Undo and high-cost confirmation decision card', async () => {
			await expect(
				page.getByTestId('crew-undo-row-prop-outline-adjust'),
			).toBeVisible()
			await page.getByTestId('crew-undo-btn-prop-outline-adjust').click()
			await expect
				.poll(async () => (await calls(app, 'session.proposal.undo')).length)
				.toBe(1)
			expect((await calls(app, 'session.proposal.undo'))[0]?.proposalId).toBe(
				'prop-outline-adjust',
			)

			const decision = page.getByTestId('crew-decision-card-prop-redo-ch02')
			await expect(decision).toBeVisible()
			await decision.getByRole('button', { name: '确认执行' }).click()
			await expect
				.poll(async () => (await calls(app, 'session.proposal.resolve')).length)
				.toBe(1)
			expect((await calls(app, 'session.proposal.resolve'))[0]).toMatchObject({
				proposalId: 'prop-redo-ch02',
				decision: 'approve',
			})
		})
	} finally {
		await harness.close()
	}
})

test('W3 原型结构与 DESIGN 红线在亮暗主题、会话栏、链路条与画布下成立', async () => {
	const harness = await launchHarness()
	const { page } = harness
	try {
		await setLight(page)
		await gotoCrew(page, '?role=producer')

		const crewToggle = page.getByTestId('sidebar-crew-toggle')
		if ((await crewToggle.getAttribute('aria-expanded')) !== 'true') {
			await crewToggle.click()
		}
		await expect(crewToggle).toHaveAttribute('aria-expanded', 'true')
		for (const role of [
			'producer',
			'archivist',
			'writer',
			'reviewer',
			'director',
			'painter',
			'art_supervisor',
		]) {
			await expect(page.getByTestId(`sidebar-crew-role-${role}`)).toBeVisible()
		}
		const crewAtNavEnd = await page
			.getByTestId('sidebar-crew-row')
			.evaluate((row) => {
				const nav = row.closest('nav')
				if (!nav) return false
				const children = [...nav.children]
				const index = children.indexOf(row)
				const before = children
					.slice(0, index)
					.map((el) => el.textContent ?? '')
					.join('\n')
				return (
					before.includes('游玩') &&
					before.includes('编辑') &&
					before.includes('设定集') &&
					index >= 3
				)
			})
		expect(crewAtNavEnd).toBe(true)

		const topbar = page.getByTestId('crew-top-bar')
		const box = await topbar.boundingBox()
		expect(box?.height).toBeGreaterThanOrEqual(44)
		expect(box?.height).toBeLessThanOrEqual(56)
		const topText = (await topbar.textContent()) ?? ''
		expect(topText).toContain('会话')
		expect(topText).toContain('制片')
		expect(topText).toContain('规则与模型')
		expect(topText).toContain('作品设置与导出')
		expect(topText).not.toContain('美术监修')
		await expect(page.getByTestId('crew-work-progress')).toBeVisible()
		await expect(page.getByTestId('crew-stop-resume-btn')).toBeVisible()
		await capture(page, '04-crew-producer-light.png')
		await auditDesignCompliance(page)

		await page.getByTestId('crew-rail-toggle').click()
		await expect(page.getByTestId('crew-session-rail')).toBeVisible()
		await page.getByTestId('sidebar-crew-role-writer').click()
		await expect(
			page
				.getByTestId('crew-session-item-sess-writer-ch02')
				.getByRole('progressbar'),
		).toBeVisible()
		await expect(page.getByTestId('crew-chain-bar')).toBeVisible()
		await expect(page.getByTestId('crew-chain-node-writer')).toBeVisible()
		await expect(page.getByTestId('crew-chain-node-reviewer')).toBeVisible()
		await expect(page.getByTestId('crew-timeline')).toContainText(
			'正在编写第 2 章第 2 场',
		)
		await capture(page, '06-crew-rail-and-chain-light.png')

		await page.getByTestId('sidebar-crew-role-painter').click()
		await expect(page.getByTestId('crew-chain-bar')).toBeVisible()
		await expect(
			page.getByTestId('crew-chain-asset-cg-ch01-arrival-painter'),
		).toBeVisible()
		await page.getByTestId('crew-back-producer').click()
		await page.getByTestId('crew-rail-toggle').click()

		await page.getByTestId('crew-member-drawer-btn').click()
		await expect(page.getByTestId('crew-member-drawer')).toBeVisible()
		// overlay 抽屉的 scrim 盖住整窗（含顶栏按钮），关闭走 Escape。
		await page.keyboard.press('Escape')
		await expect(page.getByTestId('crew-member-drawer')).toBeHidden()
		await page.getByTestId('crew-work-settings-btn').click()
		await expect(page.getByTestId('work-settings-drawer')).toBeVisible()
		await page.keyboard.press('Escape')
		await expect(page.getByTestId('work-settings-drawer')).toBeHidden()

		await setDark(page)
		await expect(page.getByTestId('crew-top-bar')).toBeVisible()
		await capture(page, '05-crew-producer-dark.png')
		await page.getByTestId('crew-rail-toggle').click()
		await page.getByTestId('crew-canvas-card-outline').click()
		await expect(page.getByTestId('crew-canvas-drawer')).toHaveAttribute(
			'data-canvas-kind',
			'outline',
		)
		await capture(page, '07-crew-rail-and-canvas-dark.png')
		await auditDesignCompliance(page)
	} finally {
		await harness.close()
	}
})

test('正常与失败路径均零原始 JSON、零英文内部错误码，失败卡提供可执行动作', async () => {
	const harness = await launchHarness()
	const { app, page } = harness
	const collected: string[] = []
	try {
		await setLight(page)
		await gotoCrew(page, '?role=producer&session=sess-producer-main')
		collected.push(await bodyText(page))

		await gotoCrew(page, '?role=producer&session=sess-producer-errors')
		await expect(page.getByText('内容触发安全审核')).toBeVisible()
		await expect(page.getByText('模型响应超时')).toBeVisible()
		await expect(page.getByText('模型输出陷入重复')).toBeVisible()
		await expect(page.getByText('操作循环卡住')).toBeVisible()
		await capture(page, '08-crew-error-cards-light.png')
		collected.push(await bodyText(page))

		await page
			.getByTestId('crew-card-card-error-stream')
			.getByRole('button', { name: '重试' })
			.click()
		await expect
			.poll(async () => (await calls(app, 'session.retry')).length)
			.toBe(1)

		await page
			.getByTestId('crew-card-card-error-tool-loop')
			.getByRole('button', { name: '更换模型' })
			.click()
		await expect(page.getByTestId('crew-member-drawer')).toBeVisible()
		// overlay 抽屉的 scrim 盖住整窗（含顶栏按钮），关闭走 Escape。
		await page.keyboard.press('Escape')
		await expect(page.getByTestId('crew-member-drawer')).toBeHidden()

		await page
			.getByTestId('crew-card-card-error-content-policy')
			.getByRole('button', { name: '确认降敏并重试' })
			.click()
		await expect
			.poll(async () =>
				(await calls(app, 'session.send')).some((call) =>
					call.text.includes('降敏'),
				),
			)
			.toBe(true)

		await page.getByTestId('crew-quick-canvas-outline').click()
		await expect(page.getByTestId('crew-canvas-drawer')).toHaveAttribute(
			'data-canvas-kind',
			'outline',
		)
		collected.push(await bodyText(page))
		await page.getByTestId('crew-canvas-close').click()
		await expect(page.getByTestId('crew-canvas-drawer')).toBeHidden()

		await setDark(page)
		await capture(page, '09-crew-error-cards-dark.png')
		collected.push(await bodyText(page))
		await assertNoRawLeaks(collected)
	} finally {
		await harness.close()
	}
})
