import type { CommandOutput, DraftContent } from '@novelive/creator/contract'
import { compileEditorScript, editScriptLine } from '@novelive/format/script'
import { call, type Position } from '../source'

export type Editor = CommandOutput<'editor.open'>
export type Raw = NonNullable<DraftContent['scenes']>[number]
export type Line = {
	id: string
	actions: string[]
	speaker: string
	alias: string
	inner: boolean
	kind: 'say' | 'wait' | 'caption'
	body: string
	continuation: boolean
	original?: string
}
export type Scene = {
	sceneId: string
	sourceIds: string[]
	title: string
	lines: Line[]
	prefix: string[]
	suffix: string[]
	newline: string
}

// Keep the original scene text byte-for-byte wherever possible. A stage cue travels with
// its sentence, not with the gap left behind when a block is moved.
const idPattern = /\s+#([\da-f]{4})\s*$/
export function readLine(raw: string, actions: string[], id: string): Line {
	const text = raw.trim().replace(idPattern, '')
	const [, speaker = '', inner, alias = ''] =
		/^([a-z0-9_-]+)(\s+\(inner\))?(?:\s+as\s+([^:]+))?:/.exec(text) ?? []
	const kind = text.startsWith('@wait')
		? 'wait'
		: text.startsWith('@caption')
			? 'caption'
			: 'say'
	const body = text.replace(/^(?:@(?:wait|caption)\b|[^:]*:)\s*/, '')
	const marker = kind === 'caption' ? /\s+wait$/ : /\s+cont$/
	return {
		id,
		actions,
		speaker,
		alias,
		inner: !!inner,
		kind,
		body: body.replace(marker, ''),
		continuation: marker.test(body),
		original: raw,
	}
}
export function readScene({ sceneId, sourceIds, nvs }: Raw): Scene {
	const newline = nvs.includes('\r\n') ? '\r\n' : '\n'
	const raw = nvs.split(newline)
	const source = raw.findIndex((s) => /^\s*source\s/.test(s))
	const title =
		raw
			.find((s) => /^\s*scene\s/.test(s))
			?.trim()
			.slice(6)
			.trim() ?? ''
	let first = source + 1
	while (first < raw.length && !raw[first].trim()) first++
	const prefix = raw.slice(0, first)
	const lines: Line[] = []
	let actions: string[] = []
	for (const row of raw.slice(first)) {
		if (
			!/^\s*(?:@(?:wait|caption)\b|(?:[a-z0-9_-]+(?:\s+\(inner\))?(?:\s+as\s+[^:]+)?)?:)/.test(
				row,
			)
		) {
			actions.push(row)
			continue
		}
		const id = idPattern.exec(row)?.[1] ?? allocate(lines)
		lines.push(readLine(row, actions, id))
		actions = []
	}
	return { sceneId, sourceIds, title, lines, prefix, suffix: actions, newline }
}
export function allocate(lines: Line[]) {
	const ids = new Set(lines.map((l) => l.id))
	for (let i = 0; i <= 65535; i++) {
		const id =
			i < 32 ? crypto.randomUUID().slice(0, 4) : i.toString(16).padStart(4, '0')
		if (!ids.has(id)) return id
	}
	throw new RangeError()
}
export function inserted(lines: Line[], speaker: string, body = ''): Line {
	return {
		id: allocate(lines),
		speaker,
		body,
		kind: 'say',
		alias: '',
		inner: false,
		continuation: false,
		actions: [],
	}
}
export function amend(line: Line, patch: Partial<Line>): Line {
	return { ...line, original: undefined, ...patch }
}
export const changeSpeaker = (line: Line, speaker: string) =>
	amend(line, { speaker, alias: '', kind: 'say', inner: false })
export function lineText(line: Line) {
	if (line.original !== undefined) return line.original
	const { speaker, inner, alias, kind, body, continuation, id } = line
	const head =
		kind !== 'say'
			? '@' + kind
			: speaker +
				(speaker && inner ? ' (inner)' : '') +
				(speaker && alias ? ' as ' + alias : '') +
				':'
	return (
		head +
		(body ? ' ' + body : '') +
		(continuation ? (kind === 'caption' ? ' wait' : ' cont') : '') +
		' #' +
		id
	)
}
export function encode(scene: Scene): Raw {
	const { sceneId, sourceIds } = scene
	return {
		sceneId,
		sourceIds,
		nvs: [
			...scene.prefix,
			...scene.lines.flatMap((line) => [...line.actions, lineText(line)]),
			...scene.suffix,
		].join(scene.newline),
	}
}
export function withSource(scene: Scene, sourceIds: string[]) {
	return {
		...scene,
		sourceIds,
		prefix: scene.prefix.map((row) =>
			/^\s*source\s/.test(row)
				? 'source ' + sourceIds[0] + '-' + sourceIds.at(-1)
				: row,
		),
	}
}
export function withTitle(scene: Scene, title: string) {
	return {
		...scene,
		title,
		prefix: scene.prefix.map((row) =>
			/^\s*scene\s/.test(row) ? 'scene ' + title : row,
		),
	}
}
export function cut(scene: Scene, index: number, title: string) {
	const at = Math.max(
		1,
		Math.min(
			scene.sourceIds.length - 1,
			Math.round((scene.sourceIds.length * index) / scene.lines.length),
		),
	)
	return [
		withSource(
			{ ...scene, lines: scene.lines.slice(0, index), suffix: [''] },
			scene.sourceIds.slice(0, at),
		),
		withSource(
			withTitle(
				{
					...scene,
					sceneId: crypto.randomUUID().slice(0, 8),
					lines: scene.lines.slice(index),
				},
				title,
			),
			scene.sourceIds.slice(at),
		),
	]
}
export function joinLines(lines: Line[], extra: Line[]) {
	const result = [...lines]
	for (const line of extra)
		result.push(
			result.some((l) => l.id === line.id)
				? amend(line, { id: allocate(result) })
				: line,
		)
	return result
}
export function options(editor: Editor) {
	return {
		assets: editor.registry.entries,
		paragraphIds: editor.chapter.paragraphs.map((p) => p.id),
		speakers: Object.keys(editor.speakerNames),
		customMarks: Object.keys(editor.settings.customMarks),
	}
}
export const compile = (editor: Editor, scenes: Scene[]) =>
	compileEditorScript(scenes.map(encode), options(editor))
