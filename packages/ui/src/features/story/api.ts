import type {
	CommandInput,
	StoryRun,
	StoryStep,
} from '@novelive/creator/contract'
import { type CompiledScene, compileScript } from '@novelive/format/script'
import type { Run, RunState } from './run'

/** 事件按 `streamId` 认领：每次请求各收各的。 */
function streamed<K extends 'story.view' | 'story.turn'>(
	command: K,
	input: Omit<CommandInput<K>, 'streamId'>,
	listen: (streamId: string) => () => void,
) {
	const streamId = crypto.randomUUID()
	const off = listen(streamId)
	const request = window.novelive.call(command, {
		...input,
		streamId,
	} as CommandInput<K>)
	return { ...request, promise: request.promise.finally(off) }
}

export const api = {
	world: (workId: string) => window.novelive.call('story.world', { workId }),
	hooks: (workId: string) => window.novelive.call('story.hooks', { workId }),
	runs: async (workId: string) =>
		(await window.novelive.call('story.runs', { workId }).promise).runs,
	async load(workId: string, runId: string): Promise<Run> {
		const run = await window.novelive.call('story.load', { workId, runId })
			.promise
		return { runId, role: run.role, state: run.state as RunState }
	},
	save: (workId: string, run: StoryRun) =>
		window.novelive.call('story.save', { workId, run }).promise,
	remove: (workId: string, runId: string) =>
		window.novelive.call('story.remove', { workId, runId }).promise,

	/** 一章编译好的剧本；素材另由世界数据提供。 */
	async chapter(workId: string, chapterId: string): Promise<CompiledScene[]> {
		const { script, chapter, registry, speakers, customMarks } =
			await window.novelive.call('production.playerChapter', {
				workId,
				chapterId,
			}).promise
		let id = 0
		const result = compileScript(script, {
			makeId: (bytes) => (++id).toString(16).padStart(bytes * 2, '0'),
			paragraphIds: chapter.paragraphIds,
			sceneIds: chapter.sceneIds,
			assets: registry.entries,
			speakers,
			customMarks: Object.keys(customMarks),
		})
		if (!result.ok)
			throw new Error(result.diagnostics.map((d) => d.message).join('\n'))
		return result.scenes
	},

	async view(
		input: Omit<CommandInput<'story.view'>, 'streamId'>,
		onLine: (lineId: string, text: string) => void,
	) {
		const { promise } = streamed('story.view', input, (streamId) =>
			window.novelive.on('event', ({ event }) => {
				if (event.type === 'story.view' && event.payload.streamId === streamId)
					onLine(event.payload.lineId, event.payload.text)
			}),
		)
		return (await promise).lines
	},

	turn: (
		input: Omit<CommandInput<'story.turn'>, 'streamId'>,
		onStep: (step: StoryStep) => void,
	) =>
		streamed('story.turn', input, (streamId) =>
			window.novelive.on('event', ({ event }) => {
				if (event.type === 'story.step' && event.payload.streamId === streamId)
					onStep(event.payload.step)
			}),
		),
}
