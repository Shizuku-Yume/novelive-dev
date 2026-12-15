import { isDeepStrictEqual } from 'node:util'
import { formatVersion, projectFiles } from '@novelive/format/model'
import type { CommandInput, CommandOutput, DraftRecord } from '../../contract'
import type { ContentRef, InputRef } from '../../contract/refs'
import type { Impact } from '../../contract/rework'
import {
	adoptFormalAssetCandidate,
	contentRefForBytes,
	getAssetCandidate,
} from '../assets'
import { resolveInheritedBible } from '../bible'
import { consumeDraft, getDraft } from '../drafts'
import { ExecutionStore, type ProductionDemand } from '../execution'
import { illustrationSources, screenIllustrations } from '../gates'
import { prepareOutline } from '../outline'
import {
	commitDomainWrite,
	type DomainProject,
	validateDomainDocument,
} from '../project'
import { publishChapter } from '../publication'
import {
	createBatch,
	digest,
	invalid,
	preview,
	queueTargets,
	readBatch,
	scope,
	stopTarget,
} from '../rework'
import { prepareScript, stopExecution, withChapterWriteLock } from '../script'
import { outlineImpact } from './outline'

type Key = CommandInput<'editor.previewImpact'>
function find(p: DomainProject, { workId, draftId }: Key) {
	const row = p.database
		.prepare('SELECT * FROM crew_draft WHERE work_id=? AND draft_id=?')
		.get(workId, draftId)
	if (!row || row.kind === 'session') invalid('找不到对应草稿。')
	return (
		getDraft(p, {
			workId,
			kind: row.kind as DraftRecord['kind'],
			ownerId: String(row.owner_id),
			baseRevision: JSON.parse(String(row.base_revision)),
			partId: row.part_id ? String(row.part_id) : undefined,
		}) ?? invalid('草稿已释放。')
	)
}

function executions(
	p: DomainProject,
	workId: string,
	match: (input: InputRef) => boolean,
) {
	const entries = p.database
		.prepare(
			"SELECT execution_id FROM task_execution WHERE work_id=? AND task_kind IS NOT NULL AND status IN ('queued','held','running') ORDER BY rowid",
		)
		.all(workId)
	const store = new ExecutionStore(p)
	return entries.flatMap((e) => {
		const { executionId, sessionId, taskId, inputRef, batchId, status } =
			store.get(String(e.execution_id))
		if (!match(inputRef)) return []
		return [{ executionId, sessionId, taskId, inputRef, batchId, status }]
	})
}

