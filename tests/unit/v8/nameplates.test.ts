import { formatVersion, projectFiles } from '@novelive/format/model'
import { toPlaybackBeats } from '@novelive/format/playback'
import { compileScript } from '@novelive/format/script'
import { expect, it } from 'vitest'
import { createWriterChapterDraftHook } from '../../../packages/creator/src/crew/roles/writer-flow'
import {
	currentPublicationId,
	publishChapter,
	snapshot,
} from '../../../packages/creator/src/domain/publication'
import { loadPlayerChapter } from '../../../packages/creator/src/project/player'
import { replayScenario } from '../../fixtures/crew-decisions'
import { chapterId, ref, scene, sceneId, workId } from '../../fixtures/v8-k6'
import { scope, workB } from '../../fixtures/work-packages/series'

const character = {
	id: 'guest',
	name: '来客',
	aliases: ['Nora', '陌生人', '女声'],
	status: 'confirmed' as const,
}
const term = {
	id: 'g-nora',
	original: 'Nora',
	written: '诺拉',
	category: '人名',
	status: 'confirmed' as const,
}
it('does not turn a place name, form of address or unconfirmed conflict into a speaker name', () =>
	replayScenario(async (h, p) => {
		await p.write(projectFiles.character(scope, character.id), {
			formatVersion,
			entries: [
				{ ...character, addresses: [{ speakerId: 'other', name: '陌生人' }] },
			],
		})
		await scene(
			p,
			'guest: 你好。 #aaaa\nguest as 陌生人: 等等。 #bbbb\nguest as 女声: 听见了吗？ #cccc',
		)
		await p.write(projectFiles.glossary(scope), {
			formatVersion,
			entries: [
				{ ...term, id: 'place', category: '地名', written: '诺拉港' },
				{ ...term, id: 'address', original: '陌生人', written: '过客' },
				{
					...term,
					id: 'voice',
					original: 'voice',
					written: '女声',
					category: '称呼',
				},
				{ ...term, conflict: '存在另一个译名', status: 'candidate' },
			],
		})
		const before = (
			await p.readFile(projectFiles.scene(ref, sceneId))
		).toString()
		await publishChapter(p, ref, 'production')
		expect(snapshot(p.database, workId, chapterId)?.scene.script).toBe(before)
		expect(
			(await h.call('editor.checkNameplates', { workId })).changes,
		).toEqual([])
	}))

it('uses a directly matching glossary source for implicit names and preserves the performed location', () =>
	replayScenario(async (h, p) => {
		await p.write(projectFiles.character(scope, character.id), {
			formatVersion,
			entries: [{ ...character, name: 'Nora', aliases: ['女声'] }],
		})
		await scene(
			p,
			'guest as 〔门外〕 · Nora: Nora？ #aaaa\nguest as 女声 · 〔门外〕: 是我。 #bbbb',
		)
		await p.write(projectFiles.glossary(scope), {
			formatVersion,
			entries: [{ ...term, category: '专名' }],
		})
		const { impactRef } = await h.call('editor.checkNameplates', { workId })
		await h.call('editor.unifyNameplates', { workId, impactRef })
		const text = (await p.readFile(projectFiles.scene(ref, sceneId))).toString()
		expect(text).toContain(
			'guest as 诺拉 · 〔门外〕: Nora？ #aaaa\nguest as 女声 · 〔门外〕: 是我。 #bbbb',
		)
		expect(snapshot(p.database, workId, chapterId)).toBeUndefined()
	}))

const file = projectFiles.scene(ref, sceneId)
const glossary = projectFiles.glossary(scope)
const opening = 'scene 窗前\nsource p0001-p0001\n\n'
const lines = `guest as Nora · 〔门外〕: Nora: 你认识她？ #aaaa
guest as 陌生人: 等一下。 #bbbb
guest as 女声 · 〔楼上〕: 好了。 #cccc
guest: 是的。 #dddd
other as Nora: 不认识。 #eeee
: Nora 走了。 #ffff`

