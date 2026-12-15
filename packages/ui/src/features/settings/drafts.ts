import type {
	CommandInput,
	CommandOutput,
	ConfigUpdate,
	MaskedConfig,
	ModelAssignments,
	ModelProvider,
	RoleModelBinding,
	RuleRoleDto,
	WorkflowStepDto,
	WorkSettingsV2Patch,
} from '@novelive/creator/contract'
import { useCallback, useSyncExternalStore } from 'react'

type Drafts = {
	general: ConfigUpdate
	advanced: ConfigUpdate
	playback: MaskedConfig['playerDefaults']
	creation: NonNullable<MaskedConfig['creationDefaults']>
	slots: ModelAssignments
	connection: Partial<ModelProvider>
	role: {
		patch?: CommandInput<'crew.roleSettings.save'>['patch']
		diff?: RoleModelBinding | null
		fastDiff?: RoleModelBinding | null
		revision: string
	}
	workflow: {
		preset?: string
		steps?: WorkflowStepDto[]
		planRevision?: string
	}
	work: { patch: WorkSettingsV2Patch; revision: string }
	title: { text: string; revision: number }
	mark: string
	rule: { role: RuleRoleDto; chapterId: string; text: string }
	writerSelection: string
	writer: CommandOutput<'writer.presets.save'>
}

// 只保留本窗口尚未提交的差异。离开表单不触发写入，也不把密钥等输入放入浏览器存储。
const drafts = new Map<string, unknown>()
const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
	listeners.add(listener)
	return () => listeners.delete(listener)
}
function notify() {
	for (const listener of listeners) listener()
}
export function discardGlobalDrafts() {
	for (const key of drafts.keys())
		if (key.startsWith('global:')) drafts.delete(key)
	notify()
}
export function useSettingsDraft<K extends keyof Drafts>(
	field: K,
	workId?: string,
	owner?: string,
) {
	const key = (workId ?? 'global') + ':' + field + ':' + (owner ?? '')
	const draft = useSyncExternalStore(
		subscribe,
		() => drafts.get(key) as Drafts[K] | undefined,
	)
	const set = useCallback(
		(next: Drafts[K] | undefined) => {
			if (next === undefined) drafts.delete(key)
			else drafts.set(key, next)
			notify()
		},
		[key],
	)
	return [draft, set] as const
}
