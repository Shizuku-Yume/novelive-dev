import { randomUUID } from 'node:crypto'
import {
	adoptFormalAssetCandidate,
	convertToStandardWebp,
	createAssetCandidateGroup,
	insertAssetCandidate,
} from '../assets'
import { startModelRequest } from '../execution'
import {
	type ChapterRecord,
	commitDomainWrite,
	type DomainProject,
} from '../project'
import type { ArtPlan } from './art'

export interface SampleDrawingReceipt {
	taskId: string
	requestKey: string
	onAccepted(providerRef: string): void
	onRefusal(): void
	onDispatch(): void
}

export interface SampleDrawing {
	inPool(assetId: string, run: () => Promise<void>): Promise<void>
	draw(
		plan: ArtPlan,
		subject: ArtPlan['targets'][number]['subject'],
		receipt: SampleDrawingReceipt,
	): Promise<Buffer>
}

export async function drawTarget(
	project: DomainProject,
	chapter: ChapterRecord,
	plan: ArtPlan,
	item: ArtPlan['targets'][number],
	drawing: SampleDrawing,
	signal: AbortSignal,
) {
	const { workId, volumeId, chapterId } = chapter
	const { taskId, subject, revision } = item
	const { assetId } = subject
	signal.throwIfAborted()
	const request = startModelRequest(project, {
		workId,
		taskId,
		targetId: assetId,
		inputRef: {
			chapterId,
			inputChapterRevision: chapter.revision,
			assetId,
			assetRevision: revision,
			styleRef: plan.styleRef,
			upstreamResultRefs: plan.referenceRef ? [plan.referenceRef] : [],
		},
	})
	let sent = false
	let delivered = false
	try {
		const image = await drawing.draw(plan, subject, {
			taskId,
			requestKey: request.requestKey,
			onAccepted: request.accept,
			onRefusal: request.reject,
			onDispatch: () => {
				sent = true
			},
		})
		// 收到图后，即便用户在此刻取消，也要先把已付费的结果保存下来。
		const { buffer } = await convertToStandardWebp(image)
		const candidateId = `sample-${randomUUID()}`
		const filePath = `volumes/${volumeId}/works/${workId}/candidates/${candidateId}.webp`
		await commitDomainWrite(project, {
			files: [[filePath, buffer]],
			record() {
				insertAssetCandidate(project, {
					candidateId,
					workId,
					assetId,
					filePath,
					targetRevision: revision,
					groupId: createAssetCandidateGroup(project, workId, [assetId]),
					baseAssetId: null,
					baseRef: null,
					styleRef: plan.styleRef ?? null,
					sessionId: null,
					promptSummary: subject.description,
					inspectionSummary: null,
					state: 'pending',
					createdAt: Date.now(),
				})
				request.deliver(candidateId)
				delivered = true
			},
		})
	} catch (error) {
		if (delivered) throw error
		if (!sent) request.reject()
		request.interrupt('样片配图未交付')
	}
	signal.throwIfAborted()
}

export async function adoptArt(
	project: DomainProject,
	chapter: ChapterRecord,
	plan: ArtPlan,
	signal: AbortSignal,
) {
	const { workId, volumeId, chapterId } = chapter
	const adopted: string[] = []
	for (const { candidate, subject, look } of plan.targets) {
		if (!candidate) continue
		const { assetId, name, description } = subject
		const [anchorId, outfitId] = assetId.split('/')
		const portrait = subject.kind === 'character'
		await adoptFormalAssetCandidate(
			project,
			{
				workId,
				volumeId,
				assetId,
				anchorId,
				signal,
				candidateId: candidate.candidateId,
				targetRevision: candidate.targetRevision,
				metadata: {
					name,
					description,
					chapterId,
					// 已由创作者明确选为定稿，首章沿用已有造型，不再派发首绘。
					...(portrait
						? { characterId: anchorId, outfitId, initialVisual: false }
						: { locationId: anchorId }),
				},
			},
			{ kind: portrait ? 'character' : 'location', look },
		)
		adopted.push(assetId)
	}
	return adopted
}
