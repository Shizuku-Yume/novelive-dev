import { createHash, randomUUID } from 'node:crypto'
import type {
	AgentMessage,
	FinishTurn,
	StreamFn,
} from '@earendil-works/pi-agent-core'
import type {
	Api,
	ImageContent,
	Model,
	TextContent,
} from '@earendil-works/pi-ai'
import { type ChapterRef, projectFiles } from '@novelive/format/model'
import {
	AgentRuntimeError,
	persistUiCard,
	type RecoveredSessionInfo,
	RoleSessionRuntime,
	type RunRoleSessionResult,
	type StallGuardOptions,
	sanitizeCardText,
	sanitizeUserFacingError,
	type UiCard,
	type UiCardField,
} from '../../agent-runtime'
import {
	anchorDisplayLabel,
	assetCardLabel,
	resolveInheritedAssetRegistry,
	volumeDisplayLabel,
} from '../../domain/assets'
import { resolveInheritedBible } from '../../domain/bible'
import type {
	AnchorKind,
	AssetRecord,
	ChapterRecord,
	CrewRole,
	DomainProject,
	MessageFocus,
	SessionOrigin,
	SessionRecord,
} from '../../domain/project'
import { readChapterScripts } from '../../domain/script'
import {
	assembleRoleSession,
	buildWriterDraftContext,
	createWriterChapterDraftHook,
	formatMessageFocusContext,
	getRoleDefinition,
	isAnchorAllowedForRole,
	RoleBoundaryError,
} from '../roles'
import {
	type CrewToolsetContext,
	findOrCreateProducerSession,
	type ReviewRequiredFix,
	type ReviewReturnToWriterDetails,
	type ReviewSubmitDetails,
	roleDisplayName,
	type WorkflowControlHooks,
	type WriterReplacementRule,
} from '../tools'
import {
	type AssetPoolBatchResult,
	type AssetPoolInspectInput,
	type AssetPoolInspectVerdict,
	type AssetPoolPaintInput,
	type AssetPoolPaintOutcome,
	type AssetPoolTask,
	ConcurrentAssetPool,
} from './asset-pool'
import {
	DEFAULT_ASSET_CONCURRENCY,
	type EffectiveWorkflowPlan,
	evaluateWorkflowPlan,
	getStepRetryCap,
	getStepReviewCap,
	isStepEnabled,
	shouldPauseAfterChapter1,
	shouldPauseAfterStep,
} from './plan'
import { assertHonestProvenance, PROVENANCE_BADGES } from './provenance'
import {
	type ProductionQueueSnapshot,
	ProductionSlotQueue,
	type QueuedWorkEntry,
	type WorkRunOutcome,
} from './queue'

export type SchedulerEvent =
	| {
			type: 'step_started'
			workId: string
			stepId: string
			role: CrewRole
			sessionId: string
			chapterId?: string
			origin: SessionOrigin
	  }
	| {
			type: 'step_reused'
			workId: string
			stepId: string
			role: CrewRole
			sessionId: string
			chapterId?: string
	  }
	| {
			type: 'step_completed'
			workId: string
			stepId: string
			role: CrewRole
			sessionId: string
			chapterId?: string
			reused: boolean
	  }
	| {
			type: 'gate_paused'
			workId: string
			stepId: string
			gateKey: string
			chapterId?: string
			card: UiCard
	  }
	| {
			type: 'chapter_published'
			workId: string
			chapterId: string
			seq: number
	  }
	| {
			type: 'work_completed'
			workId: string
			needsAttention: boolean
	  }
	| {
			type: 'work_stopped'
			workId: string
			reason?: string
	  }
	| {
			type: 'work_needs_attention'
			workId: string
			detail: string
	  }

export interface FindOrCreateAnchoredSessionInput {
	workId: string
	role: CrewRole
	anchorKind: AnchorKind
	anchorId: string
	origin: SessionOrigin
	title: string
	linkedSessionId?: string | null
}

export interface DirectRoleChatInput {
	workId: string
	role: CrewRole
	message: string
	anchorKind?: AnchorKind
	anchorId?: string
	focus?: MessageFocus | null
	images?: ImageContent[]
	title?: string
	origin?: SessionOrigin
	linkedSessionId?: string | null
	isPainterVariant?: boolean
	promptVars?: Record<string, string | undefined>
	signal?: AbortSignal
}

export type DirectRoleChatResult =
	| {
			mode: 'steered'
			sessionId: string
	  }
	| {
			mode: 'completed'
			sessionId: string
			result: RunRoleSessionResult
	  }

