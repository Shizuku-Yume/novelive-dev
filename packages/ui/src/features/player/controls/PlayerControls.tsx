import {
	BookOpen,
	ChevronLeft,
	FolderOpen,
	PencilLine,
	Save,
	ScrollText,
	Settings2,
} from 'lucide-react'
import { scoped } from '../../../i18n'
import { Button, ScrollArea } from '../../../kit'
import { ChaptersScreen } from './ChaptersScreen'
import type { PlayerControlsProps } from './control-types'
import './controls.css'
import { DialogueActions } from './Dialogue'
import { EndOverlays } from './EndOverlays'
import { MenuScreen } from './MenuScreen'
import { ProgressPanel } from './ProgressPanel'
import { QuickBar, renderIcon } from './QuickBar'
import { SettingsScreen } from './SettingsScreen'
import { usePlayerControlState } from './usePlayerControlState'

export type { ControlChapter } from './control-types'

const t = scoped('player')

export function PlayerControls(props: PlayerControlsProps) {
	const {
		workId,
		progress,
		history,
		legacySaves,
		onSave,
		onLoad,
		onDelete,
		onRename,
		onHistory,
		onHistoryStep,
		controller,
		chapters,
		onChapter,
		onLibrary,
		onEditor,
		editorLinked,
		waiting,
		awaitingClick,
		onResume,
		workTitle,
		onWorkPage,
		onRelocate,
		relocating,
		ended = false,
		reread = false,
		nextChapter,
		onReplayChapter,
		onProducer,
		onCloseProducer,
	} = props
	const state = usePlayerControlState(props)
	const { screen, setScreen, hidden, settings, auto, chapterThumbs, panel } =
		state
	const title =
		screen === 'menu'
			? t('系统菜单')
			: screen === 'settings'
				? t('设置')
				: screen === 'save'
					? t('存档')
					: screen === 'load'
						? t('读档')
						: screen === 'history'
							? t('历史记录')
							: t('章节选择')
	const icon = renderIcon
	const pageIcon =
		screen === 'settings'
			? Settings2
			: screen === 'save'
				? Save
				: screen === 'load'
					? FolderOpen
					: screen === 'history'
						? ScrollText
						: BookOpen
	const canSave =
		!!window.novelive.host.progress && !!controller?.frame().position
	const hasQuickSave = progress.saves.some(
		(entry) => entry.slot.kind === 'quick',
	)
	const editorButton = editorLinked ? (
		<Button
			className="play-action"
			variant="unstyled"
			type="button"
			disabled={!controller?.frame().position}
			onClick={() => {
				const position = controller?.frame().position
				if (position) onEditor(position)
			}}
		>
			{icon(PencilLine, 17)}
			{t('在编辑器中打开这里')}
		</Button>
	) : null
	return (
		<>
			{state.dialogue && (
				<DialogueActions
					dialogue={state.dialogue}
					workId={workId}
					chapters={chapters}
					close={state.clearDialogue}
				/>
			)}
			{!hidden && (
				<EndOverlays
					waiting={waiting}
					awaitingClick={awaitingClick}
					nextChapter={nextChapter}
					ended={ended}
					reread={reread}
					screen={screen}
					auto={auto}
					skipRead={settings.skipRead}
					onResume={onResume}
					onWorkPage={onWorkPage}
					onLibrary={onLibrary}
					onReplayChapter={onReplayChapter}
				/>
			)}
			{!hidden && !screen && controller && (
				<QuickBar
					onCloseProducer={onCloseProducer}
					state={state}
					settings={settings}
					canSave={canSave}
					hasQuickSave={hasQuickSave}
					onHistoryStep={onHistoryStep}
					historyCursor={history.cursor}
				/>
			)}
			{screen && (
				<div
					className={`play-controls-backdrop ${screen !== 'menu' ? 'play-controls-screen' : ''}`}
				>
					<Button
						variant="unstyled"
						className="play-action play-controls-dismiss"
						type="button"
						aria-label={t('关闭菜单')}
						onClick={() => setScreen(null)}
					/>
					<section
						ref={panel}
						className={`play-controls-panel ${screen !== 'menu' ? 'play-controls-page' : ''}`}
						data-screen={screen}
						role="dialog"
						aria-modal={screen !== 'menu' || undefined}
						aria-label={title}
						onClick={(event) => event.stopPropagation()}
						onKeyDown={(event) => {
							if (event.key === 'Tab') {
								const nodes = event.currentTarget.querySelectorAll<HTMLElement>(
									'button:not(:disabled, [hidden], [tabindex="-1"]), input:not(:disabled), select:not(:disabled)',
								)
								const first = nodes[0]
								const last = nodes[nodes.length - 1]
								if (event.shiftKey && document.activeElement === first) {
									event.preventDefault()
									last?.focus()
								} else if (!event.shiftKey && document.activeElement === last) {
									event.preventDefault()
									first?.focus()
								}
							}
						}}
					>
						{screen === 'menu' ? (
							<h2 className="play-menu-title">{workTitle || title}</h2>
						) : (
							<header className="play-page-header">
								<Button
									variant="ghost"
									icon={ChevronLeft}
									className="play-focus-initial"
									onClick={() => setScreen(null)}
								>
									{t('返回游戏')}
								</Button>
								<h2>
									{icon(pageIcon, 22)}
									{title}
								</h2>
							</header>
						)}
						<ScrollArea style={{ flex: 1, minHeight: 0 }}>
							{screen === 'menu' ? (
								<MenuScreen
									state={state}
									canSave={canSave}
									hasQuickSave={hasQuickSave}
									editorButton={editorButton}
									onProducer={onProducer}
									onWorkPage={onWorkPage}
									onLibrary={onLibrary}
									onRelocate={onRelocate}
									relocating={relocating}
								/>
							) : screen === 'settings' ? (
								<SettingsScreen state={state} settings={settings} />
							) : screen === 'save' ||
								screen === 'load' ||
								screen === 'history' ? (
								<ProgressPanel
									view={screen}
									workId={workId}
									progress={progress}
									history={history}
									chapters={chapters}
									legacySaves={legacySaves}
									onSave={onSave}
									onLoad={onLoad}
									onDelete={onDelete}
									onRename={onRename}
									onSlot={(slot) =>
										void state.slotAction(slot, screen === 'save')
									}
									onHistory={(index) => {
										state.stopPlayback()
										setScreen(null)
										onHistory(index)
									}}
									onHistoryStep={(direction) => {
										state.stopPlayback()
										setScreen(null)
										onHistoryStep(direction)
									}}
								/>
							) : (
								<ChaptersScreen
									chapters={chapters}
									workTitle={workTitle}
									currentChapter={props.currentChapter}
									currentSceneId={props.currentSceneId}
									chapterThumbs={chapterThumbs}
									onChapter={onChapter}
									close={() => setScreen(null)}
								/>
							)}
						</ScrollArea>
					</section>
				</div>
			)}
		</>
	)
}
