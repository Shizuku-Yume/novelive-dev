import type { WorkSettings } from '@novelive/format/model'
import type {
	ProposalRecord,
	WorkflowScopeKind,
	WorkflowStep,
	WorkStatus,
} from '../../../domain/project'
import type { WorkflowToolError } from './types'

export const ACCENT_HEX_RE =
	/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/

export const WORK_STATUS_LABELS: Record<WorkStatus, string> = {
	idle: '空闲待命',
	running: '正在制作',
	waiting_confirm: '等待确认',
	queued: '排队等待',
	paused: '已暂停',
	needs_attention: '需要处理',
	done: '已完成',
}

export const SCOPE_KIND_LABELS: Record<WorkflowScopeKind, string> = {
	work: '作品级',
	volume: '卷级',
	chapter: '章节级',
}

export const ADAPTATION_LABELS: Record<WorkSettings['adaptation'], string> = {
	faithful: '忠实还原',
	balanced: '平衡改编',
	condensed: '精简节奏',
}

export const DENSITY_LABELS: Record<WorkSettings['stagingDensity'], string> = {
	loose: '舒缓',
	standard: '标准',
	aggressive: '紧凑',
}

export const DISPATCH_ACTION_LABELS = {
	redo_chapter: '重做整章内容',
	resynthesize_volume: '重新梳理整卷资料',
	batch_redraw: '批量重绘美术资产',
	finalize_canvas: '收尾封版画布',
	undo_proposal: '撤销已执行提案',
} as const

export function stepLabel(step: WorkflowStep): string {
	const raw = step.options?.label
	return typeof raw === 'string' && raw.length > 0 ? raw : '制作步骤'
}

export function workflowError<T>(
	message: string,
	details: T,
): WorkflowToolError<T> {
	return {
		content: [{ type: 'text' as const, text: message }],
		details,
		isError: true,
	}
}

export function translateUndoError(
	reason:
		| 'not_found'
		| 'not_undoable'
		| 'invalid_status'
		| 'missing_snapshot'
		| 'target_not_found'
		| 'revision_conflict',
): string {
	switch (reason) {
		case 'not_found':
			return '未找到需要撤销的提案记录。'
		case 'not_undoable':
			return '该提案属于确认型操作，不支持直接自动回滚。'
		case 'invalid_status':
			return '该提案当前状态不允许撤销（可能已被撤销或尚未执行）。'
		case 'missing_snapshot':
			return '该提案缺少回滚快照，无法自动恢复修改前状态。'
		case 'target_not_found':
			return '目标对象已不存在，无法执行回滚。'
		case 'revision_conflict':
			return '目标内容已被后续修改覆盖，为避免丢失最新改动，已取消本次撤销。'
	}
}

export function isSupportedWorkflowUndoProposal(
	proposal: ProposalRecord,
	hasUndoHook = false,
): boolean {
	const snapshot = proposal.undoSnapshot
	if (
		typeof snapshot !== 'object' ||
		snapshot === null ||
		Array.isArray(snapshot)
	) {
		return false
	}
	if (proposal.actionKind === 'workflow.update_plan') {
		return (
			'scopeKind' in snapshot &&
			typeof snapshot.scopeKind === 'string' &&
			'scopeId' in snapshot &&
			typeof snapshot.scopeId === 'string' &&
			'previousSteps' in snapshot
		)
	}
	if (proposal.actionKind === 'workflow.update_work_settings') {
		return (
			'volumeId' in snapshot &&
			typeof snapshot.volumeId === 'string' &&
			'workId' in snapshot &&
			typeof snapshot.workId === 'string' &&
			'previousDoc' in snapshot &&
			typeof snapshot.previousDoc === 'object' &&
			snapshot.previousDoc !== null
		)
	}
	if (proposal.actionKind === 'workflow.finalize_canvas') {
		return (
			'previousStatus' in snapshot &&
			typeof snapshot.previousStatus === 'string'
		)
	}
	if (proposal.actionKind === 'rules.write') {
		if (!('op' in snapshot)) {
			return false
		}
		if (snapshot.op === 'add') {
			return (
				'createdRuleId' in snapshot &&
				typeof snapshot.createdRuleId === 'string'
			)
		}
		if (snapshot.op === 'toggle') {
			return (
				'ruleId' in snapshot &&
				typeof snapshot.ruleId === 'string' &&
				'previousEnabled' in snapshot &&
				typeof snapshot.previousEnabled === 'boolean'
			)
		}
		if (snapshot.op === 'update' || snapshot.op === 'remove') {
			return (
				'previous' in snapshot &&
				typeof snapshot.previous === 'object' &&
				snapshot.previous !== null
			)
		}
		return false
	}
	if (proposal.actionKind.startsWith('edit_scene:')) {
		return (
			'chapterId' in snapshot &&
			typeof snapshot.chapterId === 'string' &&
			'volumeId' in snapshot &&
			typeof snapshot.volumeId === 'string' &&
			'sceneId' in snapshot &&
			typeof snapshot.sceneId === 'string' &&
			'previousSource' in snapshot &&
			typeof snapshot.previousSource === 'string'
		)
	}
	if (
		hasUndoHook &&
		(proposal.actionKind.startsWith('bible_write:') ||
			proposal.actionKind.startsWith('bible_resolve_conflict:') ||
			proposal.actionKind.startsWith('source_edit_volumes:') ||
			proposal.actionKind.startsWith('source_screen_illustrations:') ||
			proposal.actionKind === 'writer.config.write')
	) {
		return true
	}
	return false
}
