import type { SaveSlot } from '@novelive/player/contract'
import {
	BookmarkCheck,
	BookmarkPlus,
	BookOpen,
	EyeOff,
	FastForward,
	FolderOpen,
	type LucideIcon,
	Menu,
	Play,
	Save,
	ScrollText,
	Settings2,
	Undo2,
} from 'lucide-react'
import { scoped } from '../../../i18n'
import { Button } from '../../../kit'
import type { PlayerControlState } from './usePlayerControlState'

const t = scoped('player')

export function renderIcon(Icon: LucideIcon, size = 18) {
	return (
		<Icon
			className="play-control-icon"
			size={size}
			strokeWidth={1.8}
			aria-hidden="true"
		/>
	)
}

export function QuickBar({
	state,
	onCloseProducer,
	settings,
	canSave,
	hasQuickSave,
	onHistoryStep,
	historyCursor,
}: {
	state: PlayerControlState
	onCloseProducer?: () => void
	settings: PlayerControlState['settings']
	canSave: boolean
	hasQuickSave: boolean
	onHistoryStep(direction: 'back' | 'forward'): void
	historyCursor: number | null
}) {
	const quick = (
		Icon: LucideIcon,
		label: string,
		action: () => void,
		options: {
			pressed?: boolean
			disabled?: boolean
			end?: boolean
			testId?: string
		} = {},
	) => (
		<Button
			variant="unstyled"
			className="play-qbtn"
			data-tip={label}
			data-end={options.end || undefined}
			data-testid={options.testId}
			aria-label={label}
			aria-pressed={options.pressed}
			disabled={options.disabled}
			onClick={(event) => {
				event.stopPropagation()
				onCloseProducer?.()
				action()
			}}
		>
			{renderIcon(Icon)}
		</Button>
	)
	const slotAction = (slot: SaveSlot, save: boolean) =>
		void state.slotAction(slot, save)
	return (
		<div className="play-quick-bar">
			{quick(
				BookmarkPlus,
				t('快存'),
				() => slotAction({ kind: 'quick' }, true),
				{
					disabled: !canSave,
				},
			)}
			{quick(
				BookmarkCheck,
				hasQuickSave ? t('快读') : t('暂无快速存档'),
				() => slotAction({ kind: 'quick' }, false),
				{ disabled: !hasQuickSave },
			)}
			{quick(Save, t('存档'), () => state.setScreen('save'), {
				disabled: !canSave,
			})}
			{quick(FolderOpen, t('读档'), () => state.setScreen('load'))}
			<span className="play-qsep" />
			{quick(Play, t('自动'), () => state.setAuto(!state.auto), {
				pressed: state.auto,
			})}
			{quick(
				FastForward,
				t('跳过'),
				() => state.update('skipRead', !settings.skipRead),
				{
					pressed: settings.skipRead,
				},
			)}
			<span className="play-qsep" />
			{quick(
				Undo2,
				t('回滚'),
				() => {
					state.stopPlayback()
					onHistoryStep('back')
				},
				{ disabled: !historyCursor },
			)}
			{quick(ScrollText, t('记录'), () => state.setScreen('history'))}
			{quick(BookOpen, t('章节'), () => state.setScreen('chapters'))}
			{quick(Settings2, t('设置'), () => state.setScreen('settings'))}

			<span className="play-qsep" />
			{quick(EyeOff, t('隐藏'), () => state.setHidden(true))}
			{quick(Menu, t('菜单'), () => state.setScreen('menu'), { end: true })}
		</div>
	)
}
