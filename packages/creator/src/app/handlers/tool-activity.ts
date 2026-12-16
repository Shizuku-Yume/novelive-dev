import { sanitizeCardText } from '../../agent-runtime'
import type { SessionEntryDto } from '../../contract'
import {
	ASSET_KIND_LABELS,
	ASSET_STATUS_LABELS,
	type BibleReadDetails,
	type BibleResolveConflictDetails,
	type BibleSearchDetails,
	type BibleWriteDetails,
	type ChildInfo,
	COLLECTION_LABELS,
	type CrewStyleSummary,
	type EditSceneDetails,
	entryDisplayLabel,
	entrySummaryText,
	type ReadPlanDetails,
	type ReviewReturnToWriterDetails,
	type ReviewSubmitDetails,
	roleDisplayName,
	SCOPE_LEVEL_LABELS,
	type ScriptReadChapterDetails,
	type ScriptReadContextDetails,
	type SourceEditVolumesDetails,
	type SourceReadDetails,
	type SourceReadNotesDetails,
	type SourceScreenIllustrationsDetails,
	type SourceSearchDetails,
	stepLabel,
	type UpdatePlanDetails,
	type UpdateWorkSettingsDetails,
	WORK_STATUS_LABELS,
	type WorkflowControlDetails,
	type WorkflowDispatchDetails,
	type WriterConfigSnapshot,
} from '../../crew/tools'
import {
	type AssetCandidate,
	assetCardLabel,
	chapterDisplayLabel,
	getAssetCandidate,
	paragraphDisplayLabel,
	sceneDisplayLabel,
} from '../../domain/assets'
import type {
	BibleCollectionName,
	BibleEntryByCollection,
} from '../../domain/bible'
import type {
	AssetRecord,
	CrewRole,
	DomainProject,
	ProposalRecord,
	RoleRuleRecord,
	RuleRole,
	WorkflowStep,
} from '../../domain/project'
import type { CrewHandlerContext } from './types'

type Activity = NonNullable<SessionEntryDto['activity']>
type Row = Activity['rows'][number]
type View = { title: string; rows: Row[] }
type Context = {
	chapter: (id: string) => string
	image?: (row: Row, asset: AssetRecord | AssetCandidate) => void
	candidate: (id: string) => AssetCandidate | undefined
}
const row = (
	label: string,
	value?: string,
	citation?: Row['citation'],
): Row => ({ label, value, citation })
const scope = (label: string, count: number) => `${label} · ${count} 项`
const role = (id: RuleRole) => (id === 'all' ? '全部成员' : roleDisplayName(id))
const verdict = {
	pending: '待确认',
	approved: '已批准',
	rejected: '已拒绝',
	executed: '已执行',
	conflict: '已变化',
	expired: '已失效',
}
const range = (from: string, to: string) =>
	from === to
		? paragraphDisplayLabel(from)
		: `${paragraphDisplayLabel(from)}至${paragraphDisplayLabel(to)}`

function readSource(d: SourceReadDetails, c: Context): View {
	if (!d.chapterId) {
		const ids = d.availableChapterIds ?? []
		return {
			title: `查看目录 · ${ids.length} 章`,
			rows: [
				row('本卷', `${d.volumeChapterIds?.length ?? 0} 章`),
				...ids.map((id) => row(c.chapter(id))),
			],
		}
	}
	const ps = d.paragraphs ?? []
	const span = ps.length ? range(ps[0].id, ps[ps.length - 1].id) : '无正文'
	return {
		title: `读取「${d.title}」 · ${span}`,
		rows: [
			row(span, `${ps.length} 段`),
			...ps.map((p) => row(paragraphDisplayLabel(p.id), p.text, p.citation)),
		],
	}
}

