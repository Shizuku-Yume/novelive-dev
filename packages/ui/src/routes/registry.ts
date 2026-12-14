import { KitGallery } from '../dev/KitGallery'
import { libraryRoute } from '../features/library'
import { welcomeRoute } from '../features/welcome'

export const appRoutes = [
	{ ...libraryRoute, kind: 'library' },
	{ ...welcomeRoute, kind: 'welcome' },
	{ path: '/__dev/kit', Component: KitGallery, kind: 'kit' },
] as const
