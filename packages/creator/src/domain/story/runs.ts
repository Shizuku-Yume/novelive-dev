import type { StoryRun, StoryRunHead } from '../../contract/story'
import type { DomainProject } from '../project'

const directory = (workId: string) => `stories/${workId}`
const file = (workId: string, runId: string) =>
	`${directory(workId)}/${runId}.json`

export async function readRun(
	project: DomainProject,
	workId: string,
	runId: string,
): Promise<StoryRun> {
	return JSON.parse(
		(await project.readFile(file(workId, runId))).toString('utf8'),
	)
}

/** 走过的线，最近的在前。 */
export async function listRuns(
	project: DomainProject,
	workId: string,
): Promise<StoryRunHead[]> {
	if (!(await project.exists(directory(workId)))) return []
	const names = await project.listDirectory(directory(workId))
	const runs = await Promise.all(
		names
			.filter((name) => /^[0-9a-f-]{36}\.json$/.test(name))
			.map((name) => readRun(project, workId, name.slice(0, -5))),
	)
	return runs
		.map(({ state: _, ...head }) => head)
		.sort((a, b) => b.updatedAt - a.updatedAt)
}

export const saveRun = (
	project: DomainProject,
	workId: string,
	run: StoryRun,
) => project.writeFile(file(workId, run.runId), JSON.stringify(run))

export const removeRun = (
	project: DomainProject,
	workId: string,
	runId: string,
) => project.removeFile(file(workId, runId))
