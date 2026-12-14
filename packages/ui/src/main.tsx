// Global layers first: component modules must come later in the bundle so
// their same-specificity rules (e.g. a menu's opaque background) override the
// base utilities (.glass-panel) instead of being overridden by them.
import './styles/tokens.css'
import './styles/shell.css'
import './styles/base.css'
import type { Novelive } from '@novelive/creator/contract'
import { CircleAlert } from 'lucide-react'
import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
	HashRouter,
	Navigate,
	Route,
	useNavigate,
	useParams,
} from 'react-router-dom'
import { KitGallery } from './dev/KitGallery'
import { CrewPage } from './features/crew'
import { scoped } from './i18n'
import { ToastProvider, useToast } from './kit'
import { BiblePage } from './pages/bible/BiblePage'
import { EditorPage } from './pages/editor/EditorPage'
import { ImportPage } from './pages/import/ImportPage'
import { LibraryPage } from './pages/library/LibraryPage'
import { PlayerPage } from './pages/player/PlayerPage'
import { ModelSettingsPage } from './pages/settings/models/ModelSettingsPage'
import { SettingsPage } from './pages/settings/SettingsPage'
import { StyleDetailPage } from './pages/styles/detail/StyleDetailPage'
import { StylesPage } from './pages/styles/StylesPage'
import { UsagePage } from './pages/usage/UsagePage'
import { WelcomePage } from './pages/welcome/WelcomePage'
import { crewRoute, productionRoutes } from './routes/production'
import { AppShell } from './shell/AppShell'
import { ClosePromptModal } from './shell/ClosePromptModal'
import { HeldRoutes } from './shell/HeldRoutes'
import { TitleBar } from './shell/TitleBar'
import '@fontsource/hanken-grotesk/400.css'
import '@fontsource/hanken-grotesk/500.css'
import '@fontsource/hanken-grotesk/600.css'
import '@fontsource/manrope/400.css'
import '@fontsource/manrope/600.css'
import '@fontsource/manrope/700.css'
import '@fontsource/noto-sans-sc/chinese-simplified-400.css'
import '@fontsource/noto-sans-sc/chinese-simplified-500.css'
import '@fontsource/noto-sans-sc/chinese-simplified-700.css'
import '@fontsource/noto-sans-tc/chinese-traditional-400.css'
import '@fontsource/noto-sans-tc/chinese-traditional-500.css'
import '@fontsource/noto-sans-tc/chinese-traditional-700.css'
import '@fontsource/noto-sans-jp/japanese-400.css'
import '@fontsource/noto-sans-jp/japanese-500.css'
import '@fontsource/noto-sans-jp/japanese-700.css'

declare global {
	interface Window {
		novelive: Novelive
	}
}

const t = scoped('shell')

const root = document.getElementById('root')

/**
 * 未知路由（NAV-4）：深链接笔误或过期 hash 不再无声跳回书库，
 * 先 toast 说明「页面不存在」，再重定向。
 */
function UnknownRouteRedirect() {
	const navigate = useNavigate()
	const toast = useToast()
	useEffect(() => {
		toast(t('页面不存在，已返回书库'), CircleAlert)
		navigate('/', { replace: true })
	}, [navigate, toast])
	return null
}

function WorkRedirect() {
	const { id } = useParams()
	return (
		<Navigate to={id ? crewRoute(id, { role: 'producer' }) : '/'} replace />
	)
}

if (root)
	createRoot(root).render(
		<StrictMode>
			<ToastProvider>
				<HashRouter>
					<div className="nl-frame">
						<TitleBar />
						<ClosePromptModal />
						<div className="nl-frame-body">
							<HeldRoutes>
								<Route path={productionRoutes.play} element={<PlayerPage />} />
								<Route path="/package/:id/:version" element={<PlayerPage />} />
								<Route path="/welcome" element={<WelcomePage />} />
								<Route path="/__dev/kit" element={<KitGallery />} />
								<Route element={<AppShell />}>
									<Route index element={<LibraryPage />} />
									<Route path="import" element={<ImportPage />} />
									<Route path="styles" element={<StylesPage />} />
									<Route path="styles/:id" element={<StyleDetailPage />} />
									<Route path="usage" element={<UsagePage />} />
									<Route path="settings" element={<SettingsPage />} />
									<Route
										path="settings/models"
										element={<ModelSettingsPage />}
									/>
									<Route
										path={productionRoutes.editor}
										element={<EditorPage />}
									/>
									<Route
										path={productionRoutes.bible}
										element={<BiblePage />}
									/>
									<Route path={productionRoutes.crew} element={<CrewPage />} />
									<Route
										path={productionRoutes.work}
										element={<WorkRedirect />}
									/>
									<Route path="*" element={<UnknownRouteRedirect />} />
								</Route>
							</HeldRoutes>
						</div>
					</div>
				</HashRouter>
			</ToastProvider>
		</StrictMode>,
	)
