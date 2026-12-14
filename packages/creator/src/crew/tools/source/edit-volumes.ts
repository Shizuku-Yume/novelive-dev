import { arr, int, obj, oneOf, opt, str } from '@earendil-works/pi-schema'
import { formatVersion, projectFiles, type Work } from '@novelive/format/model'
import {
	defineCrewTool,
	recordUndoableProposal,
	sanitizeCardText,
} from '../../../agent-runtime'
import {
	chapterDisplayLabel,
	paragraphDisplayLabel,
	volumeDisplayLabel,
} from '../../../domain/assets'
import {
	type ChapterRecord,
	chapterResourceLockKey,
} from '../../../domain/project'
import {
	errorCard,
	errorResult,
	joinChapterParagraphs,
	loadChapterParagraphsFromDisk,
	makeParagraphId,
	readOptionalText,
	resequenceChapters,
	translateSourceError,
	updateWorkChapterIdsIfPresent,
} from './helpers'
import type { SourceEditVolumesDetails, SourceToolsContext } from './types'

const ENTITY_ID_RE = /^[a-z0-9][a-z0-9_-]*$/
const VOLUME_ACTION_LABELS: Record<string, string> = {
	rename_chapter: '重命名章节',
	move_chapter: '移动章节',
	split_chapter: '拆分章节',
	merge_chapters: '合并章节',
	reorder_chapters: '调整章节顺序',
}

const sourceEditVolumesParams = obj({
	action: oneOf([
		'rename_chapter',
		'move_chapter',
		'split_chapter',
		'merge_chapters',
		'reorder_chapters',
	]),
	chapterId: opt(str({ minLength: 1 })),
	title: opt(str({ minLength: 1 })),
	targetVolumeId: opt(str({ minLength: 1 })),
	targetSeq: opt(int({ minimum: 1 })),
	splitBeforeParagraphId: opt(str({ minLength: 1 })),
	newChapterId: opt(str({ minLength: 1 })),
	newChapterTitle: opt(str({ minLength: 1 })),
	primaryChapterId: opt(str({ minLength: 1 })),
	secondaryChapterId: opt(str({ minLength: 1 })),
	mergedTitle: opt(str({ minLength: 1 })),
	chapterOrder: opt(arr(str({ minLength: 1 }))),
})