it('checks both versions across the work and never publishes a newer draft, rewrites another speaker or touches the sibling work', () =>
	replayScenario(async (h, p, b) => {
		await p.write(projectFiles.character(scope, character.id), {
			formatVersion,
			entries: [character],
		})
		await scene(p, lines)
		await scene(p, 'guest (inner) as Nora: 真的吗？ #1234', 'ch-2')
		await publishChapter(p, ref, 'production')
		const before = snapshot(p.database, workId, chapterId)
		await scene(p, lines.replace('是的。', '尚未发布的改动。'))
		p.store.bumpChapterRevision(workId, chapterId)
		const sibling = projectFiles.scene({ ...ref, workId: workB }, sceneId)
		await b.writeFile(sibling, opening + lines)
		await p.write(projectFiles.glossary({ level: 'series' }), {
			formatVersion,
			entries: [{ ...term, written: '系列旧名' }],
		})
		await p.write(glossary, { formatVersion, entries: [term] })
		const review = await h.call('editor.checkNameplates', { workId })
		expect(review.changes).toEqual([
			{
				speakerId: 'guest',
				from: 'Nora',
				to: '诺拉',
				reason: 'glossary',
				chapters: [1, 2],
				saved: 2,
				published: 1,
			},
			{
				speakerId: 'guest',
				from: '来客',
				to: '诺拉',
				reason: 'glossary',
				chapters: [1],
				saved: 1,
				published: 1,
			},
		])
		const input = { workId, impactRef: review.impactRef }
		await expect(
			h.call('editor.unifyNameplates', { ...input, workId: workB }),
		).rejects.toThrow()
		expect((await b.readFile(sibling)).toString()).toBe(opening + lines)
		const { updates } = await h.call('editor.unifyNameplates', input)
		expect(updates.map((item) => item.chapterId)).toEqual([chapterId, 'ch-2'])
		expect(currentPublicationId(p, workId, chapterId)).toBeUndefined()
		expect(snapshot(p.database, workId, 'ch-2')).toBeUndefined()
		expect(
			snapshot(p.database, workId, chapterId)?.publication.publicationId,
		).not.toBe(before?.publication.publicationId)
		expect((await p.readFile(file)).toString()).toContain(
			'guest as 诺拉: 尚未发布的改动。 #dddd',
		)
		const playable = await loadPlayerChapter(p.root, workId, h.cacheDir)
		expect(playable.script).toContain('guest as 诺拉: 是的。 #dddd')
		expect(playable.script).toContain('Nora: 你认识她？ #aaaa')
		expect(playable.script).toContain(': Nora 走了。 #ffff')
		const result = compileScript(playable.script, {
			paragraphIds: playable.chapter.paragraphIds,
			sceneIds: playable.chapter.sceneIds,
			assets: playable.registry.entries,
			speakers: playable.speakers,
		})
		if (!result.ok) throw new Error(JSON.stringify(result.diagnostics))
		expect(
			toPlaybackBeats(chapterId, result.scenes, playable.speakerNames).map(
				({ cue }) => cue.kind === 'text' && cue.text.displayName,
			),
		).toEqual([
			'诺拉 · 〔门外〕',
			'陌生人',
			'女声 · 〔楼上〕',
			'诺拉',
			'Nora',
			undefined,
		])
		const clean = await h.call('editor.checkNameplates', { workId })
		expect(clean.changes).toEqual([])
		expect(
			await h.call('editor.unifyNameplates', {
				workId,
				impactRef: clean.impactRef,
			}),
		).toEqual({ updates: [] })
		await expect(h.call('editor.unifyNameplates', input)).rejects.toThrow()
	}))

it('rejects stale glossary targets and pending edits before touching any chapter; applies the current translation with a manual draft', () =>
	replayScenario(async (h, p) => {
		await p.write(projectFiles.character(scope, character.id), {
			formatVersion,
			entries: [character],
		})
		await scene(p, 'guest as Nora: 第一句。 #aaaa')
		await publishChapter(p, ref, 'production')
		await p.write(glossary, { formatVersion, entries: [term] })
		const review = await h.call('editor.checkNameplates', { workId })
		await p.write(glossary, {
			formatVersion,
			entries: [{ ...term, written: '诺菈' }],
		})
		await expect(
			h.call('editor.unifyNameplates', { workId, impactRef: review.impactRef }),
		).rejects.toThrow()
		const { impactRef } = await h.call('editor.checkNameplates', { workId })
		const { draft } = await h.call('crew.draft.put', {
			workId,
			kind: 'script',
			ownerId: chapterId,
			baseRevision: 1,
			content: {
				scenes: [
					{
						sceneId,
						nvs: opening + 'guest as Nora: 正式改稿。 #aaaa',
						sourceIds: ['p0001'],
					},
				],
			},
		})
		await expect(
			h.call('editor.unifyNameplates', { workId, impactRef }),
		).rejects.toThrow()
		expect((await p.readFile(file)).toString()).toContain(
			'guest as Nora: 第一句。',
		)
		const key = { workId, draftId: draft.draftId }
		const preview = await h.call('editor.previewImpact', key)
		expect(preview.diff[0].after).toContain('guest as 诺菈: 正式改稿。')
		await h.call('editor.applyDraft', { ...key, impactRef: preview.impactRef })
		expect((await p.readFile(file)).toString()).toContain(
			'guest as 诺菈: 正式改稿。',
		)
		expect(snapshot(p.database, workId, chapterId)?.scene.script).toContain(
			'guest as 诺菈: 正式改稿。',
		)
	}))

it('preserves pre-reveal identities, uses an original name without a glossary and normalizes autonomous delivery', () =>
	replayScenario(async (_h, p) => {
		await p.write(projectFiles.character(scope, character.id), {
			formatVersion,
			entries: [
				{ ...character, originalName: 'Nora', revealedChapter: 'ch-2' },
			],
		})
		await scene(p, 'guest as Nora: 等等。 #aaaa')
		await scene(p, 'guest as Nora: 你好。 #bbbb', 'ch-2')
		await publishChapter(p, ref, 'production')
		expect(snapshot(p.database, workId, chapterId)?.scene.script).toContain(
			'guest as Nora: 等等。',
		)
		const second = { ...ref, chapterId: 'ch-2' }
		await publishChapter(p, second, 'production')
		expect(snapshot(p.database, workId, 'ch-2')?.scene.script).toContain(
			'guest: 你好。',
		)
		await p.write(glossary, { formatVersion, entries: [term] })
		const finish = createWriterChapterDraftHook({
			project: p,
			ref: second,
			onSteerFix: (issue) => {
				throw new Error(issue)
			},
		})
		await finish({
			message: {
				role: 'assistant',
				content: [
					{ type: 'text', text: opening + 'guest as Nora: Nora？ #bbbb' },
				],
				api: 'openai-completions',
				provider: 'custom',
				model: 'test',
				usage: {
					input: 0,
					output: 0,
					cacheRead: 0,
					cacheWrite: 0,
					totalTokens: 0,
					cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
				},
				stopReason: 'stop',
				timestamp: 0,
			},
			toolResults: [],
			context: { messages: [] },
			newMessages: [],
		})
		expect(
			(await p.readFile(projectFiles.scene(second, sceneId))).toString(),
		).toContain('guest as 诺拉: Nora？ #bbbb')
	}))