export interface CrewWorkflowSchedulerOptions {
	project: DomainProject
	resolveProject?: (workId: string) => DomainProject
	runtime?: RoleSessionRuntime
	resolveRuntime?: (
		workId: string,
		project: DomainProject,
	) => RoleSessionRuntime
	resolveModel: (
		role: CrewRole,
		context: {
			workId: string
			sessionId: string
			isPainterVariant?: boolean
		},
	) => Model<Api> | Promise<Model<Api>>
	resolveApiKey?: (
		role: CrewRole,
		context: {
			workId: string
			sessionId: string
			model: Model<Api>
			isPainterVariant?: boolean
		},
	) => string | undefined | Promise<string | undefined>
	streamFn?: StreamFn
	fetch?: typeof globalThis.fetch
	stallGuard?: StallGuardOptions | false
	toolContextFactory?: (context: {
		project: DomainProject
		workId: string
		volumeId: string
		role: CrewRole
		sessionId: string
	}) =>
		| Omit<CrewToolsetContext, 'role' | 'sessionId'>
		| Promise<Omit<CrewToolsetContext, 'role' | 'sessionId'>>
	assetPool?: ConcurrentAssetPool
	assetConcurrency?: number
	autoAdvanceOnStop?: boolean
	collectInitialVisualTasks?: (context: {
		project: DomainProject
		workId: string
		volumeId: string
		plan: EffectiveWorkflowPlan
	}) => Promise<AssetPoolTask[]> | AssetPoolTask[]
	collectChapterAssets?: (context: {
		project: DomainProject
		workId: string
		volumeId: string
		chapter: ChapterRecord
		plan: EffectiveWorkflowPlan
	}) => Promise<AssetPoolTask[]> | AssetPoolTask[]
	paintAsset?: (input: AssetPoolPaintInput) => Promise<AssetPoolPaintOutcome>
	inspectAsset?: (
		input: AssetPoolInspectInput,
	) => Promise<AssetPoolInspectVerdict>
	onEvent?: (event: SchedulerEvent) => void
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function canonicalizeValue(value: unknown): unknown {
	if (value === null || typeof value !== 'object') {
		return value
	}
	if (Array.isArray(value)) {
		return value.map((item) =>
			item === undefined ? null : canonicalizeValue(item),
		)
	}
	const record = value as Record<string, unknown>
	const sorted: Record<string, unknown> = {}
	for (const key of Object.keys(record).sort()) {
		const field = record[key]
		if (field !== undefined) {
			sorted[key] = canonicalizeValue(field)
		}
	}
	return sorted
}

export function computeStepInputHash(parts: Record<string, unknown>): string {
	const canonical = JSON.stringify(canonicalizeValue(parts))
	return createHash('sha256').update(canonical).digest('hex')
}

function hashUtf8(text: string): string {
	return createHash('sha256').update(text, 'utf8').digest('hex')
}

export function listClearedGates(
	project: DomainProject,
	workId: string,
): Set<string> {
	const work = project.store.getWork(workId)
	const raw = work?.metadata?.clearedGates
	if (!Array.isArray(raw)) {
		return new Set<string>()
	}
	return new Set(raw.filter((item): item is string => typeof item === 'string'))
}

export function approveGate(
	project: DomainProject,
	workId: string,
	gateKey: string,
): void {
	const work = project.store.getWork(workId)
	if (!work) {
		throw new Error(
			`找不到作品「${sanitizeCardText(workId)}」，无法完成本次确认。`,
		)
	}
	const existing = listClearedGates(project, workId)
	existing.add(gateKey)
	project.store.upsertWork({
		workId: work.workId,
		volumeId: work.volumeId,
		title: work.title,
		status: work.status,
		metadata: {
			...work.metadata,
			clearedGates: Array.from(existing),
		},
	})
}

export function findOrCreateAnchoredSession(
	project: DomainProject,
	input: FindOrCreateAnchoredSessionInput,
): SessionRecord {
	const existing = project.store.findSessionByAnchor(
		input.workId,
		input.role,
		input.anchorKind,
		input.anchorId,
	)
	if (existing) {
		return existing
	}
	return project.store.createSession({
		workId: input.workId,
		role: input.role,
		anchorKind: input.anchorKind,
		anchorId: input.anchorId,
		...(input.linkedSessionId !== undefined
			? { linkedSessionId: input.linkedSessionId }
			: {}),
		title: input.title,
		status: 'idle',
		origin: input.origin,
	})
}

function defaultAnchorForRole(
	role: CrewRole,
	workId: string,
	focus?: MessageFocus | null,
): { anchorKind: AnchorKind; anchorId: string } {
	switch (role) {
		case 'producer':
			return { anchorKind: 'work', anchorId: workId }
		case 'archivist':
			return { anchorKind: 'import', anchorId: workId }
		case 'writer':
		case 'reviewer':
		case 'director':
			return {
				anchorKind: 'chapter',
				anchorId: focus?.chapterId ?? workId,
			}
		case 'painter':
		case 'art_supervisor':
			if (focus?.kind === 'character' && focus.id) {
				return { anchorKind: 'character', anchorId: focus.id }
			}
			if (focus?.kind === 'location' && focus.id) {
				return { anchorKind: 'location', anchorId: focus.id }
			}
			if (focus?.kind === 'cg' && focus.id) {
				return { anchorKind: 'cg', anchorId: focus.id }
			}
			if (focus?.chapterId) {
				return { anchorKind: 'chapter', anchorId: focus.chapterId }
			}
			return { anchorKind: 'style', anchorId: workId }
	}
}

function defaultSessionTitle(
	role: CrewRole,
	anchorKind: AnchorKind,
	anchorLabel = '',
): string {
	const roleName = roleDisplayName(role)
	switch (anchorKind) {
		case 'work':
			return roleName
		case 'import':
			return `${roleName} · 资料整理`
		case 'volume':
			return `${roleName} · ${anchorLabel}`
		case 'chapter':
			return `${roleName} · ${anchorLabel}`
		case 'style':
			return `${roleName} · 美术定调`
		case 'character':
			return `${roleName} · 角色「${anchorLabel}」`
		case 'location':
			return `${roleName} · 场景「${anchorLabel}」`
		case 'cg':
			return `${roleName} · 插画「${anchorLabel}」`
		default:
			return `${roleName} · ${anchorLabel}`
	}
}

function extractTextFromAssistantMessage(
	message: AgentMessage | undefined,
): string {
	if (message?.role !== 'assistant' || !Array.isArray(message.content)) {
		return ''
	}
	return message.content
		.filter((block): block is TextContent => block.type === 'text')
		.map((block) => block.text)
		.join('\n')
		.trim()
}

function assetRecordToPoolTask(
	asset: AssetRecord,
	fallbackChapterId?: string,
	skipInspection?: boolean,
): AssetPoolTask {
	const meta = asset.metadata
	const metaChapterId =
		typeof meta.chapterId === 'string' ? meta.chapterId : fallbackChapterId
	const promptSummary =
		typeof meta.promptSummary === 'string'
			? meta.promptSummary
			: typeof meta.description === 'string'
				? meta.description
				: undefined
	const characterId =
		typeof meta.characterId === 'string'
			? meta.characterId
			: asset.depicts?.characters?.[0]
	const locationId =
		typeof meta.locationId === 'string'
			? meta.locationId
			: asset.depicts?.location
	return {
		assetId: asset.assetId,
		kind: asset.kind,
		...(asset.baseAssetId ? { baseAssetId: asset.baseAssetId } : {}),
		...(characterId ? { characterId } : {}),
		...(locationId ? { locationId } : {}),
		...(metaChapterId ? { chapterId: metaChapterId } : {}),
		...(promptSummary ? { promptSummary } : {}),
		...(asset.depicts ? { depicts: asset.depicts } : {}),
		...(skipInspection ? { skipInspection: true } : {}),
		metadata: meta,
	}
}

function collectPendingInitialVisualTasks(
	project: DomainProject,
	workId: string,
	skipInspection: boolean,
): AssetPoolTask[] {
	const assets = project.store.listAssets(workId)
	const pending = assets.filter(
		(asset) =>
			(asset.status === 'pending' || asset.status === 'stale') &&
			(asset.kind === 'style' ||
				asset.metadata.initialVisual === true ||
				asset.metadata.stage === 'first_chapter_visual' ||
				asset.metadata.chapterId === undefined),
	)
	const byId = new Map(assets.map((asset) => [asset.assetId, asset]))
	const selected = new Map<string, AssetRecord>()
	const includeWithBase = (asset: AssetRecord) => {
		if (selected.has(asset.assetId)) return
		selected.set(asset.assetId, asset)
		if (asset.baseAssetId) {
			const base = byId.get(asset.baseAssetId)
			if (base && (base.status === 'pending' || base.status === 'stale')) {
				includeWithBase(base)
			}
		}
	}
	for (const asset of pending) {
		includeWithBase(asset)
	}
	return Array.from(selected.values()).map((asset) =>
		assetRecordToPoolTask(asset, undefined, skipInspection),
	)
}

function collectPendingChapterAssets(
	project: DomainProject,
	workId: string,
	chapter: ChapterRecord,
	skipInspection: boolean,
): AssetPoolTask[] {
	const assets = project.store.listAssets(workId)
	const byId = new Map(assets.map((asset) => [asset.assetId, asset]))
	const selected = new Map<string, AssetRecord>()

	const includeWithBase = (asset: AssetRecord) => {
		if (selected.has(asset.assetId)) return
		selected.set(asset.assetId, asset)
		if (asset.baseAssetId) {
			const base = byId.get(asset.baseAssetId)
			if (base && (base.status === 'pending' || base.status === 'stale')) {
				includeWithBase(base)
			}
		}
	}

	for (const asset of assets) {
		if (asset.status !== 'pending' && asset.status !== 'stale') {
			continue
		}
		const metaChapterId = asset.metadata.chapterId
		if (metaChapterId === chapter.chapterId || metaChapterId === undefined) {
			includeWithBase(asset)
		}
	}

	return Array.from(selected.values()).map((asset) =>
		assetRecordToPoolTask(asset, chapter.chapterId, skipInspection),
	)
}

interface ReviewRoundOutcome {
	verdict: 'pass' | 'revise'
	summary: string
	requiredFixes: ReviewRequiredFix[]
}

function extractLatestReviewVerdict(
	project: DomainProject,
	reviewerSessionId: string,
	messages: readonly AgentMessage[],
	sinceSeq: number,
): ReviewRoundOutcome {
	let verdict: 'pass' | 'revise' = 'pass'
	let summary = ''
	const requiredFixes: ReviewRequiredFix[] = []

	// First inspect new session entries persisted since this turn began
	const newEntries = project.store
		.listSessionEntries(reviewerSessionId)
		.filter((entry) => entry.seq > sinceSeq)

	for (const entry of newEntries) {
		if (entry.kind === 'tool' && isPlainRecord(entry.content.message)) {
			const rawMsg = entry.content.message
			if (
				rawMsg.role === 'toolResult' &&
				rawMsg.isError !== true &&
				isPlainRecord(rawMsg.details)
			) {
				if (rawMsg.toolName === 'review_return_to_writer') {
					const details =
						rawMsg.details as unknown as ReviewReturnToWriterDetails
					if (details.ok) {
						verdict = 'revise'
						summary = details.summary ?? summary
						if (Array.isArray(details.requiredFixes)) {
							requiredFixes.splice(
								0,
								requiredFixes.length,
								...details.requiredFixes,
							)
						}
					}
				} else if (rawMsg.toolName === 'review_submit') {
					const details = rawMsg.details as unknown as ReviewSubmitDetails
					if (details.ok && details.record) {
						verdict = details.record.verdict
						summary = details.record.summary
						if (
							details.record.verdict === 'revise' &&
							requiredFixes.length === 0
						) {
							for (const issue of details.record.issues) {
								requiredFixes.push({
									...(issue.sceneId ? { sceneId: issue.sceneId } : {}),
									...(issue.lineId ? { lineId: issue.lineId } : {}),
									...(issue.sourceParagraphId
										? { sourceParagraphId: issue.sourceParagraphId }
										: {}),
									issue: issue.description,
									guidance: issue.suggestion,
								})
							}
						}
					}
				}
			}
		} else if (entry.kind === 'card' && isPlainRecord(entry.content.card)) {
			const card = entry.content.card as unknown as UiCard
			if (card.kind === 'review') {
				const badges = card.badges ?? []
				if (
					badges.some(
						(b) => b.includes('退回修改') || b.includes('建议修改'),
					) ||
					card.status === 'warning'
				) {
					verdict = 'revise'
					if (!summary) {
						summary = card.summary
					}
				} else if (
					badges.some((b) => b.includes('审校通过')) ||
					card.status === 'success'
				) {
					verdict = 'pass'
					if (!summary) {
						summary = card.summary
					}
				}
			}
		}
	}

	// Also scan in-memory returned toolResult messages if needed
	if (newEntries.length === 0) {
		for (const msg of messages) {
			if (msg.role !== 'toolResult' || msg.isError) continue
			if (!isPlainRecord(msg.details)) continue
			if (msg.toolName === 'review_return_to_writer') {
				const details = msg.details as unknown as ReviewReturnToWriterDetails
				if (details.ok) {
					verdict = 'revise'
					summary = details.summary ?? summary
					if (Array.isArray(details.requiredFixes)) {
						requiredFixes.splice(
							0,
							requiredFixes.length,
							...details.requiredFixes,
						)
					}
				}
			} else if (msg.toolName === 'review_submit') {
				const details = msg.details as unknown as ReviewSubmitDetails
				if (details.ok && details.record) {
					verdict = details.record.verdict
					summary = details.record.summary
				}
			}
		}
	}

	return { verdict, summary, requiredFixes }
}

function getLatestEntrySeq(project: DomainProject, sessionId: string): number {
	const entries = project.store.listSessionEntries(sessionId)
	return entries.at(-1)?.seq ?? 0
}

const GATE_DISPLAY_LABELS: Record<string, string> = {
	outline: '分卷与章节大纲',
	illustrations: '原书插图筛选',
	first_chapter_visual: '首章视觉与画风定稿',
	ch1_playtest: '第 1 章试玩验收',
	bible: '设定集核对',
	chapter_write: '章节剧本撰写',
	chapter_review: '章节忠实度审校',
	chapter_direct: '章节舞台分镜调度',
	chapter_paint: '章节美术绘制',
	chapter_inspect: '章节美术验收',
}

/**
 * 内部门禁键（`outline`、`chapter_write:ch0001` …）→ 卡片展示名。
 * 原始 gateKey 只留在 payload 里供机器路由，卡片标题／摘要／字段
 * 一律显示中文名；未收录的章节级门禁回退到步骤中文名。
 */
export function gateDisplayLabel(gateKey: string, stepLabel?: string): string {
	const base = gateKey.split(':')[0]
	return GATE_DISPLAY_LABELS[base] ?? stepLabel ?? '制作流程'
}

function buildGateLabel(stepId: string, chapter?: ChapterRecord): string {
	switch (stepId) {
		case 'outline':
			return '卷大纲与资料整理'
		case 'first_chapter_visual':
			return '首章视觉与画风定调'
		case 'ch1_playtest':
			return '第一章试玩验收'
		case 'chapter_write':
			return chapter ? `章节「${chapter.title}」剧本撰写` : '章节剧本撰写'
		case 'chapter_review':
			return chapter ? `章节「${chapter.title}」忠实度审校` : '章节忠实度审校'
		case 'chapter_direct':
			return chapter
				? `章节「${chapter.title}」舞台分镜调度`
				: '章节舞台分镜调度'
		case 'chapter_paint':
			return chapter ? `章节「${chapter.title}」美术绘制` : '章节美术绘制'
		case 'chapter_inspect':
			return chapter ? `章节「${chapter.title}」美术验收` : '章节美术验收'
		default:
			return '制作步骤'
	}
}

/**
 * 确认卡摘要：面向创作者的一句话说明「这一步谁交付了什么、请去哪里
 * 确认什么」。按步骤名直接写成品文案，不出现门禁/步骤表/调度器等
 * 内部流程术语，也不出现任何内部编号。
 */
function buildGateSummary(input: {
	stepId: string
	workTitle: string
	volumeLabel: string
	stepLabel: string
	chapter?: ChapterRecord
}): string {
	const { stepId, workTitle, volumeLabel, stepLabel, chapter } = input
	const chapterPart = chapter
		? `第 ${chapter.seq} 章「${chapter.title}」`
		: '本章'
	switch (stepId) {
		case 'outline':
			return `资料员已整理好「${workTitle}」${volumeLabel}的分卷与章节大纲，请在画布里核对后继续。`
		case 'illustrations':
			return `「${workTitle}」的原书插图已筛选完毕，请在画布里确认选用后继续。`
		case 'first_chapter_visual':
			return `画师已完成「${workTitle}」首章视觉与画风基准候选，请在画布里选定后继续。`
		case 'bible':
			return `「${workTitle}」的设定集已整理更新，请核对后继续。`
		case 'ch1_playtest':
			return chapter
				? `${chapterPart}已制作完成并可以试玩，请验收后继续。`
				: `「${workTitle}」第一章已制作完成并可以试玩，请验收后继续。`
		case 'chapter_write':
			return `编剧已完成${chapterPart}剧本，请审阅后继续。`
		case 'chapter_review':
			return `审稿已完成${chapterPart}忠实度审校，请确认后继续。`
		case 'chapter_direct':
			return `导演已编排好${chapterPart}的舞台分镜与插图清单，请确认后继续。`
		case 'chapter_paint':
			return `画师已完成${chapterPart}的美术绘制，请验收后继续。`
		case 'chapter_inspect':
			return `美术监修已验收${chapterPart}的美术资产，请确认后继续。`
		default:
			return `「${workTitle}」的「${stepLabel}」已完成，请确认后继续。`
	}
}

export class CrewWorkflowScheduler {
	readonly project: DomainProject
	readonly queue: ProductionSlotQueue
	readonly assetPool: ConcurrentAssetPool
	readonly assetConcurrency: number
	private readonly options: CrewWorkflowSchedulerOptions
	private readonly runtimeCache = new WeakMap<
		DomainProject,
		RoleSessionRuntime
	>()

