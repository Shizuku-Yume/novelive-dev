import { arr, bool, obj, opt, str } from '@earendil-works/pi-schema'
import { defineCrewTool, sanitizeCardText } from '../../agent-runtime'
import { chapterDisplayLabel, scriptLabeler } from '../../domain/assets'
import { readableLine, readChapterScripts } from '../../domain/script'
import type { ScriptToolsContext } from './script'

const MAX_HITS = 80

const schema = obj({
	query: str({
		minLength: 1,
		description: '要找的字句、角色编号或素材编号。',
	}),
	regex: opt(
		bool({
			description:
				'把 query 当正则。可以匹配台词本身（^\\d+$ 找只有数字的旁白），也可以匹配整行（^emilia: 找她的台词）。',
		}),
	),
	chapterIds: opt(
		arr(str({ minLength: 1 }), { description: '只查这几章；不填就是全书。' }),
	),
})

export interface ScriptSearchDetails {
	query: string
	total: number
	hits: {
		chapterId: string
		sceneId: string
		lineId?: string
		text: string
		/** 给创作者看的写法：编号换成人名。 */
		shown: string
	}[]
	errorMessage?: string
}

export function createScriptSearchTool(ctx: ScriptToolsContext) {
	return defineCrewTool<typeof schema, ScriptSearchDetails>({
		name: 'script_search',
		label: '检索剧本',
		description:
			'在全书剧本里找一句话、一个词、某人的台词或某张素材的用处，返回章节、场次和句子编号，可以直接拿去给 edit_scene 用。',
		parameters: schema,
		executionMode: 'parallel',
		replay: 'safe',
		async execute(_id, { query, regex, chapterIds }) {
			let pattern: RegExp | undefined
			try {
				pattern = regex ? new RegExp(query, 'iu') : undefined
			} catch {
				const errorMessage = '正则写法无效，改一下再查。'
				return {
					content: [{ type: 'text', text: errorMessage }],
					details: { query, total: 0, hits: [], errorMessage },
					isError: true,
				}
			}
			const needle = query.toLocaleLowerCase()
			const found = (text: string) =>
				pattern ? pattern.test(text) : text.toLocaleLowerCase().includes(needle)
			const only = chapterIds?.length ? new Set(chapterIds) : undefined
			let hits: ScriptSearchDetails['hits'] = []
			const others: typeof hits = []
			const label = scriptLabeler(ctx.project, ctx.workId)
			let total = 0
			for (const chapter of ctx.project.store.listChapters(ctx.workId)) {
				const into = !only || only.has(chapter.chapterId) ? hits : others
				const { scenes } = await readChapterScripts(ctx.project, {
					volumeId: chapter.volumeId,
					workId: ctx.workId,
					chapterId: chapter.chapterId,
				})
				for (const { sceneId, source } of scenes)
					for (const line of source.split(/\r?\n/)) {
						if (!line.trim() || /^source\s/.test(line)) continue
						const [, text = line, lineId] =
							/^(.*?)(?:\s+#([\da-f]{4}))?\s*$/.exec(line) ?? []
						const body = /^@|^scene\s/.test(text)
							? text
							: text.slice(text.indexOf(':') + 1).trim()
						if (!found(body) && !found(text)) continue
						if (into === hits) total += 1
						if (into.length < MAX_HITS)
							into.push({
								chapterId: chapter.chapterId,
								sceneId,
								lineId,
								text,
								shown:
									readableLine(text, label) || text.replace(/^scene\s+/, ''),
							})
					}
			}
			// 记错章节很常见：指定的章里没有，就给出其他章的。
			const elsewhere = !total && others.length > 0
			if (elsewhere) {
				hits = others
				total = others.length
			}
			const rows: string[] = []
			let at = ''
			for (const hit of hits) {
				const here = `${chapterDisplayLabel(ctx.project, ctx.workId, hit.chapterId)}（${hit.chapterId}）场景 ${hit.sceneId}`
				if (here !== at) rows.push(`--- ${here}`)
				at = here
				rows.push(`${hit.text}${hit.lineId ? ` #${hit.lineId}` : ''}`)
			}
			return {
				content: [
					{
						type: 'text',
						text: [
							total
								? `${elsewhere ? '指定的章里没有，在其他章找到了。' : ''}找到 ${total} 处${total > hits.length ? `，先列前 ${hits.length} 处；用 chapterIds 分章查其余的` : ''}：`
								: '剧本里没有找到。',
							...rows,
						].join('\n'),
					},
				],
				details: { query, total, hits },
			}
		},
		present(args, result, { status }) {
			const details = result?.details
			return {
				kind: 'tool_result',
				status: status === 'error' ? 'error' : 'success',
				title: '检索剧本',
				summary: sanitizeCardText(
					details?.errorMessage ??
						`「${details?.query ?? args.query}」找到 ${details?.total ?? 0} 处。`,
				),
			}
		},
	})
}
