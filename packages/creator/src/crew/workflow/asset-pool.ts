import { randomUUID } from 'node:crypto'
import {
	type ConcurrencyPool,
	createConcurrencyPool,
	persistUiCard,
	sanitizeCardText,
	type UiCard,
	type UiCardField,
} from '../../agent-runtime'
import {
	type AssetCardLabelNames,
	anchorDisplayLabel,
	assetCardLabelNamesFromBible,
	assetDisplayLabel,
	assetVersionDisplayLabel,
	isBaseCostumeSprite,
	registerPainterCandidate,
} from '../../domain/assets'
import { resolveInheritedBible } from '../../domain/bible'
import type {
	AnchorKind,
	AssetDepicts,
	AssetKind,
	DomainProject,
	SessionRecord,
} from '../../domain/project'
import { withAssetWriteLock } from '../../domain/script'
import { findOrCreateProducerSession, generatePlaceholderWebp } from '../tools'

export const DEFAULT_ASSET_POOL_CONCURRENCY = 8

export type AssetPoolTaskKind =
	| AssetKind
	| 'main_visual'
	| 'main-visual'
	| 'style_ref'
	| 'character_base'
	| 'character_expression'
	| 'location_base'
	| 'location_variant'

export type AssetPoolTaskStatus =
	| 'approved'
	| 'placeholder'
	| 'aborted'
	| 'unsupported'
	| 'needs_attention'

export interface AssetPoolTask {
	assetId: string
	kind: AssetPoolTaskKind
	baseAssetId?: string
	characterId?: string
	locationId?: string
	chapterId?: string
	priority?: number
	maxRetries?: number
	skipInspection?: boolean
	promptSummary?: string
	depicts?: AssetDepicts
	metadata?: Record<string, unknown>
}

export interface AssetPoolSessionAnchor {
	anchorKind: AnchorKind
	anchorId: string
}

export interface AssetPoolSessions {
	anchor: AssetPoolSessionAnchor
	painterSession: SessionRecord
	supervisorSession: SessionRecord
}

export interface AssetPoolPaintInput {
	task: AssetPoolTask
	attempt: number
	maxAttempts: number
	retryFeedback?: string
	painterSession: SessionRecord
	signal?: AbortSignal
}

export type AssetPoolPaintOutcome =
	| {
			ok: true
			versionId?: string
			filePath: string
			promptSummary?: string
	  }
	| {
			ok: false
			unsupported?: boolean
			contentPolicyRevisionRequired?: boolean
			errorMessage?: string
	  }

export interface AssetPoolInspectInput {
	task: AssetPoolTask
	versionId: string
	filePath: string
	attempt: number
	maxAttempts: number
	painterSession: SessionRecord
	supervisorSession: SessionRecord
	signal?: AbortSignal
}

export type AssetPoolInspectVerdict =
	| {
			approved: true
			feedback?: string
	  }
	| {
			approved: false
			feedback: string
			contentPolicyRevisionRequired?: boolean
	  }

export interface AssetPoolTaskResult {
	assetId: string
	kind: AssetPoolTaskKind
	status: AssetPoolTaskStatus
	needsAttention: boolean
	attempts: number
	versionId?: string
	filePath?: string
	lastFeedback?: string
	baseAssetId?: string
	contentPolicyRevisionRequired?: boolean
	painterSessionId?: string
	supervisorSessionId?: string
	proposalId?: string
}

export interface AssetPoolRunOptions {
	project: DomainProject
	workId: string
	volumeId?: string
	concurrency?: number
	maxRetries?: number
	signal?: AbortSignal
	paintAsset: (input: AssetPoolPaintInput) => Promise<AssetPoolPaintOutcome>
	inspectAsset?: (
		input: AssetPoolInspectInput,
	) => Promise<AssetPoolInspectVerdict>
	onTaskStart?: (task: AssetPoolTask) => void | Promise<void>
	onTaskComplete?: (result: AssetPoolTaskResult) => void | Promise<void>
}

export interface AssetPoolBatchResult {
	results: Map<string, AssetPoolTaskResult>
	orderedResults: AssetPoolTaskResult[]
	approvedAssetIds: string[]
	placeholderAssetIds: string[]
	abortedAssetIds: string[]
	unsupportedAssetIds: string[]
	needsAttention: boolean
	peakConcurrency: number
	startedOrder: string[]
	completedOrder: string[]
}

const RAW_ERROR_CODE_RE =
	/\b(?:ENOENT|EACCES|EPERM|EISDIR|EEXIST|ECONN\w+|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EPIPE|EHOSTUNREACH|ENETUNREACH|UND_ERR_\w+|E_[A-Z0-9_]+|W_[A-Z0-9_]+|SQLITE_\w+|TypeError|ReferenceError|SyntaxError|RangeError)\b/

const CJK_CHAR_RE = /[぀-ヿ㐀-䶿一-鿿豈-﫿]/u

const DEFAULT_MAX_RETRIES = 2

function firstAssetSegment(assetId: string): string {
	const first = assetId.split('/').filter(Boolean)[0]
	return first ?? assetId
}

function toDbAssetKind(kind: AssetPoolTaskKind): AssetKind {
	switch (kind) {
		case 'main_visual':
		case 'main-visual':
		case 'style_ref':
		case 'style':
			return 'style'
		case 'character_base':
		case 'character':
			return 'character'
		case 'character_expression':
		case 'expression':
			return 'expression'
		case 'location_base':
		case 'location':
			return 'location'
		case 'location_variant':
		case 'variant':
			return 'variant'
		case 'cg':
			return 'cg'
		case 'illustration':
			return 'illustration'
	}
}