	constructor(options: CrewWorkflowSchedulerOptions) {
		this.options = options
		this.project = options.project
		if (options.runtime) {
			this.runtimeCache.set(options.project, options.runtime)
		}
		this.assetConcurrency =
			options.assetConcurrency ?? DEFAULT_ASSET_CONCURRENCY
		this.assetPool =
			options.assetPool ?? new ConcurrentAssetPool(this.assetConcurrency)
		this.queue = new ProductionSlotQueue({
			runner: (workId, signal) => this.runWork(workId, signal),
			autoAdvanceOnStop: options.autoAdvanceOnStop ?? false,
			onWorkStatusChange: (workId, state) => {
				const proj = this.getProject(workId)
				if (proj.store.getWork(workId)) {
					proj.store.updateWorkStatus(workId, state)
				}
			},
		})
	}

	getProject(workId?: string): DomainProject {
		if (workId !== undefined && this.options.resolveProject) {
			return this.options.resolveProject(workId)
		}
		return this.project
	}

	getRuntime(workId?: string): RoleSessionRuntime {
		const proj = this.getProject(workId)
		if (this.options.resolveRuntime && workId !== undefined) {
			return this.options.resolveRuntime(workId, proj)
		}
		if (this.options.runtime && proj === this.project) {
			return this.options.runtime
		}
		let runtime = this.runtimeCache.get(proj)
		if (!runtime) {
			runtime = new RoleSessionRuntime({ project: proj })
			this.runtimeCache.set(proj, runtime)
		}
		return runtime
	}

	listClearedGates(workId: string): Set<string> {
		return listClearedGates(this.getProject(workId), workId)
	}

	approveGate(workId: string, gateKey: string): void {
		approveGate(this.getProject(workId), workId, gateKey)
	}

	enqueueWork(
		workId: string,
		options?: { title?: string; priority?: number; autoStart?: boolean },
	): QueuedWorkEntry {
		return this.queue.enqueue(workId, options)
	}

	async switchPriorityWork(
		workId: string,
		options?: { title?: string; preemptActive?: boolean },
	): Promise<void> {
		await this.queue.prioritizeAndSwitch(workId, options)
	}

	async hardStopWork(workId: string, reason?: string): Promise<boolean> {
		const runtime = this.getRuntime(workId)
		runtime.abortWork(workId)
		const stopped = await this.queue.hardStop(workId, reason)
		const proj = this.getProject(workId)
		if (proj.store.getWork(workId)) {
			proj.store.updateWorkStatus(workId, 'paused')
		}
		this.emit({ type: 'work_stopped', workId, reason })
		return stopped
	}

	async resumeWork(workId: string): Promise<void> {
		await this.queue.resume(workId)
	}

	getQueueSnapshot(): ProductionQueueSnapshot {
		return this.queue.getSnapshot()
	}

	subscribeQueue(
		listener: (snapshot: ProductionQueueSnapshot) => void,
	): () => void {
		return this.queue.subscribe(listener)
	}

	waitForIdle(workId?: string): Promise<void> {
		return this.queue.waitForIdle(workId)
	}

	async recoverOnStartup(workId?: string): Promise<RecoveredSessionInfo[]> {
		if (workId !== undefined) {
			return this.getRuntime(workId).recoverOnStartup(workId)
		}
		const works = this.project.store.listWorks()
		const recovered: RecoveredSessionInfo[] = []
		for (const work of works) {
			const items = await this.getRuntime(work.workId).recoverOnStartup(
				work.workId,
			)
			recovered.push(...items)
		}
		return recovered
	}

	async chatWithRole(
		input: DirectRoleChatInput,
	): Promise<DirectRoleChatResult> {
		const project = this.getProject(input.workId)
		const runtime = this.getRuntime(input.workId)
		const work = project.store.getWork(input.workId)
		const volumeId = work?.volumeId ?? 'vol-1'

		const fallbackAnchor = defaultAnchorForRole(
			input.role,
			input.workId,
			input.focus,
		)
		const anchorKind = input.anchorKind ?? fallbackAnchor.anchorKind
		const anchorId = input.anchorId ?? fallbackAnchor.anchorId

		if (!isAnchorAllowedForRole(input.role, anchorKind)) {
			const definition = getRoleDefinition(input.role)
			const error = new RoleBoundaryError(
				input.role,
				'write_domain',
				`anchor:${anchorKind}`,
			)
			error.message = `角色「${definition.title}」不支持锚点类型「${anchorKind}」（允许：${definition.anchors.join('、')}）`
			throw error
		}
		const title =
			input.title ??
			defaultSessionTitle(
				input.role,
				anchorKind,
				await anchorDisplayLabel(project, input.workId, anchorKind, anchorId),
			)
		input.signal?.throwIfAborted()

		const session = findOrCreateAnchoredSession(project, {
			workId: input.workId,
			role: input.role,
			anchorKind,
			anchorId,
			origin: input.origin ?? 'user',
			title,
			linkedSessionId: input.linkedSessionId,
		})

		const focusText = input.focus
			? formatMessageFocusContext(input.focus)
			: undefined
		const promptText = focusText
			? `${focusText}\n\n${input.message}`
			: input.message

		if (runtime.registry.isRunning(session.sessionId)) {
			await runtime.steer(session.sessionId, {
				text: promptText,
				focus: input.focus ?? null,
				displaySummary: input.message,
				...(input.images ? { images: input.images } : {}),
			})
			return {
				mode: 'steered',
				sessionId: session.sessionId,
			}
		}

		const result = await this.runRoleTurn({
			project,
			runtime,
			workId: input.workId,
			volumeId,
			session,
			prompt: {
				text: promptText,
				focus: input.focus ?? null,
				displaySummary: input.message,
				...(input.images ? { images: input.images } : {}),
			},
			chapterId:
				input.focus?.chapterId ??
				(anchorKind === 'chapter' ? anchorId : undefined),
			focus: input.focus ?? null,
			isPainterVariant: input.isPainterVariant,
			promptVars: input.promptVars,
			signal: input.signal,
		})

		return {
			mode: 'completed',
			sessionId: session.sessionId,
			result,
		}
	}