async function prepare(p: DomainProject, key: Key) {
	const draft = find(p, key)
	const { workId, ownerId, content, kind, baseRevision } = draft
	const work = p.store.getWork(workId) ?? invalid('找不到作品。')
	const volumeId =
		p.store.getChapter(workId, ownerId)?.volumeId ?? work.volumeId
	const impact: Impact = {
		workId,
		impactRef: '',
		affectedTasks: [],
		targets: [],
		sceneIds: [],
		assetIds: [],
		sharedUses: [],
		successorMap: [],
		diff: [],
	}
	const { diff, targets, successorMap } = impact
	const ref = { workId, volumeId, chapterId: ownerId }
	const { visual, settings, outline, illustrations, edits, scenes, rewrite } =
		content
	const files = new Map<string, string | null>()
	let script: Awaited<ReturnType<typeof prepareScript>> | undefined
	let visualMetadata: Record<string, unknown> | undefined
	let layout: Awaited<ReturnType<typeof prepareOutline>> | undefined
	let affected: (input: InputRef) => boolean = () => false
	const add = (field: string, before: unknown, after: unknown) => {
		if (!isDeepStrictEqual(before, after))
			diff.push({
				field,
				before: JSON.stringify(before) ?? '',
				after: JSON.stringify(after) ?? '',
			})
	}
	if (
		[visual, settings, outline, illustrations, edits, scenes, rewrite].filter(
			Boolean,
		).length !== 1
	)
		invalid('一次提交一类改动。')
	if (
		(kind === 'settings') !== !!settings ||
		(kind === 'script' && !edits && !scenes && !rewrite)
	)
		invalid('草稿类型与内容不匹配。')
	if (edits || scenes || rewrite) {
		script = await prepareScript(p, draft, ref, impact)
		affected = (r) => r.chapterId === ownerId
		const uses = targets[0]?.steps.length
			? scope(p, { workId, chapterIds: [ownerId] }).targets.filter((t) =>
					t.uses.some((u) => impact.sceneIds.includes(u.sceneId)),
				)
			: []
		impact.assetIds = uses.map((t) => t.targetId)
		for (const t of uses)
			targets.push({
				originalId: t.targetId,
				actualId: t.targetId,
				status: t.stale ? 'stale' : 'used',
				sceneId: t.uses[0].sceneId,
				inputRef: t.inputRef,
				steps: ['chapter_paint'],
			})
		impact.sharedUses = uses
			.filter((t) => t.sharedUses.length)
			.map((t) => ({ assetId: t.targetId, uses: t.sharedUses }))
	} else if (visual) {
		const { assetId, candidateId, notes, tags, extra } = visual
		const a = p.store.getAsset(workId, assetId)
		if (!a || a.revision !== baseRevision) invalid('候选或画面基版已更新。')
		if (candidateId) {
			const c = getAssetCandidate(p, candidateId)
			if (
				!c ||
				c.workId !== workId ||
				c.assetId !== assetId ||
				c.state !== 'pending' ||
				c.targetRevision !== a.revision
			)
				invalid('候选或画面基版已更新。')
			add(
				assetId,
				a.currentContent?.contentId,
				contentRefForBytes(c.filePath, await p.readFile(c.filePath)).contentId,
			)
		}
		const nextMetadata: Record<string, unknown> = { ...a.metadata }
		if (notes !== undefined || tags !== undefined || extra !== undefined) {
			const workScope = { level: 'work' as const, volumeId, workId }
			const bible = await resolveInheritedBible(p, workScope)
			if (a.kind === 'style') {
				const currentStyle = bible.style[0]
				const prevNotes =
					currentStyle?.description ??
					(typeof a.metadata.description === 'string'
						? a.metadata.description
						: undefined)
				const prevTags =
					currentStyle?.negativePrompts ??
					(Array.isArray(a.metadata.negativePrompts)
						? a.metadata.negativePrompts
						: undefined)
				const prevExtra =
					currentStyle?.supplement ??
					(typeof a.metadata.extra === 'string' ? a.metadata.extra : undefined)
				if (notes !== undefined) {
					add(`${assetId}.notes`, prevNotes, notes)
					nextMetadata.description = notes
					nextMetadata.notes = notes
				}
				if (tags !== undefined) {
					add(`${assetId}.tags`, prevTags, tags)
					nextMetadata.negativePrompts = tags
					nextMetadata.tags = tags
				}
				if (extra !== undefined) {
					add(`${assetId}.extra`, prevExtra, extra)
					nextMetadata.supplement = extra
					nextMetadata.extra = extra
				}
				const styleFile = projectFiles.style(workScope)
				const localEntries = (await p.readOptional(styleFile))?.entries ?? []
				const baseEntry = currentStyle ?? {
					id: /^[a-z0-9][a-z0-9_-]*$/.test(assetId) ? assetId : 'main_visual',
					status: 'confirmed' as const,
					description: '',
				}
				const updatedStyle = {
					...baseEntry,
					...(notes !== undefined ? { description: notes } : {}),
					...(tags !== undefined ? { negativePrompts: tags } : {}),
					...(extra !== undefined ? { supplement: extra } : {}),
				}
				const idx = localEntries.findIndex((e) => e.id === updatedStyle.id)
				const nextEntries =
					idx === -1
						? [...localEntries, updatedStyle]
						: localEntries.map((e, i) => (i === idx ? updatedStyle : e))
				files.set(
					styleFile.path,
					`${JSON.stringify(
						validateDomainDocument(styleFile, {
							formatVersion,
							entries: nextEntries,
						}),
						null,
						'\t',
					)}\n`,
				)
			} else if (a.kind === 'character') {
				const characterId =
					typeof a.metadata.characterId === 'string'
						? a.metadata.characterId
						: assetId.split('/')[0]
				const outfitId =
					typeof a.metadata.outfitId === 'string'
						? a.metadata.outfitId
						: assetId.split('/')[1]
				const character = bible.character.find((c) => c.id === characterId)
				const outfit = outfitId
					? character?.costumes?.find((c) => c.id === outfitId)
					: undefined
				const prevNotes =
					outfit?.description ??
					(typeof a.metadata.notes === 'string'
						? a.metadata.notes
						: typeof a.metadata.description === 'string'
							? a.metadata.description
							: undefined)
				const prevTags = Array.isArray(a.metadata.tags)
					? a.metadata.tags
					: Array.isArray(a.metadata.negativePrompts)
						? a.metadata.negativePrompts
						: undefined
				const prevExtra =
					typeof a.metadata.extra === 'string' ? a.metadata.extra : undefined
				if (notes !== undefined) {
					add(`${assetId}.notes`, prevNotes, notes)
					nextMetadata.description = notes
					nextMetadata.notes = notes
				}
				if (tags !== undefined) {
					add(`${assetId}.tags`, prevTags, tags)
					nextMetadata.negativePrompts = tags
					nextMetadata.tags = tags
				}
				if (extra !== undefined) {
					add(`${assetId}.extra`, prevExtra, extra)
					nextMetadata.extra = extra
				}
				if (character && outfit && notes !== undefined) {
					const charFile = projectFiles.character(workScope, character.id)
					const localEntries = (await p.readOptional(charFile))?.entries ?? []
					const updatedCharacter = {
						...character,
						costumes: character.costumes?.map((c) =>
							c.id === outfit.id ? { ...c, description: notes } : c,
						),
					}
					const idx = localEntries.findIndex((e) => e.id === character.id)
					const nextEntries =
						idx === -1
							? [...localEntries, updatedCharacter]
							: localEntries.map((e, i) => (i === idx ? updatedCharacter : e))
					files.set(
						charFile.path,
						`${JSON.stringify(
							validateDomainDocument(charFile, {
								formatVersion,
								entries: nextEntries,
							}),
							null,
							'\t',
						)}\n`,
					)
				}
			} else {
				if (notes !== undefined) {
					add(`${assetId}.notes`, a.metadata.notes, notes)
					nextMetadata.description = notes
					nextMetadata.notes = notes
				}
				if (tags !== undefined) {
					add(`${assetId}.tags`, a.metadata.tags, tags)
					nextMetadata.negativePrompts = tags
					nextMetadata.tags = tags
				}
				if (extra !== undefined) {
					add(`${assetId}.extra`, a.metadata.extra, extra)
					nextMetadata.extra = extra
				}
			}
		}
		visualMetadata = nextMetadata
		const style = a.kind === 'style' ? a.currentContent?.contentId : undefined
		const dependencies = p.store
			.listAssets(workId)
			.filter(
				(d) =>
					d.assetId !== assetId &&
					(d.baseAssetId === assetId ||
						(style &&
							(d.metadata.styleRef as ContentRef | undefined)?.contentId ===
								style)),
			)
		impact.assetIds = dependencies.map((d) => d.assetId)
		for (const t of scope(p, { workId, assetIds: impact.assetIds }).targets) {
			targets.push({
				originalId: t.targetId,
				actualId: t.targetId,
				status: 'stale',
				inputRef: t.inputRef,
				steps: ['chapter_paint'],
			})
			if (t.uses.length > 1)
				impact.sharedUses.push({ assetId: t.targetId, uses: t.uses })
		}
		affected = (r) =>
			r.baseAssetId === assetId || (!!style && r.styleRef?.contentId === style)
	} else if (settings) {
		if (ownerId !== workId) invalid('设置不属于本作品。')
		const file = projectFiles.work(volumeId, workId)
		const doc = await p.read(file)
		const merged = { ...doc.settings }
		for (const [k, v] of Object.entries(settings)) {
			const prev = Reflect.get(doc.settings, k)
			const base = draft.baseFields?.[k]
			if (base === JSON.stringify(v)) continue
			if (
				baseRevision !== work.revision &&
				base !== JSON.stringify(prev) &&
				!isDeepStrictEqual(v, prev)
			)
				invalid('设置字段 ' + k + ' 已改变，请对照新版重新应用。')
			add(k, prev, v)
			Reflect.set(merged, k, v)
		}
		if (diff.length)
			targets.push({
				originalId: workId,
				actualId: workId,
				status: work.status,
				inputRef: { upstreamResultRefs: [] },
				steps: [],
			})
		files.set(
			file.path,
			JSON.stringify(
				validateDomainDocument(file, { ...doc, settings: merged }),
				null,
				'\t',
			) + '\n',
		)
	} else if (outline) {
		layout = await prepareOutline(
			p,
			workId,
			outline,
			kind === 'review' && ownerId === 'outline' ? 'impact' : 'approval',
		)
		const own = layout.plans.get(workId)
		const changed = own
			? await outlineImpact(p, impact, own.before, own.after)
			: new Set<string>()
		for (const [id, plan] of layout.plans) {
			add(id, plan.before, plan.after)
			for (const [originalId, redirect] of plan.redirects)
				for (const successorId of redirect.successorIds) {
					successorMap.push({ originalId, successorId })
					const current = plan.before.find((c) => c.chapterId === originalId)
					targets.push({
						originalId,
						actualId: successorId,
						status: current?.status ?? 'pending',
						inputRef: {
							chapterId: originalId,
							inputChapterRevision: current?.revision,
							upstreamResultRefs: [],
						},
						steps: ['chapter_write'],
					})
				}
		}
		for (const [file, value] of layout.files)
			if (!diff.length)
				add(
					file,
					(await p.exists(file))
						? (await p.readFile(file)).toString('utf8')
						: null,
					value,
				)
		affected = (r) =>
			(!!r.chapterId && changed.has(r.chapterId)) ||
			successorMap.some((t) => t.originalId === r.chapterId)
	} else if (illustrations) {
		const rows = illustrationSources(p, workId)
		if (
			illustrations.length !== rows.length ||
			new Set(illustrations.map((c) => c.illustrationId)).size !== rows.length
		)
			invalid('请逐张核对插图。')
		for (const c of illustrations) {
			const row =
				rows.find((r) => r.illustrationId === c.illustrationId) ??
				invalid('插图已改变。')
			add(c.illustrationId, row.keep, c.selected)
			if (c.category !== undefined)
				add(`${c.illustrationId}.category`, row.category, c.category)
			if (c.note !== undefined)
				add(`${c.illustrationId}.note`, row.note, c.note)
			if (row.keep !== c.selected) {
				const used = p.database
					.prepare(
						"SELECT DISTINCT asset_id FROM asset_attempt WHERE work_id=? AND EXISTS (SELECT 1 FROM json_each(input_ref,'$.upstreamResultRefs') r WHERE json_extract(r.value,'$.contentId')=?)",
					)
					.all(workId, c.illustrationId)
				for (const entry of used) {
					const assetId = String(entry.asset_id)
					if (!impact.assetIds.includes(assetId)) impact.assetIds.push(assetId)
				}
			}
		}
	}
	if (diff.length)
		impact.affectedTasks = executions(p, workId, affected).filter(
			(t) => t.status === 'running',
		)
	impact.impactRef = digest([draft, impact, work.revision])
	return { draft, impact, ref, script, files, layout, visualMetadata }
}
export async function previewImpact(p: DomainProject, key: Key) {
	return (await prepare(p, key)).impact
}

