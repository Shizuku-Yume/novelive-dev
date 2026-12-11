import { crewAlertEvent } from '@novelive/creator/contract'
import {
	type BrowserWindow,
	type IpcMainEvent,
	ipcMain,
	type NativeImage,
	Notification,
} from 'electron'
import { msg, t } from '../i18n'
import {
	remapLegacyNotificationPath,
	resolveCrewAlertDeepLink,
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
		ipcMain.removeListener('novelive:crew-alert', onCrewAlert)
	}
}
