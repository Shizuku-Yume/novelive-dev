/**
 * Crew app command handler registry.
 * Convention: adding a new capability to the crew runtime requires adding ONLY
 * one entry to `CREW_HANDLER_MODULES` below.
 */
import { registerCapabilityHandlers } from '../../registry'
import { bibleAssetsHandlerModule } from './bible-assets'
import { canvasHandlerModule } from './canvas'
import { crewHandlerModule } from './crew'
import { proposalsHandlerModule } from './proposals'
import { sessionsHandlerModule } from './sessions'
import { sourceHandlerModule } from './source'
import type {
	CapabilityHandlerModule,
	CommandRegistryLike,
	CrewCommandHandlers,
	CrewHandlerContext,
} from './types'
import { workSettingsHandlerModule } from './work-settings'
import { workflowHandlerModule } from './workflow'

export {
	CREW_TOOL_DISPLAY_OPTIONS,
	inferAssetKindFromId,
	readWorkMemberOverrides,
	resolveCardDisplayText,
	stripRawErrorFromCard,
} from './dto'
export {
	recordExternalAssetReplaced,
	recordManualChapterSave,
} from './external-sync'
export { approveCrewProposal, executeProposalAction } from './proposals'
export type {
	CapabilityHandlerModule,
	CommandRegistryLike,
	CrewAppDependencies,
	CrewCommandHandlers,
	CrewCommandName,
	CrewCommandRegistryLike,
	CrewHandlerContext,
	CrewResolvedModelTarget,
	WorkTurn,
} from './types'

export const CREW_HANDLER_MODULES: readonly CapabilityHandlerModule<CrewHandlerContext>[] =
	[
		crewHandlerModule,
		sessionsHandlerModule,
		proposalsHandlerModule,
		workflowHandlerModule,
		canvasHandlerModule,
		workSettingsHandlerModule,
		bibleAssetsHandlerModule,
		sourceHandlerModule,
	]

export function registerCrewHandlers(
	registry: CommandRegistryLike,
	ctx: CrewHandlerContext,
) {
	return registerCapabilityHandlers(registry, CREW_HANDLER_MODULES, ctx)
}

export function collectCrewHandlers(
	ctx: CrewHandlerContext,
): CrewCommandHandlers {
	const handlers: Record<
		string,
		(input: unknown, signal: AbortSignal) => Promise<unknown>
	> = {}
	const collector: CommandRegistryLike = {
		register(name, handler) {
			handlers[name] = async (input, signal) =>
				await handler(input as never, signal)
		},
	}
	registerCrewHandlers(collector, ctx)
	return handlers as unknown as CrewCommandHandlers
}