	async runWork(workId: string, signal?: AbortSignal): Promise<WorkRunOutcome> {
		const project = this.getProject(workId)
		const runtime = this.getRuntime(workId)
		const work = project.store.getWork(workId)

		if (!work) {
			const detail = '未找到当前作品，无法启动制作流程。'
			this.emit({ type: 'work_needs_attention', workId, detail })
			return { status: 'needs_attention', detail }
		}

		if (signal?.aborted) {
			return { status: 'paused', detail: '制作流程已取消。' }
		}

		project.store.updateWorkStatus(workId, 'running')
		let anyNeedsAttention = false

		try {
			// Stage A: outline (archivist)
			let plan = evaluateWorkflowPlan(project, {
				workId,
				volumeId: work.volumeId,
			})
			if (isStepEnabled(plan, 'outline')) {
				const archivistSession = findOrCreateAnchoredSession(project, {
					workId,
					role: 'archivist',
					anchorKind: 'import',
					anchorId: workId,
					origin: 'pipeline',
					title: defaultSessionTitle('archivist', 'import'),
				})
				const inputHash = await this.computeStepHash(project, {
					stepId: 'outline',
					workId,
					volumeId: work.volumeId,
					role: 'archivist',
					plan,
				})
				signal?.throwIfAborted()
				this.emit({
					type: 'step_started',
					workId,
					stepId: 'outline',
					role: 'archivist',
					sessionId: archivistSession.sessionId,
					origin: archivistSession.origin,
				})
				const outlineResult = await this.runRoleTurn({
					project,
					runtime,
					workId,
					volumeId: work.volumeId,
					session: archivistSession,
					prompt: {
						text: this.buildOutlinePrompt(workId, work.volumeId, work.title),
						displaySummary: `整理「${work.title}」原文，保存分卷大纲与核心设定`,
					},
					inputHash,
					signal,
				})
				signal?.throwIfAborted()
				// 目录确认卡代表「卷大纲与资料整理」步骤完成：开卡前必须确认
				// 大纲骨架真的落盘。轮次正常结束但产物缺失（包括中断续跑命中
				// input_hash 复用而直接跳过模型）时，在同一会话补派一次定向
				// 整理——不另传 inputHash，避免再次命中复用而空跑；仍缺则按
				// 既有 needs_attention 路径汇报。不设补派次数上限：每次恢复
				// 制作进入本步时都会重新校验并再补派一次。骨架读取是异步的：
				// 每次读取返回后、补派 step_started、写 needs_attention 或开
				// 确认卡之前都先核对中止信号，保证硬停止后不再写入也不推进。
				let outlineReused = outlineResult.reused
				let outlinePersisted = await this.hasPersistedOutline(
					project,
					work.volumeId,
				)
				signal?.throwIfAborted()
				if (!outlinePersisted) {
					this.emit({
						type: 'step_started',
						workId,
						stepId: 'outline',
						role: 'archivist',
						sessionId: archivistSession.sessionId,
						origin: archivistSession.origin,
					})
					const retryResult = await this.runRoleTurn({
						project,
						runtime,
						workId,
						volumeId: work.volumeId,
						session: archivistSession,
						prompt: {
							text: `上一轮整理结束后，设定集中仍没有作品「${work.title}」本卷（${work.volumeId}）的分卷大纲。请立即调用大纲写入工具一次性补齐本卷大纲（overview、chapters 与 summary），随后按初次导入职责写入后续制作所需的核心设定，调用进展汇报工具（摘要写给创作者，只陈述整理结果，不写指令）后结束。`,
							displaySummary: `补存「${work.title}」分卷大纲与核心设定`,
						},
						signal,
					})
					signal?.throwIfAborted()
					outlineReused = retryResult.reused
				}
				this.emitStepResult(
					workId,
					'outline',
					'archivist',
					archivistSession.sessionId,
					undefined,
					outlineReused,
				)
				if (signal?.aborted) {
					return { status: 'paused', detail: '制作流程已中止。' }
				}
				outlinePersisted = await this.hasPersistedOutline(
					project,
					work.volumeId,
				)
				signal?.throwIfAborted()
				if (!outlinePersisted) {
					const detail =
						'资料员整理已结束，但设定集中仍没有本卷分卷大纲；请打开资料员会话核对工具报错后继续制作。'
					project.store.updateWorkStatus(workId, 'needs_attention')
					this.emit({ type: 'work_needs_attention', workId, detail })
					return { status: 'needs_attention', detail }
				}
				plan = evaluateWorkflowPlan(project, {
					workId,
					volumeId: work.volumeId,
				})
				const gateOutcome = this.checkGate(
					project,
					workId,
					plan,
					'outline',
					'outline',
				)
				if (gateOutcome) {
					return gateOutcome
				}
			}

			// Stage B: first_chapter_visual (painter + art_supervisor)
			plan = evaluateWorkflowPlan(project, {
				workId,
				volumeId: work.volumeId,
			})
			if (isStepEnabled(plan, 'first_chapter_visual')) {
				const skipInspection = !isStepEnabled(plan, 'chapter_inspect')
				const initialTasks = this.options.collectInitialVisualTasks
					? await this.options.collectInitialVisualTasks({
							project,
							workId,
							volumeId: work.volumeId,
							plan,
						})
					: collectPendingInitialVisualTasks(project, workId, skipInspection)
				signal?.throwIfAborted()

				if (initialTasks.length > 0) {
					const batch = await this.executeAssetBatch({
						project,
						runtime,
						workId,
						volumeId: work.volumeId,
						tasks: initialTasks,
						maxRetries: getStepRetryCap(plan, 'first_chapter_visual'),
						inspectEnabled: !skipInspection,
						signal,
					})
					if (signal?.aborted) {
						return { status: 'paused', detail: '首章视觉定调已中止。' }
					}
					if (batch.unsupportedAssetIds.length > 0) {
						const detail = `以下初始视觉资产不受当前出图模型支持：${batch.unsupportedAssetIds.map((id) => assetCardLabel(id)).join('、')}。`
						project.store.updateWorkStatus(workId, 'needs_attention')
						this.emit({ type: 'work_needs_attention', workId, detail })
						return { status: 'needs_attention', detail }
					}
					if (batch.needsAttention) {
						anyNeedsAttention = true
					}
				} else {
					const hasClearedVisualGate = listClearedGates(project, workId).has(
						'first_chapter_visual',
					)
					const hasDrawnStyleAsset = project.store
						.listAssets(workId, { kind: 'style' })
						.some((asset) => asset.status === 'drawn')
					if (!hasClearedVisualGate && !hasDrawnStyleAsset) {
						const painterSession = findOrCreateAnchoredSession(project, {
							workId,
							role: 'painter',
							anchorKind: 'style',
							anchorId: workId,
							origin: 'pipeline',
							title: defaultSessionTitle('painter', 'style'),
						})
						const painterHash = await this.computeStepHash(project, {
							stepId: 'first_chapter_visual',
							workId,
							volumeId: work.volumeId,
							role: 'painter',
							plan,
						})
						signal?.throwIfAborted()
						this.emit({
							type: 'step_started',
							workId,
							stepId: 'first_chapter_visual',
							role: 'painter',
							sessionId: painterSession.sessionId,
							origin: painterSession.origin,
						})
						const painterResult = await this.runRoleTurn({
							project,
							runtime,
							workId,
							volumeId: work.volumeId,
							session: painterSession,
							prompt: {
								text: `请完成作品「${work.title}」（${workId}）的首章视觉定调与主视觉绘制（锚点 style:${workId}），先查询风格设定与参考图，再调用 art_paint 生成主视觉与首章基准美术资产。`,
								displaySummary: `绘制「${work.title}」主视觉与首章视觉定调资产`,
							},
							inputHash: painterHash,
							signal,
						})
						signal?.throwIfAborted()
						this.emitStepResult(
							workId,
							'first_chapter_visual',
							'painter',
							painterSession.sessionId,
							undefined,
							painterResult.reused,
						)
						if (signal?.aborted) {
							return { status: 'paused', detail: '首章视觉定调已中止。' }
						}

						if (!skipInspection) {
							const supervisorSession = findOrCreateAnchoredSession(project, {
								workId,
								role: 'art_supervisor',
								anchorKind: 'style',
								anchorId: workId,
								origin: 'pipeline',
								title: defaultSessionTitle('art_supervisor', 'style'),
								linkedSessionId: painterSession.sessionId,
							})
							const inspectHash = await this.computeStepHash(project, {
								stepId: 'first_chapter_visual:inspect',
								workId,
								volumeId: work.volumeId,
								role: 'art_supervisor',
								plan,
								extra: { painterInputHash: painterHash },
							})
							signal?.throwIfAborted()
							this.emit({
								type: 'step_started',
								workId,
								stepId: 'first_chapter_visual',
								role: 'art_supervisor',
								sessionId: supervisorSession.sessionId,
								origin: supervisorSession.origin,
							})
							const inspectResult = await this.runRoleTurn({
								project,
								runtime,
								workId,
								volumeId: work.volumeId,
								session: supervisorSession,
								prompt: {
									text: `请验收作品「${work.title}」（${workId}）的主视觉与首章视觉定调候选资产，调用 assets_read 查看候选版本，并通过 art_inspect 提交验收结论。`,
									displaySummary: `验收「${work.title}」主视觉与首章视觉定调候选资产`,
								},
								inputHash: inspectHash,
								signal,
							})
							signal?.throwIfAborted()
							this.emitStepResult(
								workId,
								'first_chapter_visual',
								'art_supervisor',
								supervisorSession.sessionId,
								undefined,
								inspectResult.reused,
							)
							if (signal?.aborted) {
								return { status: 'paused', detail: '首章视觉验收已中止。' }
							}
						}
					}
				}

				plan = evaluateWorkflowPlan(project, {
					workId,
					volumeId: work.volumeId,
				})
				const gateOutcome = this.checkGate(
					project,
					workId,
					plan,
					'first_chapter_visual',
					'first_chapter_visual',
				)
				if (gateOutcome) {
					return gateOutcome
				}
			}

			// Stage C: Chapters pipeline (obeys plan.batchingMode)
			const chapters = project.store.listChapters(workId)
			if (chapters.length === 0) {
				project.store.updateWorkStatus(workId, 'done')
				this.emit({
					type: 'work_completed',
					workId,
					needsAttention: false,
				})
				return {
					status: 'done',
					detail: '已完成作品前期准备，暂无待制作章节。',
				}
			}

			plan = evaluateWorkflowPlan(project, {
				workId,
				volumeId: work.volumeId,
			})

			if (plan.batchingMode === 'write_volume_then_paint') {
				const volumeGroups = this.groupChaptersByVolume(chapters)
				for (const group of volumeGroups) {
					for (const chapter of group) {
						if (signal?.aborted) {
							return { status: 'paused', detail: '制作流程已中止。' }
						}
						if (
							await this.isChapterAlreadyPublishedAndSettled(
								project,
								workId,
								chapter,
							)
						) {
							continue
						}
						const writeOutcome = await this.runChapterWriteAndReview(
							project,
							runtime,
							workId,
							chapter,
							signal,
						)
						if (writeOutcome) {
							return writeOutcome
						}
					}
					for (const chapter of group) {
						if (signal?.aborted) {
							return { status: 'paused', detail: '制作流程已中止。' }
						}
						if (
							await this.isChapterAlreadyPublishedAndSettled(
								project,
								workId,
								chapter,
							)
						) {
							continue
						}
						const paintOutcome = await this.runChapterDirectPaintAndPublish(
							project,
							runtime,
							workId,
							chapter,
							signal,
						)
						if (paintOutcome.haltOutcome) {
							return paintOutcome.haltOutcome
						}
						if (paintOutcome.needsAttention) {
							anyNeedsAttention = true
						}
					}
				}
			} else {
				for (const chapter of chapters) {
					if (signal?.aborted) {
						return { status: 'paused', detail: '制作流程已中止。' }
					}
					if (
						await this.isChapterAlreadyPublishedAndSettled(
							project,
							workId,
							chapter,
						)
					) {
						continue
					}
					const writeOutcome = await this.runChapterWriteAndReview(
						project,
						runtime,
						workId,
						chapter,
						signal,
					)
					if (writeOutcome) {
						return writeOutcome
					}
					const paintOutcome = await this.runChapterDirectPaintAndPublish(
						project,
						runtime,
						workId,
						chapter,
						signal,
					)
					if (paintOutcome.haltOutcome) {
						return paintOutcome.haltOutcome
					}
					if (paintOutcome.needsAttention) {
						anyNeedsAttention = true
					}
				}
			}

			signal?.throwIfAborted()
			const finalStatus = anyNeedsAttention ? 'needs_attention' : 'done'
			project.store.updateWorkStatus(workId, finalStatus)
			if (anyNeedsAttention) {
				const detail =
					'所有章节已处理完毕，但存在待处理的占位美术资产或需人工确认项。'
				this.emit({ type: 'work_needs_attention', workId, detail })
				return { status: 'needs_attention', detail }
			}
			this.emit({
				type: 'work_completed',
				workId,
				needsAttention: false,
			})
			return { status: 'done' }
		} catch (error) {
			if (
				signal?.aborted ||
				(error instanceof AgentRuntimeError && error.code === 'aborted')
			) {
				return { status: 'paused', detail: '制作流程已中止。' }
			}
			const detail = sanitizeUserFacingError(
				error,
				'制作流程执行过程中发生异常，请核对作品状态后重试。',
			)
			if (project.store.getWork(workId)) {
				project.store.updateWorkStatus(workId, 'needs_attention')
			}
			this.emit({ type: 'work_needs_attention', workId, detail })
			return { status: 'needs_attention', detail }
		}
	}

	private async isChapterAlreadyPublishedAndSettled(
		project: DomainProject,
		workId: string,
		chapter: ChapterRecord,
	): Promise<boolean> {
		const currentChapter =
			project.store.getChapter(workId, chapter.chapterId) ?? chapter
		if (!(currentChapter.published && currentChapter.status === 'published')) {
			return false
		}
		const chapterPlan = evaluateWorkflowPlan(project, {
			workId,
			volumeId: currentChapter.volumeId,
			chapterId: currentChapter.chapterId,
			chapterSeq: currentChapter.seq,
		})
		if (
			shouldPauseAfterChapter1(chapterPlan, currentChapter.seq) &&
			!listClearedGates(project, workId).has('ch1_playtest')
		) {
			return false
		}
		const inspectEnabled = isStepEnabled(chapterPlan, 'chapter_inspect')
		const pendingAssets = this.options.collectChapterAssets
			? await this.options.collectChapterAssets({
					project,
					workId,
					volumeId: currentChapter.volumeId,
					chapter: currentChapter,
					plan: chapterPlan,
				})
			: collectPendingChapterAssets(
					project,
					workId,
					currentChapter,
					!inspectEnabled,
				)
		return pendingAssets.length === 0
	}