export function createSourceEditVolumesTool(ctx: SourceToolsContext) {
	const sourceEditVolumesTool = defineCrewTool<
		typeof sourceEditVolumesParams,
		SourceEditVolumesDetails
	>({
		name: 'source_edit_volumes',
		label: '调整分卷与分章结构',
		description:
			'执行章节重命名、跨卷移动、按段落拆分章节、合并相邻章节或重排章节顺序（仅资料员或制片人可用，记录可撤销提案）。',
		parameters: sourceEditVolumesParams,
		executionMode: 'sequential',
		replay: 'never',
		async execute(_toolCallId, params, signal) {
			if (ctx.role !== 'archivist' && ctx.role !== 'producer') {
				const msg =
					'仅资料员（archivist）或制片人（producer）可执行分卷与分章调整操作，当前角色无权修改原文结构。'
				return errorResult(msg, {
					ok: false,
					action: params.action,
					errorMessage: msg,
				})
			}

			try {
				// 除作品级 source 锁外，本操作触及的每个章节还须持有与编辑器、剧本
				// 写入共用的 chapter 资源锁，否则与 ProjectEditor.editLine 等并发时会
				// 读到陈旧场景文本并搬移/删除它，静默丢失已保存的编辑。
				const affectedChapterIds = [
					params.chapterId,
					params.newChapterId,
					params.primaryChapterId,
					params.secondaryChapterId,
					...(params.chapterOrder ?? []),
				].filter((id): id is string => id !== undefined)
				return await ctx.project.locks.withLocks(
					[
						`source:${ctx.workId}`,
						...affectedChapterIds.map((chapterId) =>
							chapterResourceLockKey(ctx.workId, chapterId),
						),
					],
					async () => {
						signal?.throwIfAborted()
						const allChapters = ctx.project.store.listChapters(ctx.workId)
						const findChapter = (id: string) =>
							allChapters.find((item) => item.chapterId === id)

						if (params.action === 'rename_chapter') {
							if (!params.chapterId || !params.title) {
								const msg = '重命名章节需要提供章节与新标题。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							const target = findChapter(params.chapterId)
							if (!target) {
								const msg = `找不到章节「${params.chapterId}」，无法重命名。`
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: '找不到指定章节，无法重命名。',
								})
							}
							const previousTitle = target.title
							const chapterPath = projectFiles.chapter({
								volumeId: target.volumeId,
								workId: ctx.workId,
								chapterId: target.chapterId,
							})
							const chapterDoc = await ctx.project.readOptional(chapterPath)
							signal?.throwIfAborted()
							// 先写章节文件（可中止的异步写），随后一次性完成同步数据库变更；
							// 若中止发生在文件写入之后，先还原文件内容再抛出，避免半成品状态。
							let chapterDocWritten = false
							try {
								if (chapterDoc) {
									await ctx.project.write(
										chapterPath,
										{ ...chapterDoc, title: params.title },
										signal,
									)
									chapterDocWritten = true
								}
								signal?.throwIfAborted()
							} catch (error) {
								if (chapterDocWritten && chapterDoc) {
									await ctx.project
										.write(chapterPath, chapterDoc)
										.catch(() => {})
								}
								throw error
							}
							ctx.project.store.upsertChapter({
								workId: ctx.workId,
								chapterId: target.chapterId,
								volumeId: target.volumeId,
								title: params.title,
								seq: target.seq,
								status: target.status,
								published: target.published,
								revision: target.revision,
							})
							const workRevision = ctx.project.store.bumpWorkRevision(
								ctx.workId,
							)
							const summaryText = `已将章节「${previousTitle}」重命名为「${params.title}」。`
							const { proposal } = recordUndoableProposal(ctx.project, {
								workId: ctx.workId,
								sessionId: ctx.sessionId,
								actionKind: 'source_edit_volumes:rename_chapter',
								targetKind: 'work',
								targetId: ctx.workId,
								targetRevision: workRevision,
								title: '章节重命名',
								summary: summaryText,
								undoSnapshot: {
									action: 'rename_chapter',
									chapterId: target.chapterId,
									volumeId: target.volumeId,
									previousTitle,
									previousChapterDoc: chapterDoc,
								},
							})
							return {
								content: [{ type: 'text', text: summaryText }],
								details: {
									ok: true,
									action: params.action,
									proposalId: proposal.proposalId,
									workRevision,
									affectedChapterIds: [target.chapterId],
									summaryText,
								},
							}
						}

						if (params.action === 'move_chapter') {
							if (!params.chapterId || !params.targetVolumeId) {
								const msg = '移动章节需要提供章节与目标分卷。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							if (!ENTITY_ID_RE.test(params.targetVolumeId)) {
								const msg =
									'目标卷编号格式不合法，请使用小写字母、数字、下划线或连字符。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							const target = findChapter(params.chapterId)
							if (!target) {
								const msg = `找不到章节「${params.chapterId}」，无法移动。`
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: '找不到指定章节，无法移动。',
								})
							}
							const { targetVolumeId } = params
							const previousVolumeId = target.volumeId
							const previousOrder = allChapters.map((c) => ({
								chapterId: c.chapterId,
								volumeId: c.volumeId,
								seq: c.seq,
							}))

							const remaining = allChapters.filter(
								(c) => c.chapterId !== target.chapterId,
							)
							const insertAt =
								params.targetSeq !== undefined
									? Math.min(
											Math.max(0, params.targetSeq - 1),
											remaining.length,
										)
									: allChapters.indexOf(target)
							const updatedTarget: ChapterRecord = {
								...target,
								volumeId: targetVolumeId,
							}
							const nextOrdered = [...remaining]
							nextOrdered.splice(
								Math.min(insertAt, remaining.length),
								0,
								updatedTarget,
							)
							const summaryText = `已将章节「${target.title}」移动至${volumeDisplayLabel(targetVolumeId)}。`
							const { proposal, workRevision } =
								await ctx.project.withFileRollback(signal, async (files) => {
									if (previousVolumeId !== targetVolumeId) {
										const oldDoc = await ctx.project.readOptional(
											projectFiles.chapter({
												volumeId: previousVolumeId,
												workId: ctx.workId,
												chapterId: target.chapterId,
											}),
										)
										if (oldDoc) {
											await files.write(
												projectFiles.chapter({
													volumeId: targetVolumeId,
													workId: ctx.workId,
													chapterId: target.chapterId,
												}),
												oldDoc,
											)
											for (const sceneId of oldDoc.sceneIds) {
												const oldScenePath = projectFiles.scene(
													{
														volumeId: previousVolumeId,
														workId: ctx.workId,
														chapterId: target.chapterId,
													},
													sceneId,
												)
												const sceneText = await readOptionalText(
													ctx.project,
													oldScenePath,
												)
												if (sceneText !== undefined) {
													await files.writeFile(
														projectFiles.scene(
															{
																volumeId: targetVolumeId,
																workId: ctx.workId,
																chapterId: target.chapterId,
															},
															sceneId,
														),
														sceneText,
													)
													await files.removeFile(oldScenePath)
												}
											}
											await files.removeFile(
												projectFiles.chapter({
													volumeId: previousVolumeId,
													workId: ctx.workId,
													chapterId: target.chapterId,
												}).path,
											)
										}
										await updateWorkChapterIdsIfPresent(
											ctx.project,
											previousVolumeId,
											ctx.workId,
											(ids) => ids.filter((id) => id !== target.chapterId),
											signal,
											files,
										)
										await updateWorkChapterIdsIfPresent(
											ctx.project,
											targetVolumeId,
											ctx.workId,
											(ids) =>
												ids.includes(target.chapterId)
													? [...ids]
													: [...ids, target.chapterId],
											signal,
											files,
										)
									}
									return ctx.project.store.runInTransaction(() => {
										signal?.throwIfAborted()
										resequenceChapters(ctx.project, ctx.workId, nextOrdered)
										const workRevision = ctx.project.store.bumpWorkRevision(
											ctx.workId,
										)
										const { proposal } = recordUndoableProposal(ctx.project, {
											workId: ctx.workId,
											sessionId: ctx.sessionId,
											actionKind: 'source_edit_volumes:move_chapter',
											targetKind: 'work',
											targetId: ctx.workId,
											targetRevision: workRevision,
											title: '移动章节位置',
											summary: summaryText,
											undoSnapshot: {
												action: 'move_chapter',
												chapterId: target.chapterId,
												previousVolumeId,
												targetVolumeId: params.targetVolumeId,
												previousOrder,
											},
										})
										return { proposal, workRevision }
									})
								})
							return {
								content: [{ type: 'text', text: summaryText }],
								details: {
									ok: true,
									action: params.action,
									proposalId: proposal.proposalId,
									workRevision,
									affectedChapterIds: [target.chapterId],
									summaryText,
								},
							}
						}

						if (params.action === 'split_chapter') {
							if (
								!params.chapterId ||
								!params.splitBeforeParagraphId ||
								!params.newChapterTitle
							) {
								const msg = '拆分章节需要提供原章节、拆分点段落与新章节标题。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							const target = findChapter(params.chapterId)
							if (!target) {
								const msg = `找不到章节「${params.chapterId}」，无法执行拆分。`
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: '找不到指定章节，无法执行拆分。',
								})
							}
							const newChapterId =
								params.newChapterId ??
								`${params.chapterId}_split_${Date.now().toString(36)}`
							if (!ENTITY_ID_RE.test(newChapterId)) {
								const msg =
									'新章节编号格式不合法，请使用小写字母、数字、下划线或连字符。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							if (findChapter(newChapterId)) {
								const msg = `章节编号「${newChapterId}」已存在，请换一个新章节编号。`
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: '新章节编号已被占用，请更换后重试。',
								})
							}

							const loaded = await loadChapterParagraphsFromDisk(
								ctx.project,
								target.volumeId,
								ctx.workId,
								target.chapterId,
							)
							const splitIndex = loaded.paragraphs.findIndex(
								(p) => p.id === params.splitBeforeParagraphId,
							)
							if (splitIndex <= 0 || splitIndex >= loaded.paragraphs.length) {
								const msg = `拆分点段落「${params.splitBeforeParagraphId}」无效：不能在首段之前或末段之后拆分，请指定正文中间的段落。`
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: `拆分点${paragraphDisplayLabel(params.splitBeforeParagraphId)}无效：不能在首段之前或末段之后拆分，请指定正文中间的段落。`,
								})
							}

							const firstHalf = loaded.paragraphs.slice(0, splitIndex)
							const secondHalf = loaded.paragraphs
								.slice(splitIndex)
								.map((item, idx) => ({
									id: makeParagraphId(idx),
									text: item.text,
								}))

							const previousChapterDoc = loaded.chapterDoc
							const targetIndex = allChapters.findIndex(
								(c) => c.chapterId === target.chapterId,
							)
							const createdRecord: ChapterRecord = {
								workId: ctx.workId,
								chapterId: newChapterId,
								volumeId: target.volumeId,
								title: params.newChapterTitle,
								seq: target.seq + 1,
								status: 'pending',
								published: false,
								revision: 1,
								createdAt: Date.now(),
								updatedAt: Date.now(),
							}
							const nextOrdered = [...allChapters]
							nextOrdered.splice(targetIndex + 1, 0, createdRecord)
							const summaryText = `已将章节「${target.title}」在${paragraphDisplayLabel(params.splitBeforeParagraphId)}处拆分为「${target.title}」（${firstHalf.length} 段）与「${params.newChapterTitle}」（${secondHalf.length} 段），原批注已保留在原章节。`
							const { proposal, workRevision } =
								await ctx.project.withFileRollback(signal, async (files) => {
									await files.writeFile(
										projectFiles.chapterText(target.chapterId),
										joinChapterParagraphs(firstHalf),
									)
									await files.writeFile(
										projectFiles.chapterText(newChapterId),
										joinChapterParagraphs(secondHalf),
									)
									await files.writeFile(
										projectFiles.chapterNotes(newChapterId),
										'',
									)
									if (previousChapterDoc) {
										await files.write(
											projectFiles.chapter({
												volumeId: target.volumeId,
												workId: ctx.workId,
												chapterId: target.chapterId,
											}),
											{
												...previousChapterDoc,
												paragraphIds: firstHalf.map((p) => p.id),
											},
										)
										await files.write(
											projectFiles.chapter({
												volumeId: target.volumeId,
												workId: ctx.workId,
												chapterId: newChapterId,
											}),
											{
												formatVersion,
												chapterId: newChapterId,
												title: createdRecord.title,
												sceneIds: [],
												paragraphIds: secondHalf.map((p) => p.id),
												cg: [],
											},
										)
									}
									await updateWorkChapterIdsIfPresent(
										ctx.project,
										target.volumeId,
										ctx.workId,
										(ids) => {
											const idx = ids.indexOf(target.chapterId)
											if (idx === -1) return [...ids, newChapterId]
											const copy = [...ids]
											copy.splice(idx + 1, 0, newChapterId)
											return copy
										},
										signal,
										files,
									)
									return ctx.project.store.runInTransaction(() => {
										signal?.throwIfAborted()
										resequenceChapters(ctx.project, ctx.workId, nextOrdered)
										ctx.sourceIndex?.updateChapter?.(
											ctx.workId,
											target.chapterId,
											firstHalf,
										)
										ctx.sourceIndex?.updateChapter?.(
											ctx.workId,
											newChapterId,
											secondHalf,
										)
										const workRevision = ctx.project.store.bumpWorkRevision(
											ctx.workId,
										)
										const { proposal } = recordUndoableProposal(ctx.project, {
											workId: ctx.workId,
											sessionId: ctx.sessionId,
											actionKind: 'source_edit_volumes:split_chapter',
											targetKind: 'work',
											targetId: ctx.workId,
											targetRevision: workRevision,
											title: '拆分章节',
											summary: summaryText,
											undoSnapshot: {
												action: 'split_chapter',
												originalChapterId: target.chapterId,
												newChapterId,
												volumeId: target.volumeId,
												previousBodyText: loaded.bodyText,
												previousChapterDoc,
											},
										})
										return { proposal, workRevision }
									})
								})
							return {
								content: [{ type: 'text', text: summaryText }],
								details: {
									ok: true,
									action: params.action,
									proposalId: proposal.proposalId,
									workRevision,
									affectedChapterIds: [target.chapterId, newChapterId],
									summaryText,
								},
							}
						}

						if (params.action === 'merge_chapters') {
							if (!params.primaryChapterId || !params.secondaryChapterId) {
								const msg = '合并章节需要提供保留的主章节与待并入章节。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							if (params.primaryChapterId === params.secondaryChapterId) {
								const msg = '不能将同一章节与自身合并。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							const primaryIdx = allChapters.findIndex(
								(c) => c.chapterId === params.primaryChapterId,
							)
							const secondaryIdx = allChapters.findIndex(
								(c) => c.chapterId === params.secondaryChapterId,
							)
							if (primaryIdx === -1 || secondaryIdx === -1) {
								const msg = '找不到指定的待合并章节，请核对章节编号后重试。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}
							if (Math.abs(primaryIdx - secondaryIdx) !== 1) {
								const msg = '只能合并相邻的两个章节，请先调整章节顺序后再合并。'
								return errorResult(msg, {
									ok: false,
									action: params.action,
									errorMessage: msg,
								})
							}

							const primary = allChapters[primaryIdx]
							const secondary = allChapters[secondaryIdx]
							const firstLoaded = await loadChapterParagraphsFromDisk(
								ctx.project,
								primary.volumeId,
								ctx.workId,
								primary.chapterId,
							)
							const secondLoaded = await loadChapterParagraphsFromDisk(
								ctx.project,
								secondary.volumeId,
								ctx.workId,
								secondary.chapterId,
							)
							const primaryNotes =
								(await readOptionalText(
									ctx.project,
									projectFiles.chapterNotes(primary.chapterId),
								)) ?? ''
							const secondaryNotes =
								(await readOptionalText(
									ctx.project,
									projectFiles.chapterNotes(secondary.chapterId),
								)) ?? ''

							const orderedPair =
								primaryIdx < secondaryIdx
									? [...firstLoaded.paragraphs, ...secondLoaded.paragraphs]
									: [...secondLoaded.paragraphs, ...firstLoaded.paragraphs]
							const mergedParagraphs = orderedPair.map((item, idx) => ({
								id: makeParagraphId(idx),
								text: item.text,
							}))
							const mergedTitle = params.mergedTitle ?? primary.title
							const mergedNotes = [
								primaryNotes.trimEnd(),
								secondaryNotes.trim(),
							]
								.filter((part) => part.length > 0)
								.join('\n')
							const mergedNotesBody =
								mergedNotes.length > 0 ? `${mergedNotes}\n` : ''

							const remaining = allChapters
								.filter((c) => c.chapterId !== secondary.chapterId)
								.map((c) =>
									c.chapterId === primary.chapterId
										? { ...c, title: mergedTitle }
										: c,
								)
							const summaryText = `已将「${secondary.title}」并入「${mergedTitle}」，合并后共 ${mergedParagraphs.length} 段。`
							const { proposal, workRevision } =
								await ctx.project.withFileRollback(signal, async (files) => {
									await files.writeFile(
										projectFiles.chapterText(primary.chapterId),
										joinChapterParagraphs(mergedParagraphs),
									)
									await files.writeFile(
										projectFiles.chapterNotes(primary.chapterId),
										mergedNotesBody,
									)
									if (firstLoaded.chapterDoc) {
										await files.write(
											projectFiles.chapter({
												volumeId: primary.volumeId,
												workId: ctx.workId,
												chapterId: primary.chapterId,
											}),
											{
												...firstLoaded.chapterDoc,
												title: mergedTitle,
												paragraphIds: mergedParagraphs.map((p) => p.id),
											},
										)
									}
									await files.removeFile(
										projectFiles.chapterText(secondary.chapterId),
									)
									await files.removeFile(
										projectFiles.chapterNotes(secondary.chapterId),
									)
									if (secondLoaded.chapterDoc) {
										await files.removeFile(
											projectFiles.chapter({
												volumeId: secondary.volumeId,
												workId: ctx.workId,
												chapterId: secondary.chapterId,
											}).path,
										)
									}
									await updateWorkChapterIdsIfPresent(
										ctx.project,
										secondary.volumeId,
										ctx.workId,
										(ids) => ids.filter((id) => id !== secondary.chapterId),
										signal,
										files,
									)
									return ctx.project.store.runInTransaction(() => {
										signal?.throwIfAborted()
										ctx.project.database
											.prepare(
												'DELETE FROM chapter WHERE work_id = ? AND chapter_id = ?',
											)
											.run(ctx.workId, secondary.chapterId)
										resequenceChapters(ctx.project, ctx.workId, remaining)
										ctx.sourceIndex?.updateChapter?.(
											ctx.workId,
											primary.chapterId,
											mergedParagraphs,
										)
										ctx.sourceIndex?.removeChapter?.(
											ctx.workId,
											secondary.chapterId,
										)
										const workRevision = ctx.project.store.bumpWorkRevision(
											ctx.workId,
										)
										const { proposal } = recordUndoableProposal(ctx.project, {
											workId: ctx.workId,
											sessionId: ctx.sessionId,
											actionKind: 'source_edit_volumes:merge_chapters',
											targetKind: 'work',
											targetId: ctx.workId,
											targetRevision: workRevision,
											title: '合并章节',
											summary: summaryText,
											undoSnapshot: {
												action: 'merge_chapters',
												primaryChapter: primary,
												secondaryChapter: secondary,
												primaryBodyText: firstLoaded.bodyText,
												secondaryBodyText: secondLoaded.bodyText,
												primaryNotes,
												secondaryNotes,
												primaryChapterDoc: firstLoaded.chapterDoc,
												secondaryChapterDoc: secondLoaded.chapterDoc,
											},
										})
										return { proposal, workRevision }
									})
								})
							return {
								content: [{ type: 'text', text: summaryText }],
								details: {
									ok: true,
									action: params.action,
									proposalId: proposal.proposalId,
									workRevision,
									affectedChapterIds: [primary.chapterId, secondary.chapterId],
									summaryText,
								},
							}
						}

						// reorder_chapters
						const chapterOrder = params.chapterOrder
						if (!chapterOrder || chapterOrder.length === 0) {
							const msg = '重排章节顺序需要提供完整的章节列表。'
							return errorResult(msg, {
								ok: false,
								action: params.action,
								errorMessage: msg,
							})
						}
						const uniqueIds = new Set(chapterOrder)
						if (
							uniqueIds.size !== allChapters.length ||
							allChapters.some((c) => !uniqueIds.has(c.chapterId))
						) {
							const msg =
								'章节排序列表必须完整包含当前作品的全部章节，且不能重复或遗漏。'
							return errorResult(msg, {
								ok: false,
								action: params.action,
								errorMessage: msg,
							})
						}
						const previousOrder = allChapters.map((c) => c.chapterId)
						const byId = new Map(allChapters.map((c) => [c.chapterId, c]))
						const nextOrdered = chapterOrder
							.map((id) => byId.get(id))
							.filter((item): item is ChapterRecord => item !== undefined)
						signal?.throwIfAborted()
						// 先更新工作文档（可中止的异步写），再一次性完成同步数据库排序；
						// 若中止发生在文档写入之后，先还原文档内容再抛出，避免半成品状态。
						let previousWorkDoc: Work | undefined
						try {
							previousWorkDoc = await updateWorkChapterIdsIfPresent(
								ctx.project,
								ctx.volumeId,
								ctx.workId,
								(ids) => {
									const inVolume = new Set(ids)
									const orderedInVolume = chapterOrder.filter((id) =>
										inVolume.has(id),
									)
									return orderedInVolume.length === ids.length
										? orderedInVolume
										: [...ids]
								},
								signal,
							)
							signal?.throwIfAborted()
						} catch (error) {
							if (previousWorkDoc) {
								await ctx.project
									.write(
										projectFiles.work(ctx.volumeId, ctx.workId),
										previousWorkDoc,
									)
									.catch(() => {})
							}
							throw error
						}
						resequenceChapters(ctx.project, ctx.workId, nextOrdered, signal)

						const workRevision = ctx.project.store.bumpWorkRevision(ctx.workId)
						const summaryText = `已完成全书 ${nextOrdered.length} 个章节的顺序重排。`
						const { proposal } = recordUndoableProposal(ctx.project, {
							workId: ctx.workId,
							sessionId: ctx.sessionId,
							actionKind: 'source_edit_volumes:reorder_chapters',
							targetKind: 'work',
							targetId: ctx.workId,
							targetRevision: workRevision,
							title: '重排章节顺序',
							summary: summaryText,
							undoSnapshot: {
								action: 'reorder_chapters',
								previousOrder,
							},
						})
						return {
							content: [{ type: 'text', text: summaryText }],
							details: {
								ok: true,
								action: params.action,
								proposalId: proposal.proposalId,
								workRevision,
								affectedChapterIds: chapterOrder,
								summaryText,
							},
						}
					},
				)
			} catch (error) {
				const msg = translateSourceError(
					error,
					'调整分卷或章节结构失败，请检查参数后重试。',
				)
				return errorResult(msg, {
					ok: false,
					action: params.action,
					errorMessage: msg,
				})
			}
		},
		present(args, result, context) {
			if (context.status === 'running' && !result) {
				return {
					kind: 'proposal',
					status: 'running',
					title: '调整分卷与分章结构',
					summary: '正在更新章节结构并保存可撤销记录…',
				}
			}
			const details = result?.details
			if (context.status === 'error' || result?.isError || !details?.ok) {
				return errorCard(
					'分卷分章调整失败',
					details?.errorMessage ??
						`无法完成「${VOLUME_ACTION_LABELS[args.action] ?? '调整结构'}」操作，请核对章节信息。`,
				)
			}
			return {
				cardId: details.proposalId,
				kind: 'proposal',
				status: 'success',
				title: '已调整分卷与分章结构',
				summary: sanitizeCardText(
					details.summaryText ?? '已完成章节结构调整。',
				),
				fields: [
					{
						label: '涉及章节',
						value: sanitizeCardText(
							(details.affectedChapterIds ?? [])
								.map((id) => chapterDisplayLabel(ctx.project, ctx.workId, id))
								.join('、') || '无',
						),
					},
					...(details.workRevision !== undefined
						? [{ label: '作品版本', value: `v${details.workRevision}` }]
						: []),
				],
				actions: details.proposalId
					? [
							{
								id: 'undo',
								label: '撤销',
								kind: 'secondary',
								actionType: 'undo_proposal',
								payload: { proposalId: details.proposalId },
							},
						]
					: undefined,
			}
		},
	})
	return sourceEditVolumesTool
}
