import {
	type Chapter,
	formatVersion,
	type ProjectDocument,
	type ProjectScope,
	projectFiles,
	type VolumeDigest,
	type VolumeSkeleton,
	type Work,
} from '@novelive/format/model'
import type { WriterConfigSnapshot } from '../../crew'
import {
	applyManualBibleEdit,
	type BibleCollectionName,
	type BibleEntryByCollection,
	type ChapterRecord,
	type DomainProject,
	DomainProjectError,
	isFsError,
	type ProposalRecord,
	type RoleRuleRecord,
	saveSceneScript,
	type WorkflowScopeKind,
	type WorkflowStep,
	type WorkStatus,
} from '../../domain'
import { isPlainRecord } from './dto'
import type { CrewHandlerContext } from './types'

type UndoFileWriter = Pick<DomainProject, 'write' | 'writeFile' | 'removeFile'>

async function readOptionalProjectText(
	project: DomainProject,
	relativePath: string,
): Promise<string | undefined> {
	try {
		const raw = await project.readFile(relativePath)
		return raw.toString('utf8')
	} catch (error) {
		if (isFsError(error, 'ENOENT')) return undefined
		throw error
	}
}

async function updateWorkChapterIdsIfPresent(
	project: DomainProject,
	files: UndoFileWriter,
	volumeId: string,
	workId: string,
	updater: (current: readonly string[], work: Work) => string[],
): Promise<Work | undefined> {
	const workDoc = await project.readOptional(
		projectFiles.work(volumeId, workId),
	)
	if (!workDoc) return undefined
	const nextIds = updater(workDoc.chapterIds, workDoc)
	await files.write(projectFiles.work(volumeId, workId), {
		...workDoc,
		chapterIds: nextIds,
	})
	return workDoc
}

function resequenceWorkChapters(
	project: DomainProject,
	workId: string,
	orderedChapters: readonly ChapterRecord[],
): void {
	orderedChapters.forEach((chapter, index) => {
		project.store.upsertChapter({
			workId,
			chapterId: chapter.chapterId,
			volumeId: chapter.volumeId,
			title: chapter.title,
			seq: index + 1,
			status: chapter.status,
			published: chapter.published,
			revision: chapter.revision,
		})
	})
}

async function removeBibleEntryFromScopeDoc<T extends { id: string }>(
	project: DomainProject,
	files: UndoFileWriter,
	doc: ProjectDocument<{ formatVersion: typeof formatVersion; entries: T[] }>,
	entryId: string,
): Promise<void> {
	const existing = await project.readOptional(doc)
	if (!existing) return
	const filtered = existing.entries.filter((item) => item.id !== entryId)
	if (filtered.length === 0) {
		await files.removeFile(doc.path)
		return
	}
	await files.write(doc, {
		formatVersion,
		entries: filtered,
	})
}

async function removeBibleEntryAtScope(
	project: DomainProject,
	files: UndoFileWriter,
	collection: BibleCollectionName,
	scope: ProjectScope,
	entryId: string,
): Promise<void> {
	switch (collection) {
		case 'character':
			await files.removeFile(projectFiles.character(scope, entryId).path)
			return
		case 'location':
			await files.removeFile(projectFiles.location(scope, entryId).path)
			return
		case 'relation':
			await removeBibleEntryFromScopeDoc(
				project,
				files,
				projectFiles.relations(scope),
				entryId,
			)
			return
		case 'timeline':
			await removeBibleEntryFromScopeDoc(
				project,
				files,
				projectFiles.timeline(scope),
				entryId,
			)
			return
		case 'foreshadowing':
			await removeBibleEntryFromScopeDoc(
				project,
				files,
				projectFiles.foreshadowing(scope),
				entryId,
			)
			return
		case 'style':
			await removeBibleEntryFromScopeDoc(
				project,
				files,
				projectFiles.style(scope),
				entryId,
			)
			return
		case 'glossary':
			await removeBibleEntryFromScopeDoc(
				project,
				files,
				projectFiles.glossary(scope),
				entryId,
			)
			return
	}
}

