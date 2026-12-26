import type { StageSnapshot } from '@novelive/format/playback'
import type { Beat } from '@novelive/format/script'
import { mountPlayerStage } from '@novelive/player'
import type { PlayerStage } from '@novelive/player/stage'
import { Maximize, Play, Square, X } from 'lucide-react'
import { type RefObject, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { humanizeError } from '../../format/errors'
import { Button, NextGlyph, StageSurface } from '../../kit'
import {
	defaultPlayerSettings,
	minimalControlsController,
	schedulePlayback,
} from '../playback'
import { assetUrl, compile, type Editor, plain, type Scene } from './document'
import s from './Script.module.css'

/** 空行还没写完，先不上台，免得整章编译不过。 */
function staged(scenes: Scene[]) {
	return scenes
		.map((scene) => ({
			...scene,
			lines: scene.lines.filter(
				(line) => line.kind === 'wait' || plain(line.body).trim(),
			),
		}))
		.filter((scene) => scene.lines.length)
}

export type Replay = {
	sceneId: string
	lineId: string
	scenes: Scene[]
	through?: { sceneId: string; lineId: string }
}

/** 静态定位与连续播放共用同一张画布；只有播放时点击才往下走。 */
export function Preview({
	editor,
	scenes,
	sceneId,
	lineId,
	host,
	replay,
	onPlay,
	onPick,
	onSnapshot,
	playtest,
	close,
}: {
	editor: Editor
	scenes: Scene[]
	sceneId: string
	lineId?: string
	host: RefObject<HTMLDivElement | null>
	replay?: Replay
	onPlay: (replay?: Replay) => void
	onPick: (id: string) => void
	onSnapshot: (snapshot: StageSnapshot) => void
	/** 本章还没发布时没有。 */
	playtest?: () => void
	close: () => void
}) {
	const { t } = useTranslation('script')
	const [stage, setStage] = useState<PlayerStage>()
	const [note, setNote] = useState<string>()
	const [finished, finish] = useState(false)
	const [atEnd, setAtEnd] = useState(false)
	const callbacks = useRef({ onPlay, onSnapshot })
	callbacks.current = { onPlay, onSnapshot }
	useEffect(() => {
		const surface = host.current
		if (!surface) return
		let live = true
		const find = (id: string) =>
			editor.registry.entries.find((entry) => entry.id === id)
		const mounted = window.novelive
			.call('config.get', {})
			.promise.then((config) => {
				if (live)
					surface.dataset.characterLighting = String(
						'configError' in config ||
							config.playerDefaults?.characterLighting !== false,
					)
				return mountPlayerStage(surface, {
					resolveAsset(id) {
						const entry = find(id)
						if (!entry) throw new Error('Missing asset')
						return assetUrl(entry.path)
					},
					stature: (id) => find(id)?.stature,
				})
			})
		mounted.then(
			(value) => {
				if (live) setStage(value)
			},
			(cause) => {
				if (live) setNote(humanizeError(cause).message)
			},
		)
		const observer = new MutationObserver(() =>
			finish(
				surface.querySelector<HTMLElement>('.nl-player-text')?.dataset
					.textFinished === 'true',
			),
		)
		observer.observe(surface, {
			subtree: true,
			childList: true,
			attributeFilter: ['data-text-finished'],
		})
		return () => {
			live = false
			observer.disconnect()
			setStage(undefined)
			void mounted.then(
				(value) => value.destroy(),
				() => {},
			)
		}
	}, [editor, host])
	const source = replay?.scenes ?? scenes
	const scene = replay?.sceneId ?? sceneId
	const line = replay?.lineId ?? lineId
	const previous = useRef(source)
	useEffect(() => {
		const surface = host.current
		if (!stage || !surface) return
		const controller = new AbortController()
		const { signal } = controller
		let cancel = () => {}
		const fail = (cause: unknown) => {
			if (!signal.aborted) setNote(humanizeError(cause).message)
		}
		async function start(surface: HTMLDivElement, stage: PlayerStage) {
			const compiled = compile(editor, staged(source))
			const through = replay?.through
			const end =
				through &&
				compiled
					.find((item) => item.scene.id === through.sceneId)
					?.beats.find((item) => item.line?.id === through.lineId)
			if (through && !end) {
				setNote(t('请先补全空白台词，或删除空行。'))
				return
			}
			// 只改本次编译出的终点，拦住连读、字幕和定时等待自己的计时器。
			if (end) end.advance = { kind: 'click' }
			setAtEnd(false)
			const section = compiled.find((item) => item.scene.id === scene)
			const texts =
				section?.beats.flatMap(({ line }) =>
					line?.type === 'text' && line.id ? [line.id] : [],
				) ?? []
			const lines = source.find((item) => item.sceneId === scene)?.lines ?? []
			const from = Math.max(
				0,
				lines.findIndex((item) => item.id === line),
			)
			const sentenceId =
				lines.slice(from).find((item) => texts.includes(item.id))?.id ??
				texts.at(-1)
			if (!sentenceId) {
				setNote(t('请先补全空白台词，或删除空行。'))
				return
			}
			setNote(undefined)
			const chapterId = editor.chapter.chapterId
			if (replay) surface.style.removeProperty('--player-text-delay')
			else surface.style.setProperty('--player-text-delay', '0ms')
			let beat: Beat | undefined
			let controls: { rendered(beat: Beat | undefined): void } | undefined
			if (end)
				surface.addEventListener(
					'click',
					(event) => {
						if (beat !== end) return
						// 仍可点出本页余字或翻页，但最后一页读完不能跳出选段。
						if (
							surface.querySelector<HTMLElement>('.nl-player-text')?.dataset
								.textFinished !== 'false'
						)
							event.stopImmediatePropagation()
					},
					{ capture: true, signal },
				)
			const playback = await stage.play({
				scenes: compiled,
				chapterId,
				speakerNames: editor.speakerNames,
				customMarks: editor.settings.customMarks,
				inspect: !replay,
				includeLeadingWaits: !!replay,
				start: { chapterId, sceneId: scene, sentenceId },
				onError: fail,
				onAssetFailure: () => {
					if (!signal.aborted) setNote(t('有画面还没画好，先用占位图。'))
				},
				onSnapshot(snapshot) {
					if (!signal.aborted) callbacks.current.onSnapshot(snapshot)
				},
				onBeat(next) {
					if (signal.aborted) return
					beat = next
					setAtEnd(!!end && next === end)
					controls?.rendered(next)
					if (!next) callbacks.current.onPlay()
				},
			})
			if (signal.aborted) {
				playback.stop()
				return
			}
			signal.addEventListener('abort', () => playback.stop(), { once: true })
			if (!replay) return
			const player = minimalControlsController(
				surface,
				chapterId,
				compiled,
				'reread',
				playback.progress,
				signal,
			)
			controls = player
			player.subscribe(() => {
				cancel()
				if (beat === end) return
				cancel = schedulePlayback(player, defaultPlayerSettings, true, false)
			})
			player.rendered(beat)
		}
		const timer = setTimeout(
			() => {
				previous.current = source
				void start(surface, stage).catch(fail)
			},
			!replay && previous.current !== source ? 200 : 0,
		)
		return () => {
			clearTimeout(timer)
			cancel()
			controller.abort()
		}
	}, [stage, editor, source, scene, line, replay, host, t])
	const tool = (
		label: string,
		Icon: typeof X,
		action?: () => void,
		tip = label,
	) => (
		<Button
			variant="unstyled"
			className={s.stageTool}
			aria-label={label}
			title={tip}
			disabled={!action}
			onClick={action}
		>
			<Icon size={16} strokeWidth={1.8} aria-hidden="true" />
		</Button>
	)
	return (
		<div className={s.previewArea}>
			<div className={s.previewStage} data-testid="draft-stage">
				<StageSurface
					ref={host}
					data-contained=""
					onClickCapture={(event) => {
						if (replay) return
						event.stopPropagation()
						onPick(stage?.characterAt(event.clientX, event.clientY) ?? '')
					}}
				/>
				{replay && finished && !atEnd && <NextGlyph host={host} />}
				{note && (
					<p className={s.stageNote} role="status">
						{note}
					</p>
				)}
				<div className={s.stageTools}>
					{replay
						? tool(t('停止播放'), Square, () => onPlay())
						: tool(t('从这句播放'), Play, () =>
								onPlay({ sceneId, lineId: lineId ?? '', scenes }),
							)}
					{tool(
						t('全屏试玩'),
						Maximize,
						playtest,
						playtest ? undefined : t('本章发布后可以全屏试玩'),
					)}
					{tool(t('退出预览'), X, close)}
				</div>
			</div>
		</div>
	)
}
