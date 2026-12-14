import { saveLanguage } from '../settings'

export type WelcomePath = 'create' | 'play'
const welcomePath = 'novelive.welcome-path'
export const isPlayOnly = () => localStorage.getItem(welcomePath) === 'play'

export async function completeOnboarding(
	language: Parameters<typeof saveLanguage>[0],
	path: WelcomePath,
) {
	const saved = await saveLanguage(language)
	await window.novelive.host.onboarding?.done()
	localStorage.setItem(welcomePath, path)
	return saved
}
