import type { CommandInput, CommandOutput } from '@novelive/creator/contract'

export type EditorOpening = CommandOutput<'editor.open'>
export type EditorChapter = EditorOpening['chapter']
export type EditorLineEdit = CommandInput<'editor.editLine'>['edit']

export type EditorPageOutlet = {
	setAgentContext?(label: string | null): void
	openAgent?(): void
}
