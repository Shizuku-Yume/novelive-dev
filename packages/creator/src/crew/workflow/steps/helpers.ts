import type { AgentMessage } from '@earendil-works/pi-agent-core'
import type { TextContent } from '@earendil-works/pi-ai'
import { type Character, projectFiles } from '@novelive/format/model'
import { compileEditorScript } from '@novelive/format/script'
import { resolveInheritedAssetRegistry } from '../../../domain/assets'
import {
	biblePage,
	eventOnlyLook,
	resolveInheritedBible,
} from '../../../domain/bible'
import { unverifiedImageRequests } from '../../../domain/execution'
import { outfitOwner } from '../../../domain/gates'
import { outlineRevision } from '../../../domain/outline'
import type {
	AnchorKind,
	AssetRecord,
	ChapterRecord,
	CrewRole,
	DomainProject,
	MessageFocus,
	SessionRecord,
} from '../../../domain/project'
import { readVisiblePlan } from '../../../domain/screening'
import { DomainScriptError, readChapterScripts } from '../../../domain/script'
import {
	effectiveWork,
	preferences,
	rolePreference,
} from '../../../domain/settings'
import { SourceIndex, sourceImportId } from '../../../domain/source'
import { renderRolePrompt } from '../../roles'
import type { AssetPoolTask } from '../asset-pool'
import {
	canonicalizeValue,
	computeStepInputHash,
	hashUtf8,
} from '../fingerprints'
import type { EffectiveWorkflowPlan } from '../plan'
import { reviewGate, visualAssets } from '../plan/review'
import type { WorkRunOutcome } from '../queue'
import { reviewScript } from '../review-script'
import type {
	FindOrCreateAnchoredSessionInput,
	StepExecutionContext,
} from './types'

