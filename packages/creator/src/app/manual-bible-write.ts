import { patchBibleEntry } from '../bible/editing/patch-entry'
import type { CommandInput, CommandOutput } from '../contract'
import {
	applyManualBibleEdit,
	type BibleCollectionName,
	type DomainProject,
} from '../domain'
import type { Project } from '../project'

export type ManualBibleWriteRequest =
	| {
			readonly mode: 'patch'
			readonly project: Project
			readonly input: CommandInput<'bible.patch'>
			readonly onChanged: (change: {
				workId: string
				volumeId?: string
				reason: 'patch'
			}) => void
	  }
	| {
			readonly mode: 'entry'
			readonly project: DomainProject
			readonly volumeId: string
			readonly input: CommandInput<'bibleAssets.updateEntry'>
			readonly onChanged: (change: {
				workId: string
				volumeId: string
				reason: 'patch'
			}) => void
	  }

/**
 * Unified entry point for all manual bible edit writes across both host
 * (`bible.patch`) and crew (`bibleAssets.updateEntry`) command handlers.
 */
export async function executeManualBibleWrite(
	request: Extract<ManualBibleWriteRequest, { mode: 'patch' }>,
): Promise<CommandOutput<'bible.patch'>>
export async function executeManualBibleWrite(
	request: Extract<ManualBibleWriteRequest, { mode: 'entry' }>,
): Promise<CommandOutput<'bibleAssets.updateEntry'>>
export async function executeManualBibleWrite(
	request: ManualBibleWriteRequest,
): Promise<
	CommandOutput<'bible.patch'> | CommandOutput<'bibleAssets.updateEntry'>
> {
	if (request.mode === 'patch') {
		const result = await patchBibleEntry(request.project, request.input)
		request.onChanged({
			workId: request.input.workId,
			volumeId: request.input.volumeId,
			reason: 'patch',
		})
		return result
	}

	const { project, volumeId, input, onChanged } = request
	const targetScope =
		input.targetScope === 'series'
			? ({ level: 'series' } as const)
			: input.targetScope === 'volume'
				? ({ level: 'volume', volumeId } as const)
				: ({
						level: 'work',
						volumeId,
						workId: input.workId,
					} as const)
	const editResult = await applyManualBibleEdit(project, {
		collection: input.collection as BibleCollectionName,
		target: { volumeId, workId: input.workId },
		entry: input.entry,
		targetScope,
		actor: 'user',
	} as Parameters<typeof applyManualBibleEdit>[1])
	onChanged({
		workId: input.workId,
		volumeId,
		reason: 'patch',
	})
	return {
		collection: input.collection,
		entry:
			editResult.entry as CommandOutput<'bibleAssets.updateEntry'>['entry'],
		scopeLevel: editResult.scope.level,
		workRevision: editResult.workRevision,
		staleAssetIds: editResult.staleAssetIds,
	}
}