function toPlaceholderKind(
	kind: AssetPoolTaskKind,
): 'character' | 'location' | 'cg' {
	const dbKind = toDbAssetKind(kind)
	if (dbKind === 'character' || dbKind === 'expression') {
		return 'character'
	}
	if (dbKind === 'location' || dbKind === 'variant') {
		return 'location'
	}
	return 'cg'
}

function defaultAssetFilePath(
	volumeId: string,
	workId: string,
	assetId: string,
): string {
	return `volumes/${volumeId}/works/${workId}/assets/${assetId}.webp`
}

function sanitizeChineseFeedback(raw: unknown, fallback: string): string {
	if (typeof raw !== 'string') {
		return fallback
	}
	const trimmed = raw.trim()
	if (
		!trimmed ||
		RAW_ERROR_CODE_RE.test(trimmed) ||
		!CJK_CHAR_RE.test(trimmed)
	) {
		return fallback
	}
	const sanitized = sanitizeCardText(trimmed)
	if (!sanitized || sanitized === '操作已完成，详情已整理。') {
		return fallback
	}
	return sanitized
}

function buildPainterSessionTitle(
	anchor: AssetPoolSessionAnchor,
	anchorLabel: string,
): string {
	switch (anchor.anchorKind) {
		case 'style':
			return '主视觉与画风定调（原画）'
		case 'character':
			return `角色立绘：${anchorLabel}`
		case 'location':
			return `场景背景：${anchorLabel}`
		case 'chapter':
			return `章节插画 CG：${anchorLabel}`
		default:
			return `美术绘制：${anchorLabel}`
	}
}

function buildSupervisorSessionTitle(
	anchor: AssetPoolSessionAnchor,
	anchorLabel: string,
): string {
	switch (anchor.anchorKind) {
		case 'style':
			return '主视觉与画风定调（视觉验收）'
		case 'character':
			return `角色立绘验收：${anchorLabel}`
		case 'location':
			return `场景背景验收：${anchorLabel}`
		case 'chapter':
			return `章节插画验收：${anchorLabel}`
		default:
			return `美术验收：${anchorLabel}`
	}
}

export function resolveAssetSessionAnchor(
	task: Pick<
		AssetPoolTask,
		'assetId' | 'kind' | 'characterId' | 'locationId' | 'chapterId'
	> & { workId?: string },
	workId?: string,
): AssetPoolSessionAnchor {
	switch (task.kind) {
		case 'main_visual':
		case 'main-visual':
		case 'style_ref':
		case 'style':
			return {
				anchorKind: 'style',
				anchorId: workId ?? task.workId ?? task.assetId,
			}
		case 'character_base':
		case 'character_expression':
		case 'character':
		case 'expression':
			return {
				anchorKind: 'character',
				anchorId: task.characterId ?? firstAssetSegment(task.assetId),
			}
		case 'location_base':
		case 'location_variant':
		case 'location':
		case 'variant':
			return {
				anchorKind: 'location',
				anchorId: task.locationId ?? firstAssetSegment(task.assetId),
			}
		case 'cg':
		case 'illustration':
			return {
				anchorKind: 'chapter',
				anchorId: task.chapterId ?? task.assetId,
			}
	}
}

export async function findOrCreateAssetSessions(
	project: DomainProject,
	workId: string,
	task: Pick<
		AssetPoolTask,
		'assetId' | 'kind' | 'characterId' | 'locationId' | 'chapterId'
	>,
	signal?: AbortSignal,
): Promise<AssetPoolSessions> {
	signal?.throwIfAborted()
	const anchor = resolveAssetSessionAnchor(task, workId)
	const anchorLabel = await anchorDisplayLabel(
		project,
		workId,
		anchor.anchorKind,
		anchor.anchorId,
	)
	signal?.throwIfAborted()
	let painterSession = project.store.findSessionByAnchor(
		workId,
		'painter',
		anchor.anchorKind,
		anchor.anchorId,
	)
	if (!painterSession) {
		painterSession = project.store.createSession({
			workId,
			role: 'painter',
			anchorKind: anchor.anchorKind,
			anchorId: anchor.anchorId,
			title: buildPainterSessionTitle(anchor, anchorLabel),
			status: 'idle',
			origin: 'pipeline',
		})
	}

	const supervisorCandidates = project.store.listSessions(workId, {
		role: 'art_supervisor',
		anchorKind: anchor.anchorKind,
		anchorId: anchor.anchorId,
	})
	let supervisorSession =
		supervisorCandidates.find(
			(session) => session.linkedSessionId === painterSession.sessionId,
		) ??
		supervisorCandidates.find((session) => session.linkedSessionId === null)

	if (!supervisorSession) {
		supervisorSession = project.store.createSession({
			workId,
			role: 'art_supervisor',
			anchorKind: anchor.anchorKind,
			anchorId: anchor.anchorId,
			linkedSessionId: painterSession.sessionId,
			title: buildSupervisorSessionTitle(anchor, anchorLabel),
			status: 'idle',
			origin: 'pipeline',
		})
	}

	return {
		anchor,
		painterSession,
		supervisorSession,
	}
}

function detectCyclicAssets(tasks: readonly AssetPoolTask[]): Set<string> {
	const baseById = new Map<string, string | undefined>()
	for (const task of tasks) {
		baseById.set(task.assetId, task.baseAssetId)
	}

	const cyclic = new Set<string>()
	const state = new Map<string, 'visiting' | 'done'>()

	const visit = (assetId: string, stack: string[]): boolean => {
		if (cyclic.has(assetId)) return true
		const currentState = state.get(assetId)
		if (currentState === 'done') return false
		if (currentState === 'visiting') {
			const cycleStart = stack.indexOf(assetId)
			for (let i = Math.max(0, cycleStart); i < stack.length; i++) {
				cyclic.add(stack[i])
			}
			cyclic.add(assetId)
			return true
		}

		state.set(assetId, 'visiting')
		stack.push(assetId)
		const baseId = baseById.get(assetId)
		let hitsCycle = false
		if (baseId && baseById.has(baseId)) {
			if (visit(baseId, stack)) {
				hitsCycle = true
				cyclic.add(assetId)
			}
		}
		stack.pop()
		state.set(assetId, 'done')
		return hitsCycle
	}

	for (const task of tasks) {
		visit(task.assetId, [])
	}

	return cyclic
}