	private groupChaptersByVolume(
		chapters: readonly ChapterRecord[],
	): ChapterRecord[][] {
		const groups: ChapterRecord[][] = []
		const byVolume = new Map<string, ChapterRecord[]>()
		for (const chapter of chapters) {
			let list = byVolume.get(chapter.volumeId)
			if (!list) {
				list = []
				byVolume.set(chapter.volumeId, list)
				groups.push(list)
			}
			list.push(chapter)
		}
		return groups
	}

	private async runChapterWriteAndReview(
		project: DomainProject,
		runtime: RoleSessionRuntime,
		workId: string,
		chapter: ChapterRecord,
		signal?: AbortSignal,
	): Promise<WorkRunOutcome | undefined> {
		signal?.throwIfAborted()
		let chapterPlan = evaluateWorkflowPlan(project, {
			workId,
			volumeId: chapter.volumeId,
			chapterId: chapter.chapterId,
			chapterSeq: chapter.seq,
		})

		const writerAnchorLabel = await anchorDisplayLabel(
			project,
			workId,
			'chapter',
			chapter.chapterId,
		)
		signal?.throwIfAborted()
		const writerSession = findOrCreateAnchoredSession(project, {
			workId,
			role: 'writer',
			anchorKind: 'chapter',
			anchorId: chapter.chapterId,
			origin: 'pipeline',
			title: defaultSessionTitle('writer', 'chapter', writerAnchorLabel),
		})

		if (isStepEnabled(chapterPlan, 'chapter_write')) {
			const inputHash = await this.computeStepHash(project, {
				stepId: 'chapter_write',
				workId,
				volumeId: chapter.volumeId,
				chapterId: chapter.chapterId,
				role: 'writer',
				plan: chapterPlan,
			})
			signal?.throwIfAborted()

			const willReuse =
				writerSession.origin === 'pipeline' &&
				project.store.canReuseSessionStep(writerSession.sessionId, inputHash)
			if (!willReuse && chapter.status !== 'published') {
				project.store.updateChapterStatus(workId, chapter.chapterId, 'writing')
			}

			const { systemAddendum, userPrompt, finishTurn } =
				await this.prepareWriterExecution(
					project,
					runtime,
					workId,
					chapter,
					writerSession,
				)

			signal?.throwIfAborted()
			this.emit({
				type: 'step_started',
				workId,
				stepId: 'chapter_write',
				role: 'writer',
				sessionId: writerSession.sessionId,
				chapterId: chapter.chapterId,
				origin: writerSession.origin,
			})

			const writeResult = await this.runRoleTurn({
				project,
				runtime,
				workId,
				volumeId: chapter.volumeId,
				session: writerSession,
				prompt: {
					text: userPrompt,
					displaySummary: `创作第 ${chapter.seq} 章「${chapter.title}」剧本`,
				},
				chapterId: chapter.chapterId,
				systemAddendum,
				finishTurn,
				inputHash,
				signal,
			})
			signal?.throwIfAborted()

			this.emitStepResult(
				workId,
				'chapter_write',
				'writer',
				writerSession.sessionId,
				chapter.chapterId,
				writeResult.reused,
			)

			if (signal?.aborted) {
				return { status: 'paused', detail: '章节编剧步骤已中止。' }
			}

			chapterPlan = evaluateWorkflowPlan(project, {
				workId,
				volumeId: chapter.volumeId,
				chapterId: chapter.chapterId,
				chapterSeq: chapter.seq,
			})
			const writeGate = this.checkGate(
				project,
				workId,
				chapterPlan,
				'chapter_write',
				`chapter_write:${chapter.chapterId}`,
				chapter,
			)
			if (writeGate) {
				return writeGate
			}
		}

		if (isStepEnabled(chapterPlan, 'chapter_review')) {
			const maxReviewRounds = Math.max(
				1,
				getStepReviewCap(chapterPlan, 'chapter_review'),
			)
			const reviewerAnchorLabel = await anchorDisplayLabel(
				project,
				workId,
				'chapter',
				chapter.chapterId,
			)
			signal?.throwIfAborted()
			const reviewerSession = findOrCreateAnchoredSession(project, {
				workId,
				role: 'reviewer',
				anchorKind: 'chapter',
				anchorId: chapter.chapterId,
				origin: 'pipeline',
				title: defaultSessionTitle('reviewer', 'chapter', reviewerAnchorLabel),
				linkedSessionId: writerSession.sessionId,
			})

			for (let round = 1; round <= maxReviewRounds; round++) {
				if (signal?.aborted) {
					return { status: 'paused', detail: '章节审校步骤已中止。' }
				}

				chapterPlan = evaluateWorkflowPlan(project, {
					workId,
					volumeId: chapter.volumeId,
					chapterId: chapter.chapterId,
					chapterSeq: chapter.seq,
				})
				if (!isStepEnabled(chapterPlan, 'chapter_review')) {
					break
				}

				const reviewHash = await this.computeStepHash(project, {
					stepId: 'chapter_review',
					workId,
					volumeId: chapter.volumeId,
					chapterId: chapter.chapterId,
					role: 'reviewer',
					plan: chapterPlan,
				})
				signal?.throwIfAborted()

				const willReuse =
					reviewerSession.origin === 'pipeline' &&
					project.store.canReuseSessionStep(
						reviewerSession.sessionId,
						reviewHash,
					)
				if (!willReuse && chapter.status !== 'published') {
					project.store.updateChapterStatus(
						workId,
						chapter.chapterId,
						'reviewing',
					)
				}

				const sinceSeq = getLatestEntrySeq(project, reviewerSession.sessionId)
				this.emit({
					type: 'step_started',
					workId,
					stepId: 'chapter_review',
					role: 'reviewer',
					sessionId: reviewerSession.sessionId,
					chapterId: chapter.chapterId,
					origin: reviewerSession.origin,
				})

				const reviewResult = await this.runRoleTurn({
					project,
					runtime,
					workId,
					volumeId: chapter.volumeId,
					session: reviewerSession,
					prompt: {
						text: `请审校章节「${chapter.title}」（${chapter.chapterId}，第 ${round}/${maxReviewRounds} 轮审校）：先调用 source_read 与 script_read_chapter 对照原文与剧本，核对忠实度、连贯性、术语与剧本格式，然后调用 review_submit 提交结论；如需编剧修改，请同时调用 review_return_to_writer 说明具体修改项。`,
						displaySummary: `审校第 ${chapter.seq} 章「${chapter.title}」剧本（第 ${round} 轮）`,
					},
					chapterId: chapter.chapterId,
					inputHash: reviewHash,
					signal,
				})
				signal?.throwIfAborted()

				this.emitStepResult(
					workId,
					'chapter_review',
					'reviewer',
					reviewerSession.sessionId,
					chapter.chapterId,
					reviewResult.reused,
				)

				if (signal?.aborted) {
					return { status: 'paused', detail: '章节审校步骤已中止。' }
				}

				if (reviewResult.reused) {
					break
				}

				const outcome = extractLatestReviewVerdict(
					project,
					reviewerSession.sessionId,
					reviewResult.messages,
					sinceSeq,
				)

				if (outcome.verdict !== 'revise' || round >= maxReviewRounds) {
					break
				}

				const fixLines = outcome.requiredFixes.map((fix, idx) => {
					const loc = [
						fix.sceneId ? `场景 ${fix.sceneId}` : undefined,
						fix.lineId ? `句 #${fix.lineId}` : undefined,
						fix.sourceParagraphId ? `原文 ${fix.sourceParagraphId}` : undefined,
					]
						.filter(Boolean)
						.join(' / ')
					return `${idx + 1}. ${loc ? `[${loc}] ` : ''}${fix.issue} -> 修改要求：${fix.guidance}`
				})
				const revisionPrompt = [
					`审校编辑对章节「${chapter.title}」（${chapter.chapterId}）提出了修改意见，请根据以下要求修改本章节剧本（可调用 edit_scene 局部修改或直接输出修正后的完整 .nvs 剧本正文）：`,
					outcome.summary ? `总评：${outcome.summary}` : '',
					...fixLines,
				]
					.filter(Boolean)
					.join('\n')

				const { systemAddendum, finishTurn } =
					await this.prepareWriterExecution(
						project,
						runtime,
						workId,
						chapter,
						writerSession,
					)

				await this.runRoleTurn({
					project,
					runtime,
					workId,
					volumeId: chapter.volumeId,
					session: writerSession,
					prompt: {
						text: revisionPrompt,
						displaySummary: `按审校意见修改第 ${chapter.seq} 章「${chapter.title}」剧本`,
					},
					chapterId: chapter.chapterId,
					systemAddendum,
					finishTurn,
					signal,
				})
				signal?.throwIfAborted()
			}

			chapterPlan = evaluateWorkflowPlan(project, {
				workId,
				volumeId: chapter.volumeId,
				chapterId: chapter.chapterId,
				chapterSeq: chapter.seq,
			})
			const reviewGate = this.checkGate(
				project,
				workId,
				chapterPlan,
				'chapter_review',
				`chapter_review:${chapter.chapterId}`,
				chapter,
			)
			if (reviewGate) {
				return reviewGate
			}
		}

		return undefined
	}

