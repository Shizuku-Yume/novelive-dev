import { registerStyleLibraryCommands } from '../../style-library/commands'
import type { CapabilityHandlerModule, HostHandlerContext } from './types'

export const styleLibraryHostModule: CapabilityHandlerModule<HostHandlerContext> =
	{
		capability: 'styleLibrary',
		register(registry, ctx) {
			registerStyleLibraryCommands(registry, {
				dataDir: ctx.dataDir,
				config: ctx.config,
				publish: (envelope) => ctx.publish(envelope),
				trashItems: ctx.trashItems,
				strictReplayOptions: () => ctx.strictReplayOptions(),
			})
		},
	}