function illustrations(d: SourceScreenIllustrationsDetails): View {
	const labels = { keep: '保留', reject: '排除', pending: '待筛选' }
	const categories = {
		character: '角色',
		location: '场景',
		cg: '插画',
		style: '画风',
		other: '其他',
	}
	const items = d.illustrations ?? (d.updatedEntry ? [d.updatedEntry] : [])
	return {
		title:
			d.action === 'list'
				? `查看原作插图 · ${items.length} 张`
				: d.action === 'assign'
					? '已分配原作插图'
					: '已排除原作插图',
		rows: items.map((item, i) =>
			row(
				`插图 ${i + 1} · ${labels[item.decision]}`,
				[
					'category' in item && item.category && categories[item.category],
					d.targetEntityName,
					'note' in item && item.note,
					'chapterTitle' in item && item.chapterTitle,
					'problem' in item && item.problem,
				]
					.filter(Boolean)
					.join(' · '),
			),
		),
	}
}

function readBible(d: BibleReadDetails, c: Context): View {
	const rows: Row[] = []
	if (d.outline) {
		const { skeleton, digest } = d.outline
		if (skeleton) {
			rows.push(row('分卷大纲', skeleton.overview))
			for (const chapter of skeleton.chapters)
				rows.push(row(c.chapter(chapter.chapterId), chapter.progress))
		}
		if (digest) rows.push(row('分卷摘要', digest.summary))
	}
	for (const item of d.entries ?? []) {
		const entry = item.entry as BibleEntryByCollection[BibleCollectionName]
		const name = entryDisplayLabel(item.collection, entry, {
			chapterLabel: c.chapter,
		})
		const summary = entrySummaryText(item.collection, entry)
		rows.push(
			row(
				`${COLLECTION_LABELS[item.collection]} · ${name}`,
				[SCOPE_LEVEL_LABELS[item.provenance], name !== summary && summary]
					.filter(Boolean)
					.join(' · '),
			),
		)
	}
	return { title: `查看${COLLECTION_LABELS[d.collection]}`, rows }
}

type Assets = {
	action: 'list' | 'search' | 'list_candidates' | 'list_styles'
	styles?: CrewStyleSummary[]
	assets: AssetRecord[]
	candidates?: AssetCandidate[]
	registryMatches: {
		id: string
		type: AssetRecord['kind']
		status: AssetRecord['status']
		provenance: AssetRecord['scopeLevel']
	}[]
}

function assets(d: Assets, c: Context): View {
	if (d.action === 'list_styles') {
		const rows = (d.styles ?? []).map((style) => ({
			...row(style.name, `${style.status} · ${style.confirmed} 张已确认样本`),
			...(style.thumbnailKey && /^[a-f0-9]{64}$/.test(style.thumbnailKey)
				? { cachePath: `production/${style.thumbnailKey}.webp` }
				: {}),
		}))
		return { title: `查看画风库 · ${rows.length} 种`, rows }
	}
	if (d.action === 'list_candidates') {
		const rows = (d.candidates ?? []).map((candidate, i) => {
			const result = row(
				`候选图 ${i + 1} · ${assetCardLabel(candidate.assetId)}`,
				candidate.inspectionSummary ?? '待核对',
			)
			c.image?.(result, candidate)
			return result
		})
		return { title: `待核对候选图 · ${rows.length} 张`, rows }
	}
	const rows = d.assets.map((asset) => {
		const { metadata, kind } = asset
		const name = assetCardLabel(asset.assetId)
		const result = row(
			`${name} · ${ASSET_KIND_LABELS[kind]}`,
			[
				ASSET_STATUS_LABELS[asset.status],
				typeof metadata.description === 'string' && metadata.description,
			]
				.filter(Boolean)
				.join(' · '),
		)
		if (kind === 'style' && asset.currentContent) c.image?.(result, asset)
		return result
	})
	const ids = new Set(d.assets.map((asset) => asset.assetId))
	for (const match of d.registryMatches) {
		if (!ids.has(match.id))
			rows.push(
				row(
					assetCardLabel(match.id),
					[
						SCOPE_LEVEL_LABELS[match.provenance],
						ASSET_KIND_LABELS[match.type],
						ASSET_STATUS_LABELS[match.status],
					]
						.filter(Boolean)
						.join(' · '),
				),
			)
	}
	return {
		title: scope(
			d.action === 'search' ? '搜索美术资产' : '查看美术资产',
			rows.length,
		),
		rows,
	}
}