function writePainterCard(
	project: DomainProject,
	painterSessionId: string,
	card: UiCard,
	assetId: string,
	assetLabel: string,
): void {
	persistUiCard(project, painterSessionId, card, {
		actor: 'painter',
		focus: { kind: 'asset', id: assetId, label: assetLabel },
	})
}

function writeSupervisorCard(
	project: DomainProject,
	supervisorSessionId: string,
	card: UiCard,
	assetId: string,
	assetLabel: string,
): void {
	persistUiCard(project, supervisorSessionId, card, {
		actor: 'art_supervisor',
		focus: { kind: 'asset', id: assetId, label: assetLabel },
	})
}

async function fallbackToPlaceholder(input: {
	project: DomainProject
	workId: string
	volumeId: string
	task: AssetPoolTask
	painterSession: SessionRecord
	assetLabel: string
	attempts: number
	reason: string
	maxAttempts?: number
	signal?: AbortSignal
}): Promise<AssetPoolTaskResult> {
	const {
		project,
		workId,
		volumeId,
		task,
		painterSession,
		assetLabel,
		attempts,
		reason,
		maxAttempts,
	} = input
	const dbKind = toDbAssetKind(task.kind)
	const safeReason = sanitizeChineseFeedback(
		reason,
		'美术资产生成未达到验收标准，已暂落占位图。',
	)
	input.signal?.throwIfAborted()
	const placeholderBytes = await generatePlaceholderWebp(
		toPlaceholderKind(task.kind),
	)

	const registered = await registerPainterCandidate(project, {
		workId,
		volumeId,
		assetId: task.assetId,
		kind: dbKind,
		imageData: placeholderBytes,
		baseAssetId: task.baseAssetId,
		sessionId: painterSession.sessionId,
		promptSummary: '重试耗尽自动生成占位图',
		inspectionSummary: safeReason,
		adopt: true,
		depicts: task.depicts,
		actor: 'painter',
		signal: input.signal,
	})
	input.signal?.throwIfAborted()

	await withAssetWriteLock(project, workId, task.assetId, () => {
		const latest = project.store.getAsset(workId, task.assetId)
		if (latest) {
			input.signal?.throwIfAborted()
			project.store.upsertAsset({
				workId,
				assetId: latest.assetId,
				kind: latest.kind,
				scopeLevel: latest.scopeLevel,
				scopeId: latest.scopeId,
				baseAssetId: latest.baseAssetId ?? undefined,
				filePath: latest.filePath,
				status: 'placeholder',
				activeVersionId: latest.activeVersionId ?? undefined,
				revision: latest.revision,
				depicts: latest.depicts ?? undefined,
				metadata: {
					...latest.metadata,
					...(task.metadata ?? {}),
					needsAttention: true,
					lastFailureReason: safeReason,
				},
			})
		}
	})
	input.signal?.throwIfAborted()

	const fields: UiCardField[] = [
		{ label: '资产', value: assetLabel },
		{ label: '当前状态', value: '需要处理（占位图）' },
		{ label: '失败原因', value: safeReason },
		...(maxAttempts !== undefined
			? [{ label: '尝试次数', value: `${attempts}/${maxAttempts}` }]
			: []),
	]

	writePainterCard(
		project,
		painterSession.sessionId,
		{
			kind: 'asset_preview',
			status: 'warning',
			title: '重试已达上限，已暂落占位图（需要处理）',
			summary: `资产「${assetLabel}」暂未能通过制作，已暂落占位图并标记为需要处理：${safeReason}`,
			assetIds: [task.assetId],
			fields,
		},
		task.assetId,
		assetLabel,
	)

	const producerSession = findOrCreateProducerSession(project, workId)
	project.store.emitSyncEntry({
		workId,
		sessionId: producerSession.sessionId,
		actor: 'painter',
		focus: { kind: 'asset', id: task.assetId, label: assetLabel },
		summary: {
			kind: 'asset_placeholder_fallback',
			assetId: task.assetId,
			attempts,
			reason: safeReason,
		},
	})

	return {
		assetId: task.assetId,
		kind: task.kind,
		status: 'placeholder',
		needsAttention: true,
		attempts,
		versionId: registered.version.versionId,
		filePath: registered.asset.filePath,
		lastFeedback: safeReason,
		baseAssetId: task.baseAssetId,
		painterSessionId: painterSession.sessionId,
	}
}

