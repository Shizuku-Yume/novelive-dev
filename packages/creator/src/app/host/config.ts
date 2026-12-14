import type { CapabilityHandlerModule, HostHandlerContext } from './types'

export const configHostModule: CapabilityHandlerModule<HostHandlerContext> = {
	capability: 'config',
	register(registry, ctx) {
		registry.register('config.get', () => ctx.config.get())
		registry.register(
			'config.preflight',
			async ({ workId, planRevision, chapterId }, signal) => {
				if (!workId) {
					if (planRevision || chapterId)
						throw { code: 'validation', message: '请指定需要预检的作品。' }
					return ctx.config.preflight()
				}
				const handlers = ctx.crewApp.getHandlers()
				const plan = await handlers['workflow.get'](
					{ workId, chapterId },
					signal,
				)
				if (planRevision && planRevision !== plan.planRevision)
					throw {
						code: 'stale_revision',
						message: '流程已更新，请按最新版本预检。',
					}
				const { bindings } = await handlers['crew.memberModel.list'](
					{ workId },
					signal,
				)
				const work = Object.fromEntries(
					bindings.filter((b) => b.binding).map((b) => [b.role, b.binding!]),
				)
				const tools = new Map<string, Set<string>>()
				for (const role of new Set(
					plan.steps.filter((step) => step.enabled).map((s) => s.role),
				)) {
					const view = await handlers['crew.roleSettings.get'](
						{ workId, role },
						signal,
					)
					tools.set(
						role,
						new Set(view.tools.filter((t) => !t.enabled).map((t) => t.name)),
					)
				}
				return ctx.config.preflight({
					work,
					planRevision: plan.planRevision,
					steps: plan.steps
						.filter((s) => s.enabled)
						.map(({ stepId, role, modelBinding, capabilities }) => ({
							stepId,
							role,
							modelBinding,
							missingTools: capabilities.filter((c) => tools.get(role)?.has(c)),
						})),
				})
			},
		)
		registry.register('config.update', async (patch) => {
			const value = await ctx.config.update(patch)
			ctx.publishConfigChanged()
			return value
		})
		registry.register('config.reset', async () => {
			const value = await ctx.config.reset()
			ctx.publishConfigChanged()
			return value
		})
		registry.register('config.migrateLegacyProviders', () =>
			ctx.config.migrateLegacyProviders(),
		)
	},
}