export function isPlainRecord(
	value: unknown,
): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export { computeStepInputHash } from '../fingerprints'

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
	project: DomainProject,
	role: CrewRole,
	workId: string,
	focus?: MessageFocus | null,
): { anchorKind: AnchorKind; anchorId: string } {
	switch (role) {
		case 'producer':
			return { anchorKind: 'work', anchorId: workId }
		case 'archivist':
			return {
				anchorKind: 'import',
				anchorId: sourceImportId(project.database, workId),
			}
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

import { selectedPreset } from '../../writer'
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

export function availableImageTasks(
	project: DomainProject,
	workId: string,
	tasks: readonly AssetPoolTask[],
) {
	const blocked = unverifiedImageRequests(project, workId)
	return tasks.filter((task) => !blocked.has(task.assetId))
}

/** 还没画或上次没画成的素材，继续制作时接着画；等创作者确认改画面的除外。 */
function drawableAssets(project: DomainProject, workId: string) {
	const awaitingRevision = new Set(
		project.database
			.prepare(
				"SELECT target_id FROM proposal WHERE work_id=? AND status='pending' AND action_kind='art.desensitize'",
			)
			.all(workId)
			.map((row) => String(row.target_id)),
	)
	return (asset: AssetRecord) =>
		asset.status === 'pending' ||
		asset.status === 'stale' ||
		(asset.status === 'needs_attention' && !awaitingRevision.has(asset.assetId))
}

export function collectPendingInitialVisualTasks(
	project: DomainProject,
	workId: string,
	skipInspection: boolean,
): AssetPoolTask[] {
	const { outfits } = visualAssets(project, workId)
	const drawable = drawableAssets(project, workId)
	return availableImageTasks(
		project,
		workId,
		outfits
			.filter(drawable)
			.map((a) => assetRecordToPoolTask(a, undefined, skipInspection)),
	)
}

/** 已确认的重画按冻结清单执行，采用过新图的要求不再生效。 */
function repaintRequests(
	project: DomainProject,
	workId: string,
	chapterId: string,
	assets: Map<string, AssetRecord>,
) {
	const rows = project.database
		.prepare(
			`SELECT r.value asset_id,t.target_id,json_extract(b.preview,'$.reason') reason,
				json_type(f.value,'$.repaintIds') scoped
			FROM rework_batch b JOIN json_each(b.preview,'$.frozenTargets') f
			JOIN rework_target t ON t.batch_id=b.batch_id AND t.target_id=json_extract(f.value,'$.targetId')
			JOIN json_each(coalesce(json_extract(f.value,'$.repaintIds'),json_extract(b.preview,'$.repaintIds'))) r
			WHERE b.work_id=? AND b.kind='repaint' AND t.status IN ('queued','running','success') AND NOT EXISTS (
				SELECT 1 FROM asset_candidate c WHERE c.work_id=b.work_id AND c.asset_id=r.value
				AND c.state='adopted' AND c.created_at>b.created_at
			) ORDER BY b.created_at`,
		)
		.all(workId)
	const requested = new Set<string>()
	const reasons = new Map<string, string>()
	for (const row of rows) {
		const id = String(row.asset_id)
		// 共享图在别章先画也要遵守要求，但只有目标章能凭委托额外派单。
		reasons.set(id, String(row.reason))
		if (
			row.target_id === chapterId &&
			(row.scoped || assets.get(id)?.metadata.chapterId === chapterId)
		)
			requested.add(id)
	}
	return { requested, reasons }
}

async function chapterPictures(
	project: DomainProject,
	{ workId, volumeId, chapterId }: ChapterRecord,
	assets: Map<string, AssetRecord>,
) {
	const refs = project.database
		.prepare(
			`SELECT DISTINCT asset_id,usage FROM chapter_asset_ref JOIN chapter USING(work_id,chapter_id)
			WHERE work_id=? AND chapter_id=? AND chapter_revision=revision`,
		)
		.all(workId, chapterId)
	const used = new Set<string>()
	let resolve = !refs.length
	let hasPortrait = false
	for (const row of refs) {
		const id = String(row.asset_id)
		used.add(id)
		// 编辑时可能还存着 @costume 人物/造型、@face 人物/表情或别名。
		resolve ||= !assets.has(id)
		hasPortrait ||= row.usage === 'face' || row.usage === 'show'
	}
	const ref = { workId, volumeId, chapterId }
	// 退场后用 @face 重登，发布会把简写展开成 @show。前场单改后不能沿用后场的旧造型。
	if (!resolve) {
		if (!hasPortrait) return used
		const chapter = await project.readOptional(projectFiles.chapter(ref))
		if (!chapter || chapter.sceneIds.length < 2) return used
	}
	const scripts = await readChapterScripts(project, ref).catch((error) => {
		if (
			!used.size &&
			error instanceof DomainScriptError &&
			(error.code === 'chapter_not_found' || error.code === 'scene_not_found')
		)
			return undefined
		throw error
	})
	if (!scripts?.scenes.length) return used
	const [{ registry }, work] = await Promise.all([
		resolveInheritedAssetRegistry(project, { level: 'work', volumeId, workId }),
		project.read(projectFiles.work(volumeId, workId)),
	])
	const entries = new Map(registry.entries.map((entry) => [entry.id, entry]))
	for (const [id, asset] of assets) {
		if (
			entries.has(id) ||
			asset.kind === 'style' ||
			asset.kind === 'illustration'
		)
			continue
		entries.set(id, {
			id,
			type: asset.kind,
			path: asset.filePath,
			status: 'pending',
			aliases: [],
		})
	}
	const speakers = new Set<string>()
	for (const { parsed } of scripts.scenes)
		for (const scene of parsed)
			for (const line of scene.lines)
				if (line.type === 'text' && line.speaker) speakers.add(line.speaker)
	const compiled = compileEditorScript(
		scripts.scenes.map(({ sceneId, source }) => ({ sceneId, nvs: source })),
		{
			assets: Array.from(entries.values()),
			speakers,
			customMarks: Object.keys(work.settings.customMarks),
			paragraphIds: scripts.chapter.paragraphIds,
			playback: true,
		},
	)
	used.clear()
	for (const scene of compiled)
		for (const beat of scene.beats)
			for (const action of beat.actions)
				for (const asset of action.assets) used.add(asset.id)
	return used
}

export async function collectPendingChapterAssets(
	project: DomainProject,
	workId: string,
	chapter: ChapterRecord,
	skipInspection: boolean,
): Promise<AssetPoolTask[]> {
	const assets = project.store.listAssets(workId)
	const drawable = drawableAssets(project, workId)
	if (!assets.some(drawable)) return []
	const byId = new Map(assets.map((asset) => [asset.assetId, asset]))
	const used = await chapterPictures(project, chapter, byId)
	const { requested, reasons } = repaintRequests(
		project,
		workId,
		chapter.chapterId,
		byId,
	)
	const selected = new Map<string, AssetRecord>()

	const people = new Map<string, Character | undefined>()
	const includeWithBase = (asset: AssetRecord) => {
		if (selected.has(asset.assetId)) return
		// 首章定调后修订了设定，旧的待绘立绘不能在章节绘制时被重新派发。
		if (asset.kind === 'character' || asset.kind === 'expression') {
			const { characterId, outfitId } = outfitOwner(asset)
			if (!people.has(characterId)) {
				const { resolved } = biblePage(project, {
					workId,
					domain: 'character',
					objectId: characterId,
				})
				people.set(characterId, resolved.character[0])
			}
			const person = people.get(characterId)
			if (person && eventOnlyLook(person, outfitId)) return
		}
		selected.set(asset.assetId, asset)
		if (asset.baseAssetId) {
			const base = byId.get(asset.baseAssetId)
			if (base && drawable(base)) {
				includeWithBase(base)
			}
		}
	}

	// 导演登记的章节只是来源；当前镜头、依赖或明确委托才是绘制依据。
	for (const asset of assets) {
		if (!drawable(asset)) continue
		const metaChapterId = asset.metadata.chapterId
		if (
			used.has(asset.assetId) ||
			requested.has(asset.assetId) ||
			// 自动登记的定调图由首章门禁派发；设定改过后不能靠旧登记重新派单。
			(!asset.metadata.planned &&
				!asset.metadata.initialVisual &&
				(metaChapterId === chapter.chapterId || metaChapterId === undefined))
		) {
			includeWithBase(asset)
		}
	}

	return availableImageTasks(
		project,
		workId,
		Array.from(selected.values()).map((asset) => {
			const task = assetRecordToPoolTask(
				asset,
				chapter.chapterId,
				skipInspection,
			)
			// 尝试记录应冻结本次使用的章节版本，不改变最初登记的归属。
			task.chapterId = chapter.chapterId
			const request = reasons.get(asset.assetId)
			return request
				? {
						...task,
						promptSummary: [
							task.promptSummary,
							`创作者这次重画的要求（和前面冲突时以此为准）：${request}`,
						]
							.filter(Boolean)
							.join('\n'),
					}
				: task
		}),
	)
}

export async function computeWorkflowStepHash(
	ctx: Pick<StepExecutionContext, 'project' | 'options'>,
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
			chapterId: chapterId ?? null,
			enabledOnly: true,
		})
		.map((r) => ({
			ruleId: r.ruleId,
			role: r.role,
			scopeChapterId: r.scopeChapterId,
			text: r.text,
		}))

	const stepSpec = plan.stepMap[stepId]
	const prefs = preferences(project, workId)
	const baseCtx = await options.toolContextFactory?.({
		project,
		workId,
		volumeId,
		role,
		sessionId: [workId, chapterId, stepId, 'hash'].join(':'),
	})
	const effective = workDoc
		? effectiveWork(workDoc, prefs, baseCtx?.creationDefaults)
		: undefined
	const roleSettings = rolePreference(
		baseCtx?.roleSettings?.[role],
		prefs.roleOverrides?.[role],
	)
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
					// 换模型只影响后面的活，做完的不作废。
					options: stepSpec.options
						? { ...stepSpec.options, modelBinding: undefined }
						: null,
				}
			: null,
		rolePreference: roleSettings,
		workSettings: effective
			? {
					language: effective.language,
					settings: effective.settings,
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
		baseParts.outlineRevision = outlineRevision(project, workId)
		baseParts.chapters = chapterSummaries
	} else if (chapterId) {
		const chapter = project.store.getChapter(workId, chapterId)
		const textPath = projectFiles.chapterText(chapterId)
		const sourceTextHash = (await project.exists(textPath))
			? hashUtf8((await project.readFile(textPath)).toString('utf8'))
			: null
		baseParts.sourceTextHash = sourceTextHash

		if (stepId === 'chapter_write') {
			if (sourceTextHash === null) {
				const indexed = new SourceIndex(project.database).paragraphs(workId, [
					chapterId,
				])
				baseParts.sourceTextHash = hashUtf8(
					JSON.stringify(
						indexed.map(({ paragraphId, text }) => [paragraphId, text]),
					),
				)
			}
			const catalog = await options.readWriterCatalog?.()
			baseParts.writerConfig = selectedPreset(
				catalog,
				prefs.writerPresetId,
				prefs.writerOverride,
				await baseCtx?.writerConfigStore?.read(),
			)
			const previous = project.store
				.listChapters(workId)
				.find((c) => c.seq === (chapter?.seq ?? 0) - 1)
			if (previous) baseParts.priorRevision = previous.revision
			const chapterDoc = await project.readOptional(
				projectFiles.chapter({ workId, volumeId, chapterId }),
			)
			baseParts.chapterMeta = chapterDoc
				? {
						title: chapterDoc.title,
						paragraphIds: chapterDoc.paragraphIds,
					}
				: { title: chapter?.title ?? chapterId }
		} else if (stepId === 'chapter_review') {
			baseParts.reviewPrompt = renderRolePrompt(
				role,
				{ targetLanguage: effective?.language ?? 'zh-CN' },
				roleSettings.systemPrompt,
			)
			baseParts.script = await reviewScript(project, {
				workId,
				volumeId,
				chapterId,
			})
		} else if (stepId === 'chapter_direct') {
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
				// 交接变化需要重新编排；导演自己的回执不能使同轮续交失效。
				const { changes, narration } = readVisiblePlan(
					project,
					workId,
					chapterId,
					scripts.scenes.map(({ sceneId, source }) => ({
						sceneId,
						nvs: source,
					})),
				)
				if (changes.length) baseParts.visibleChanges = changes
				if (narration.length) baseParts.narration = narration
			} catch {
				baseParts.dialogueHash = null
			}
		}
	}

	return computeStepInputHash(baseParts)
}

export function checkStepGate(
	ctx: StepExecutionContext,
	workId: string,
	plan: EffectiveWorkflowPlan,
	stepId: string,
	gateKey: string,
	chapter?: ChapterRecord,
): WorkRunOutcome | undefined {
	return reviewGate(ctx, workId, plan, stepId, gateKey, chapter)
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