export async function applyDraft(
	p: DomainProject,
	i: CommandInput<'editor.applyDraft'>,
) {
	const { workId, choice, impactRef } = i
	const demands: ProductionDemand[] = [],
		cancel: (() => void)[] = [],
		abortSessionIds: string[] = []
	const receipt: CommandOutput<'editor.applyDraft'> = {
		workId,
		impactRef,
		writes: [],
		batchIds: [],
		executions: [],
	}
	const key = find(p, i)
	const result = await withChapterWriteLock(
		p,
		workId,
		key.ownerId,
		async () => {
			const { draft, impact, ref, script, files, layout, visualMetadata } =
				await prepare(p, i)
			if (impactRef !== impact.impactRef)
				invalid('影响清单已变化，请对照新版重新预览。')
			const { visual, illustrations, settings } = draft.content
			if (!!choice !== !!impact.affectedTasks.length)
				invalid('仅有在途影响时，请选择重启或按原输入完成。')
			const redraw = new Set(i.redraw ? (i.targetIds ?? impact.assetIds) : [])
			if (
				(!i.redraw && i.targetIds) ||
				[...redraw].some((id) => !impact.assetIds.includes(id))
			)
				invalid('不得启动影响清单以外的重画。')
			if (!impact.diff.length) return
			function schedule() {
				if (!isDeepStrictEqual(find(p, i), draft)) invalid('草稿在提交时改变。')
				consumeDraft(p, draft)
				const restart = new Set<string>()
				// A restart has no successor for a chapter deliberately moved
				// out of adaptation. Cancel its old work without enqueuing it again.
				const excluded = new Set(
					layout?.plans
						.get(workId)
						?.after.filter((c) => !c.participatesInAdaptation)
						.map((c) => c.chapterId),
				)
				for (const t of impact.affectedTasks) {
					const row = p.database
						.prepare('SELECT status FROM task_execution WHERE execution_id=?')
						.get(t.executionId)
					if (row?.status !== t.status) invalid('在途任务已改变。')
					const removing =
						!!t.inputRef.chapterId && excluded.has(t.inputRef.chapterId)
					if (choice !== 'restart_new') {
						p.database
							.prepare('INSERT OR IGNORE INTO detached_execution VALUES(?)')
							.run(t.executionId)
						continue
					}
					if (
						t.batchId &&
						p.database
							.prepare('SELECT 1 FROM rework_target WHERE execution_id=?')
							.get(t.executionId)
					) {
						const { plan } = readBatch(p, workId, t.batchId)
						cancel.push(stopTarget(p, workId, t.executionId))
						if (removing) continue
						if (t.inputRef.assetId) {
							const next = preview(p, {
								workId,
								actionKind: 'batch_redraw',
								targets: [t.inputRef.assetId],
								reason: plan.reason,
								count: plan.count,
								referenceIds: plan.referenceIds,
							})
							const id = createBatch(p, next)
							demands.push(...queueTargets(p, workId, id))
							receipt.batchIds.push(id)
							redraw.delete(t.inputRef.assetId)
							continue
						}
						if (t.inputRef.chapterId) {
							const next = preview(p, {
								workId,
								actionKind: plan.actionKind,
								targets: [t.inputRef.chapterId],
								reason: plan.reason,
							})
							const id = createBatch(p, next)
							demands.push(...queueTargets(p, workId, id))
							receipt.batchIds.push(id)
							continue
						}
					} else {
						cancel.push(() => stopExecution(t.executionId))
						if (t.sessionId) abortSessionIds.push(t.sessionId)
					}
					if (removing) continue
					if (t.inputRef.assetId) redraw.add(t.inputRef.assetId)
					else if (t.inputRef.chapterId) restart.add(t.inputRef.chapterId)
				}
				for (const [actionKind, ids] of [
					['restage_chapter', restart],
					['batch_redraw', redraw],
				] as const) {
					if (!ids.size) continue
					const plan = preview(p, {
						workId,
						targets: [...ids],
						actionKind,
						reason: '按正式应用后的新依据重新制作。',
					})
					const id = createBatch(p, plan)
					demands.push(...queueTargets(p, workId, id))
					receipt.batchIds.push(id)
				}
				receipt.decision = choice ?? (redraw.size ? 'redraw' : 'apply')
			}
			if (visual) {
				const a =
					p.store.getAsset(workId, visual.assetId) ?? invalid('正式图已移除。')
				const metadata = visualMetadata ?? a.metadata
				if (visual.candidateId) {
					const adopted = await adoptFormalAssetCandidate(p, {
						workId,
						volumeId: ref.volumeId,
						assetId: visual.assetId,
						candidateId: visual.candidateId,
						targetRevision: a.revision,
						metadata,
						extraFiles: files.size ? files : undefined,
						onRecord: schedule,
					})
					receipt.writes.push({
						kind: 'asset',
						id: a.assetId,
						revision: adopted.revision,
						contentRef: adopted.currentContent,
					})
				} else {
					await commitDomainWrite(p, {
						files,
						record() {
							const revised = p.store.upsertAsset({
								...a,
								revision: a.revision + 1,
								metadata,
							})
							receipt.writes.push({
								kind: 'asset',
								id: a.assetId,
								revision: revised.revision,
								...(revised.currentContent
									? { contentRef: revised.currentContent }
									: {}),
							})
							schedule()
						},
					})
				}
			} else {
				await commitDomainWrite(p, {
					files: script?.files ?? layout?.files ?? files,
					record() {
						if (script) {
							const { revision, ruleId } = script.record()
							receipt.writes.push({
								kind: 'chapter',
								id: ref.chapterId,
								chapterId: ref.chapterId,
								revision,
							})
							if (ruleId) receipt.ruleId = ruleId
						} else if (layout) receipt.writes.push(...layout.record())
						else {
							if (illustrations)
								screenIllustrations(
									p,
									workId,
									illustrations.map((c) => ({
										illustrationId: c.illustrationId,
										keep: c.selected,
										...(c.category !== undefined
											? { category: c.category }
											: {}),
										...(c.note !== undefined ? { note: c.note } : {}),
									})),
									'user',
								)
							receipt.writes.push({
								kind: settings ? 'settings' : 'illustrations',
								id: workId,
								revision: p.store.bumpWorkRevision(workId),
							})
						}
						schedule()
					},
				})
			}
			return script ? ref : undefined
		},
	)
	for (const abort of cancel) abort()
	receipt.executions = executions(p, workId, () => true).filter((t) =>
		demands.some((d) => d.executionId === t.executionId),
	)
	if (!result) return { receipt, demands, abortSessionIds }
	const { publication, changed } = await publishChapter(
		p,
		result,
		'draft',
		Number(receipt.writes[0].revision),
	)
	receipt.publicationId = publication.publicationId
	const update = changed
		? {
				chapterId: result.chapterId,
				chapterRevision: publication.chapterRevision,
				publicationId: publication.publicationId!,
			}
		: undefined
	return { receipt, demands, abortSessionIds, update }
}