function steps(items: WorkflowStep[]) {
	return items.map((step, i) =>
		row(
			`${i + 1}. ${stepLabel(step)}`,
			roleDisplayName(step.role) +
				' · ' +
				(!step.enabled
					? '已停用'
					: step.gate === 'manual'
						? '手动确认'
						: '自动'),
		),
	)
}

function configuration(config: WriterConfigSnapshot) {
	const rows = [
		row(
			'替换规则',
			config.replacements.filter((r) => r.enabled !== false).length +
				' 条启用，共 ' +
				config.replacements.length +
				' 条',
		),
	]
	if (config.style) rows.push(row('文风设定', config.style))
	if (config.constraints) rows.push(row('约束说明', config.constraints))
	return rows
}

type Paint = {
	assetId: string
	assetLabel?: string
	versionId?: string
	referenceCount: number
	checkPassed: boolean
	width?: number
	height?: number
}
type Inspect = {
	assetId: string
	assetLabel?: string
	versionId?: string
	verdict: 'pass' | 'reject' | 'desensitize_proposal'
	feedback: string
	awaitingChoice?: boolean
	placeholderGenerated?: boolean
}
function picture(d: Paint | Inspect, c: Context) {
	const result = row(d.assetLabel ?? assetCardLabel(d.assetId))
	const candidate = d.versionId && c.candidate(d.versionId)
	if (candidate && candidate.assetId === d.assetId) c.image?.(result, candidate)
	return result
}

// The persisted Pi envelope is untyped. Only a tool's public result fields enter
// the projection, never its arguments, text blocks or full details object.
function adapt<D>(kind: Activity['kind'], project: (d: D, c: Context) => View) {
	return (details: Record<string, unknown>, context: Context): Activity => ({
		kind,
		...project(details as D, context),
	})
}

