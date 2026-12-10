import {
	crewAlertEvent,
	type ProductionSnapshot,
	productionSnapshotEvent,
} from '@novelive/creator/contract'
import {
	type BrowserWindow,
	type IpcMainEvent,
	ipcMain,
	type NativeImage,
	Notification,
} from 'electron'
import { msg, t } from '../i18n'
import {
	inferAttentionRoleFromSnapshot,
	remapLegacyNotificationPath,
	resolveCrewAlertDeepLink,
	resolveSnapshotDeepLink,
} from './deep-links'

export {
	inferAttentionRoleFromSnapshot,
	remapLegacyNotificationPath,
	resolveCrewAlertDeepLink,
	resolveSnapshotDeepLink,
} from './deep-links'

const titles = {
	confirm: msg('等待确认'),
	attention: msg('需要处理'),
	done: msg('制作完成'),
	chapter: msg('新章已就绪'),
} as const

export function cleanText(value: string) {
	return value
		.replace(/<[^>]*>/g, '')
		.replace(/[\r\n\t]+/g, ' ')
		.slice(0, 1000)
}

export function installNotifications(
	window: () => BrowserWindow | undefined,
	show: () => void,
	icon?: NativeImage,
) {
	const previous = new Map<string, ProductionSnapshot>()
	const notifications = new Set<Notification>()
	let waiting: string | undefined
	const onPlayerWaiting = (event: IpcMainEvent, workId: unknown) => {
		if (event.sender !== window()?.webContents) return
		if (workId === null) waiting = undefined
		else if (
			typeof workId === 'string' &&
			workId.length > 0 &&
			workId.length <= 1000
		)
			waiting = workId
	}
	ipcMain.on('novelive:player-waiting', onPlayerWaiting)
	function notify(kind: keyof typeof titles, body: string, path: string) {
		if (!Notification.isSupported()) return
		const notification = new Notification({
			title: t(titles[kind]),
			body: cleanText(body),
			...(icon && process.platform !== 'darwin' ? { icon } : {}),
		})
		notifications.add(notification)
		notification.once('close', () => notifications.delete(notification))
		notification.once('failed', () => notifications.delete(notification))
		notification.once('click', () => {
			show()
			// The builders below already produce current shell routes; the remap
			// is the safety net for clicks on notifications raised by an older
			// build that still targeted `/confirm`, `/production` or `/visual`.
			window()?.webContents.send(
				'novelive:locate',
				remapLegacyNotificationPath(path),
			)
			notifications.delete(notification)
		})
		notification.show()
	}
	const onProductionEvent = (event: IpcMainEvent, input: unknown) => {
		if (event.sender !== window()?.webContents) return
		// Reject — never tolerate — invalid snapshots: delivering a corrupt
		// state as a desktop notification would mislead the creator into the
		// wrong work/phase, and the contract check is the one guarantee the
		// wire shape matches what the diff logic below reads. But a silent
		// drop is fragile in the opposite direction: a schema evolution that
		// leaves every event invalid would disable *all* notifications with
		// zero trace anywhere (exactly the failure mode the e2e fixture drift
		// exercised). So the rejection is logged with the validation errors —
		// the desktop main process convention is console.error, which lands in
		// the main-process output a bug report captures — while the invalid
		// snapshot still never reaches a notification.
		if (!productionSnapshotEvent.check(input)) {
			console.error(
				'Novelive dropped an invalid production snapshot event',
				productionSnapshotEvent.errors(input),
			)
			return
		}
		const snapshot = input.payload
		if (snapshot.workId.length > 1000 || (snapshot.title?.length ?? 0) > 1000)
			return
		const before = previous.get(snapshot.workId)
		previous.set(snapshot.workId, snapshot)
		const title = snapshot.title ?? t('作品')
		// confirm-visual 相位随确认点 1 废止（task 06）：「等待确认」的通知
		// 只剩第一章确认点一种——等待视觉定稿不进 confirm 状态，也就不
		// 发系统通知（工作台是创作者主动回去的地方，不是系统催办的事）。
		if (
			snapshot.status === 'confirm' &&
			(before?.phase !== snapshot.phase || before.status !== 'confirm')
		)
			notify(
				'confirm',
				`${title} · ${t('第一章试玩')}`,
				resolveSnapshotDeepLink('confirm', snapshot.workId),
			)
		if (snapshot.phase === 'done' && before?.phase !== 'done')
			notify(
				'done',
				`${title} · ${t('全部章节')}`,
				resolveSnapshotDeepLink('done', snapshot.workId),
			)
		const issue = snapshot.chapters.find(
			(chapter) =>
				chapter.issue &&
				!before?.chapters.some(
					(old) =>
						old.chapterId === chapter.chapterId && old.issue === chapter.issue,
				),
		)
		if (
			issue ||
			(snapshot.blockedChapterId &&
				snapshot.blockedChapterId !== before?.blockedChapterId)
		)
			notify(
				'attention',
				`${title} · ${t('制作')}`,
				resolveSnapshotDeepLink(
					'attention',
					snapshot.workId,
					inferAttentionRoleFromSnapshot(snapshot, issue),
				),
			)
		// A failed preparation is exactly the 有任务需要处理 case: hours of
		// model calls silently stall unless the creator hears about it (PRD-3).
		// Only a real transition into failed notifies — the first snapshot ever
		// seen for a work (after a restart, a work that failed long ago) must
		// not re-alarm: the creator already heard about that failure when it
		// happened, and `before` undefined means we cannot know a transition.
		if (
			snapshot.preparation?.status === 'failed' &&
			before !== undefined &&
			before.preparation?.status !== 'failed'
		)
			notify(
				'attention',
				`${title} · ${t('准备制作')}`,
				resolveSnapshotDeepLink('attention', snapshot.workId, {
					role: 'archivist',
					anchorKind: 'import',
					anchorId: snapshot.workId,
				}),
			)
		if (waiting === snapshot.workId && !window()?.isFocused()) {
			const chapter = snapshot.chapters.find(
				(item) =>
					item.status === 'published' &&
					before?.chapters.some(
						(old) =>
							old.chapterId === item.chapterId && old.status !== 'published',
					),
			)
			if (chapter) {
				notify(
					'chapter',
					`${title} · ${snapshot.chapterTitles?.[chapter.chapterId] ?? t('新章')}`,
					resolveSnapshotDeepLink('chapter', snapshot.workId, {
						chapterId: chapter.chapterId,
					}),
				)
				waiting = undefined
			}
		}
	}
	ipcMain.on('novelive:production-event', onProductionEvent)
	// Explicit crew alerts differ from the snapshot diff above: the crew
	// runtime raises them the moment a role needs the creator, so the payload
	// already names the owning role, session and anchor — the deep link is a
	// direct function of the payload rather than an inference from state.
	const onCrewAlert = (event: IpcMainEvent, input: unknown) => {
		if (event.sender !== window()?.webContents) return
		// Same discipline as production snapshots: an invalid alert is logged
		// with its validation errors and dropped, never delivered — a corrupt
		// deep link would route the creator into the wrong work or role.
		if (!crewAlertEvent.check(input)) {
			console.error(
				'Novelive dropped an invalid crew alert event',
				crewAlertEvent.errors(input),
			)
			return
		}
		const payload = input.payload
		if (payload.workId.length > 1000 || (payload.title?.length ?? 0) > 1000)
			return
		const title = payload.title ?? t('作品')
		const path = resolveCrewAlertDeepLink(payload)
		switch (payload.kind) {
			case 'confirm':
				notify(
					'confirm',
					`${title} · ${payload.summary ?? t('第一章试玩')}`,
					path,
				)
				break
			case 'attention':
				notify('attention', `${title} · ${payload.summary ?? t('制作')}`, path)
				break
			case 'chapter_ready':
				// The player-waiting case mirrors the snapshot diff: a creator
				// sitting in the player with the work open is actively waiting for
				// the next chapter, so the notification matters even focused.
				if (waiting === payload.workId || !window()?.isFocused()) {
					notify(
						'chapter',
						`${title} · ${payload.chapterTitle ?? payload.summary ?? t('新章')}`,
						path,
					)
					if (waiting === payload.workId) waiting = undefined
				}
				break
			case 'work_done':
				notify('done', `${title} · ${payload.summary ?? t('全部章节')}`, path)
				break
		}
	}
	ipcMain.on('novelive:crew-alert', onCrewAlert)
	return () => {
		for (const notification of notifications) notification.close()
		notifications.clear()
		ipcMain.removeListener('novelive:player-waiting', onPlayerWaiting)
		ipcMain.removeListener('novelive:production-event', onProductionEvent)
		ipcMain.removeListener('novelive:crew-alert', onCrewAlert)
	}
}