	private async runChapterDirectPaintAndPublish(
		project: DomainProject,
		runtime: RoleSessionRuntime,
		workId: string,
		chapter: ChapterRecord,
		signal?: AbortSignal,
	): Promise<{ haltOutcome?: WorkRunOutcome; needsAttention: boolean }> {
		signal?.throwIfAborted()
		let chapterNeedsAttention = false
		let chapterPlan = evaluateWorkflowPlan(project, {
			workId,
			volumeId: chapter.volumeId,
			chapterId: chapter.chapterId,
			chapterSeq: chapter.seq,
		})

		if (isStepEnabled(chapterPlan, 'chapter_direct')) {
			const directorAnchorLabel = await anchorDisplayLabel(
				project,
				workId,
				'chapter',
				chapter.chapterId,
			)
			signal?.throwIfAborted()
			const directorSession = findOrCreateAnchoredSession(project, {
				workId,
				role: 'director',
				anchorKind: 'chapter',
				anchorId: chapter.chapterId,
				origin: 'pipeline',
				title: defaultSessionTitle('director', 'chapter', directorAnchorLabel),
			})
			const directHash = await this.computeStepHash(project, {
				stepId: 'chapter_direct',
				workId,
				volumeId: chapter.volumeId,
				chapterId: chapter.chapterId,
				role: 'director',
				plan: chapterPlan,
			})
			signal?.throwIfAborted()
			const willReuse =
				directorSession.origin === 'pipeline' &&
				project.store.canReuseSessionStep(directorSession.sessionId, directHash)
			if (!willReuse && chapter.status !== 'published') {
				project.store.updateChapterStatus(
					workId,
					chapter.chapterId,
					'directing',
				)
			}

			this.emit({
				type: 'step_started',
				workId,
				stepId: 'chapter_direct',
				role: 'director',
				sessionId: directorSession.sessionId,
				chapterId: chapter.chapterId,
				origin: directorSession.origin,
			})

			const directResult = await this.runRoleTurn({
				project,
				runtime,
				workId,
				volumeId: chapter.volumeId,
				session: directorSession,
				prompt: {
					text: `请完成章节「${chapter.title}」（${chapter.chapterId}）的舞台分镜调度：先调用 script_read_chapter 与 assets_read 了解现有剧本与美术资源，再调用 art_direct 为各场景编排背景、立绘站位、表情切换与 CG 指令并登记待绘制的新资产。`,
					displaySummary: `编排第 ${chapter.seq} 章「${chapter.title}」舞台分镜与图清单`,
				},
				chapterId: chapter.chapterId,
				inputHash: directHash,
				signal,
			})
			signal?.throwIfAborted()

			this.emitStepResult(
				workId,
				'chapter_direct',
				'director',
				directorSession.sessionId,
				chapter.chapterId,
				directResult.reused,
			)

			if (signal?.aborted) {
				return {
					haltOutcome: { status: 'paused', detail: '章节导演调度已中止。' },
					needsAttention: false,
				}
			}

			chapterPlan = evaluateWorkflowPlan(project, {
				workId,
				volumeId: chapter.volumeId,
				chapterId: chapter.chapterId,
				chapterSeq: chapter.seq,
			})
			const directGate = this.checkGate(
				project,
				workId,
				chapterPlan,
				'chapter_direct',
				`chapter_direct:${chapter.chapterId}`,
				chapter,
			)
			if (directGate) {
				return { haltOutcome: directGate, needsAttention: false }
			}
		}

		if (isStepEnabled(chapterPlan, 'chapter_paint')) {
			const inspectEnabled = isStepEnabled(chapterPlan, 'chapter_inspect')
			const tasks = this.options.collectChapterAssets
				? await this.options.collectChapterAssets({
						project,
						workId,
						volumeId: chapter.volumeId,
						chapter,
						plan: chapterPlan,
					})
				: collectPendingChapterAssets(project, workId, chapter, !inspectEnabled)
			signal?.throwIfAborted()

			if (tasks.length > 0) {
				if (chapter.status !== 'published') {
					project.store.updateChapterStatus(
						workId,
						chapter.chapterId,
						'illustrating',
					)
				}
				const batch = await this.executeAssetBatch({
					project,
					runtime,
					workId,
					volumeId: chapter.volumeId,
					tasks,
					maxRetries: getStepRetryCap(chapterPlan, 'chapter_paint'),
					inspectEnabled,
					signal,
				})

				if (signal?.aborted) {
					return {
						haltOutcome: { status: 'paused', detail: '章节美术绘制已中止。' },
						needsAttention: false,
					}
				}

				if (batch.unsupportedAssetIds.length > 0) {
					const detail = `章节「${chapter.title}」存在当前出图模型不支持的资产：${batch.unsupportedAssetIds.map((id) => assetCardLabel(id)).join('、')}。`
					project.store.updateChapterStatus(
						workId,
						chapter.chapterId,
						'needs_attention',
						{ published: false },
					)
					project.store.updateWorkStatus(workId, 'needs_attention')
					this.emit({ type: 'work_needs_attention', workId, detail })
					return {
						haltOutcome: { status: 'needs_attention', detail },
						needsAttention: true,
					}
				}

				if (batch.needsAttention) {
					chapterNeedsAttention = true
				}
			}

			chapterPlan = evaluateWorkflowPlan(project, {
				workId,
				volumeId: chapter.volumeId,
				chapterId: chapter.chapterId,
				chapterSeq: chapter.seq,
			})
			const paintGate = this.checkGate(
				project,
				workId,
				chapterPlan,
				'chapter_paint',
				`chapter_paint:${chapter.chapterId}`,
				chapter,
			)
			if (paintGate) {
				return {
					haltOutcome: paintGate,
					needsAttention: chapterNeedsAttention,
				}
			}
			const inspectGate = this.checkGate(
				project,
				workId,
				chapterPlan,
				'chapter_inspect',
				`chapter_inspect:${chapter.chapterId}`,
				chapter,
			)
			if (inspectGate) {
				return {
					haltOutcome: inspectGate,
					needsAttention: chapterNeedsAttention,
				}
			}
		}

		if (signal?.aborted) {
			return {
				haltOutcome: {
					status: 'paused',
					detail: '制作流程已中止，未发布章节。',
				},
				needsAttention: chapterNeedsAttention,
			}
		}

		if (chapterNeedsAttention) {
			project.store.updateChapterStatus(
				workId,
				chapter.chapterId,
				'needs_attention',
				{ published: false },
			)
		} else {
			const latestChapter = project.store.getChapter(workId, chapter.chapterId)
			if (!(latestChapter?.published && latestChapter.status === 'published')) {
				project.store.upsertChapter({
					workId,
					chapterId: chapter.chapterId,
					volumeId: chapter.volumeId,
					title: chapter.title,
					seq: chapter.seq,
					status: 'published',
					published: true,
				})
				this.emit({
					type: 'chapter_published',
					workId,
					chapterId: chapter.chapterId,
					seq: chapter.seq,
				})
			}
		}

		chapterPlan = evaluateWorkflowPlan(project, {
			workId,
			volumeId: chapter.volumeId,
			chapterId: chapter.chapterId,
			chapterSeq: chapter.seq,
		})
		if (shouldPauseAfterChapter1(chapterPlan, chapter.seq)) {
			const cleared = listClearedGates(project, workId)
			if (!cleared.has('ch1_playtest')) {
				const outcome = this.pauseAtGate(
					project,
					workId,
					'ch1_playtest',
					'ch1_playtest',
					chapter,
				)
				return {
					haltOutcome: outcome,
					needsAttention: chapterNeedsAttention,
				}
			}
		}

		return { needsAttention: chapterNeedsAttention }
	}

	private async executeAssetBatch(input: {
		project: DomainProject
		runtime: RoleSessionRuntime
		workId: string
		volumeId: string
		tasks: readonly AssetPoolTask[]
		maxRetries: number
		inspectEnabled: boolean
		signal?: AbortSignal
	}): Promise<AssetPoolBatchResult> {
		const paintAsset =
			this.options.paintAsset ??
			((paintInput: AssetPoolPaintInput) =>
				this.defaultPaintAsset(
					input.project,
					input.runtime,
					input.workId,
					input.volumeId,
					paintInput,
				))

		const inspectAsset = !input.inspectEnabled
			? undefined
			: (this.options.inspectAsset ??
				((inspectInput: AssetPoolInspectInput) =>
					this.defaultInspectAsset(
						input.project,
						input.runtime,
						input.workId,
						input.volumeId,
						inspectInput,
					)))

		return this.assetPool.runBatch(input.tasks, {
			project: input.project,
			workId: input.workId,
			volumeId: input.volumeId,
			concurrency: this.assetConcurrency,
			maxRetries: input.maxRetries,
			signal: input.signal,
			paintAsset,
			inspectAsset,
		})
	}

	private async defaultPaintAsset(
		project: DomainProject,
		runtime: RoleSessionRuntime,
		workId: string,
		volumeId: string,
		input: AssetPoolPaintInput,
	): Promise<AssetPoolPaintOutcome> {
		if (input.signal?.aborted) {
			return { ok: false, errorMessage: '资产绘制已取消。' }
		}

		const isVariant =
			input.task.kind === 'expression' ||
			input.task.kind === 'variant' ||
			input.task.kind === 'character_expression' ||
			input.task.kind === 'location_variant'

		const existingVersionsBefore = new Set(
			project.store
				.listAssetVersions(workId, input.task.assetId)
				.map((v) => v.versionId),
		)
		const sinceSeq = getLatestEntrySeq(project, input.painterSession.sessionId)

		const promptLines = [
			`请调用 art_paint 工具绘制美术资产「${input.task.assetId}」（类型：${input.task.kind}，第 ${input.attempt}/${input.maxAttempts} 次尝试）。`,
			input.task.baseAssetId
				? `基准参考资产：${input.task.baseAssetId}`
				: undefined,
			input.task.promptSummary
				? `画面描述要点：${input.task.promptSummary}`
				: undefined,
			input.retryFeedback
				? `上次验收/校验反馈（请务必针对性修正）：${input.retryFeedback}`
				: undefined,
			'请先确认设定集与参考图信息后执行 art_paint，无需输出冗长解释。',
		].filter(Boolean)

		try {
			await this.runRoleTurn({
				project,
				runtime,
				workId,
				volumeId,
				session: input.painterSession,
				prompt: {
					text: promptLines.join('\n'),
					displaySummary: `绘制美术资产「${assetCardLabel(input.task.assetId)}」`,
				},
				chapterId: input.task.chapterId,
				isPainterVariant: isVariant,
				signal: input.signal,
			})

			if (input.signal?.aborted) {
				return { ok: false, errorMessage: '资产绘制已取消。' }
			}

			// Inspect newly created session entries for art_paint tool results
			const newEntries = project.store
				.listSessionEntries(input.painterSession.sessionId)
				.filter((entry) => entry.seq > sinceSeq)

			let lastIssue: string | undefined
			for (let i = newEntries.length - 1; i >= 0; i--) {
				const entry = newEntries[i]
				if (entry.kind !== 'tool' || !isPlainRecord(entry.content.message)) {
					continue
				}
				const rawMsg = entry.content.message
				if (
					rawMsg.role !== 'toolResult' ||
					rawMsg.toolName !== 'art_paint' ||
					!isPlainRecord(rawMsg.details)
				) {
					continue
				}
				const details = rawMsg.details
				if (details.assetId !== input.task.assetId) {
					continue
				}
				if (
					rawMsg.isError !== true &&
					details.checkPassed === true &&
					typeof details.versionId === 'string'
				) {
					const ver = project.store.getAssetVersion(details.versionId)
					if (ver) {
						return {
							ok: true,
							versionId: ver.versionId,
							filePath: ver.filePath,
							promptSummary: ver.promptSummary ?? input.task.promptSummary,
						}
					}
				}
				if (details.unsupported === true) {
					return {
						ok: false,
						unsupported: true,
						errorMessage:
							typeof details.issue === 'string'
								? details.issue
								: '当前模型不支持透明通道或该出图规格。',
					}
				}
				if (details.desensitizationRequired === true) {
					return {
						ok: false,
						contentPolicyRevisionRequired: true,
						errorMessage:
							typeof details.issue === 'string'
								? details.issue
								: '画面描述触发内容合规审核，需要调整描述后重绘。',
					}
				}
				if (typeof details.issue === 'string') {
					lastIssue = details.issue
				}
			}

			// Fallback check: did a new AssetVersion get registered for this asset?
			const latestVersions = project.store.listAssetVersions(
				workId,
				input.task.assetId,
			)
			const createdVersion = [...latestVersions]
				.reverse()
				.find((v) => !existingVersionsBefore.has(v.versionId))
			if (createdVersion) {
				return {
					ok: true,
					versionId: createdVersion.versionId,
					filePath: createdVersion.filePath,
					promptSummary:
						createdVersion.promptSummary ?? input.task.promptSummary,
				}
			}

			return {
				ok: false,
				errorMessage:
					lastIssue ?? '原画师未生成有效的候选图像，请调整提示词后重试。',
			}
		} catch (error) {
			if (
				input.signal?.aborted ||
				(error instanceof AgentRuntimeError && error.code === 'aborted')
			) {
				return { ok: false, errorMessage: '资产绘制已取消。' }
			}
			return {
				ok: false,
				errorMessage: sanitizeUserFacingError(
					error,
					'原画师出图过程发生异常，准备重试。',
				),
			}
		}
	}

