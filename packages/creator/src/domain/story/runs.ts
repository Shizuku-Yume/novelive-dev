import type { StoryRun, StoryRunHead } from '../../contract/story'
import { DomainProjectError } from '../project'
import type { StoryShelf } from './shelf'

const file = (runId: string) => `${runId}.json`

export async function readRun(
	shelf: StoryShelf,
	runId: string,
): Promise<StoryRun> {
	const run = await shelf.read<StoryRun>(file(runId))
	if (!run) throw new DomainProjectError('not_found', '找不到这条走法。', runId)
	return run
}

/** 走过的线，最近的在前。 */
export async function listRuns(shelf: StoryShelf): Promise<StoryRunHead[]> {
	const runs = await Promise.all(
		(await shelf.names())
			.filter((name) => /^[0-9a-f-]{36}\.json$/.test(name))
			.map((name) => readRun(shelf, name.slice(0, -5))),
	)
	return runs
		.map(({ state: _, ...head }) => head)
		.sort((a, b) => b.updatedAt - a.updatedAt)
}

export const saveRun = (shelf: StoryShelf, run: StoryRun) =>
	shelf.write(file(run.runId), run)

export const removeRun = (shelf: StoryShelf, runId: string) =>
	shelf.remove(file(runId))
