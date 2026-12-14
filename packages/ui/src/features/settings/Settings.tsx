import { Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { hasWorkingTextModel } from '../../format/models'
import { IconButton } from '../../kit'
import { updateConfig } from './api'
import styles from './CreatorStatus.module.css'
import { useAppearance } from './useAppearance'
import { useSettingsConfig } from './useSettingsConfig'

export function useSettings(syncLanguage: boolean) {
	const { config, setConfig, ready } = useSettingsConfig()
	const { theme, setTheme, clearOptimisticTheme } = useAppearance(
		config,
		syncLanguage,
	)
	const [systemDark, setSystemDark] = useState(
		() => matchMedia('(prefers-color-scheme: dark)').matches,
	)
	useEffect(() => {
		const query = matchMedia('(prefers-color-scheme: dark)')
		const change = (event: MediaQueryListEvent) => setSystemDark(event.matches)
		query.addEventListener('change', change)
		return () => query.removeEventListener('change', change)
	}, [])
	const dark = theme === 'dark' || (theme === 'system' && systemDark)
	const toggle = async () => {
		const next = dark ? 'light' : 'dark'
		setTheme(next)
		try {
			setConfig(await updateConfig({ theme: next }))
		} catch (error) {
			clearOptimisticTheme()
			throw error
		}
	}
	return {
		ready,
		canFinishWelcome: ready && Boolean(config),
		dark,
		toggle,
		hasModel: hasWorkingTextModel(config),
		acceptConfig: setConfig,
	}
}

export function ThemeControl({
	dark,
	toggle,
}: {
	dark: boolean
	toggle: () => Promise<void>
}) {
	const { t } = useTranslation('settings')
	return (
		<IconButton
			icon={dark ? Sun : Moon}
			label={dark ? t('切换到亮色主题') : t('切换到暗色主题')}
			onClick={() => void toggle()}
		/>
	)
}

export function CreatorStatus({ ready }: { ready: boolean }) {
	const { t } = useTranslation('settings')
	return (
		<div className={styles.creatorStatus} role="status">
			{ready ? t('创作端已就绪') : t('创作端未就绪')}
		</div>
	)
}
