import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { hasWorkingTextModel } from '../../format/models'
import { SegmentedTabs } from '../../kit'
import { updateConfig } from './api'
import styles from './CreatorStatus.module.css'
import themeStyles from './ThemeControl.module.css'
import { type ThemeMode, useAppearance } from './useAppearance'
import { useSettingsConfig } from './useSettingsConfig'

export function useSettings(syncLanguage: boolean) {
	const { config, setConfig, ready } = useSettingsConfig()
	const { theme, setTheme, clearOptimisticTheme } = useAppearance(
		config,
		syncLanguage,
	)
	const changeTheme = async (next: ThemeMode) => {
		setTheme(next)
		try {
			setConfig(await updateConfig({ theme: next }))
		} catch (error) {
			clearOptimisticTheme()
			throw error
		}
	}
	return {
		config,
		ready,
		canFinishWelcome: ready && Boolean(config),
		theme,
		changeTheme,
		hasModel: hasWorkingTextModel(config),
		acceptConfig: setConfig,
	}
}

export function ThemeControl({
	theme,
	changeTheme,
}: {
	theme: ThemeMode
	changeTheme: (theme: ThemeMode) => Promise<void>
}) {
	const { t } = useTranslation('settings')
	return (
		<SegmentedTabs<ThemeMode>
			fullWidth
			size="sm"
			ariaLabel={t('主题')}
			value={theme}
			onChange={(value) => void changeTheme(value)}
			items={[
				{
					value: 'light',
					label: (
						<span className={themeStyles.label}>
							<Sun className={themeStyles.icon} aria-hidden="true" />
							{t('亮色')}
						</span>
					),
				},
				{
					value: 'dark',
					label: (
						<span className={themeStyles.label}>
							<Moon className={themeStyles.icon} aria-hidden="true" />
							{t('暗色')}
						</span>
					),
				},
				{
					value: 'system',
					label: (
						<span className={themeStyles.label}>
							<Monitor className={themeStyles.icon} aria-hidden="true" />
							{t('跟随系统')}
						</span>
					),
				},
			]}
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