async function applyUndoProposal(
	ctx: CrewHandlerContext,
	project: DomainProject,
	files: UndoFileWriter,
	proposal: ProposalRecord,
	snapshot: unknown,
	signal?: AbortSignal,
): Promise<string> {
	signal?.throwIfAborted()
	if (!isPlainRecord(snapshot)) {
		throw new DomainProjectError(
			'conflict',
			'提案缺少可撤销的快照数据。',
			proposal.proposalId,
		)
	}
	if (
		proposal.actionKind === 'workflow.update_plan' &&
		typeof snapshot.scopeKind === 'string' &&
		typeof snapshot.scopeId === 'string' &&
		'previousSteps' in snapshot
	) {
		const scopeKind = snapshot.scopeKind as WorkflowScopeKind
		const scopeId = snapshot.scopeId
		const previousSteps = snapshot.previousSteps as WorkflowStep[] | null
		if (previousSteps) {
			project.store.upsertWorkflowPlan({
				workId: proposal.workId,
				scopeKind,
				scopeId,
				steps: previousSteps,
				updatedBy: 'user',
			})
			return '已恢复修改前的工作流计划。'
		}
		project.store.deleteWorkflowPlan(proposal.workId, scopeKind, scopeId)
		return '已删除新建的工作流计划并恢复初始状态。'
	}
	if (
		proposal.actionKind === 'workflow.update_work_settings' &&
		isPlainRecord(snapshot.previousDoc) &&
		typeof snapshot.volumeId === 'string' &&
		typeof snapshot.workId === 'string'
	) {
		await files.write(
			projectFiles.work(snapshot.volumeId, snapshot.workId),
			snapshot.previousDoc as Work,
		)
		signal?.throwIfAborted()
		project.store.bumpWorkRevision(snapshot.workId)
		return '已恢复修改前的作品设置。'
	}
	if (
		proposal.actionKind === 'workflow.finalize_canvas' &&
		typeof snapshot.previousStatus === 'string'
	) {
		project.store.updateWorkStatus(
			proposal.workId,
			snapshot.previousStatus as WorkStatus,
		)
		return '已恢复封版前的作品状态。'
	}
	if (
		proposal.actionKind === 'rules.write' &&
		typeof snapshot.op === 'string'
	) {
		if (snapshot.op === 'add' && typeof snapshot.createdRuleId === 'string') {
			project.store.deleteRoleRule(snapshot.createdRuleId)
			return '已删除新增的角色规则。'
		}
		if (
			snapshot.op === 'toggle' &&
			typeof snapshot.ruleId === 'string' &&
			typeof snapshot.previousEnabled === 'boolean'
		) {
			project.store.toggleRoleRule(snapshot.ruleId, snapshot.previousEnabled)
			return '已恢复切换前的角色规则状态。'
		}
		if (
			(snapshot.op === 'update' || snapshot.op === 'remove') &&
			isPlainRecord(snapshot.previous)
		) {
			const prev = snapshot.previous as unknown as RoleRuleRecord
			if (snapshot.op === 'update') {
				project.store.deleteRoleRule(prev.ruleId)
			}
			project.store.addRoleRule({
				ruleId: prev.ruleId,
				workId: prev.workId,
				role: prev.role,
				scopeChapterId: prev.scopeChapterId ?? undefined,
				text: prev.text,
				enabled: prev.enabled,
				sourceSessionId: prev.sourceSessionId ?? undefined,
				now: prev.createdAt,
			})
			return snapshot.op === 'update'
				? '已恢复更新前的角色规则内容。'
				: '已恢复被删除的角色规则。'
		}
	}
	if (
		proposal.actionKind.startsWith('edit_scene:') &&
		typeof snapshot.chapterId === 'string' &&
		typeof snapshot.volumeId === 'string' &&
		typeof snapshot.sceneId === 'string' &&
		typeof snapshot.previousSource === 'string'
	) {
		const workDoc = await project.readOptional(
			projectFiles.work(snapshot.volumeId, proposal.workId),
		)
		signal?.throwIfAborted()
		const customMarks = workDoc?.settings.customMarks
			? Object.keys(workDoc.settings.customMarks)
			: undefined
		await saveSceneScript(project, {
			ref: {
				workId: proposal.workId,
				volumeId: snapshot.volumeId,
				chapterId: snapshot.chapterId,
			},
			sceneId: snapshot.sceneId,
			source: snapshot.previousSource,
			actor: 'user',
			customMarks,
			signal,
		})
		return '已恢复修改前的剧本场景内容。'
	}
	if (
		proposal.actionKind === 'bible_write:outline' &&
		typeof snapshot.volumeId === 'string'
	) {
		const volumeId = snapshot.volumeId
		if (isPlainRecord(snapshot.previousSkeleton)) {
			await files.write(
				projectFiles.skeleton(volumeId),
				snapshot.previousSkeleton as unknown as VolumeSkeleton,
			)
		} else {
			await files.removeFile(projectFiles.skeleton(volumeId).path)
		}
		if (isPlainRecord(snapshot.previousDigest)) {
			await files.write(
				projectFiles.digest(volumeId),
				snapshot.previousDigest as unknown as VolumeDigest,
			)
		} else {
			await files.removeFile(projectFiles.digest(volumeId).path)
		}
		signal?.throwIfAborted()
		project.store.bumpWorkRevision(proposal.workId)
		ctx.publishWorkEvent(proposal.workId, {
			type: 'bible.changed',
			payload: {
				workId: proposal.workId,
				volumeId,
				reason: 'patch',
			},
		})
		return '已恢复修改前的分卷大纲设定。'
	}
	if (
		(proposal.actionKind.startsWith('bible_write:') ||
			proposal.actionKind.startsWith('bible_resolve_conflict:')) &&
		typeof snapshot.collection === 'string' &&
		snapshot.collection !== 'outline' &&
		isPlainRecord(snapshot.scope) &&
		typeof snapshot.entryId === 'string'
	) {
		const collection = snapshot.collection as BibleCollectionName
		const scope = snapshot.scope as unknown as ProjectScope
		const work = project.store.getWork(proposal.workId)
		const volumeId =
			scope.level === 'volume' || scope.level === 'work'
				? scope.volumeId
				: (work?.volumeId ?? 'vol-1')
		if (isPlainRecord(snapshot.previousEntry)) {
			await applyManualBibleEdit(project, {
				collection,
				target: { volumeId, workId: proposal.workId },
				entry:
					snapshot.previousEntry as BibleEntryByCollection[typeof collection],
				targetScope: scope,
				actor: 'user',
				emitSync: false,
				signal,
			} as Parameters<typeof applyManualBibleEdit>[1])
		} else {
			await removeBibleEntryAtScope(
				project,
				files,
				collection,
				scope,
				snapshot.entryId,
			)
			signal?.throwIfAborted()
			project.store.bumpWorkRevision(proposal.workId)
		}
		signal?.throwIfAborted()
		ctx.publishWorkEvent(proposal.workId, {
			type: 'bible.changed',
			payload: {
				workId: proposal.workId,
				volumeId,
				reason: 'patch',
			},
		})
		return proposal.actionKind.startsWith('bible_resolve_conflict:')
			? '已撤销设定冲突裁决并恢复条目状态。'
			: '已恢复修改前的设定集条目。'
	}
	if (
		proposal.actionKind.startsWith('source_edit_volumes:') &&
		typeof snapshot.action === 'string'
	) {
		if (
			snapshot.action === 'rename_chapter' &&
			typeof snapshot.chapterId === 'string' &&
			typeof snapshot.volumeId === 'string' &&
			typeof snapshot.previousTitle === 'string'
		) {
			const existing = project.store.getChapter(
				proposal.workId,
				snapshot.chapterId,
			)
			if (isPlainRecord(snapshot.previousChapterDoc)) {
				await files.write(
					projectFiles.chapter({
						volumeId: snapshot.volumeId,
						workId: proposal.workId,
						chapterId: snapshot.chapterId,
					}),
					snapshot.previousChapterDoc as unknown as Chapter,
				)
			} else {
				const currentDoc = await project.readOptional(
					projectFiles.chapter({
						volumeId: snapshot.volumeId,
						workId: proposal.workId,
						chapterId: snapshot.chapterId,
					}),
				)
				if (currentDoc) {
					await files.write(
						projectFiles.chapter({
							volumeId: snapshot.volumeId,
							workId: proposal.workId,
							chapterId: snapshot.chapterId,
						}),
						{ ...currentDoc, title: snapshot.previousTitle },
					)
				}
			}
			signal?.throwIfAborted()
			if (existing) {
				project.store.upsertChapter({
					workId: proposal.workId,
					chapterId: existing.chapterId,
					volumeId: existing.volumeId,
					title: snapshot.previousTitle,
					seq: existing.seq,
					status: existing.status,
					published: existing.published,
					revision: existing.revision,
				})
			}
			project.store.bumpWorkRevision(proposal.workId)
			return '已恢复重命名之前的章节标题。'
		}
		if (
			snapshot.action === 'move_chapter' &&
			typeof snapshot.chapterId === 'string' &&
			typeof snapshot.previousVolumeId === 'string' &&
			typeof snapshot.targetVolumeId === 'string' &&
			Array.isArray(snapshot.previousOrder)
		) {
			const chapterId = snapshot.chapterId
			const previousVolumeId = snapshot.previousVolumeId
			const targetVolumeId = snapshot.targetVolumeId
			const previousOrder = snapshot.previousOrder.filter(
				(item): item is { chapterId: string; volumeId: string; seq: number } =>
					isPlainRecord(item) &&
					typeof item.chapterId === 'string' &&
					typeof item.volumeId === 'string' &&
					typeof item.seq === 'number',
			)
			if (previousVolumeId !== targetVolumeId) {
				const movedDoc = await project.readOptional(
					projectFiles.chapter({
						volumeId: targetVolumeId,
						workId: proposal.workId,
						chapterId,
					}),
				)
				if (movedDoc) {
					await files.write(
						projectFiles.chapter({
							volumeId: previousVolumeId,
							workId: proposal.workId,
							chapterId,
						}),
						movedDoc,
					)
					for (const sceneId of movedDoc.sceneIds) {
						const movedScenePath = projectFiles.scene(
							{
								volumeId: targetVolumeId,
								workId: proposal.workId,
								chapterId,
							},
							sceneId,
						)
						const sceneText = await readOptionalProjectText(
							project,
							movedScenePath,
						)
						if (sceneText !== undefined) {
							await files.writeFile(
								projectFiles.scene(
									{
										volumeId: previousVolumeId,
										workId: proposal.workId,
										chapterId,
									},
									sceneId,
								),
								sceneText,
							)
							await files.removeFile(movedScenePath)
						}
					}
					await files.removeFile(
						projectFiles.chapter({
							volumeId: targetVolumeId,
							workId: proposal.workId,
							chapterId,
						}).path,
					)
				}
				await updateWorkChapterIdsIfPresent(
					project,
					files,
					targetVolumeId,
					proposal.workId,
					(ids) => ids.filter((id) => id !== chapterId),
				)
				const prevIdsOrder = previousOrder
					.filter((item) => item.volumeId === previousVolumeId)
					.sort((a, b) => a.seq - b.seq)
					.map((item) => item.chapterId)
				await updateWorkChapterIdsIfPresent(
					project,
					files,
					previousVolumeId,
					proposal.workId,
					(ids) => {
						const merged = new Set([...ids, chapterId])
						const ordered = prevIdsOrder.filter((id) => merged.has(id))
						for (const id of merged) {
							if (!ordered.includes(id)) ordered.push(id)
						}
						return ordered
					},
				)
			}
			signal?.throwIfAborted()
			for (const item of previousOrder) {
				const existing = project.store.getChapter(
					proposal.workId,
					item.chapterId,
				)
				if (existing) {
					project.store.upsertChapter({
						workId: proposal.workId,
						chapterId: existing.chapterId,
						volumeId: item.volumeId,
						title: existing.title,
						seq: item.seq,
						status: existing.status,
						published: existing.published,
						revision: existing.revision,
					})
				}
			}
			project.store.bumpWorkRevision(proposal.workId)
			return '已恢复移动之前的章节分卷位置与顺序。'
		}
		if (
			snapshot.action === 'split_chapter' &&
			typeof snapshot.originalChapterId === 'string' &&
			typeof snapshot.newChapterId === 'string' &&
			typeof snapshot.volumeId === 'string' &&
			typeof snapshot.previousBodyText === 'string'
		) {
			await files.writeFile(
				projectFiles.chapterText(snapshot.originalChapterId),
				snapshot.previousBodyText,
			)
			if (isPlainRecord(snapshot.previousChapterDoc)) {
				await files.write(
					projectFiles.chapter({
						volumeId: snapshot.volumeId,
						workId: proposal.workId,
						chapterId: snapshot.originalChapterId,
					}),
					snapshot.previousChapterDoc as unknown as Chapter,
				)
			}
			await files.removeFile(projectFiles.chapterText(snapshot.newChapterId))
			await files.removeFile(projectFiles.chapterNotes(snapshot.newChapterId))
			await files.removeFile(
				projectFiles.chapter({
					volumeId: snapshot.volumeId,
					workId: proposal.workId,
					chapterId: snapshot.newChapterId,
				}).path,
			)
			await updateWorkChapterIdsIfPresent(
				project,
				files,
				snapshot.volumeId,
				proposal.workId,
				(ids) => ids.filter((id) => id !== snapshot.newChapterId),
			)
			signal?.throwIfAborted()
			project.database
				.prepare('DELETE FROM chapter WHERE work_id = ? AND chapter_id = ?')
				.run(proposal.workId, snapshot.newChapterId)
			resequenceWorkChapters(
				project,
				proposal.workId,
				project.store.listChapters(proposal.workId),
			)
			project.store.bumpWorkRevision(proposal.workId)
			return '已撤销章节拆分并恢复原章节正文。'
		}
		if (
			snapshot.action === 'merge_chapters' &&
			isPlainRecord(snapshot.primaryChapter) &&
			isPlainRecord(snapshot.secondaryChapter) &&
			typeof snapshot.primaryBodyText === 'string' &&
			typeof snapshot.secondaryBodyText === 'string'
		) {
			const primaryChapter = snapshot.primaryChapter as unknown as ChapterRecord
			const secondaryChapter =
				snapshot.secondaryChapter as unknown as ChapterRecord
			const primaryNotes =
				typeof snapshot.primaryNotes === 'string' ? snapshot.primaryNotes : ''
			const secondaryNotes =
				typeof snapshot.secondaryNotes === 'string'
					? snapshot.secondaryNotes
					: ''
			await files.writeFile(
				projectFiles.chapterText(primaryChapter.chapterId),
				snapshot.primaryBodyText,
			)
			await files.writeFile(
				projectFiles.chapterNotes(primaryChapter.chapterId),
				primaryNotes,
			)
			await files.writeFile(
				projectFiles.chapterText(secondaryChapter.chapterId),
				snapshot.secondaryBodyText,
			)
			await files.writeFile(
				projectFiles.chapterNotes(secondaryChapter.chapterId),
				secondaryNotes,
			)
			if (isPlainRecord(snapshot.primaryChapterDoc)) {
				await files.write(
					projectFiles.chapter({
						volumeId: primaryChapter.volumeId,
						workId: proposal.workId,
						chapterId: primaryChapter.chapterId,
					}),
					snapshot.primaryChapterDoc as unknown as Chapter,
				)
			}
			if (isPlainRecord(snapshot.secondaryChapterDoc)) {
				await files.write(
					projectFiles.chapter({
						volumeId: secondaryChapter.volumeId,
						workId: proposal.workId,
						chapterId: secondaryChapter.chapterId,
					}),
					snapshot.secondaryChapterDoc as unknown as Chapter,
				)
			}
			await updateWorkChapterIdsIfPresent(
				project,
				files,
				secondaryChapter.volumeId,
				proposal.workId,
				(ids) => {
					if (ids.includes(secondaryChapter.chapterId)) return [...ids]
					const primaryIdx = ids.indexOf(primaryChapter.chapterId)
					if (primaryIdx === -1) {
						return [...ids, secondaryChapter.chapterId]
					}
					const copy = [...ids]
					const insertAt =
						secondaryChapter.seq < primaryChapter.seq
							? primaryIdx
							: primaryIdx + 1
					copy.splice(insertAt, 0, secondaryChapter.chapterId)
					return copy
				},
			)
			signal?.throwIfAborted()
			project.store.upsertChapter({
				workId: proposal.workId,
				chapterId: primaryChapter.chapterId,
				volumeId: primaryChapter.volumeId,
				title: primaryChapter.title,
				seq: primaryChapter.seq,
				status: primaryChapter.status,
				published: primaryChapter.published,
				revision: primaryChapter.revision,
			})
			project.store.upsertChapter({
				workId: proposal.workId,
				chapterId: secondaryChapter.chapterId,
				volumeId: secondaryChapter.volumeId,
				title: secondaryChapter.title,
				seq: secondaryChapter.seq,
				status: secondaryChapter.status,
				published: secondaryChapter.published,
				revision: secondaryChapter.revision,
			})
			const ordered = project.store
				.listChapters(proposal.workId)
				.sort((a, b) => a.seq - b.seq)
			resequenceWorkChapters(project, proposal.workId, ordered)
			project.store.bumpWorkRevision(proposal.workId)
			return '已撤销章节合并并恢复两个原章节内容。'
		}
		if (
			snapshot.action === 'reorder_chapters' &&
			Array.isArray(snapshot.previousOrder)
		) {
			const previousOrder = snapshot.previousOrder.filter(
				(id): id is string => typeof id === 'string',
			)
			const chapters = project.store.listChapters(proposal.workId)
			const byId = new Map(chapters.map((c) => [c.chapterId, c]))
			const ordered = previousOrder
				.map((id) => byId.get(id))
				.filter((item): item is ChapterRecord => item !== undefined)
			for (const chapter of chapters) {
				if (!ordered.some((item) => item.chapterId === chapter.chapterId)) {
					ordered.push(chapter)
				}
			}
			const volumeIds = new Set(ordered.map((c) => c.volumeId))
			for (const volumeId of volumeIds) {
				await updateWorkChapterIdsIfPresent(
					project,
					files,
					volumeId,
					proposal.workId,
					(ids) => {
						const inVolume = new Set(ids)
						const orderedInVolume = previousOrder.filter((id) =>
							inVolume.has(id),
						)
						return orderedInVolume.length === ids.length
							? orderedInVolume
							: [...ids]
					},
				)
			}
			signal?.throwIfAborted()
			resequenceWorkChapters(project, proposal.workId, ordered)
			project.store.bumpWorkRevision(proposal.workId)
			return '已恢复重排之前的章节顺序。'
		}
	}
	if (
		proposal.actionKind.startsWith('source_screen_illustrations:') &&
		typeof snapshot.path === 'string' &&
		isPlainRecord(snapshot.previousStore)
	) {
		await files.writeFile(
			snapshot.path,
			`${JSON.stringify(snapshot.previousStore, null, 2)}\n`,
		)
		signal?.throwIfAborted()
		project.store.bumpWorkRevision(proposal.workId)
		return '已恢复筛选之前的原作插图状态。'
	}
	if (
		proposal.actionKind === 'writer.config.write' &&
		typeof snapshot.style === 'string' &&
		typeof snapshot.constraints === 'string' &&
		Array.isArray(snapshot.replacements)
	) {
		const previousConfig = snapshot as unknown as WriterConfigSnapshot
		if (ctx.deps.onRestoreWriterConfig) {
			await ctx.deps.onRestoreWriterConfig(
				proposal.workId,
				previousConfig,
				signal,
			)
			return '已恢复修改前的编剧配置。'
		}
		if (ctx.deps.toolContextFactory) {
			const work = project.store.getWork(proposal.workId)
			const baseToolCtx = await ctx.deps.toolContextFactory({
				project,
				workId: proposal.workId,
				volumeId: work?.volumeId ?? 'vol-1',
				role: 'writer',
				sessionId: proposal.sessionId,
			})
			signal?.throwIfAborted()
			if (baseToolCtx.writerConfigStore) {
				await baseToolCtx.writerConfigStore.update(() => previousConfig, {
					signal,
				})
				return '已恢复修改前的编剧配置。'
			}
		}
		throw new DomainProjectError(
			'conflict',
			'当前环境未配置编剧配置存储，无法自动撤销编剧配置修改。',
			proposal.proposalId,
		)
	}
	throw new DomainProjectError(
		'conflict',
		'当前提案类型不支持自动撤销。',
		proposal.proposalId,
	)
}

export async function undoProposalAction(
	ctx: CrewHandlerContext,
	project: DomainProject,
	proposal: ProposalRecord,
	snapshot: unknown,
	signal?: AbortSignal,
): Promise<string> {
	return project.withFileRollback(signal, (files) =>
		applyUndoProposal(ctx, project, files, proposal, snapshot, signal),
	)
}
