export const readLibrary = () => window.novelive.call('library.list', {})
export const hostState = () => window.novelive.host.appState()
export const onCreatorReady = (callback: () => void) =>
	window.novelive.on('creator.ready', callback)
export const onCreatorEvent = (
	callback: Parameters<typeof window.novelive.on<'event'>>[1],
) => window.novelive.on('event', callback)

export const readInstalled = () => window.novelive.host.installed?.list()

export async function choosePackage() {
	const [packagePath] = await window.novelive.pickFiles('package')
	if (!packagePath) return
	const response = await window.novelive.host.share?.call({
		operation: 'inspectImport',
		packagePath,
	})
	if (!response) return
	if (!response.ok) throw new Error(response.error.message)
	return { packagePath, works: response.result.works }
}

export async function installPackage(packagePath: string) {
	const response = await window.novelive.host.share?.call({
		operation: 'import',
		packagePath,
		approvedUpdates: [],
	})
	if (response && !response.ok) throw new Error(response.error.message)
}
