import { arr, bool, opt, str } from '@earendil-works/pi-schema'
import { type ChapterRef, projectFiles } from '@novelive/format/model'
import type { CrewRole, DomainProject } from '../../domain/project'
import {
	readChapterScripts,
	saveSceneScript,
	validateSceneScript,
} from '../../domain/script'

const LINE_ID_SUFFIX_RE = /\s+#([0-9a-f]{4})$/
const NORMALIZED_LINE_ID_RE = /^[0-9a-f]{4}$/

/** 逐句改法：替换本句、在其后插入、删除本句。编剧、制片与审稿共用。 */
export const lineEditFields = {
	newLine: opt(
		str({
			description: '替换本句，写成与剧本相同的格式。',
		}),
	),
	insertBefore: opt(
		arr(
			str({
				description:
					'插在本句之前的一行或多行。要在开口前换表情，把 @face 写在这里。',
			}),
		),
	),
	insertAfter: opt(arr(str({ description: '插在本句之后的一行或多行。' }))),
	remove: opt(bool()),
}

export interface EditSceneOperation {
	lineId: string
	newLine?: string
	insertBefore?: string[]
	insertAfter?: string[]
	remove?: boolean
}

function splitLines(text: string) {
	return text
		.split('\n')
		.map((line) => line.replace(LINE_ID_SUFFIX_RE, '').trim())
		.filter(Boolean)
}

/** 同一句拆成几条改时合在一起：演出指令都留，正文以后写的为准。 */
function joinNewLines(prior?: string, next?: string) {
	if (prior === undefined || next === undefined) return next ?? prior
	const lines = splitLines(prior)
	return [
		...(splitLines(next).some((line) => !line.startsWith('@'))
			? lines.filter((line) => line.startsWith('@'))
			: lines),
		next,
	].join('\n')
}

export function applyLineEdits(
	existingSource: string,
	edits: readonly EditSceneOperation[],
	sceneId: string,
): { ok: true; source: string } | { ok: false; message: string } {
	const rawLines = existingSource.replace(/\r\n/g, '\n').split('\n')
	if (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') {
		rawLines.pop()
	}

	const indexByLineId = new Map<string, number>()
	for (let i = 0; i < rawLines.length; i += 1) {
		const match = LINE_ID_SUFFIX_RE.exec(rawLines[i])
		if (match?.[1]) {
			indexByLineId.set(match[1], i)
		}
	}

	const opsByIndex = new Map<number, EditSceneOperation>()
	for (const op of edits) {
		const normalizedId = op.lineId.trim().replace(/^#/, '').toLowerCase()
		if (!NORMALIZED_LINE_ID_RE.test(normalizedId)) {
			return {
				ok: false,
				message: `句子编号「${op.lineId}」格式无效，应为 4 位十六进制编号（例如 a1b2）。`,
			}
		}
		const lineIndex = indexByLineId.get(normalizedId)
		if (lineIndex === undefined) {
			return {
				ok: false,
				message: `在场景「${sceneId}」中找不到句子编号「#${normalizedId}」。这一场现有：\n${[
					...indexByLineId,
				]
					.map(([id, i]) => `#${id} ${rawLines[i].slice(0, 24)}`)
					.join('\n')}`,
			}
		}
		const prior = opsByIndex.get(lineIndex)
		opsByIndex.set(lineIndex, {
			lineId: normalizedId,
			newLine: joinNewLines(prior?.newLine, op.newLine),
			insertBefore: [
				...(prior?.insertBefore ?? []),
				...(op.insertBefore ?? []),
			],
			insertAfter: [...(prior?.insertAfter ?? []), ...(op.insertAfter ?? [])],
			remove: prior?.remove || op.remove,
		})
	}

	const nextLines: string[] = []
	for (let i = 0; i < rawLines.length; i += 1) {
		const op = opsByIndex.get(i)
		if (!op) {
			nextLines.push(rawLines[i])
			continue
		}

		for (const inserted of op.insertBefore ?? [])
			nextLines.push(...splitLines(inserted))

		if (op.remove) {
			// Skip original line when removing
		} else if (op.newLine !== undefined) {
			// 一句可以连着写演出指令和正文；编号留给最后一行正文。
			const lines = splitLines(op.newLine)
			const own = lines.findLastIndex((line) => !line.startsWith('@'))
			for (const [index, line] of lines.entries())
				nextLines.push(index === own ? `${line} #${op.lineId}` : line)
			// 只写了演出指令：放在本句之前，原句不丢。
			if (own < 0) nextLines.push(rawLines[i])
		} else {
			nextLines.push(rawLines[i])
		}

		for (const inserted of op.insertAfter ?? [])
			nextLines.push(...splitLines(inserted))
	}

	return {
		ok: true,
		source: `${nextLines.join('\n')}\n`,
	}
}

/** 审稿附带的逐句改法，已定位到场次。 */
export interface SceneLineFix extends EditSceneOperation {
	sceneId: string
}

/**
 * 把逐句改法套到现稿并校验，返回有变化的场次。提交时先跑一遍，
 * 有错当场退给审稿改；写入时再跑一遍，以当时的现稿为准。
 */
async function applyFixes(
	project: DomainProject,
	ref: ChapterRef,
	fixes: readonly SceneLineFix[],
) {
	const { scenes } = await readChapterScripts(project, ref)
	const work = await project.readOptional(
		projectFiles.work(ref.volumeId, ref.workId),
	)
	const customMarks = Object.keys(work?.settings.customMarks ?? {})
	const errors: string[] = []
	const changed: { sceneId: string; source: string }[] = []
	for (const [sceneId, edits] of Map.groupBy(fixes, (fix) => fix.sceneId)) {
		const scene = scenes.find((row) => row.sceneId === sceneId)
		if (!scene) {
			errors.push(`本章没有场景「${sceneId}」。`)
			continue
		}
		const next = applyLineEdits(scene.source, edits, sceneId)
		if (!next.ok) {
			errors.push(next.message)
			continue
		}
		const checked = validateSceneScript(next.source, { customMarks })
		if (!checked.ok)
			errors.push(
				...checked.errors.map(
					(e) => `场景「${sceneId}」改后第 ${e.line} 行：${e.message}`,
				),
			)
		else if (next.source !== scene.source)
			changed.push({ sceneId, source: next.source })
	}
	return { errors, changed, customMarks }
}

export async function checkLineFixes(
	project: DomainProject,
	ref: ChapterRef,
	fixes: readonly SceneLineFix[],
) {
	return (await applyFixes(project, ref, fixes)).errors
}

/** 逐条试写，挑出能写进现稿的改法。 */
export async function writableLineFixes(
	project: DomainProject,
	ref: ChapterRef,
	fixes: readonly SceneLineFix[],
) {
	const writable: SceneLineFix[] = []
	for (const fix of fixes) {
		const { errors } = await applyFixes(project, ref, [...writable, fix])
		if (!errors.length) writable.push(fix)
	}
	return writable
}

/** 写入审稿改法，返回写入后的章节版本。 */
export async function saveLineFixes(
	project: DomainProject,
	ref: ChapterRef,
	fixes: readonly SceneLineFix[],
	actor: CrewRole,
	signal?: AbortSignal,
) {
	const { errors, changed, customMarks } = await applyFixes(project, ref, fixes)
	if (errors.length) throw new Error(errors.join('；'))
	for (const { sceneId, source } of changed)
		await saveSceneScript(project, {
			ref,
			sceneId,
			source,
			actor,
			customMarks,
			assignLineIds: true,
			signal,
		})
	return changed.length
}