	private async defaultInspectAsset(
		project: DomainProject,
		runtime: RoleSessionRuntime,
		workId: string,
		volumeId: string,
		input: AssetPoolInspectInput,
	): Promise<AssetPoolInspectVerdict> {
		if (input.signal?.aborted) {
			return { approved: false, feedback: '美术验收已取消。' }
		}

		let imageBlock: ImageContent | undefined
		try {
			if (await project.exists(input.filePath)) {
				const bytes = await project.readFile(input.filePath)
				imageBlock = {
					type: 'image',
					data: bytes.toString('base64'),
					mimeType: input.filePath.endsWith('.png')
						? 'image/png'
						: 'image/webp',
				}
			}
		} catch {
			imageBlock = undefined
		}

		const sinceSeq = getLatestEntrySeq(
			project,
			input.supervisorSession.sessionId,
		)
		const promptText = [
			`请验收资产「${input.task.assetId}」的候选版本「${input.versionId}」（第 ${input.attempt}/${input.maxAttempts} 次验收）。`,
			input.task.promptSummary
				? `预期画面说明：${input.task.promptSummary}`
				: undefined,
			'请对照设定集与候选图像，调用 art_inspect 提交验收结论：',
			'- 符合要求则 verdict 设为 pass；',
			'- 存在偏差需重绘则 verdict 设为 reject，并将 retriesExhausted 设为 false（由调度池统一控制重试与占位回退）；',
			'- 如需内容降敏调整则 verdict 设为 desensitize_proposal。',
		]
			.filter(Boolean)
			.join('\n')

		try {
			const result = await this.runRoleTurn({
				project,
				runtime,
				workId,
				volumeId,
				session: input.supervisorSession,
				prompt: {
					text: promptText,
					displaySummary: `验收美术资产「${assetCardLabel(input.task.assetId)}」候选版本`,
					...(imageBlock ? { images: [imageBlock] } : {}),
				},
				chapterId: input.task.chapterId,
				signal: input.signal,
			})

			if (input.signal?.aborted) {
				return { approved: false, feedback: '美术验收已取消。' }
			}

			const newEntries = project.store
				.listSessionEntries(input.supervisorSession.sessionId)
				.filter((entry) => entry.seq > sinceSeq)

			for (let i = newEntries.length - 1; i >= 0; i--) {
				const entry = newEntries[i]
				if (entry.kind !== 'tool' || !isPlainRecord(entry.content.message)) {
					continue
				}
				const rawMsg = entry.content.message
				if (
					rawMsg.role !== 'toolResult' ||
					rawMsg.toolName !== 'art_inspect' ||
					rawMsg.isError === true ||
					!isPlainRecord(rawMsg.details)
				) {
					continue
				}
				const details = rawMsg.details
				if (details.assetId !== input.task.assetId) {
					continue
				}
				const feedback =
					typeof details.feedback === 'string' &&
					details.feedback.trim().length > 0
						? details.feedback
						: '视觉验收已给出结论。'
				if (details.verdict === 'pass') {
					return { approved: true, feedback }
				}
				if (details.verdict === 'desensitize_proposal') {
					return {
						approved: false,
						feedback,
						contentPolicyRevisionRequired: true,
					}
				}
				return { approved: false, feedback }
			}

			const assistantText = extractTextFromAssistantMessage(
				result.lastAssistantMessage,
			)
			return {
				approved: false,
				feedback:
					assistantText ||
					'美术总监未调用 art_inspect 提交结构化验收结论，需重新验收。',
			}
		} catch (error) {
			if (
				input.signal?.aborted ||
				(error instanceof AgentRuntimeError && error.code === 'aborted')
			) {
				return { approved: false, feedback: '美术验收已取消。' }
			}
			return {
				approved: false,
				feedback: sanitizeUserFacingError(
					error,
					'美术验收过程发生异常，请调整后重试。',
				),
			}
		}
	}

	private async prepareWriterExecution(
		project: DomainProject,
		runtime: RoleSessionRuntime,
		workId: string,
		chapter: ChapterRecord,
		writerSession: SessionRecord,
	): Promise<{
		systemAddendum?: string
		userPrompt: string
		finishTurn: FinishTurn
	}> {
		const ref: ChapterRef = {
			workId,
			volumeId: chapter.volumeId,
			chapterId: chapter.chapterId,
		}

		const baseCtx = this.options.toolContextFactory
			? await this.options.toolContextFactory({
					project,
					workId,
					volumeId: chapter.volumeId,
					role: 'writer',
					sessionId: writerSession.sessionId,
				})
			: { project, workId, volumeId: chapter.volumeId }

		let writerStyle: string | undefined
		let writerConstraints: string | undefined
		let replacements: WriterReplacementRule[] | undefined
		if (baseCtx.writerConfigStore) {
			try {
				const cfg = await baseCtx.writerConfigStore.read()
				writerStyle = cfg.style
				writerConstraints = cfg.constraints
				replacements = cfg.replacements
			} catch {
				// Ignore unreadable writer config and proceed with defaults
			}
		}

		let systemAddendum: string | undefined
		let userPrompt = `请创作章节「${chapter.title}」（${chapter.chapterId}）的视觉小说剧本（.nvs 格式）。请结合设定集与前情提要，直接以纯文本输出完整可解析的 .nvs 剧本内容（以 scene <标题> 开头）。`

		const chapterTextPath = projectFiles.chapterText(chapter.chapterId)
		if (await project.exists(chapterTextPath)) {
			try {
				const draftCtx = await buildWriterDraftContext(project, {
					workId,
					volumeId: chapter.volumeId,
					chapterId: chapter.chapterId,
					customMarks: baseCtx.customMarks
						? Array.from(baseCtx.customMarks)
						: undefined,
					writerStyle,
					writerConstraints,
				})
				systemAddendum = draftCtx.systemAddendum
				userPrompt = draftCtx.userPrompt
			} catch {
				// Fall back to prompt if source text cannot be loaded
			}
		}

		const bible = await resolveInheritedBible(project, {
			level: 'work',
			volumeId: chapter.volumeId,
			workId,
		})
		const knownCharacterIds =
			bible.character.length > 0
				? new Set(bible.character.map((c) => c.id))
				: undefined

		const resolvedRegistry = await resolveInheritedAssetRegistry(project, {
			level: 'work',
			volumeId: chapter.volumeId,
			workId,
		})
		const registryEntries = resolvedRegistry.registry.entries
		const storeAssets = project.store.listAssets(workId)
		const knownAssetIds =
			storeAssets.length > 0 || registryEntries.length > 0
				? new Set([
						...storeAssets.map((a) => a.assetId),
						...registryEntries.map((e) => e.id),
					])
				: undefined

		const finishTurn = createWriterChapterDraftHook({
			project,
			ref,
			customMarks: baseCtx.customMarks,
			knownCharacterIds,
			knownAssetIds,
			replacements,
			onSteerFix: async (fixPrompt, signal) => {
				// 内部修复提示只进入模型上下文（steer），不落会话条目，
				// 会话 DTO 不下发这类面向模型的技术指令。
				signal?.throwIfAborted()
				const msg: AgentMessage = {
					role: 'user',
					content: [{ type: 'text', text: fixPrompt }],
					timestamp: Date.now(),
				}
				runtime.registry.steer(writerSession.sessionId, msg)
			},
		})

		return { systemAddendum, userPrompt, finishTurn }
	}

	private buildOutlinePrompt(
		workId: string,
		volumeId: string,
		title: string,
	): string {
		return `请对作品「${title}」（${workId}，卷 ${volumeId}）执行卷大纲与资料整理。按初次导入流程读取本卷正文，先保存分卷大纲，再保存后续制作所需的核心设定。保存后调用进展汇报工具同步一次并结束本轮；汇报摘要写给创作者，只陈述已整理与未完成的内容，不写给其他角色或系统的指令，不提卡片、步骤或工具。`
	}
	private async runRoleTurn(input: {
		project: DomainProject
		runtime: RoleSessionRuntime
		workId: string
		volumeId: string
		session: SessionRecord
		prompt:
			| string
			| {
					text: string
					focus?: MessageFocus | null
					images?: ImageContent[]
					displaySummary?: string
			  }
		chapterId?: string
		focus?: MessageFocus | null
		systemAddendum?: string
		finishTurn?: FinishTurn
		inputHash?: string
		isPainterVariant?: boolean
		promptVars?: Record<string, string | undefined>
		signal?: AbortSignal
	}): Promise<RunRoleSessionResult> {
		const {
			project,
			runtime,
			workId,
			volumeId,
			session,
			isPainterVariant,
			signal,
		} = input

		return project.locks.withLock(`session:${session.sessionId}`, async () => {
			if (signal?.aborted) {
				throw new AgentRuntimeError({
					code: 'aborted',
					title: '会话已取消',
					message: '操作已中止。',
					suggestion: '如需继续，请重新发起执行。',
					actions: ['retry'],
					retryable: true,
				})
			}

			const workDoc = await project.readOptional(
				projectFiles.work(volumeId, workId),
			)
			const targetLanguage = workDoc?.language ?? 'zh-CN'

			const baseToolCtx = this.options.toolContextFactory
				? await this.options.toolContextFactory({
						project,
						workId,
						volumeId,
						role: session.role,
						sessionId: session.sessionId,
					})
				: { project, workId, volumeId }

			const mergedControlHooks: WorkflowControlHooks = {
				...baseToolCtx.controlHooks,
				onPause: async (targetWorkId, reason) => {
					await baseToolCtx.controlHooks?.onPause?.(targetWorkId, reason)
					signal?.throwIfAborted()
					// hardStopWork awaits the in-flight scheduler dispatch — which is
					// this tool's own turn — so awaiting it here deadlocks (the
					// dispatch cannot settle until this hook returns). The abort
					// lands synchronously inside hardStopWork/queue.hardStop, so
					// detach: paused bookkeeping settles once this turn unwinds.
					void this.hardStopWork(targetWorkId, reason).catch(() => {
						// The abort itself already landed; a late failure only skips
						// paused bookkeeping, which startup recovery repairs.
					})
				},
				onResume: async (targetWorkId, reason) => {
					await baseToolCtx.controlHooks?.onResume?.(targetWorkId, reason)
					signal?.throwIfAborted()
					await this.resumeWork(targetWorkId)
				},
				onPriorityChange: async (targetWorkId, priority, reason) => {
					await baseToolCtx.controlHooks?.onPriorityChange?.(
						targetWorkId,
						priority,
						reason,
					)
					signal?.throwIfAborted()
					this.queue.setPriority(targetWorkId, priority)
				},
			}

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
					controlHooks: mergedControlHooks,
				},
				promptVars: {
					targetLanguage,
					...input.promptVars,
				},
				focus: input.focus,
				isPainterVariant,
			})

