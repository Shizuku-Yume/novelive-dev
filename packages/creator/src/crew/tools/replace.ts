import { arr, bool, obj, opt, str } from '@earendil-works/pi-schema'
import { type ProjectScope, projectFiles } from '@novelive/format/model'
import {
	defineCrewTool,
	recordExecutedAction,
	sanitizeCardText,
} from '../../agent-runtime'
import { chapterDisplayLabel, scriptLabeler } from '../../domain/assets'
import {
	applyManualBibleEdit,
	type BibleCollectionName,
	type ManualBibleEditInput,
	resolveInheritedBible,
} from '../../domain/bible'
import {
	readChapterScripts,
	saveSceneScript,
	scriptChange,
} from '../../domain/script'
import { COLLECTION_LABELS } from './bible/constants'
import type { ScriptToolsContext } from './script'

const schema = obj({
	find: str({ minLength: 1, description: '现在的写法，逐字匹配。' }),
	replace: str({ description: '换成的写法；填空字符串就是删掉。' }),
	chapterIds: opt(
		arr(str({ minLength: 1 }), {
			description: '只换这几章；不填就是全书。',
		}),
	),
	bible: opt(
		bool({ description: '设定集里也一起换，默认换；只改台词时填 false。' }),
	),
})

export interface TextReplaceDetails {
	find: string
	replace: string
	count: number
	chapterIds: string[]
	chapters: { chapterId: string; title: string; count: number }[]
	entries: { collection: string; name: string }[]
	proposalId?: string
	errorMessage?: string
}

// 编号、出处、原文引文和文件路径不是给人看的称呼，不能跟着改。
const FIXED_KEY =
	/(?:^|[a-z])(?:Ids?|Chapter)$|^(?:id|from|to|path|original|originalName|quote|aliases|sources?|status|evidence)$/

