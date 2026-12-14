import type { CategoryKey } from './categories'

/** 冲突字段级差异：before 是已确认原值、after 是新提取值，均经人性化格式化 */
export interface ConflictField {
	key: string
	label: string
	before?: string
	after?: string
}

/** 一条待决冲突（内联比较块的渲染单元）：全部展示字段已在 hook 内合成 */
export interface ConflictItem {
	key: string
	proposalId: string
	category: CategoryKey
	entryId: string
	entryTitle: string
	op: 'add' | 'update' | 'delete' | 'none'
	prompt: string
	fields: ConflictField[]
	canApprove: boolean
	staleReason?: string
}

/** 一条冲突的内联渲染参数：各分类卡片/行接收后挂在受影响字段或条目内 */
export interface ConflictRenderProps {
	conflicts: readonly ConflictItem[]
	pendingIds: ReadonlySet<string>
	conflictFocusKey: string | undefined
	onAdopt: (item: ConflictItem) => void
	onKeepOriginal: (item: ConflictItem) => void
}