function createContentPolicyProposal(input: {
	project: DomainProject
	workId: string
	task: AssetPoolTask
	assetLabel: string
	reason: string
	versionId?: string
}): string {
	const { project, workId, task, assetLabel, reason, versionId } = input
	const safeReason = sanitizeChineseFeedback(
		reason,
		'画面内容触发模型合规策略，需要创作者确认调整方案。',
	)
	const producerSession = findOrCreateProducerSession(project, workId)
	const proposalId = randomUUID()
	const title = `确认降敏调整「${assetLabel}」`
	const fields: UiCardField[] = [
		{ label: '目标资产', value: assetLabel },
		{ label: '触发原因', value: safeReason },
	]
	const card: UiCard = {
		cardId: proposalId,
		kind: 'proposal',
		status: 'pending_confirm',
		title,
		summary: safeReason,
		fields,
		assetIds: [task.assetId],
		actions: [
			{
				id: 'desensitize_confirm',
				label: '确认降敏调整',
				kind: 'danger',
				actionType: 'desensitize_confirm',
				payload: { proposalId, assetId: task.assetId },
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

	const entry = persistUiCard(project, producerSession.sessionId, card, {
		actor: 'art_supervisor',
		focus: { kind: 'asset', id: task.assetId, label: assetLabel },
	})
	const existingAsset = project.store.getAsset(workId, task.assetId)
	project.store.createProposal({
		proposalId,
		workId,
		sessionId: producerSession.sessionId,
		entryId: entry.entryId,
		actionKind: 'art.desensitize',
		tier: 'confirm',
		status: 'pending',
		targetKind: 'asset',
		targetId: task.assetId,
		targetRevision: existingAsset?.revision ?? 0,
		summary: {
			title,
			summary: safeReason,
			fields,
			payload: {
				assetId: task.assetId,
				...(versionId ? { versionId } : {}),
			},
		},
	})
	project.store.updateSessionStatus(
		producerSession.sessionId,
		'waiting_confirm',
	)
	project.store.emitSyncEntry({
		workId,
		sessionId: producerSession.sessionId,
		actor: 'art_supervisor',
		focus: { kind: 'asset', id: task.assetId, label: assetLabel },
		summary: {
			kind: 'art_desensitize_proposal',
			proposalId,
			assetId: task.assetId,
			reason: safeReason,
		},
	})

	return proposalId
}

export class ConcurrentAssetPool {
	private readonly defaultConcurrency: number
	private readonly sharedPool: ConcurrencyPool

	constructor(
		concurrencyOrOptions:
			| number
			| { concurrency?: number } = DEFAULT_ASSET_POOL_CONCURRENCY,
	) {
		const requested =
			typeof concurrencyOrOptions === 'number'
				? concurrencyOrOptions
				: (concurrencyOrOptions.concurrency ?? DEFAULT_ASSET_POOL_CONCURRENCY)
		this.defaultConcurrency = requested
		this.sharedPool = createConcurrencyPool(requested)
	}

	async runBatch(
		tasks: readonly AssetPoolTask[],
		options: AssetPoolRunOptions,
	): Promise<AssetPoolBatchResult> {
		if (tasks.length === 0) {
			return {
				results: new Map(),
				orderedResults: [],
				approvedAssetIds: [],
				placeholderAssetIds: [],
				abortedAssetIds: [],
				unsupportedAssetIds: [],
				needsAttention: false,
				peakConcurrency: 0,
				startedOrder: [],
				completedOrder: [],
			}
		}

		const { project, workId, signal } = options
		const workRecord = project.store.getWork(workId)
		const volumeId = options.volumeId ?? workRecord?.volumeId ?? 'vol-1'

		const assetNames: AssetCardLabelNames = assetCardLabelNamesFromBible(
			await resolveInheritedBible(project, {
				level: 'work',
				volumeId,
				workId,
			}),
		)
		const labelAsset = (assetId: string): string =>
			assetDisplayLabel(assetId, assetNames)
		const executionPool =
			options.concurrency !== undefined &&
			options.concurrency !== this.defaultConcurrency
				? createConcurrencyPool(options.concurrency)
				: this.sharedPool

		const cyclicAssets = detectCyclicAssets(tasks)
		const deferredByAssetId = new Map<
			string,
			PromiseWithResolvers<AssetPoolTaskResult>
		>()
		const taskByAssetId = new Map<string, AssetPoolTask>()
		const sessionCache = new Map<string, Promise<AssetPoolSessions>>()

		for (const task of tasks) {
			taskByAssetId.set(task.assetId, task)
			if (!deferredByAssetId.has(task.assetId)) {
				deferredByAssetId.set(
					task.assetId,
					Promise.withResolvers<AssetPoolTaskResult>(),
				)
			}
		}

		const getSessions = (task: AssetPoolTask): Promise<AssetPoolSessions> => {
			const anchor = resolveAssetSessionAnchor(task, workId)
			const key = `${anchor.anchorKind}:${anchor.anchorId}`
			let cached = sessionCache.get(key)
			if (!cached) {
				cached = findOrCreateAssetSessions(project, workId, task, signal)
				sessionCache.set(key, cached)
			}
			return cached
		}

		let inFlight = 0
		let peakConcurrency = 0
		const startedOrder: string[] = []
		const completedOrder: string[] = []
		const results = new Map<string, AssetPoolTaskResult>()

		const settleResult = async (
			task: AssetPoolTask,
			result: AssetPoolTaskResult,
		): Promise<AssetPoolTaskResult> => {
			results.set(task.assetId, result)
			completedOrder.push(task.assetId)
			deferredByAssetId.get(task.assetId)?.resolve(result)
			await options.onTaskComplete?.(result)
			return result
		}

		const runSingleTaskInner = async (
			task: AssetPoolTask,
		): Promise<AssetPoolTaskResult> => {
			const assetLabel = labelAsset(task.assetId)
			const settle = (result: AssetPoolTaskResult) => settleResult(task, result)

			if (signal?.aborted) {
				return settle({
					assetId: task.assetId,
					kind: task.kind,
					status: 'aborted',
					needsAttention: false,
					attempts: 0,
					baseAssetId: task.baseAssetId,
				})
			}

			if (cyclicAssets.has(task.assetId)) {
				const { painterSession } = await getSessions(task)
				const fallbackResult = await fallbackToPlaceholder({
					project,
					workId,
					volumeId,
					task,
					painterSession,
					assetLabel,
					attempts: 0,
					signal,
					reason: `资产「${assetLabel}」存在循环基准依赖，无法自动绘制。`,
				})
				return settle(fallbackResult)
			}

			// Base-before-variant ordering BEFORE claiming a pool slot so variants never deadlock the pool.
			if (task.baseAssetId) {
				const baseDeferred = deferredByAssetId.get(task.baseAssetId)
				if (baseDeferred && taskByAssetId.has(task.baseAssetId)) {
					const baseResult = await baseDeferred.promise
					if (signal?.aborted || baseResult.status === 'aborted') {
						return settle({
							assetId: task.assetId,
							kind: task.kind,
							status: 'aborted',
							needsAttention: false,
							attempts: 0,
							baseAssetId: task.baseAssetId,
						})
					}
					if (baseResult.status === 'unsupported') {
						return settle({
							assetId: task.assetId,
							kind: task.kind,
							status: 'unsupported',
							needsAttention: true,
							attempts: 0,
							lastFeedback: `基准资产「${labelAsset(task.baseAssetId)}」不受当前模型支持，已跳过衍生资产绘制。`,
							baseAssetId: task.baseAssetId,
						})
					}
					if (baseResult.status !== 'approved') {
						const { painterSession } = await getSessions(task)
						const fallbackResult = await fallbackToPlaceholder({
							project,
							workId,
							volumeId,
							task,
							painterSession,
							assetLabel,
							attempts: 0,
							reason: `基准资产「${labelAsset(task.baseAssetId)}」未能通过验收，衍生资产已暂落占位图。`,
							signal,
						})
						return settle(fallbackResult)
					}
				} else {
					const existingBase = project.store.getAsset(workId, task.baseAssetId)
					if (existingBase?.status !== 'drawn') {
						const { painterSession } = await getSessions(task)
						const fallbackResult = await fallbackToPlaceholder({
							project,
							workId,
							volumeId,
							task,
							painterSession,
							assetLabel,
							attempts: 0,
							reason: `基准资产「${labelAsset(task.baseAssetId)}」尚未完成绘制并定稿，衍生资产无法继续生成。`,
							signal,
						})
						return settle(fallbackResult)
					}
				}
			}

			if (signal?.aborted) {
				return settle({
					assetId: task.assetId,
					kind: task.kind,
					status: 'aborted',
					needsAttention: false,
					attempts: 0,
					baseAssetId: task.baseAssetId,
				})
			}

			const { painterSession, supervisorSession } = await getSessions(task)

			let taskOutcome: AssetPoolTaskResult
			try {
				taskOutcome = await executionPool.run(
					async () => {
						if (signal?.aborted) {
							return {
								assetId: task.assetId,
								kind: task.kind,
								status: 'aborted' as const,
								needsAttention: false,
								attempts: 0,
								baseAssetId: task.baseAssetId,
								painterSessionId: painterSession.sessionId,
								supervisorSessionId: supervisorSession.sessionId,
							}
						}

						inFlight += 1
						if (inFlight > peakConcurrency) {
							peakConcurrency = inFlight
						}
						startedOrder.push(task.assetId)

						try {
							await options.onTaskStart?.(task)

							const maxRetries =
								task.maxRetries ?? options.maxRetries ?? DEFAULT_MAX_RETRIES
							const maxAttempts = Math.max(1, 1 + maxRetries)
							const dbKind = toDbAssetKind(task.kind)
							const isBaseSprite = isBaseCostumeSprite(task.assetId, dbKind)

							let retryFeedback: string | undefined
							let lastFailureReason = '出图或视觉验收未通过，请检查并重新生成。'

							for (let attempt = 1; attempt <= maxAttempts; attempt++) {
								if (signal?.aborted) {
									return {
										assetId: task.assetId,
										kind: task.kind,
										status: 'aborted' as const,
										needsAttention: false,
										attempts: attempt - 1,
										baseAssetId: task.baseAssetId,
										painterSessionId: painterSession.sessionId,
										supervisorSessionId: supervisorSession.sessionId,
									}
								}

								writePainterCard(
									project,
									painterSession.sessionId,
									{
										kind: 'asset_preview',
										status: 'running',
										title: isBaseSprite
											? '正在绘制基准造型立绘'
											: '正在绘制美术资产',
										summary: `正在绘制「${assetLabel}」（第 ${attempt}/${maxAttempts} 次尝试）…`,
										assetIds: [task.assetId],
										fields: [
											{
												label: '资产',
												value: assetLabel,
											},
											{
												label: '尝试次数',
												value: `${attempt}/${maxAttempts}`,
											},
										],
									},
									task.assetId,
									assetLabel,
								)

								let paintOutcome: AssetPoolPaintOutcome
								try {
									paintOutcome = await options.paintAsset({
										task,
										attempt,
										maxAttempts,
										retryFeedback,
										painterSession,
										signal,
									})
								} catch (error) {
									if (signal?.aborted) {
										return {
											assetId: task.assetId,
											kind: task.kind,
											status: 'aborted' as const,
											needsAttention: false,
											attempts: attempt,
											baseAssetId: task.baseAssetId,
											painterSessionId: painterSession.sessionId,
											supervisorSessionId: supervisorSession.sessionId,
										}
									}
									paintOutcome = {
										ok: false,
										errorMessage: sanitizeChineseFeedback(
											error instanceof Error ? error.message : String(error),
											'生图调用发生异常，正在准备重试。',
										),
									}
								}

								// Late non-cancellable image response MUST be discarded immediately on abort.
								if (signal?.aborted) {
									return {
										assetId: task.assetId,
										kind: task.kind,
										status: 'aborted' as const,
										needsAttention: false,
										attempts: attempt,
										baseAssetId: task.baseAssetId,
										painterSessionId: painterSession.sessionId,
										supervisorSessionId: supervisorSession.sessionId,
									}
								}

								if (!paintOutcome.ok) {
									const errText = sanitizeChineseFeedback(
										paintOutcome.errorMessage,
										'资产绘制或技术校验未通过。',
									)
									lastFailureReason = errText

									if (paintOutcome.unsupported) {
										writePainterCard(
											project,
											painterSession.sessionId,
											{
												kind: 'asset_preview',
												status: 'error',
												title: '当前模型不支持该出图能力',
												summary: `资产「${assetLabel}」未能绘制：${errText}`,
												assetIds: [task.assetId],
												fields: [
													{
														label: '资产',
														value: assetLabel,
													},
													{ label: '失败说明', value: errText },
												],
											},
											task.assetId,
											assetLabel,
										)
										return {
											assetId: task.assetId,
											kind: task.kind,
											status: 'unsupported' as const,
											needsAttention: true,
											attempts: attempt,
											lastFeedback: errText,
											baseAssetId: task.baseAssetId,
											painterSessionId: painterSession.sessionId,
											supervisorSessionId: supervisorSession.sessionId,
										}
									}

									if (paintOutcome.contentPolicyRevisionRequired) {
										const proposalId = createContentPolicyProposal({
											project,
											workId,
											task,
											assetLabel,
											reason: errText,
										})
										await withAssetWriteLock(
											project,
											workId,
											task.assetId,
											() => {
												signal?.throwIfAborted()
												const existing = project.store.getAsset(
													workId,
													task.assetId,
												)
												if (existing) {
													project.store.updateAssetStatus(
														workId,
														task.assetId,
														'needs_attention',
													)
												}
											},
										)
										signal?.throwIfAborted()
										writePainterCard(
											project,
											painterSession.sessionId,
											{
												kind: 'asset_preview',
												status: 'warning',
												title: '需要降敏确认',
												summary: `资产「${assetLabel}」触发内容合规拦截，已提交创作者确认提案。`,
												assetIds: [task.assetId],
											},
											task.assetId,
											assetLabel,
										)
										return {
											assetId: task.assetId,
											kind: task.kind,
											status: 'needs_attention' as const,
											needsAttention: true,
											attempts: attempt,
											lastFeedback: errText,
											contentPolicyRevisionRequired: true,
											baseAssetId: task.baseAssetId,
											painterSessionId: painterSession.sessionId,
											supervisorSessionId: supervisorSession.sessionId,
											proposalId,
										}
									}

									writePainterCard(
										project,
										painterSession.sessionId,
										{
											kind: 'asset_preview',
											status: attempt < maxAttempts ? 'warning' : 'error',
											title: '资产绘制未通过',
											summary: `资产「${assetLabel}」第 ${attempt} 次绘制未通过：${errText}`,
											assetIds: [task.assetId],
											fields: [
												{
													label: '资产',
													value: assetLabel,
												},
												{ label: '问题说明', value: errText },
											],
										},
										task.assetId,
										assetLabel,
									)
									retryFeedback = errText
									continue
								}

								const versionId = paintOutcome.versionId ?? randomUUID()
								const promptSummary = sanitizeChineseFeedback(
									paintOutcome.promptSummary ?? task.promptSummary,
									'美术资产候选图绘制',
								)

								writePainterCard(
									project,
									painterSession.sessionId,
									{
										kind: 'asset_preview',
										status: 'success',
										title: '候选图绘制完成',
										summary: `资产「${assetLabel}」第 ${attempt} 次绘制完成，准备提交视觉验收。`,
										assetIds: [task.assetId],
										fields: [
											{
												label: '资产',
												value: assetLabel,
											},
											{
												label: '候选版本',
												value: assetVersionDisplayLabel(
													project,
													workId,
													task.assetId,
													versionId,
												),
											},
										],
									},
									task.assetId,
									assetLabel,
								)

								let approved = true
								let inspectFeedback: string | undefined

								if (options.inspectAsset && !task.skipInspection) {
									if (signal?.aborted) {
										return {
											assetId: task.assetId,
											kind: task.kind,
											status: 'aborted' as const,
											needsAttention: false,
											attempts: attempt,
											baseAssetId: task.baseAssetId,
											painterSessionId: painterSession.sessionId,
											supervisorSessionId: supervisorSession.sessionId,
										}
									}

									let verdict: AssetPoolInspectVerdict
									try {
										verdict = await options.inspectAsset({
											task,
											versionId,
											filePath: paintOutcome.filePath,
											attempt,
											maxAttempts,
											painterSession,
											supervisorSession,
											signal,
										})
									} catch (error) {
										if (signal?.aborted) {
											return {
												assetId: task.assetId,
												kind: task.kind,
												status: 'aborted' as const,
												needsAttention: false,
												attempts: attempt,
												baseAssetId: task.baseAssetId,
												painterSessionId: painterSession.sessionId,
												supervisorSessionId: supervisorSession.sessionId,
											}
										}
										verdict = {
											approved: false,
											feedback: sanitizeChineseFeedback(
												error instanceof Error ? error.message : String(error),
												'视觉验收过程发生异常，请调整后重试。',
											),
										}
									}

									// Late inspection response MUST be discarded immediately on abort.
									if (signal?.aborted) {
										return {
											assetId: task.assetId,
											kind: task.kind,
											status: 'aborted' as const,
											needsAttention: false,
											attempts: attempt,
											baseAssetId: task.baseAssetId,
											painterSessionId: painterSession.sessionId,
											supervisorSessionId: supervisorSession.sessionId,
										}
									}

									approved = verdict.approved
									inspectFeedback = verdict.feedback

									if (!verdict.approved) {
										const safeFeedback = sanitizeChineseFeedback(
											verdict.feedback,
											'视觉验收未通过，请根据意见重绘。',
										)
										lastFailureReason = safeFeedback

										await withAssetWriteLock(
											project,
											workId,
											task.assetId,
											() => {
												signal?.throwIfAborted()
												const existingVersion =
													project.store.getAssetVersion(versionId)
												if (
													existingVersion &&
													existingVersion.status !== 'adopted'
												) {
													project.store.rejectAssetVersion(versionId)
												}
												const existingAsset = project.store.getAsset(
													workId,
													task.assetId,
												)
												if (existingAsset) {
													project.store.upsertAsset({
														workId,
														assetId: existingAsset.assetId,
														kind: existingAsset.kind,
														scopeLevel: existingAsset.scopeLevel,
														scopeId: existingAsset.scopeId,
														baseAssetId: existingAsset.baseAssetId ?? undefined,
														filePath: existingAsset.filePath,
														status: existingAsset.status,
														activeVersionId:
															existingAsset.activeVersionId ?? undefined,
														revision: existingAsset.revision,
														depicts: existingAsset.depicts ?? undefined,
														metadata: {
															...existingAsset.metadata,
															inspectionSummary: safeFeedback,
														},
													})
												}
											},
										)
										signal?.throwIfAborted()

										if (verdict.contentPolicyRevisionRequired) {
											const proposalId = createContentPolicyProposal({
												project,
												workId,
												task,
												assetLabel,
												reason: safeFeedback,
												versionId,
											})
											const policyCard: UiCard = {
												kind: 'review',
												status: 'rejected',
												title: '需要降敏确认',
												summary: `资产「${assetLabel}」触发内容合规审核，需创作者确认降敏调整方案：${safeFeedback}`,
												assetIds: [task.assetId],
											}
											writeSupervisorCard(
												project,
												supervisorSession.sessionId,
												policyCard,
												task.assetId,
												assetLabel,
											)
											writePainterCard(
												project,
												painterSession.sessionId,
												policyCard,
												task.assetId,
												assetLabel,
											)
											await withAssetWriteLock(
												project,
												workId,
												task.assetId,
												() => {
													signal?.throwIfAborted()
													const existing = project.store.getAsset(
														workId,
														task.assetId,
													)
													if (existing) {
														project.store.updateAssetStatus(
															workId,
															task.assetId,
															'needs_attention',
														)
													}
												},
											)
											return {
												assetId: task.assetId,
												kind: task.kind,
												status: 'needs_attention' as const,
												needsAttention: true,
												attempts: attempt,
												versionId,
												filePath: paintOutcome.filePath,
												lastFeedback: safeFeedback,
												contentPolicyRevisionRequired: true,
												baseAssetId: task.baseAssetId,
												painterSessionId: painterSession.sessionId,
												supervisorSessionId: supervisorSession.sessionId,
												proposalId,
											}
										}

										const rejectCard: UiCard = {
											kind: 'review',
											status: 'rejected',
											title: '美术验收驳回',
											summary: `资产「${assetLabel}」第 ${attempt} 次候选图未通过验收：${safeFeedback}`,
											assetIds: [task.assetId],
											fields: [
												{
													label: '资产',
													value: assetLabel,
												},
												{
													label: '候选版本',
													value: assetVersionDisplayLabel(
														project,
														workId,
														task.assetId,
														versionId,
													),
												},
												{ label: '验收意见', value: safeFeedback },
											],
										}
										writeSupervisorCard(
											project,
											supervisorSession.sessionId,
											rejectCard,
											task.assetId,
											assetLabel,
										)
										writePainterCard(
											project,
											painterSession.sessionId,
											rejectCard,
											task.assetId,
											assetLabel,
										)
										retryFeedback = safeFeedback
										continue
									}
								}

								if (approved) {
									const activePath = defaultAssetFilePath(
										volumeId,
										workId,
										task.assetId,
									)
									const safeInspectionSummary = sanitizeChineseFeedback(
										inspectFeedback,
										'美术视觉验收通过，已正式采用。',
									)

									const adoptedOutcome = await withAssetWriteLock(
										project,
										workId,
										task.assetId,
										async () => {
											if (signal?.aborted) {
												return null
											}
											const sourcePath = paintOutcome.filePath
											if (
												sourcePath !== activePath &&
												(await project.exists(sourcePath))
											) {
												const bytes = await project.readFile(sourcePath)
												signal?.throwIfAborted()
												await project.writeFile(activePath, bytes, signal)
											}

											signal?.throwIfAborted()
											const existingAsset = project.store.getAsset(
												workId,
												task.assetId,
											)
											if (!existingAsset) {
												project.store.upsertAsset({
													workId,
													assetId: task.assetId,
													kind: dbKind,
													scopeLevel: 'work',
													scopeId: workId,
													baseAssetId: task.baseAssetId,
													filePath: activePath,
													status: 'pending',
													depicts: task.depicts,
													metadata: task.metadata,
												})
											}

											const existingVersion =
												project.store.getAssetVersion(versionId)
											if (!existingVersion) {
												project.store.insertAssetVersion({
													versionId,
													workId,
													assetId: task.assetId,
													origin: 'painter',
													sessionId: painterSession.sessionId,
													filePath: sourcePath,
													status: 'candidate',
													promptSummary,
													inspectionSummary: safeInspectionSummary,
												})
											}

											const adopted = project.store.adoptAssetVersion(
												workId,
												task.assetId,
												versionId,
												{ activeFilePath: activePath },
											)

											const updatedAsset = project.store.upsertAsset({
												workId,
												assetId: task.assetId,
												kind: adopted.asset.kind,
												scopeLevel: adopted.asset.scopeLevel,
												scopeId: adopted.asset.scopeId,
												baseAssetId:
													adopted.asset.baseAssetId ?? task.baseAssetId,
												filePath: adopted.asset.filePath,
												status: 'drawn',
												activeVersionId: versionId,
												revision: adopted.asset.revision,
												depicts: adopted.asset.depicts ?? task.depicts,
												metadata: {
													...adopted.asset.metadata,
													...(task.metadata ?? {}),
													promptSummary,
													inspectionSummary: safeInspectionSummary,
												},
											})

											return updatedAsset
										},
									)

									if (!adoptedOutcome || signal?.aborted) {
										return {
											assetId: task.assetId,
											kind: task.kind,
											status: 'aborted' as const,
											needsAttention: false,
											attempts: attempt,
											baseAssetId: task.baseAssetId,
											painterSessionId: painterSession.sessionId,
											supervisorSessionId: supervisorSession.sessionId,
										}
									}

									const approvedCard: UiCard = {
										kind: 'review',
										status: 'approved',
										title: '美术验收通过',
										summary: `资产「${assetLabel}」已通过验收并正式采用。`,
										assetIds: [task.assetId],
										fields: [
											{
												label: '资产',
												value: assetLabel,
											},
											{
												label: '采用版本',
												value: assetVersionDisplayLabel(
													project,
													workId,
													task.assetId,
													versionId,
												),
											},
											{ label: '验收说明', value: safeInspectionSummary },
										],
									}
									if (options.inspectAsset && !task.skipInspection) {
										writeSupervisorCard(
											project,
											supervisorSession.sessionId,
											approvedCard,
											task.assetId,
											assetLabel,
										)
									}
									writePainterCard(
										project,
										painterSession.sessionId,
										approvedCard,
										task.assetId,
										assetLabel,
									)

									return {
										assetId: task.assetId,
										kind: task.kind,
										status: 'approved' as const,
										needsAttention: false,
										attempts: attempt,
										versionId,
										filePath: adoptedOutcome.filePath,
										lastFeedback: safeInspectionSummary,
										baseAssetId: task.baseAssetId,
										painterSessionId: painterSession.sessionId,
										supervisorSessionId: supervisorSession.sessionId,
									}
								}
							}

							if (signal?.aborted) {
								return {
									assetId: task.assetId,
									kind: task.kind,
									status: 'aborted' as const,
									needsAttention: false,
									attempts: maxAttempts,
									baseAssetId: task.baseAssetId,
									painterSessionId: painterSession.sessionId,
									supervisorSessionId: supervisorSession.sessionId,
								}
							}

							const placeholderResult = await fallbackToPlaceholder({
								project,
								workId,
								volumeId,
								task,
								painterSession,
								assetLabel,
								attempts: maxAttempts,
								maxAttempts,
								reason: lastFailureReason,
								signal,
							})
							return {
								...placeholderResult,
								supervisorSessionId: supervisorSession.sessionId,
							}
						} finally {
							inFlight -= 1
						}
					},
					{ signal, priority: task.priority },
				)
			} catch (error) {
				if (signal?.aborted) {
					taskOutcome = {
						assetId: task.assetId,
						kind: task.kind,
						status: 'aborted',
						needsAttention: false,
						attempts: 0,
						baseAssetId: task.baseAssetId,
						painterSessionId: painterSession.sessionId,
						supervisorSessionId: supervisorSession.sessionId,
					}
				} else {
					const fallbackResult = await fallbackToPlaceholder({
						project,
						workId,
						volumeId,
						task,
						painterSession,
						assetLabel,
						attempts: 0,
						reason: sanitizeChineseFeedback(
							error instanceof Error ? error.message : String(error),
							'任务执行异常，已暂落占位图。',
						),
						signal,
					})
					taskOutcome = {
						...fallbackResult,
						supervisorSessionId: supervisorSession.sessionId,
					}
				}
			}

			return settle(taskOutcome)
		}

		const runSingleTask = async (
			task: AssetPoolTask,
		): Promise<AssetPoolTaskResult> => {
			try {
				return await runSingleTaskInner(task)
			} catch (error) {
				if (!signal?.aborted) {
					throw error
				}
				return settleResult(task, {
					assetId: task.assetId,
					kind: task.kind,
					status: 'aborted',
					needsAttention: false,
					attempts: 0,
					baseAssetId: task.baseAssetId,
				})
			}
		}

		await Promise.all(tasks.map((task) => runSingleTask(task)))

		const orderedResults = tasks.map(
			(task) =>
				results.get(task.assetId) ?? {
					assetId: task.assetId,
					kind: task.kind,
					status: 'aborted' as const,
					needsAttention: false,
					attempts: 0,
					baseAssetId: task.baseAssetId,
				},
		)

		const approvedAssetIds: string[] = []
		const placeholderAssetIds: string[] = []
		const abortedAssetIds: string[] = []
		const unsupportedAssetIds: string[] = []
		let needsAttention = false

		for (const item of orderedResults) {
			if (item.needsAttention) {
				needsAttention = true
			}
			switch (item.status) {
				case 'approved':
					approvedAssetIds.push(item.assetId)
					break
				case 'placeholder':
					placeholderAssetIds.push(item.assetId)
					break
				case 'aborted':
					abortedAssetIds.push(item.assetId)
					break
				case 'unsupported':
					unsupportedAssetIds.push(item.assetId)
					break
				case 'needs_attention':
					needsAttention = true
					break
			}
		}

		return {
			results,
			orderedResults,
			approvedAssetIds,
			placeholderAssetIds,
			abortedAssetIds,
			unsupportedAssetIds,
			needsAttention,
			peakConcurrency,
			startedOrder,
			completedOrder,
		}
	}
}
