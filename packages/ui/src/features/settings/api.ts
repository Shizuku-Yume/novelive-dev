import type { ConfigUpdate } from '@novelive/creator/contract'

export const readConfig = () => window.novelive.call('config.get', {}).promise
export const updateConfig = (patch: ConfigUpdate) =>
	window.novelive.call('config.update', patch).promise
export const hostState = () => window.novelive.host.appState()
export const onCreatorReady = (callback: () => void) =>
	window.novelive.on('creator.ready', callback)
export const onCreatorDown = (callback: () => void) =>
	window.novelive.on('creator.down', callback)

export const getDesktopWindow = () => window.novelive.host.window
export const onCreatorSlow = (callback: () => void) =>
	window.novelive.on('creator.slow', callback)
export const restartCreator = () => window.novelive.host.restartCreator()
export const onWindowClosePrompt = (callback: () => void) =>
	window.novelive?.on('window.closePrompt', callback)
export const respondToWindowClose = (
	choice: 'tray' | 'quit' | 'cancel',
	remember: boolean,
) => window.novelive.host.closeAction?.respond(choice, remember)

export const saveLanguage = (language: NonNullable<ConfigUpdate['language']>) =>
	updateConfig({ language })