export const toolActivities = {
	// 只折叠查询。成果和重显入口已由持久化成员卡承载，不重复生成进度行。
	crew_show_card(details: Record<string, unknown>): Activity | undefined {
		if (details.action !== 'list') return
		const { title, summary, fields } = details as {
			title: string
			summary: string
			fields: { label: string; value: string }[]
		}
		return {
			kind: 'read',
			title,
			rows: [row(summary), ...fields.map((f) => row(f.label, f.value))],
		}
	},
	source_read: adapt('read', readSource),
	source_read_notes: adapt('read', (d: SourceReadNotesDetails) => ({
		title: `查看「${d.title}」批注`,
		rows: (d.notes ?? []).map((text, i) => row(`批注 ${i + 1}`, text)),
	})),
	source_search: adapt('read', (d: SourceSearchDetails, c) => ({
		title: scope('搜索原文', d.hits?.length ?? 0),
		rows: (d.hits ?? []).map((h) =>
			row(
				`${c.chapter(h.chapterId)} · ${paragraphDisplayLabel(h.paragraphId)}`,
				h.snippet,
				h.citation,
			),
		),
	})),
	source_edit_volumes: adapt('write', (d: SourceEditVolumesDetails, c) => ({
		title: (
			{
				rename_chapter: '重命名章节',
				move_chapter: '移动章节',
				split_chapter: '拆分章节',
				merge_chapters: '合并章节',
				exclude_chapters: '排除章节',
				reorder_chapters: '调整章节顺序',
			} as Record<string, string>
		)[d.action],
		rows: [
			row('目录调整', d.summaryText),
			...(d.affectedChapterIds ?? []).map((id) => row(c.chapter(id))),
		],
	})),
	source_screen_illustrations: adapt('write', illustrations),
	bible_read: adapt('read', readBible),
	bible_search: adapt('read', (d: BibleSearchDetails) => ({
		title: scope('搜索设定集', d.totalMatches ?? 0),
		rows: (d.hits ?? []).map((hit) =>
			row(`${COLLECTION_LABELS[hit.collection]} · ${hit.label}`, hit.summary),
		),
	})),
	bible_write: adapt('write', (d: BibleWriteDetails) => ({
		title:
			(d.changed === false ? '设定未变化 · ' : '写入设定 · ') +
			COLLECTION_LABELS[d.collection],
		rows: [
			row(
				d.scopeLevel ? SCOPE_LEVEL_LABELS[d.scopeLevel] : '设定集',
				d.summaryText,
			),
			...(d.items ?? []).map((item, index) =>
				row(
					`第 ${index + 1} 项`,
					item.errorMessage ?? (item.changed ? '已保存' : '未改动'),
				),
			),
		],
	})),
	bible_resolve_conflict: adapt('write', (d: BibleResolveConflictDetails) => ({
		title: {
			keep_existing: '保留原设定',
			adopt_incoming: '采用新设定',
			merge: '合并设定',
		}[d.resolution],
		rows: [row(COLLECTION_LABELS[d.collection], d.summaryText)],
	})),
	script_read_chapter: adapt('read', (d: ScriptReadChapterDetails) => ({
		title: `读取「${d.title}」剧本`,
		rows: (d.scenes ?? []).map((scene) =>
			row(
				scene.title || sceneDisplayLabel(scene.sceneId),
				[
					scene.sourceRange &&
						range(scene.sourceRange.from, scene.sourceRange.to),
					`${scene.lineCount} 行`,
					scene.warningCount > 0 && `${scene.warningCount} 项提醒`,
				]
					.filter(Boolean)
					.join(' · '),
			),
		),
	})),
	script_read_context: adapt('read', (d: ScriptReadContextDetails) => ({
		title: `核对「${d.title}」前后文`,
		rows: [d.previousChapter, d.nextChapter].flatMap((ch, i) =>
			ch
				? [
						row(
							`${i ? '下一章开头' : '上一章结尾'} · ${ch.title}`,
							ch.hasScript ? `${ch.lines.length} 行` : '暂无剧本',
						),
					]
				: [],
		),
	})),
	edit_scene: adapt('write', (d: EditSceneDetails, c) => ({
		title: `编辑场景 · ${d.chapterTitle ?? c.chapter(d.chapterId)}`,
		rows: [
			row(d.sceneLabel ?? sceneDisplayLabel(d.sceneId), d.summaryText),
			...(d.warningMessages ?? []).map((w) => row('提醒', w)),
		],
	})),
	review_submit: adapt('write', (d: ReviewSubmitDetails) => ({
		title: d.record?.verdict === 'pass' ? '审稿通过' : '审稿需修改',
		rows: d.record
			? [
					row(d.record.chapterTitle, `${d.record.issues.length} 项问题`),
					...d.record.issues.map((issue) =>
						row(
							issue.location ?? '修改建议',
							`${issue.description} · ${issue.suggestion}`,
							issue.citation,
						),
					),
				]
			: [],
	})),
	review_return_to_writer: adapt(
		'write',
		(d: ReviewReturnToWriterDetails, c) => ({
			title: `退回编剧 · ${d.chapterTitle ?? c.chapter(d.chapterId)}`,
			rows: (d.requiredFixes ?? []).map((f) =>
				row(f.location ?? '修改要求', `${f.issue} · ${f.guidance}`),
			),
		}),
	),
	assets_read: adapt('read', assets),
	art_direct: adapt(
		'write',
		(
			d: {
				chapterId: string
				sceneId: string
				directivesApplied: number
				plannedAssetIds: string[]
				sceneUpdated: boolean
			},
			c,
		) => ({
			title: `编排分镜 · ${c.chapter(d.chapterId)}`,
			rows: [
				row(
					sceneDisplayLabel(d.sceneId),
					d.sceneUpdated
						? `已应用 ${d.directivesApplied} 条调度`
						: '场景未变化',
				),
				...d.plannedAssetIds.map((id) => row('待绘制', assetCardLabel(id))),
			],
		}),
	),
	art_paint: adapt('write', (d: Paint, c) => ({
		title: d.checkPassed ? '候选图通过技术校验' : '候选图未通过技术校验',
		rows: [
			picture(d, c),
			row('参考图', `${d.referenceCount} 张`),
			...(d.width && d.height
				? [row('画布尺寸', `${d.width} × ${d.height}`)]
				: []),
		],
	})),
	art_inspect: adapt('write', (d: Inspect, c) => ({
		title: d.awaitingChoice
			? '等待选择候选图'
			: d.placeholderGenerated
				? '已生成占位图'
				: {
						pass: '画面验收通过',
						reject: '画面验收退回',
						desensitize_proposal: '待确认画面调整',
					}[d.verdict],
		rows: [picture(d, c), row('验收意见', d.feedback)],
	})),
	workflow_read_plan: adapt('read', (d: ReadPlanDetails, c) => ({
		title: `查看制作流程 · ${d.chapterId ? c.chapter(d.chapterId) : '本作'}`,
		rows: [
			...(d.workStatus
				? [row('作品状态', WORK_STATUS_LABELS[d.workStatus])]
				: []),
			...steps(d.steps),
		],
	})),
	workflow_update_plan: adapt('write', (d: UpdatePlanDetails) => ({
		title: `更新制作流程 · ${d.scopeLabel}`,
		rows: steps(d.plan?.steps ?? []),
	})),
	workflow_update_work_settings: adapt(
		'write',
		(d: UpdateWorkSettingsDetails) => ({
			title: '更新作品设置',
			rows: [
				row('已修改', d.changedFields.join('、')),
				...(d.settings
					? [
							row(
								'语言与分辨率',
								`${d.settings.targetLanguage} · ${d.settings.resolution}`,
							),
						]
					: []),
			],
		}),
	),
	workflow_control: adapt('write', (d: WorkflowControlDetails) => ({
		title: {
			pause: '已暂停制作',
			resume: '已恢复制作',
			set_priority: '已调整队列优先级',
		}[d.action],
		rows: [
			...(d.work ? [row(d.work.title, WORK_STATUS_LABELS[d.work.status])] : []),
			...(d.priority !== undefined ? [row('优先级', String(d.priority))] : []),
			...(d.reason ? [row('原因', d.reason)] : []),
		],
	})),
	workflow_dispatch: adapt('write', (d: WorkflowDispatchDetails) => ({
		title: d.title,
		rows: [
			row(d.mode === 'executed' ? '执行结果' : '确认内容', d.summary),
			...d.fields.map((f) => row(f.label, f.value)),
		],
	})),
	rules_list: adapt('read', (d: { rules: RoleRuleRecord[] }, c) => ({
		title: scope('查看长期规则', d.rules.length),
		rows: d.rules.map((r) =>
			row(
				[
					role(r.role),
					r.scopeChapterId && c.chapter(r.scopeChapterId),
					r.enabled ? '启用' : '停用',
				]
					.filter(Boolean)
					.join(' · '),
				r.text,
			),
		),
	})),
	rules_write: adapt(
		'write',
		(d: {
			action: 'add' | 'update' | 'toggle' | 'remove'
			enabled?: boolean
			targetRole: RuleRole
			summaryText: string
		}) => ({
			title: {
				add: '新增长期规则',
				update: '修改长期规则',
				toggle: d.enabled ? '启用长期规则' : '停用长期规则',
				remove: '移除长期规则',
			}[d.action],
			rows: [row(role(d.targetRole), d.summaryText)],
		}),
	),
	writer_config_read: adapt('read', (d: { config: WriterConfigSnapshot }) => ({
		title: '查看编剧配置',
		rows: configuration(d.config),
	})),
	writer_config_write: adapt(
		'write',
		(d: { config: WriterConfigSnapshot; changedFields: string[] }) => ({
			title: '更新编剧配置',
			rows: [
				row('已修改', d.changedFields.join('、')),
				...configuration(d.config),
			],
		}),
	),
	crew_delegate: adapt('read', (d: { children: ChildInfo[] }) => ({
		title: scope('子助手核对', d.children.length),
		rows: d.children.map(({ summary, error, coverage }) =>
			row(
				summary,
				error ??
					(coverage
						? `实读 ${coverage.read} / ${coverage.total ?? '未知'} 段 · ${coverage.complete ? '已读完' : '未读完'}`
						: '已返回结论'),
			),
		),
	})),
	crew_sync_report: adapt(
		'sync',
		(d: {
			actorRole: CrewRole
			focusLabel?: string
			summary: string
			changedTargets: string[]
		}) => ({
			title: `${roleDisplayName(d.actorRole)}已同步进展`,
			rows: [
				row(d.focusLabel ?? '进展', d.summary),
				row('涉及对象', `${d.changedTargets.length} 项`),
			],
		}),
	),
	crew_propose_downstream: adapt(
		'write',
		(d: {
			title: string
			summary: string
			proposal: ProposalRecord
			fields: { label: string; value: string }[]
		}) => ({
			title: d.title,
			rows: [
				row('返工提议', d.summary),
				...d.fields.map((f) => row(f.label, f.value)),
			],
		}),
	),
}