			const systemPrompt = input.systemAddendum
				? `${assembled.systemPrompt}\n\n${input.systemAddendum}`
				: assembled.systemPrompt

			const model = await this.options.resolveModel(session.role, {
				workId,
				sessionId: session.sessionId,
				isPainterVariant,
			})
			const apiKey = this.options.resolveApiKey
				? await this.options.resolveApiKey(session.role, {
						workId,
						sessionId: session.sessionId,
						model,
						isPainterVariant,
					})
				: undefined

			return runtime.runSession({
				sessionId: session.sessionId,
				model,
				systemPrompt,
				tools: assembled.tools,
				prompt: input.prompt,
				apiKey,
				streamFn: this.options.streamFn,
				fetch: this.options.fetch,
				stallGuard: this.options.stallGuard,
				chapterId: input.chapterId,
				finishTurn: input.finishTurn,
				inputHash: input.inputHash,
				signal,
			})
		})
	}

	private async computeStepHash(
		project: DomainProject,
		input: {
			stepId: string
			workId: string
			volumeId: string
			chapterId?: string
			role: CrewRole
			plan: EffectiveWorkflowPlan
			extra?: Record<string, unknown>
		},
	): Promise<string> {
		const { stepId, workId, volumeId, chapterId, role, plan } = input
		const workDoc = await project.readOptional(
			projectFiles.work(volumeId, workId),
		)
		const bible = await resolveInheritedBible(project, {
			level: 'work',
			volumeId,
			workId,
		})
		const rules = project.store
			.listRoleRules(workId, {
				role,
				chapterId,
				enabledOnly: true,
			})
			.map((r) => ({
				ruleId: r.ruleId,
				role: r.role,
				scopeChapterId: r.scopeChapterId,
				text: r.text,
			}))

		const stepSpec = plan.stepMap[stepId]
		const baseParts: Record<string, unknown> = {
			stepId,
			workId,
			volumeId,
			chapterId: chapterId ?? null,
			role,
			stepConfig: stepSpec
				? {
						enabled: stepSpec.enabled,
						gate: stepSpec.gate,
						maxRetries: stepSpec.maxRetries,
						maxReviewRounds: stepSpec.maxReviewRounds,
						batchingMode: stepSpec.batchingMode,
						options: stepSpec.options ?? null,
					}
				: null,
			workSettings: workDoc
				? {
						language: workDoc.language,
						settings: workDoc.settings,
					}
				: null,
			rules,
			bibleHash: hashUtf8(JSON.stringify(canonicalizeValue(bible))),
			...(input.extra ?? {}),
		}

		if (stepId === 'outline') {
			const chapters = project.store.listChapters(workId)
			const chapterSummaries = await Promise.all(
				chapters.map(async (ch) => {
					const textPath = projectFiles.chapterText(ch.chapterId)
					const textHash = (await project.exists(textPath))
						? hashUtf8((await project.readFile(textPath)).toString('utf8'))
						: null
					return {
						chapterId: ch.chapterId,
						seq: ch.seq,
						title: ch.title,
						textHash,
					}
				}),
			)
			baseParts.chapters = chapterSummaries
		} else if (chapterId) {
			const chapter = project.store.getChapter(workId, chapterId)
			const textPath = projectFiles.chapterText(chapterId)
			const sourceTextHash = (await project.exists(textPath))
				? hashUtf8((await project.readFile(textPath)).toString('utf8'))
				: null
			baseParts.sourceTextHash = sourceTextHash

			if (stepId === 'chapter_write') {
				const baseCtx = this.options.toolContextFactory
					? await this.options.toolContextFactory({
							project,
							workId,
							volumeId,
							role,
							sessionId: `${workId}:${chapterId}:hash`,
						})
					: undefined
				if (baseCtx?.writerConfigStore) {
					try {
						baseParts.writerConfig = await baseCtx.writerConfigStore.read()
					} catch {
						baseParts.writerConfig = null
					}
				}
				const chapterDoc = await project.readOptional(
					projectFiles.chapter({ workId, volumeId, chapterId }),
				)
				baseParts.chapterMeta = chapterDoc
					? {
							title: chapterDoc.title,
							paragraphIds: chapterDoc.paragraphIds,
						}
					: { title: chapter?.title ?? chapterId }
			} else if (stepId === 'chapter_review' || stepId === 'chapter_direct') {
				try {
					const scripts = await readChapterScripts(project, {
						workId,
						volumeId,
						chapterId,
					})
					const nonActionContent = scripts.scenes.map((s) => ({
						sceneId: s.sceneId,
						lines: s.parsed.flatMap((scene) =>
							scene.lines
								.filter((line) => line.type !== 'action')
								.map((line) =>
									line.type === 'text'
										? `${line.kind}:${line.speaker ?? ''}:${JSON.stringify(line.content)}`
										: line.type,
								),
						),
					}))
					baseParts.dialogueHash = hashUtf8(JSON.stringify(nonActionContent))
				} catch {
					baseParts.dialogueHash = null
				}
			}
		}

		return computeStepInputHash(baseParts)
	}

	/**
	 * 分卷大纲骨架是否已落盘且非空：资料员的大纲写入工具把产物保存为
	 * `bible/skeleton.json`，目录确认卡开卡前以此核对「卷大纲与资料整理」
	 * 步骤是否真的交付；读取失败沿用 {@link DomainProject.readOptional} 的
	 * 语义——文件缺失即未交付，损坏 JSON 则由 runWork 的异常路径汇报。
	 */
	private async hasPersistedOutline(
		project: DomainProject,
		volumeId: string,
	): Promise<boolean> {
		const skeleton = await project.readOptional(projectFiles.skeleton(volumeId))
		return Boolean(
			skeleton &&
				(skeleton.overview.trim().length > 0 || skeleton.chapters.length > 0),
		)
	}

	private checkGate(
		project: DomainProject,
		workId: string,
		plan: EffectiveWorkflowPlan,
		stepId: string,
		gateKey: string,
		chapter?: ChapterRecord,
	): WorkRunOutcome | undefined {
		if (!shouldPauseAfterStep(plan, stepId)) {
			return undefined
		}
		const cleared = listClearedGates(project, workId)
		if (cleared.has(gateKey)) {
			return undefined
		}
		return this.pauseAtGate(project, workId, stepId, gateKey, chapter)
	}

	private pauseAtGate(
		project: DomainProject,
		workId: string,
		stepId: string,
		gateKey: string,
		chapter?: ChapterRecord,
	): WorkRunOutcome {
		const producerSession = findOrCreateProducerSession(project, workId)
		const stepLabel = buildGateLabel(stepId, chapter)
		const work = project.store.getWork(workId)

		const title = `请确认：${stepLabel}`
		const summary = buildGateSummary({
			stepId,
			workTitle: work?.title ?? '当前作品',
			volumeLabel: volumeDisplayLabel(work?.volumeId ?? ''),
			stepLabel,
			...(chapter ? { chapter } : {}),
		})
		const fields: UiCardField[] = chapter
			? [
					{
						label: '对应章节',
						value: sanitizeCardText(`第 ${chapter.seq} 章「${chapter.title}」`),
					},
				]
			: []

		assertHonestProvenance(
			'pipeline',
			`${title}\n${summary}\n${fields.map((f) => f.value).join('\n')}`,
		)

		const existingPending = project.store
			.listProposals(workId, {
				sessionId: producerSession.sessionId,
				status: 'pending',
			})
			.find(
				(proposal) =>
					proposal.actionKind === 'workflow.gate_approve' &&
					proposal.targetId === gateKey,
			)
		const proposalId = existingPending?.proposalId ?? randomUUID()

		const card: UiCard = {
			cardId: proposalId,
			kind: 'proposal',
			status: 'pending_confirm',
			title: sanitizeCardText(title),
			summary: sanitizeCardText(summary),
			fields,
			badges: [PROVENANCE_BADGES.pipeline, '等待确认'],
			actions: [
				{
					id: 'approve_gate',
					label: '确认并继续',
					kind: 'primary',
					actionType: 'approve_proposal',
					payload: { workId, stepId, gateKey, proposalId },
				},
			],
		}

		if (!existingPending) {
			const cardEntry = persistUiCard(
				project,
				producerSession.sessionId,
				card,
				{
					actor: 'system',
					focus: chapter ? { kind: 'chapter', id: chapter.chapterId } : null,
				},
			)
			project.store.createProposal({
				proposalId,
				workId,
				sessionId: producerSession.sessionId,
				entryId: cardEntry.entryId,
				actionKind: 'workflow.gate_approve',
				tier: 'confirm',
				status: 'pending',
				targetKind: 'workflow',
				targetId: gateKey,
				targetRevision: 1,
				summary: {
					title,
					summary,
					fields,
					workId,
					stepId,
					gateKey,
					stepLabel,
					...(chapter ? { chapterId: chapter.chapterId } : {}),
					payload: {
						workId,
						stepId,
						gateKey,
						stepLabel,
						...(chapter ? { chapterId: chapter.chapterId } : {}),
					},
				},
			})
		}
		project.store.updateSessionStatus(
			producerSession.sessionId,
			'waiting_confirm',
		)
		project.store.updateWorkStatus(workId, 'waiting_confirm')
		this.emit({
			type: 'gate_paused',
			workId,
			stepId,
			gateKey,
			...(chapter ? { chapterId: chapter.chapterId } : {}),
			card,
		})

		return {
			status: 'waiting_confirm',
			detail: `已在「${stepLabel}」等待你的确认，确认后继续制作。`,
		}
	}

	private emitStepResult(
		workId: string,
		stepId: string,
		role: CrewRole,
		sessionId: string,
		chapterId: string | undefined,
		reused: boolean,
	): void {
		if (reused) {
			this.emit({
				type: 'step_reused',
				workId,
				stepId,
				role,
				sessionId,
				...(chapterId ? { chapterId } : {}),
			})
		}
		this.emit({
			type: 'step_completed',
			workId,
			stepId,
			role,
			sessionId,
			...(chapterId ? { chapterId } : {}),
			reused,
		})
	}

	private emit(event: SchedulerEvent): void {
		try {
			this.options.onEvent?.(event)
		} catch {
			// Ignore event listener errors to preserve scheduler stability.
		}
	}
}
