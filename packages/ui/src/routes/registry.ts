import { KitGallery } from '../dev/KitGallery'
import { Assets } from '../features/assets'
import { Create, Models } from '../features/create'
import { Install } from '../features/install'
import { libraryRoute } from '../features/library'
import { queueRoute } from '../features/queue'
import { Review } from '../features/review'
import { Rework } from '../features/rework'
import { Script } from '../features/script'
import { Series } from '../features/series'
import { Source } from '../features/source'
import { studioRoute } from '../features/studio'
import { welcomeRoute } from '../features/welcome'

const registered = [
	{ path: '/assets', kind: 'assets', parent: '/studio', Component: Assets },
	{ path: '/redraw', kind: 'redraw', parent: '/studio', Component: Rework },
	{
		path: '/review/import',
		kind: 'review',
		parent: '/studio',
		Component: Review,
	},
	{
		path: '/review/outline',
		kind: 'review',
		parent: '/studio',
		Component: Review,
	},
	{
		path: '/review/illustrations',
		kind: 'review',
		parent: '/studio',
		Component: Review,
	},
	{
		path: '/review/style',
		kind: 'review',
		parent: '/studio',
		Component: Review,
	},
	{
		path: '/review/characters',
		kind: 'review',
		parent: '/studio',
		Component: Review,
	},

	{ path: '/source', parent: '/studio', kind: 'source', Component: Source },
	{ path: '/script', parent: '/studio', kind: 'script', Component: Script },
	{ path: '/create', parent: '/', kind: 'create', Component: Create },
	{ path: '/install', parent: '/', kind: 'install', Component: Install },
	{ path: '/series', parent: '/', kind: 'series', Component: Series },
	{ path: '/settings/models', parent: '/', kind: 'models', Component: Models },
	{ ...libraryRoute, kind: 'library' },
	{ ...studioRoute, kind: 'studio' },
	{ ...queueRoute, kind: 'queue' },
	{ ...welcomeRoute, kind: 'welcome' },
	{ path: '/__dev/kit', Component: KitGallery, kind: 'kit' },
] as const

type RegisteredPath = (typeof registered)[number]['path']
export const appRoutes = registered satisfies readonly {
	path: RegisteredPath
	parent?: RegisteredPath
}[]