const LINE =
	/^((?:@caption\s+)|(?:[\w-]*(?:\s+\(inner\))?))(\s+as\s+[^:]+)?(:?)(.*?)(\s+#[\da-f]{4})?$/

/** 字母写成的名字按整词换，不碰 Remember 里的 Rem。 */
function matcher(find: string) {
	const word = /[\p{Script=Latin}\d]/u
	const text = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
	return new RegExp(
		`${word.test(find[0]) ? '(?<![\\p{Script=Latin}\\d])' : ''}${text}${word.test(find.at(-1) ?? '') ? '(?![\\p{Script=Latin}\\d])' : ''}`,
		'gu',
	)
}

/** 只换场名、显示名、台词和旁白，不动说话人编号与演出指令。 */
function replaceInScene(source: string, swap: (text: string) => string) {
	return source
		.split('\n')
		.map((line) => {
			const [, title] = /^scene[ \t]+(.+)$/.exec(line) ?? []
			if (title) return `scene ${swap(title)}`
			if (/^\s*$|^source\s|^@(?!caption\b)/.test(line)) return line
			const [, head, alias = '', colon, body, id = ''] = LINE.exec(line) ?? []
			if (head === undefined || (!colon && !head.startsWith('@'))) return line
			return `${head}${swap(alias)}${colon}${swap(body)}${id}`
		})
		.join('\n')
}

/** 卡片里只摆改动前后几个字，一眼看出换了什么。 */
function excerpt(text: string, at: number, length: number) {
	const from = Math.max(at - 10, 0)
	const to = at + length + 14
	return `${from ? '…' : ''}${text.slice(from, to)}${to < text.length ? '…' : ''}`
}

function replaceInEntry<T>(value: T, swap: (text: string) => string): T {
	if (typeof value === 'string') return swap(value) as T
	if (Array.isArray(value))
		return value.map((item) => replaceInEntry(item, swap)) as T
	if (value && typeof value === 'object')
		return Object.fromEntries(
			Object.entries(value).map(([key, item]) => [
				key,
				FIXED_KEY.test(key) ? item : replaceInEntry(item, swap),
			]),
		) as T
	return value
}

export function createTextReplaceTool(ctx: ScriptToolsContext) {
	const { project, workId, volumeId } = ctx
	return defineCrewTool<typeof schema, TextReplaceDetails>({
		name: 'text_replace',
		label: '全书替换文字',
		description:
			'把一个称呼、人名、地名、译名或用词在剧本和设定集里统一换成另一个，直接生效，不重写章节。改名、统一译名时用这个，不要逐句改，也不要派重写。原文不受影响。同一个人有几种叫法时，每种叫法各换一次。',
		parameters: schema,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, params, signal) {
			const { find, replace } = params
			const pattern = matcher(find)
			let hits = 0
			const swap = (text: string) =>
				text.replace(pattern, () => {
					hits++
					return replace
				})
			const work = await project.readOptional(
				projectFiles.work(volumeId, workId),
			)
			const customMarks = Object.keys(work?.settings.customMarks ?? {})
			const label = scriptLabeler(project, workId)
			const chapters: TextReplaceDetails['chapters'] = []
			const before: string[] = []
			const after: string[] = []
			const only = params.chapterIds && new Set(params.chapterIds)
			for (const chapter of project.store.listChapters(workId)) {
				if (only && !only.has(chapter.chapterId)) continue
				const ref = { volumeId, workId, chapterId: chapter.chapterId }
				const doc = await project.readOptional(projectFiles.chapter(ref))
				if (!doc?.sceneIds.length) continue
				const start = hits
				const { scenes } = await readChapterScripts(project, ref)
				for (const { sceneId, source } of scenes) {
					const next = replaceInScene(source, swap)
					if (next === source) continue
					await saveSceneScript(project, {
						ref,
						sceneId,
						source: next,
						actor: ctx.role,
						customMarks,
						signal,
					})
					const old = source.split('\n')
					for (const [i, line] of next.split('\n').entries()) {
						if (line === old[i] || before.length >= 4) continue
						const change = scriptChange(old[i], line, label)
						if (!change.before) continue
						const at = Math.max(change.before.search(pattern), 0)
						before.push(excerpt(change.before, at, find.length))
						after.push(excerpt(change.after, at, replace.length))
					}
				}
				if (hits > start)
					chapters.push({
						chapterId: chapter.chapterId,
						title: chapterDisplayLabel(project, workId, chapter.chapterId),
						count: hits - start,
					})
			}
			const entries: TextReplaceDetails['entries'] = []
			if (params.bible !== false && !only) {
				const target = { volumeId, workId }
				const bible = await resolveInheritedBible(project, {
					level: 'work',
					...target,
				})
				for (const collection of Object.keys(
					bible.provenance,
				) as BibleCollectionName[])
					for (const entry of bible[collection]) {
						const start = hits
						const next = replaceInEntry(entry, swap)
						if (hits === start) continue
						// 旧名留作别名：原文里还是那样叫。
						if (
							'aliases' in next &&
							'name' in entry &&
							next.name !== entry.name &&
							!next.aliases.includes(entry.name)
						)
							next.aliases = [...next.aliases, entry.name]
						const level = bible.provenance[collection][entry.id]
						const targetScope: ProjectScope =
							level === 'series'
								? { level }
								: level === 'volume'
									? { level, volumeId }
									: { level: 'work', ...target }
						await applyManualBibleEdit(project, {
							collection,
							target,
							entry: next,
							targetScope,
							actor: ctx.role,
							sessionId: ctx.sessionId,
							keepArt: true,
							signal,
						} as ManualBibleEditInput)
						entries.push({
							collection: COLLECTION_LABELS[collection],
							name:
								'name' in next
									? next.name
									: 'written' in next
										? next.written
										: '条目',
						})
					}
			}
			const details = {
				find,
				replace,
				count: hits,
				chapterIds: chapters.map((c) => c.chapterId),
				chapters,
				entries,
			}
			if (!hits)
				return {
					content: [
						{
							type: 'text',
							text: `剧本和设定里都没有「${find}」，没有改动。换一种写法再找，或先读剧本确认。`,
						},
					],
					details,
				}
			const summary = [
				...chapters.map((c) => `${c.title} ${c.count} 处`),
				...(entries.length ? [`设定集 ${entries.length} 条`] : []),
			].join('，')
			const { proposal } = recordExecutedAction(project, {
				workId,
				sessionId: ctx.sessionId,
				actionKind: 'text_replace',
				targetKind: 'work',
				targetId: workId,
				targetRevision: project.store.getWork(workId)?.revision ?? 1,
				title: `全书替换 · ${find} → ${replace || '（删去）'}`,
				summary,
				change: {
					kind: 'text',
					before: before.join('\n'),
					after: after.join('\n'),
				},
			})
			return {
				content: [
					{
						type: 'text',
						text: `「${find}」已换成「${replace}」：${summary}。`,
					},
				],
				details: { ...details, proposalId: proposal.proposalId },
			}
		},
		present(args, result, { status }) {
			const details = result?.details
			return {
				kind: 'tool_result',
				status: status === 'error' || result?.isError ? 'error' : status,
				title: '全书替换文字',
				summary: sanitizeCardText(
					details
						? details.count
							? `「${args.find}」→「${args.replace}」，共 ${details.count} 处。`
							: `没有找到「${args.find}」。`
						: `正在把「${args.find}」换成「${args.replace}」…`,
				),
			}
		},
	})
}
