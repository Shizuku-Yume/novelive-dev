import { sanitizeCardText, type UiCardField } from '../../agent-runtime'
import type { CrewRole, SessionOrigin } from '../../domain/project'

export type ProvenanceOrigin = SessionOrigin

export interface ProvenanceInfo {
	origin: SessionOrigin
	label: string
	badge: string
	detail: string
	triggeredByRole?: CrewRole
	reason?: string
}

export const PROVENANCE_LABELS: Readonly<Record<SessionOrigin, string>> = {
	pipeline: '常规流程调度',
	producer: '制片介入调整',
	user: '创作者主动发起',
}

export const PROVENANCE_BADGES: Readonly<Record<SessionOrigin, string>> = {
	pipeline: '流程推进',
	producer: '制片介入',
	user: '创作者',
}

export const FORBIDDEN_FAKE_PRODUCER_PATTERNS: readonly RegExp[] = [
	/由制片派发|制片派发|制片分派|dispatched\s+by\s+producer/i,
]

export function isAutomatedPipelineOrigin(origin: SessionOrigin): boolean {
	return origin === 'pipeline'
}

function buildPipelineDetail(stepLabel?: string): string {
	const stepPart = stepLabel ? `「${stepLabel}」` : '当前步骤'
	return `按当前工作流步骤表自动推进${stepPart}，由流程调度器自动执行，无需人工干预。`
}

function buildProducerDetail(stepLabel?: string): string {
	const stepPart = stepLabel ? `「${stepLabel}」` : '当前步骤'
	return `制片角色介入调整制作流程，主动触发${stepPart}的执行。`
}

function buildUserDetail(stepLabel?: string): string {
	const stepPart = stepLabel ? `「${stepLabel}」` : '当前步骤'
	return `创作者在对话中主动发起${stepPart}，由创作者直接驱动本次执行。`
}

export function describeProvenance(
	origin: SessionOrigin,
	options?: {
		reason?: string
		triggeredByRole?: CrewRole
		stepLabel?: string
	},
): ProvenanceInfo {
	let detail: string
	if (origin === 'pipeline') {
		detail = buildPipelineDetail(options?.stepLabel)
	} else if (origin === 'producer') {
		detail = buildProducerDetail(options?.stepLabel)
	} else {
		detail = buildUserDetail(options?.stepLabel)
	}
	if (options?.reason) {
		detail = `${detail}触发原因：${options.reason}`
	}
	const info: ProvenanceInfo = {
		origin,
		label: PROVENANCE_LABELS[origin],
		badge: PROVENANCE_BADGES[origin],
		detail,
	}
	if (options?.triggeredByRole !== undefined) {
		info.triggeredByRole = options.triggeredByRole
	}
	if (options?.reason !== undefined) {
		info.reason = options.reason
	}
	return info
}

export function buildProvenanceField(
	origin: SessionOrigin,
	reason?: string,
): UiCardField {
	const info = describeProvenance(origin, { reason })
	return {
		label: '流程来源',
		value: sanitizeCardText(`${info.label}：${info.detail}`),
	}
}

export function assertHonestProvenance(
	origin: SessionOrigin,
	text: string,
): void {
	if (origin !== 'pipeline') {
		return
	}
	for (const pattern of FORBIDDEN_FAKE_PRODUCER_PATTERNS) {
		if (pattern.test(text)) {
			throw new Error(
				`流程来源为 pipeline（流程自动调度）时，禁止使用虚假的制片派发表述：${text}`,
			)
		}
	}
}
