import { KitGallery } from '../dev/KitGallery'
import { libraryRoute } from '../features/library'
import { queueRoute } from '../features/queue'
import { welcomeRoute } from '../features/welcome'

const registered = [
	{ ...libraryRoute, kind: 'library' },
	{ ...queueRoute, kind: 'queue' },
	{ ...welcomeRoute, kind: 'welcome' },
	{ path: '/__dev/kit', Component: KitGallery, kind: 'kit' },
] as const

type RegisteredPath = (typeof registered)[number]['path']
export const appRoutes = registered satisfies readonly {
	path: RegisteredPath
	parent?: RegisteredPath
}[]
