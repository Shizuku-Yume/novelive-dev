import { formatVersion, projectFiles } from '@novelive/format/model'
import { expect, it } from 'vitest'
import { createTextReplaceTool } from '../../../packages/creator/src/crew/tools/replace'
import { publishChapter } from '../../../packages/creator/src/domain/publication'
import { loadPlayerChapter } from '../../../packages/creator/src/project/player'
import { replayScenario } from '../../fixtures/crew-decisions'
import { chapterId, ref, sceneId, volumeId, workId } from '../../fixtures/v8-k6'

it('改名换掉台词、显示名和设定，不碰编号、别名与原名，已发布章节的名牌立即跟上', () =>
	replayScenario(async (h, p) => {
		const file = projectFiles.character(
			{ level: 'work', workId, volumeId },
			'rem',
		)
		await p.write(file, {
			formatVersion,
			entries: [
				{
					id: 'rem',
					name: 'Rem',
					originalName: 'Rem',
					aliases: [],
					status: 'confirmed',
					identity: 'Rem is a maid.',
				},
			],
		})
		const path = projectFiles.scene(ref, sceneId)
		await p.writeFile(
			path,
			'scene Rem 的早晨\nsource p0001-p0001\n\nrem: Remember me. #1111\nrem (inner) as Rem 的影子: 我是 Rem。 #2222\n: Rem走了。 #3333\n',
		)
		expect((await publishChapter(p, ref, 'production')).changed).toBe(true)
		const { session } = await h.call('session.open', {
			workId,
			role: 'producer',
			anchorKind: 'work',
			anchorId: workId,
		})
		const result = await createTextReplaceTool({
			project: p,
			workId,
			volumeId,
			role: 'producer',
			sessionId: session.sessionId,
		}).execute('rename', { find: 'Rem', replace: '雷姆' })
		expect(result.details).toMatchObject({ count: 6, chapterIds: [chapterId] })
		expect((await p.readFile(path)).toString()).toBe(
			'scene 雷姆 的早晨\nsource p0001-p0001\n\nrem: Remember me. #1111\nrem (inner) as 雷姆 的影子: 我是 雷姆。 #2222\n: 雷姆走了。 #3333\n',
		)
		expect((await p.read(file)).entries[0]).toMatchObject({
			id: 'rem',
			name: '雷姆',
			originalName: 'Rem',
			aliases: ['Rem'],
			identity: '雷姆 is a maid.',
		})
		const played = await loadPlayerChapter(p.root, workId, p.root)
		expect(played.speakerNames.rem).toBe('雷姆')
	}))
