import { createHash } from 'node:crypto'
import {
	defaultWorkSettings,
	migrateWorkSettings,
	projectFiles,
	type Work,
	type WorkSettings,
} from '@novelive/format/model'
import {
	createPresetWorkflowSteps,
	type EffectiveWorkflowPlan,
	evaluateWorkflowPlan,
} from '../../crew'
import { DomainProjectError } from '../../domain'
import type { CapabilityHandlerModule, CrewHandlerContext } from './types'

function computeSettingsRevision(
	workDoc: Work,
	plan: EffectiveWorkflowPlan,
): string {
	return createHash('sha256')
		.update(
			JSON.stringify({
				language: workDoc.language,
				settings: workDoc.settings,
				preset: plan.preset,
				batchingMode: plan.batchingMode,
				steps: plan.steps,
			}),
		)
		.digest('hex')
		.slice(0, 16)
}

function buildWorkSettingsV2(workDoc: Work, plan: EffectiveWorkflowPlan) {
	const migrated = migrateWorkSettings(workDoc.settings)
	return {
		adaptation: migrated.adaptation,
		stagingDensity: migrated.stagingDensity,
		requirements: migrated.requirements,
		language: workDoc.language,
		outputResolution: migrated.outputResolution,
		...(migrated.accent ? { accent: migrated.accent } : {}),
		...(migrated.accentSource ? { accentSource: migrated.accentSource } : {}),
		customMarks: migrated.customMarks,
		workflowPreset: plan.preset,
		batchingMode: plan.batchingMode,
		fidelityReview: migrated.fidelityReview,
		styleReview: migrated.styleReview,
	}
}

export const workSettingsHandlerModule: CapabilityHandlerModule<CrewHandlerContext> =
	{
		capability: 'workSettings',
		register(registry, ctx) {
			registry.register('workSettings.get', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					const workDoc = await project.read(
						projectFiles.work(work.volumeId, input.workId),
					)
					const plan = evaluateWorkflowPlan(project, {
						workId: input.workId,
						volumeId: work.volumeId,
					})
					return {
						revision: computeSettingsRevision(workDoc, plan),
						settings: buildWorkSettingsV2(workDoc, plan),
					}
				}),
			)

			registry.register('workSettings.save', async (input) =>
				ctx.runWrapped(async () => {
					const project = await ctx.openProjectForWork(input.workId)
					const work = project.store.getWork(input.workId)
					if (!work) {
						throw new DomainProjectError(
							'not_found',
							'找不到作品',
							input.workId,
						)
					}
					return project.locks.withLock(
						`settings:${input.workId}`,
						async () => {
							const workFile = projectFiles.work(work.volumeId, input.workId)
							const currentDoc = await project.read(workFile)
							const currentPlan = evaluateWorkflowPlan(project, {
								workId: input.workId,
								volumeId: work.volumeId,
							})
							const currentRevision = computeSettingsRevision(
								currentDoc,
								currentPlan,
							)
							if (input.revision !== currentRevision) {
								throw {
									code: 'stale_revision',
									message: '作品设置刚在别处更新过，请刷新后重试。',
								}
							}

							const migrated = migrateWorkSettings(currentDoc.settings)
							const nextSettings: WorkSettings = {
								...defaultWorkSettings(),
								...migrated,
							}
							if (input.patch.adaptation !== undefined) {
								nextSettings.adaptation = input.patch.adaptation
							}
							if (input.patch.stagingDensity !== undefined) {
								nextSettings.stagingDensity = input.patch.stagingDensity
							}
							if (input.patch.requirements !== undefined) {
								nextSettings.requirements = input.patch.requirements
							}
							if (input.patch.outputResolution !== undefined) {
								nextSettings.outputResolution = input.patch.outputResolution
							}
							if (input.patch.customMarks !== undefined) {
								nextSettings.customMarks = input.patch.customMarks
							}
							if (input.patch.fidelityReview !== undefined) {
								nextSettings.fidelityReview = input.patch.fidelityReview
							}
							if (input.patch.styleReview !== undefined) {
								nextSettings.styleReview = input.patch.styleReview
							}
							if (input.patch.accent !== undefined) {
								if (input.patch.accent === null) {
									delete nextSettings.accent
									delete nextSettings.accentSource
								} else {
									nextSettings.accent = input.patch.accent
									nextSettings.accentSource = 'manual'
								}
							}

							const nextDoc: Work = {
								...currentDoc,
								language: input.patch.language ?? currentDoc.language,
								settings: nextSettings,
							}
							await project.write(workFile, nextDoc)
							project.store.bumpWorkRevision(input.workId)

							if (
								input.patch.workflowPreset !== undefined ||
								input.patch.batchingMode !== undefined
							) {
								const targetPreset =
									input.patch.workflowPreset ??
									(currentPlan.preset === 'custom'
										? 'default'
										: currentPlan.preset)
								const targetBatching =
									input.patch.batchingMode ?? currentPlan.batchingMode
								const existingWorkPlan = project.store.getWorkflowPlan(
									input.workId,
									'work',
									input.workId,
								)
								const steps =
									input.patch.workflowPreset !== undefined || !existingWorkPlan
										? createPresetWorkflowSteps(targetPreset, {
												batchingMode: targetBatching,
											})
										: existingWorkPlan.steps.map((step) => ({
												...step,
												options: {
													...step.options,
													batchingMode: targetBatching,
												},
											}))
								project.store.upsertWorkflowPlan({
									workId: input.workId,
									scopeKind: 'work',
									scopeId: input.workId,
									steps,
									updatedBy: 'user',
								})
							}

							const nextPlan = evaluateWorkflowPlan(project, {
								workId: input.workId,
								volumeId: work.volumeId,
							})
							ctx.deps.onSettingsSaved?.(input.workId)
							return {
								revision: computeSettingsRevision(nextDoc, nextPlan),
								settings: buildWorkSettingsV2(nextDoc, nextPlan),
							}
						},
					)
				}),
			)
		},
	}
