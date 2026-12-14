import { randomUUID } from 'node:crypto'
import {
	persistUiCard,
	type UiCard,
	type UiCardField,
} from '../../../agent-runtime'
import type {
	AssetKind,
	AssetRecord,
	DomainProject,
	SessionRecord,
} from '../../../domain/project'
import { withAssetWriteLock } from '../../../domain/script'
import { findOrCreateProducerSession } from '../../tools'
import { defaultAssetFilePath, sanitizeChineseFeedback } from './shared'
import type { AssetPoolTask } from './types'

export function createContentPolicyProposal(input: {
	project: DomainProject
	workId: string
	task: AssetPoolTask
	assetLabel: string
	reason: string
	versionId?: string
}): string {
	const { project, workId, task, assetLabel, reason, versionId } = input
	const safeReason = sanitizeChineseFeedback(
		reason,
		'画面内容触发模型合规策略，需要创作者确认调整方案。',
	)
	const producerSession = findOrCreateProducerSession(project, workId)
	const proposalId = randomUUID()
	const title = `确认降敏调整「${assetLabel}」`
	const fields: UiCardField[] = [
		{ label: '目标资产', value: assetLabel },
		{ label: '原因', value: safeReason },
	]
	const card: UiCard = {
		cardId: proposalId,
		kind: 'proposal',
		status: 'pending_confirm',
		title,
		summary: safeReason,
		fields,
		assetIds: [task.assetId],
		actions: [
			{
				id: 'desensitize_confirm',
				label: '确认降敏调整',
				kind: 'danger',
				actionType: 'desensitize_confirm',
				payload: { proposalId, assetId: task.assetId },
			},
			{
				id: 'approve',
				label: '确认执行',
				kind: 'primary',
				actionType: 'approve_proposal',
				payload: { proposalId },
			},
			{
				id: 'reject',
				label: '拒绝',
				kind: 'secondary',
				actionType: 'reject_proposal',
				payload: { proposalId },
			},
		],
	}

	const entry = persistUiCard(project, producerSession.sessionId, card, {
		actor: 'art_supervisor',
		focus: { kind: 'asset', id: task.assetId, label: assetLabel },
	})
	const existingAsset = project.store.getAsset(workId, task.assetId)
	project.store.createProposal({
		proposalId,
		workId,
		sessionId: producerSession.sessionId,
		entryId: entry.entryId,
		actionKind: 'art.desensitize',
		tier: 'confirm',
		status: 'pending',
		targetKind: 'asset',
		targetId: task.assetId,
		targetRevision: existingAsset?.revision ?? 0,
		summary: {
			title,
			summary: safeReason,
			fields,
			payload: {
				assetId: task.assetId,
				...(versionId ? { versionId } : {}),
			},
		},
	})
	project.store.updateSessionStatus(
		producerSession.sessionId,
		'waiting_confirm',
	)
	project.store.emitSyncEntry({
		workId,
		sessionId: producerSession.sessionId,
		actor: 'art_supervisor',
		focus: { kind: 'asset', id: task.assetId, label: assetLabel },
		summary: {
			kind: 'art_desensitize_proposal',
			proposalId,
			assetId: task.assetId,
			reason: safeReason,
		},
	})

	return proposalId
}

export async function markAssetNeedsAttention(input: {
	project: DomainProject
	workId: string
	assetId: string
	signal?: AbortSignal
}): Promise<void> {
	const { project, workId, assetId, signal } = input
	await withAssetWriteLock(project, workId, assetId, () => {
		signal?.throwIfAborted()
		const existing = project.store.getAsset(workId, assetId)
		if (existing) {
			project.store.updateAssetStatus(workId, assetId, 'needs_attention')
		}
	})
}

export async function recordInspectionRejection(input: {
	project: DomainProject
	workId: string
	task: AssetPoolTask
	versionId: string
	feedback: string
	signal?: AbortSignal
}): Promise<void> {
	const { project, workId, task, versionId, feedback, signal } = input
	await withAssetWriteLock(project, workId, task.assetId, () => {
		signal?.throwIfAborted()
		const existingVersion = project.store.getAssetVersion(versionId)
		if (existingVersion && existingVersion.status !== 'adopted') {
			project.store.rejectAssetVersion(versionId)
		}
		const existingAsset = project.store.getAsset(workId, task.assetId)
		if (existingAsset) {
			project.store.upsertAsset({
				workId,
				assetId: existingAsset.assetId,
				kind: existingAsset.kind,
				scopeLevel: existingAsset.scopeLevel,
				scopeId: existingAsset.scopeId,
				baseAssetId: existingAsset.baseAssetId ?? undefined,
				filePath: existingAsset.filePath,
				status: existingAsset.status,
				activeVersionId: existingAsset.activeVersionId ?? undefined,
				revision: existingAsset.revision,
				depicts: existingAsset.depicts ?? undefined,
				metadata: {
					...existingAsset.metadata,
					inspectionSummary: feedback,
				},
			})
		}
	})
}

export async function adoptApprovedCandidate(input: {
	project: DomainProject
	workId: string
	volumeId: string
	task: AssetPoolTask
	dbKind: AssetKind
	versionId: string
	sourcePath: string
	painterSession: SessionRecord
	promptSummary: string
	inspectionSummary: string
	signal?: AbortSignal
}): Promise<AssetRecord | null> {
	const {
		project,
		workId,
		volumeId,
		task,
		dbKind,
		versionId,
		sourcePath,
		painterSession,
		promptSummary,
		inspectionSummary,
		signal,
	} = input
	const activePath = defaultAssetFilePath(volumeId, workId, task.assetId)
	return withAssetWriteLock(project, workId, task.assetId, async () => {
		if (signal?.aborted) {
			return null
		}
		if (sourcePath !== activePath && (await project.exists(sourcePath))) {
			const bytes = await project.readFile(sourcePath)
			signal?.throwIfAborted()
			await project.writeFile(activePath, bytes, signal)
		}

		signal?.throwIfAborted()
		const existingAsset = project.store.getAsset(workId, task.assetId)
		if (!existingAsset) {
			project.store.upsertAsset({
				workId,
				assetId: task.assetId,
				kind: dbKind,
				scopeLevel: 'work',
				scopeId: workId,
				baseAssetId: task.baseAssetId,
				filePath: activePath,
				status: 'pending',
				depicts: task.depicts,
				metadata: task.metadata,
			})
		}

		const existingVersion = project.store.getAssetVersion(versionId)
		if (!existingVersion) {
			project.store.insertAssetVersion({
				versionId,
				workId,
				assetId: task.assetId,
				origin: 'painter',
				sessionId: painterSession.sessionId,
				filePath: sourcePath,
				status: 'candidate',
				promptSummary,
				inspectionSummary,
			})
		}

		const adopted = project.store.adoptAssetVersion(
			workId,
			task.assetId,
			versionId,
			{ activeFilePath: activePath },
		)

		const updatedAsset = project.store.upsertAsset({
			workId,
			assetId: task.assetId,
			kind: adopted.asset.kind,
			scopeLevel: adopted.asset.scopeLevel,
			scopeId: adopted.asset.scopeId,
			baseAssetId: adopted.asset.baseAssetId ?? task.baseAssetId,
			filePath: adopted.asset.filePath,
			status: 'drawn',
			activeVersionId: versionId,
			revision: adopted.asset.revision,
			depicts: adopted.asset.depicts ?? task.depicts,
			metadata: {
				...adopted.asset.metadata,
				...(task.metadata ?? {}),
				promptSummary,
				inspectionSummary,
			},
		})

		return updatedAsset
	})
}