export function toolActivity(
	project: DomainProject,
	workId: string,
	name: string,
	details: Record<string, unknown>,
	resolve: (text: string) => string,
	image?: Context['image'],
): Activity | undefined {
	if (!Object.hasOwn(toolActivities, name)) return
	const view = toolActivities[name as keyof typeof toolActivities](details, {
		chapter: (id) => chapterDisplayLabel(project, workId, id),
		candidate: (id) => getAssetCandidate(project, id),
		image,
	})
	if (!view) return
	if (name === 'source_screen_illustrations' && details.action === 'list')
		view.kind = 'read'
	view.cardKind =
		name === 'crew_sync_report'
			? 'sync_notice'
			: name === 'review_submit' ||
					name === 'review_return_to_writer' ||
					name === 'art_inspect'
				? 'review'
				: name === 'art_paint'
					? 'asset_preview'
					: 'tool_result'
	const proposalId =
		details.proposalId ??
		(details.proposal as ProposalRecord | undefined)?.proposalId
	if (typeof proposalId === 'string') {
		const proposal = project.store.getProposal(proposalId)
		if (proposal?.workId === workId) {
			view.proposalId = proposalId
			view.rows.push(row('审批状态', verdict[proposal.status]))
		}
	}
	const clean = (value: string) =>
		resolve(sanitizeCardText(value)).replace(
			/(?:\b(?:Bearer\s+\S+|sk-[\w-]+)|(?:[A-Za-z]:[\\/]|\/(?:home|tmp|Users|var|private)\/|(?:volumes|attachments|candidates)\/)[^\s，。；」]+)/giu,
			'…',
		)
	view.title = clean(view.title)
	for (const item of view.rows) {
		item.label = clean(item.label)
		if (item.value) item.value = clean(item.value)
	}
	return view
}

// Use only current work records for media access. Never open a path supplied
// by a model or attach today's replacement to yesterday's result.
export function activityImages(
	project: DomainProject,
	workId: string,
	copy: CrewHandlerContext['copyProjectImageToCache'],
) {
	const pending: Promise<void>[] = []
	function add(row: Row, item: AssetRecord | AssetCandidate) {
		const isCandidate = 'candidateId' in item
		const stored = isCandidate
			? getAssetCandidate(project, item.candidateId)
			: project.store.getAsset(workId, item.assetId)
		if (!stored || stored.workId !== workId || stored.assetId !== item.assetId)
			return
		if (
			!isCandidate &&
			'currentContent' in stored &&
			stored.currentContent?.contentId !== item.currentContent?.contentId
		)
			return
		pending.push(
			copy(project, stored.filePath).then((path) => {
				if (path) row.cachePath = path
			}),
		)
	}
	return { add, load: () => Promise.all(pending) }
}