export const plain = (body: string) => body.replace(/\{\/?[a-z][^}]*\}/g, '')

// Text-only changes can rebase through K4. Structural changes always retain all original
// anchors and the numeric base revision. Never send the editor's content hash as that revision.
export function content(base: Scene[], scenes: Scene[]): DraftContent {
	const edits: NonNullable<DraftContent['edits']> = []
	const all = { scenes: scenes.map(encode) }
	if (scenes.length !== base.length) return all
	for (const [i, scene] of scenes.entries()) {
		const original = base[i]
		if (
			original.sceneId !== scene.sceneId ||
			scene.lines.length !== original.lines.length ||
			encode({ ...scene, lines: original.lines }).nvs !== encode(original).nvs
		)
			return all
		for (const [j, line] of scene.lines.entries()) {
			const prev = original.lines[j]
			const previous = lineText(prev)
			const next = lineText(line)
			if (
				line.id !== prev.id ||
				line.actions.join('\n') !== prev.actions.join('\n') ||
				!idPattern.test(previous)
			)
				return all
			if (previous !== next)
				edits.push({
					sceneId: scene.sceneId,
					edit: {
						kind: 'text',
						lineId: line.id,
						previous: previous.trim(),
						next: next.trim(),
					},
				})
		}
	}
	return { edits }
}
export function restored(editor: Editor, draft?: DraftContent) {
	if (draft?.scenes) return draft.scenes.map(readScene)
	let scenes = editor.chapter.scenes.map(readScene)
	for (const { sceneId, edit } of draft?.edits ?? []) {
		if (edit.kind === 'text') {
			scenes = scenes.map((scene) =>
				scene.sceneId !== sceneId
					? scene
					: {
							...scene,
							lines: scene.lines.map((line) =>
								line.id !== edit.lineId
									? line
									: readLine(edit.next, line.actions, line.id),
							),
						},
			)
		} else {
			const result = editScriptLine(
				scenes.map(encode),
				sceneId,
				edit,
				options(editor),
			)
			scenes = scenes.map((s) =>
				s.sceneId === sceneId ? readScene({ ...s, nvs: result.nvs }) : s,
			)
		}
	}
	return scenes
}
export async function numericRevision({ workId, chapterId }: Position) {
	const page = await call('crew.chapters', { workId })
	while (
		page.nextCursor &&
		!page.rows.some((row) => row.chapterId === chapterId)
	) {
		const more = await call('crew.chapters', {
			workId,
			cursor: page.nextCursor,
		})
		page.rows.push(...more.rows)
		page.nextCursor = more.nextCursor
	}
	const row = page.rows.find((r) => r.chapterId === chapterId)
	if (!row) throw new Error('Missing chapter')
	return row.revision
}
export async function pending(at: Position) {
	const { results } = await call('editor.pendingResults', at)
	return results
}
export type Pending = Awaited<ReturnType<typeof pending>>[number]
export const assetUrl = (path: string) => window.novelive.resourceUrl(path)

// Formal redraws and editor regenerations have separate lifecycles. Restrict formal
// groups to this chapter's actual scene uses; never treat one kind's IDs as the other.
export async function sceneCandidates({ workId, chapterId }: Position) {
	const { targets } = await call('crew.rework.scope', {
		workId,
		chapterIds: [chapterId],
	})
	const groups: SceneGroup[] = []
	for (const { targetId: assetId, uses, failed } of targets) {
		if (failed) continue
		let cursor: string | undefined
		do {
			const result: CommandOutput<'bibleAssets.get'> = await call(
				'bibleAssets.get',
				{ workId, assetId, cursor, limit: 200 },
			)
			for (const groupId of result.candidateGroupIds) {
				const candidates: SceneGroup['candidates'] = []
				let page: string | undefined
				do {
					const list: CommandOutput<'bibleAssets.candidates'> = await call(
						'bibleAssets.candidates',
						{ workId, assetId, groupId, limit: 200, cursor: page },
					)
					candidates.push(
						...list.candidates.filter((c) => c.state === 'pending'),
					)
					page = list.nextCursor ?? undefined
				} while (page)
				if (candidates.length)
					groups.push({
						kind: 'formal',
						assetId,
						groupId,
						candidates,
						sceneId: uses[0].sceneId,
					})
			}
			cursor = result.nextCursor ?? undefined
		} while (cursor)
	}
	return groups
}
export type SceneGroup = {
	kind: 'formal'
	groupId: string
	assetId: string
	sceneId: string
	candidates: CommandOutput<'bibleAssets.candidates'>['candidates']
}
