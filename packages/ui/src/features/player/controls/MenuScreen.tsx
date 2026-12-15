import {
	BookmarkCheck,
	BookmarkPlus,
	BookOpen,
	Clapperboard,
	EyeOff,
	FastForward,
	FolderOpen,
	FolderSearch,
	History,
	LibraryBig,
	LogOut,
	Play,
	Save,
	Settings2,
} from 'lucide-react'
import { scoped } from '../../../i18n'
import { Button, Toggle } from '../../../kit'
import { renderIcon } from './QuickBar'
import type { PlayerControlState } from './usePlayerControlState'

const t = scoped('player')

export function MenuScreen({
	state,
	canSave,
	hasQuickSave,
	editorButton,
	onProducer,
	onWorkPage,
	onLibrary,
	onRelocate,
	relocating,
}: {
	state: PlayerControlState
	canSave: boolean
	hasQuickSave: boolean
	editorButton: React.ReactNode
	onProducer?: () => void
	onWorkPage?: () => void
	onLibrary?: () => void
	onRelocate?: () => void
	relocating?: boolean
}) {
	const icon = renderIcon
	const switchRow = (
		label: string,
		on: boolean,
		change: (next: boolean) => void,
		Icon?: typeof Play,
	) => (
		<div className="play-control-row">
			{Icon ? icon(Icon, 17) : null}
			<span className="play-control-row-label">{label}</span>
			<Toggle on={on} onChange={change} aria-label={label} />
		</div>
	)
	return (
		<>
			<Button
				className="play-action"
				variant="unstyled"
				type="button"
				onClick={() => state.setScreen(null)}
			>
				{icon(Play, 17)}
				{t('返回游戏')}
			</Button>
			<Button
				className="play-action"
				variant="unstyled"
				type="button"
				disabled={!canSave}
				onClick={() => state.setScreen('save')}
			>
				{icon(Save, 17)}
				{t('存档')}
			</Button>
			<Button
				className="play-action"
				variant="unstyled"
				type="button"
				onClick={() => state.setScreen('load')}
			>
				{icon(FolderOpen, 17)}
				{t('读档')}
			</Button>
			<Button
				className="play-action"
				variant="unstyled"
				type="button"
				onClick={() => state.setScreen('history')}
			>
				{icon(History, 17)}
				{t('历史记录')}
			</Button>
			<Button
				className="play-action"
				variant="unstyled"
				type="button"
				onClick={() => state.setScreen('chapters')}
			>
				{icon(BookOpen, 17)}
				{t('章节')}
			</Button>
			<Button
				className="play-action"
				variant="unstyled"
				type="button"
				onClick={() => state.setScreen('settings')}
			>
				{icon(Settings2, 17)}
				{t('设置')}
			</Button>
			{editorButton}
			{onProducer && (
				<Button
					className="play-action"
					variant="unstyled"
					type="button"
					data-testid="player-menu-producer"
					onClick={() => {
						state.setScreen(null)
						onProducer()
					}}
				>
					{icon(Clapperboard, 17)}
					{t('问制作组')}
				</Button>
			)}
			{onRelocate && (
				<Button
					className="play-action"
					variant="unstyled"
					type="button"
					disabled={relocating}
					onClick={onRelocate}
				>
					{icon(FolderSearch, 17)}
					{relocating ? t('正在记住位置…') : t('记住这个工程位置')}
				</Button>
			)}
			<hr className="play-menu-divider" />
			{onWorkPage && (
				<Button
					className="play-action"
					variant="unstyled"
					type="button"
					onClick={onWorkPage}
				>
					{icon(LogOut, 17)}
					{t('返回作品页')}
				</Button>
			)}
			{onLibrary && (
				<Button
					className="play-action"
					variant="unstyled"
					type="button"
					onClick={onLibrary}
				>
					{icon(LibraryBig, 17)}
					{t('返回书库')}
				</Button>
			)}
			{(onWorkPage || onLibrary) && <hr className="play-menu-divider" />}
			<div className="play-menu-secondary">
				<Button
					className="play-action"
					variant="unstyled"
					type="button"
					disabled={!canSave}
					onClick={() => void state.slotAction({ kind: 'quick' }, true)}
				>
					{icon(BookmarkPlus, 17)}
					{t('快速存档')}
				</Button>
				<Button
					className="play-action"
					variant="unstyled"
					type="button"
					disabled={!hasQuickSave}
					onClick={() => void state.slotAction({ kind: 'quick' }, false)}
				>
					{icon(BookmarkCheck, 17)}
					{t('快速读档')}
				</Button>
				{switchRow(
					t('自动播放'),
					state.auto,
					() => state.setAuto(!state.auto),
					Play,
				)}
				{switchRow(
					t('跳过已读'),
					state.settings.skipRead,
					() => state.update('skipRead', !state.settings.skipRead),
					FastForward,
				)}
				<Button
					className="play-action"
					variant="unstyled"
					type="button"
					onClick={() => {
						state.setScreen(null)
						state.setHidden(true)
					}}
				>
					{icon(EyeOff, 17)}
					{t('隐藏界面')}
				</Button>
			</div>
		</>
	)
}
