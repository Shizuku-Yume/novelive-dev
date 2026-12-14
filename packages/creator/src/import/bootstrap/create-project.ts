import { mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { formatVersion, projectFiles } from '@novelive/format/model'
import { ImportFailureError, importFailure } from '../../app/import-errors'
import { createPresetWorkflowSteps } from '../../crew'
import { indexImportedSource } from '../../domain/source'
import { isFsError } from '../../fs-error'
import { hasWorkStartedProduction, Project } from '../../project'
import { seedImportedWorkInDomainDb } from '../../project/series/crew-seed'
import { assertContainedPath } from '../paths'
import { writeTxtLayout } from '../txt'
import {
	importIllustrations,
	type StoredIllustration,
} from '../wizard/illustrations'
import { joinImportedVolumes, type RegisterImported } from '../wizard/join'
import { readImportWizard } from './layout'
import {
	combineStructures,
	fileStem,
	folderName,
	parseOneSource,
} from './sources'
import {
	findingParagraphs,
	readWizardState,
	workIds,
	writeWizardState,
} from './state'
import type { ImportProjectOptions, ParsedSource, WizardReport } from './types'

export async function importTxtProject(
	options: ImportProjectOptions,
	register?: RegisterImported,
) {
	return importProject(options, register)
}

export async function importFileProject(
	options: ImportProjectOptions,
	register?: RegisterImported,
) {
	return importProject(options, register)
}

async function importProject(
	options: ImportProjectOptions,
	register?: RegisterImported,
) {
	// 取消贯穿四个真实阶段（IMP-3）：读文件 / 解析提取 / 写入工程 / 复制素材。
	const { signal, progress } = options
	if (signal?.aborted) throw { code: 'cancelled', message: '已取消' }
	const paths = options.sourcePaths?.length
		? options.sourcePaths
		: [options.sourcePath]
	progress?.('read')
	progress?.('parse')
	const parsedSources: ParsedSource[] = []
	for (const path of paths) {
		const parsed = await parseOneSource(path, options.encoding, signal)
		if (parsed.status !== 'ok') return parsed
		parsedSources.push(parsed.source)
	}
	if (signal?.aborted) throw { code: 'cancelled', message: '已取消' }
	const primaryFormat = parsedSources[0].format
	const { structure, volumeOffsets, chapterOffsets } =
		combineStructures(parsedSources)
	if (options.join) {
		try {
			progress?.('build')
			const combinedVolumes = structure.volumes.map((volume) => ({
				title: volume.title,
				chapters: volume.chapters.map((chapter) => ({
					title: chapter.title,
					paragraphs: chapter.paragraphs.map((p) => p.text),
					notes: chapter.notes,
				})),
			}))
			const result = await joinImportedVolumes(
				options,
				parsedSources[0].bytes,
				primaryFormat,
				{
					format: 'markdown',
					metadata: { language: options.language },
					volumes: combinedVolumes,
				},
				register,
				parsedSources,
			)
			if (signal?.aborted) throw { code: 'cancelled', message: '已取消' }
			progress?.('copy')
			return result
		} catch (error) {
			if (error instanceof ImportFailureError)
				return importFailure(primaryFormat, error)
			throw error
		}
	}
	progress?.('build')
	// 默认工程目录（文档/Novelive）首次使用时不存在：先建好目标文件夹
	// 及其父目录，下面 containment 的 realpath 才有根可验，新用户第一次
	// 新建工程不会因为缺目录直接报 ENOENT。mkdir recursive 幂等，
	// 已存在的目录不受影响。
	await mkdir(options.folder, { recursive: true })
	const root = join(options.folder, folderName(options.title))
	// F3b containment: the destination folder is user input, but any symlinked
	// component in its chain — or a pre-planted symlink at the target — must
	// not let the project land outside the canonical destination. The root
	// does not exist yet, so the walk examines the target itself, verifies
	// the nearest existing ancestor and treats the missing tail lexically.
	await assertContainedPath(options.folder, root)

	let project: Project
	try {
		project = await Project.create(root, {
			formatVersion,
			seriesId: 'series',
			title: options.title.trim(),
			volumeIds: [],
		})
	} catch (error) {
		if (isFsError(error, 'EEXIST'))
			return importFailure(
				primaryFormat,
				new ImportFailureError(
					'project_folder_exists',
					`该位置已有同名文件夹：${root}`,
				),
			)
		throw error
	}
	try {
		using opened = project
		// 向导可恢复（IMP-1/IPC-11）：工程一旦落盘就标记「尚未核对」，
		// 核对路径的 import.revise 完成时置回 true；中途退出/崩溃都能从
		// readImportWizard 完整还原继续核对。
		await writeWizardState(root, { reviewed: false })
		if (signal?.aborted) throw { code: 'cancelled', message: '已取消' }
		const title = options.title.trim()
		const firstEncoding = parsedSources.find((s) => s.encoding)?.encoding
		// 目标语言优先使用向导传入的应用语言，不再盲目猜测原著语言。
		const language = options.language?.trim() || 'zh-CN'
		const writtenWorks = await writeTxtLayout(opened, structure.volumes, {
			title,
			language,
			signal,
		})
		await opened.writeFile(
			projectFiles.original(
				primaryFormat === 'markdown' ? 'md' : primaryFormat,
			),
			parsedSources[0].bytes,
		)
		if (parsedSources.length > 1) {
			for (const [index, source] of parsedSources.entries()) {
				const ext = source.format === 'markdown' ? 'md' : source.format
				await opened.writeFile(
					`source/originals/${String(index + 1).padStart(2, '0')}-${folderName(fileStem(source.sourcePath))}.${ext}`,
					source.bytes,
				)
			}
		}
		const series = await opened.read(projectFiles.series)
		await opened.write(projectFiles.series, {
			...series,
			volumeIds: structure.volumes.map((volume) => volume.volumeId),
		})
		progress?.('copy')
		if (signal?.aborted) throw { code: 'cancelled', message: '已取消' }
		const allIllustrations: StoredIllustration[] = []
		const importFindings: { note: string }[] = []
		let previewRemaining = 120
		for (const [index, source] of parsedSources.entries()) {
			importFindings.push(...source.findings)
			if (!source.book) continue
			const imported = await importIllustrations(
				opened,
				source.bytes,
				source.book,
				{
					idStart: allIllustrations.length,
					volumeOffset: volumeOffsets[index],
					chapterOffset: chapterOffsets[index],
					previewRemaining,
				},
			)
			const withPreviews = imported.illustrations.filter(
				(item) => item.preview !== undefined,
			).length
			previewRemaining = Math.max(0, previewRemaining - withPreviews)
			allIllustrations.push(...imported.illustrations)
			importFindings.push(...imported.findings)
		}
		indexImportedSource(
			opened.database,
			writtenWorks,
			allIllustrations.map((image) => {
				const sourceIndex = volumeOffsets.findLastIndex(
					(start) => start <= image.volume,
				)
				return {
					...image,
					chapter: image.chapter - chapterOffsets[sourceIndex],
				}
			}),
		)
		const allChapters = structure.volumes.flatMap((volume) => volume.chapters)
		const report: WizardReport = {
			formatVersion,
			format: primaryFormat,
			...(firstEncoding ? { encoding: firstEncoding } : {}),
			structure,
			volumeSuggestions: structure.volumes
				.filter((volume) => volume.chapters.length)
				.map((volume) => ({
					title: volume.title,
					firstChapterId: volume.chapters[0].chapterId,
					lastChapterId: volume.chapters[volume.chapters.length - 1].chapterId,
				})),
			check: {
				title,
				language,
				chapterFindings: findingParagraphs(structure).map((finding) => ({
					chapterId: allChapters[0]?.chapterId ?? 'ch0001',
					note: finding.record,
				})),
			},
			illustrations: allIllustrations,
			// 默认选中全部提取出的原书插画，作为人物与设计的核心参考；用户可按需取消不需要的图。
			selectedIllustrations: allIllustrations.map((item) => item.id),
			...(importFindings.length ? { importFindings } : {}),
		}
		await opened.write(projectFiles.importReport, report)
		for (const item of writtenWorks) {
			seedImportedWorkInDomainDb(opened.database, {
				workId: item.workId,
				volumeId: item.volumeId,
				title,
				chapters: item.chapters,
				sourceFormat: primaryFormat,
				volumeCount: writtenWorks.length,
				illustrationCount: allIllustrations.length,
				workflowSteps: createPresetWorkflowSteps('default'),
			})
		}
		const result = await readImportWizard(opened)
		await register?.(result.workIds, result.projectDir)
		return result
	} catch (error) {
		// 取消（AbortError）与失败共享同一条回滚路径：撤销半个工程，
		// 然后把中断转成类型化 cancelled 抛给命令层（IMP-3）。
		await rm(root, { recursive: true, force: true })
		if (signal?.aborted) throw { code: 'cancelled', message: '已取消' }
		if (error instanceof ImportFailureError)
			return importFailure(primaryFormat, error)
		throw error
	}
}

/**
 * 恢复导入向导（IMP-1）：工程已创建但核对尚未完成（或从未开始核对）时，
 * 从导入报告完整重建向导视图。制作已开始的工程不能再回到向导——布局已经
 * 被制作消费，重新划分会让章节文本与生成结果脱节。
 */
export async function resumeImportWizard(projectDir: string) {
	let project: Project
	try {
		project = await Project.open(projectDir)
	} catch (error) {
		if (isFsError(error, 'ENOENT'))
			return importFailure(
				'txt',
				new ImportFailureError('invalid_join_target', '工程文件夹不存在'),
			)
		throw error
	}
	try {
		using opened = project
		let report: WizardReport
		try {
			report = (await opened.read(projectFiles.importReport)) as WizardReport
		} catch (error) {
			if (isFsError(error, 'ENOENT'))
				return importFailure(
					'txt',
					new ImportFailureError(
						'invalid_join_target',
						'这个文件夹不是导入向导创建的工程',
					),
				)
			throw error
		}
		const ids = await workIds(opened)
		if (ids[0] && hasWorkStartedProduction(opened.database, ids[0]))
			return importFailure(
				report.format ?? 'txt',
				new ImportFailureError(
					'relayout_volume_added',
					'制作已经开始，不能再回到导入核对',
				),
			)
		// 核对已完成的工程拒绝回到向导（IMP-1 只面向未完成的核对）：
		// 重新划分会整体重写每章正文，还可能覆盖创作者首轮核对时手工
		// 合并的划分。陈旧标签页/书签里的 ?resume= 由界面解释这句话并
		// 指路到作品页，而不是默默付一次重写。
		const state = await readWizardState(opened.root)
		if (state?.reviewed)
			return importFailure(
				report.format ?? 'txt',
				new ImportFailureError('import_reviewed', '这部作品的导入核对已经完成'),
			)
		return await readImportWizard(opened)
	} catch (error) {
		if (error instanceof ImportFailureError) return importFailure('txt', error)
		throw error
	}
}

/** 清理未完成核对且未开始制作的导入草稿工程（向导回退第一步改文件后重新导入用）。 */
export async function discardImportDraft(
	projectDir: string,
	release?: (workIds: string[]) => Promise<void>,
): Promise<{ discarded: boolean }> {
	let ids: string[] = []
	try {
		using project = await Project.open(projectDir)
		const state = await readWizardState(project.root)
		if (!state || state.reviewed) return { discarded: false }
		ids = await workIds(project)
		for (const id of ids) {
			if (hasWorkStartedProduction(project.database, id))
				return { discarded: false }
		}
	} catch (error) {
		if (isFsError(error, 'ENOENT', 'ENOTDIR')) return { discarded: false }
		throw error
	}
	await release?.(ids)
	await rm(projectDir, { recursive: true, force: true })
	return { discarded: true }
}
