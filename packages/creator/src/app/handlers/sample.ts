import type { RoleModelBinding } from '../../contract/settings'
import { evaluateWorkflowPlan } from '../../crew'
import type { DomainProject } from '../../domain/project'
import { changeSample, openSample, runSample } from '../../domain/sample'
import { preferences } from '../../domain/settings'
import { withUsage } from '../../usage'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'

export const sampleHandlerModule: CapabilityHandlerModule<CrewHandlerContext> =
	{
		capability: 'sample',
		register(registry, ctx) {
			const defaults = async () =>
				(await ctx.deps.readCrewConfig?.())?.creationDefaults
			const cache = (project: DomainProject) => (path: string) =>
				ctx.copyProjectImageToCache(project, path)
			registry.register('sample.open', (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const sample = await openSample(
						project,
						input,
						await defaults(),
						cache(project),
					)
					// 试写独立于制作流程：关闭整章写作不会取消本章的模型绑定。
					const { workId } = input
					const chapter = project.store.getChapter(workId, sample.chapterId)
					if (!chapter)
						throw { code: 'not_found', message: '所选章节已不存在。' }
					const { chapter_write } = evaluateWorkflowPlan(
						project,
						chapter,
					).stepMap
					const check = await ctx.deps.resolveModel?.preflight?.({
						work: preferences(project, workId).memberModelOverrides,
						steps: [
							{
								role: 'writer',
								stepId: 'chapter_write',
								modelBinding: chapter_write?.options?.modelBinding as
									| RoleModelBinding
									| undefined,
							},
						],
					})
					return { ...sample, writer: check?.steps?.[0] }
				}),
			)
			registry.register('sample.run', (input, signal) =>
				ctx.runWrapped(async () => {
					const { workId, sourceIds } = input
					const project = await ctx.openProjectForWork(workId)
					return runSample(
						project,
						input,
						signal,
						defaults,
						cache(project),
						(chapter, sampleText, usage) =>
							withUsage(
								project,
								workId,
								'write',
								() =>
									ctx.ensureScheduler(workId, project).previewWriting(chapter, {
										preview: true,
										signal,
										sourceIds,
										sampleText,
										onUsage: (_turn, input, output) => {
											usage.inputTokens += input
											usage.outputTokens += output
										},
									}),
								'sample',
							),
					)
				}),
			)
			registry.register('sample.adopt', (input, signal) =>
				ctx.runWrapped(async () => {
					await changeSample(
						await ctx.openProjectForWork(input.workId),
						input,
						'adopt',
						await defaults(),
						signal,
					)
					return { adopted: true as const }
				}),
			)
			registry.register('sample.discard', (input, signal) =>
				ctx.runWrapped(async () => {
					await changeSample(
						await ctx.openProjectForWork(input.workId),
						input,
						'discard',
						undefined,
						signal,
					)
					return { discarded: true as const }
				}),
			)
		},
	}
