import { assetChangedEvent } from '@novelive/creator/contract'
import { useEffect } from 'react'
import { useWorkEvent } from '../../hooks/useWorkEvents'
import { scoped } from '../../i18n'
import { type EditorPageError, toPageError } from './page-error'
import type { EditorOpening } from './types'

const t = scoped('editor')

// --- Chapter/asset change listeners ---
export function useEditorChangeListeners({
	id,
	chapterId,
	dirtyRef,
	opening,
	sceneIndex,
	setPendingRefresh,
	setError,
	setOpening,
	setDraft,
	setUndoLines,
	setProposal,
	setPreview,
	selfRevisionsRef,
	setSceneIndex,
	setAssetRevisions,
}: {
	id: string
	chapterId: string | undefined
	dirtyRef: { current: boolean }
	opening: EditorOpening | undefined
	sceneIndex: number
	setPendingRefresh(value: boolean): void
	setError(error: EditorPageError | null): void
	setOpening(
		value:
			| EditorOpening
			| undefined
			| ((value: EditorOpening | undefined) => EditorOpening | undefined),
	): void
	setDraft(value: string): void
	setUndoLines(value: string[]): void
	setProposal(value: undefined): void
	setPreview(update: (value: number) => number): void
	selfRevisionsRef?: { current: Set<string> }
	setSceneIndex(index: number): void
	setAssetRevisions(
		update: (
			prev: Readonly<Record<string, number>>,
		) => Readonly<Record<string, number>>,
	): void
}) {
	// 创作端 chapter.changed 事件驱动刷新：编辑/撤销/重写应用/重做发布/提议确认
	// 任一写入路径提交后事件都会到达，替代原先只有同窗口确认卡才发出的
	// DOM CustomEvent。有未保存修改时保留草稿、提示放弃后载入新版本；
	// 干净会话直接重取快照。
	useWorkEvent('chapter.changed', id, (payload) => {
		if (!chapterId || payload.chapterId !== chapterId) return
		// 自己刚写入的 revision（保存/撤销/重做/应用重写）触发的事件不是
		// 外部修改——事件可能先于命令响应到达，那时 dirty 还是 true，
		// 不跳过就会把保存按钮永远卡在 pendingRefresh 上。
		if (payload.revision && selfRevisionsRef?.current.has(payload.revision))
			return
		if (dirtyRef.current) {
			setPendingRefresh(true)
			setError({
				text: t('章节已更新，当前修改已保留；放弃修改后加载新版本'),
			})
			return
		}
		void window.novelive
			.call('editor.snapshot', {
				workId: id,
				chapterId,
				editorId: opening?.editorId,
			})
			.promise.then((fresh) => {
				// 快照往返期间创作者可能已经开始打字：此刻再查一次脏状态，
				// 脏了就退到 pendingRefresh 流程——盲目覆盖草稿会丢掉
				// 事件到达与响应落地之间敲下的键。
				if (dirtyRef.current) {
					setPendingRefresh(true)
					setError({
						text: t('章节已更新，当前修改已保留；放弃修改后加载新版本'),
					})
					return
				}
				setOpening((value) =>
					value
						? {
								...value,
								chapter: fresh.chapter,
								settings: fresh.settings,
								settingsRevision: fresh.settingsRevision,
							}
						: value,
				)
				const nextSceneIndex =
					fresh.chapter.scenes[sceneIndex] !== undefined
						? sceneIndex
						: Math.max(0, fresh.chapter.scenes.length - 1)
				if (nextSceneIndex !== sceneIndex) setSceneIndex(nextSceneIndex)
				setDraft(fresh.chapter.scenes[nextSceneIndex]?.nvs ?? '')
				setUndoLines(fresh.undoLines)
				setProposal(undefined)
				setPendingRefresh(false)
			})
			.catch((cause) => setError(toPageError(cause)))
	})

	// 素材替换：既监听创作端广播的 asset.changed（画师/制片在后台重绘、上传、
	// 恢复版本），也兼容渲染进程内部通道（重绘确认卡）；更新注册表与版本号
	// 不动草稿文本，确保未保存的台词编辑绝不丢失。
	useEffect(() => {
		if (!id) return
		let active = true

		const applyAssetUpdate = (
			assetId: string,
			cachePath: string,
			nextStatus?: EditorOpening['registry']['entries'][number]['status'],
			revision?: number,
		) => {
			if (!active) return
			setAssetRevisions((prev) => ({
				...prev,
				[assetId]:
					revision && revision > 0 ? revision : (prev[assetId] ?? 0) + 1,
			}))
			setOpening((value) =>
				value
					? {
							...value,
							registry: {
								...value.registry,
								entries: value.registry.entries.map((entry) =>
									entry.id === assetId
										? {
												...entry,
												path: cachePath,
												...(nextStatus ? { status: nextStatus } : {}),
											}
										: entry,
								),
							},
						}
					: value,
			)
			setPreview((value) => (value ? value + 1 : value))
		}

		const resolveAndApply = (
			assetId: string,
			nextStatus?: EditorOpening['registry']['entries'][number]['status'],
			revision?: number,
		) => {
			void window.novelive
				.call('production.resolveAsset', { workId: id, assetId })
				.promise.then((asset) => {
					if (!asset) return
					applyAssetUpdate(assetId, asset.cachePath, nextStatus, revision)
				})
				.catch((cause) => {
					if (active) setError(toPageError(cause))
				})
		}

		const offEvent = window.novelive.on('event', (envelope) => {
			if (envelope.scope !== 'work' || envelope.scopeId !== id) return
			if (!assetChangedEvent.check(envelope.event)) return
			const { assetId, revision, reason, cachePath } = envelope.event.payload
			const nextStatus =
				reason === 'placeholder'
					? 'placeholder'
					: reason === 'stale'
						? undefined
						: 'drawn'
			if (cachePath) {
				applyAssetUpdate(assetId, cachePath, nextStatus, revision)
			} else {
				resolveAndApply(assetId, nextStatus, revision)
			}
		})

		const assetChanged = (event: Event) => {
			const detail = (event as CustomEvent).detail
			if (
				typeof detail !== 'object' ||
				detail === null ||
				!('workId' in detail) ||
				!('assetId' in detail)
			)
				return
			if (detail.workId !== id) return
			resolveAndApply(String(detail.assetId))
		}
		window.addEventListener('novelive:asset-changed', assetChanged)
		return () => {
			active = false
			offEvent()
			window.removeEventListener('novelive:asset-changed', assetChanged)
		}
	}, [id, setAssetRevisions, setError, setOpening, setPreview])
}
