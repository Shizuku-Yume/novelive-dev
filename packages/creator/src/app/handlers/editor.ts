import type { CommandInput } from '../../contract'
import { applyDraft, previewImpact } from '../../domain/impact'
import { applySessionEffects } from './proposals'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'

export const impactHandlerModule: CapabilityHandlerModule<CrewHandlerContext> =
	{
		capability: 'impact',
		register(registry, ctx) {
			const preview = (i: CommandInput<'editor.previewImpact'>) =>
				ctx.runWrapped(async () =>
					previewImpact(await ctx.openProjectForWork(i.workId), i),
				)
			const apply = (i: CommandInput<'editor.applyDraft'>) =>
				ctx.runWrapped(async () => {
					const p = await ctx.openProjectForWork(i.workId)
					const { receipt, demands, abortSessionIds } = await applyDraft(p, i)
					if (abortSessionIds.length)
						applySessionEffects(ctx, p, i.workId, {
							front: false,
							abortSessionIds,
						})
					if (demands.length) {
						const scheduler = ctx.ensureScheduler(i.workId, p)
						for (const demand of demands)
							scheduler.queue.enqueue(i.workId, { demand, autoStart: false })
						if (ctx.deps.resolveModel) scheduler.queue.advance()
					}
					return receipt
				})
			registry.register('editor.previewImpact', preview)
			registry.register('workflow.stage.preview', preview)
			registry.register('editor.applyDraft', apply)
			registry.register('workflow.stage.apply', apply)
		},
	}
