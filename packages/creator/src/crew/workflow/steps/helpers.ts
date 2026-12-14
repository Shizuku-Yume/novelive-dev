import { createHash, randomUUID } from 'node:crypto'
import type { AgentMessage } from '@earendil-works/pi-agent-core'
import type { TextContent } from '@earendil-works/pi-ai'
import { projectFiles } from '@novelive/format/model'
import {
	persistUiCard,
	sanitizeCardText,
	type UiCard,
	type UiCardField,
} from '../../../agent-runtime'
import { volumeDisplayLabel } from '../../../domain/assets'
import { resolveInheritedBible } from '../../../domain/bible'
import type {
	AnchorKind,
	AssetRecord,
	ChapterRecord,
	CrewRole,
	DomainProject,
	MessageFocus,
	SessionRecord,
} from '../../../domain/project'
import { readChapterScripts } from '../../../domain/script'
import { findOrCreateProducerSession, roleDisplayName } from '../../tools'
import type { AssetPoolTask } from '../asset-pool'
import {
	buildGateLabel,
	buildGateSummary,
	type EffectiveWorkflowPlan,
	listClearedGates,
	shouldPauseAfterStep,
} from '../plan'
import { assertHonestProvenance, PROVENANCE_BADGES } from '../provenance'
import type { WorkRunOutcome } from '../queue'
import type {
	FindOrCreateAnchoredSessionInput,
	StepExecutionContext,
} from './types'

export function isPlainRecord(
	value: unknown,
): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function canonicalizeValue(value: unknown): unknown {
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

export function hashUtf8(text: string): string {
	return createHash('sha256').update(text, 'utf8').digest('hex')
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

export function defaultAnchorForRole(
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

export function defaultSessionTitle(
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

export function extractTextFromAssistantMessage(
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

export function getLatestEntrySeq(
	project: DomainProject,
	sessionId: string,
): number {
	const entries = project.store.listSessionEntries(sessionId)
	return entries.at(-1)?.seq ?? 0
}

export function assetRecordToPoolTask(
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
			: asset.depicts?.characters?.length === 1
				? asset.depicts.characters[0]
				: undefined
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

export function collectPendingInitialVisualTasks(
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

export function collectPendingChapterAssets(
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

export async function computeWorkflowStepHash(
	ctx: StepExecutionContext,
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
	const { project, options } = ctx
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
			const baseCtx = options.toolContextFactory
				? await options.toolContextFactory({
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

export function pauseAtStepGate(
	ctx: StepExecutionContext,
	workId: string,
	stepId: string,
	gateKey: string,
	chapter?: ChapterRecord,
): WorkRunOutcome {
	const { project, emit } = ctx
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
		const cardEntry = persistUiCard(project, producerSession.sessionId, card, {
			actor: 'system',
			focus: chapter ? { kind: 'chapter', id: chapter.chapterId } : null,
		})
		project.store.createProposal({
			proposalId,
			workId,
			sessionId: producerSession.sessionId,
			entryId: cardEntry.entryId,
			actionKind: 'workflow.gate_approve',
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
	emit({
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

export function checkStepGate(
	ctx: StepExecutionContext,
	workId: string,
	plan: EffectiveWorkflowPlan,
	stepId: string,
	gateKey: string,
	chapter?: ChapterRecord,
): WorkRunOutcome | undefined {
	if (!shouldPauseAfterStep(plan, stepId)) {
		return undefined
	}
	const cleared = listClearedGates(ctx.project, workId)
	if (cleared.has(gateKey)) {
		return undefined
	}
	return pauseAtStepGate(ctx, workId, stepId, gateKey, chapter)
}

export function emitStepResult(
	ctx: StepExecutionContext,
	workId: string,
	stepId: string,
	role: CrewRole,
	sessionId: string,
	chapterId: string | undefined,
	reused: boolean,
): void {
	if (reused) {
		ctx.emit({
			type: 'step_reused',
			workId,
			stepId,
			role,
			sessionId,
			...(chapterId ? { chapterId } : {}),
		})
	}
	ctx.emit({
		type: 'step_completed',
		workId,
		stepId,
		role,
		sessionId,
		...(chapterId ? { chapterId } : {}),
		reused,
	})
}
