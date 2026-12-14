import type { CommandOutput } from '@novelive/creator/contract'
import { BookOpen, Clapperboard } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { localeNames, locales, setLocale } from '../../i18n'
import { Button, Panel, ScrollArea, Stepper } from '../../kit'
import { completeOnboarding, type WelcomePath } from './api'
import styles from './Welcome.module.css'

export const welcomeRoute = { path: '/welcome', Component: Welcome }

export function Welcome({
	ready,
	markDark,
	markLight,
	onConfig,
}: {
	ready: boolean
	markDark: string
	markLight: string
	onConfig: (value: CommandOutput<'config.update'>) => void
}) {
	const { t, i18n } = useTranslation('welcome')
	const [step, setStep] = useState(0)
	const [path, setPath] = useState<WelcomePath>('create')
	const [saving, setSaving] = useState(false)
	const navigate = useNavigate()
	const finish = async () => {
		setSaving(true)
		try {
			const language = locales.find((code) => code === i18n.language) ?? 'zh-CN'
			const saved = await completeOnboarding(language, path)
			onConfig(saved)
			navigate('/', { replace: true })
		} finally {
			setSaving(false)
		}
	}

	return (
		<ScrollArea style={{ height: '100%' }} fade={false}>
			<div className={styles.welcome} data-testid="welcome">
				<div className={styles.welcomeCard}>
					<div className={styles.welcomeBrand}>
						<img src={markLight} alt="" className={styles.lightMark} />
						<img src={markDark} alt="" className={styles.darkMark} />
						<span>Novelive</span>
					</div>
					<Panel className={styles.welcomePanel}>
						<Stepper
							steps={[t('界面语言'), t('创作还是游玩')]}
							current={step}
						/>
						<h1>
							{step === 0 ? t('选择界面语言') : t('你想怎样使用 Novelive？')}
						</h1>
						<fieldset
							className={styles.options}
							aria-label={step === 0 ? t('界面语言') : t('创作还是游玩')}
						>
							{step === 0 ? (
								locales.map((code) => (
									<Button
										key={code}
										className={styles.option}
										aria-pressed={i18n.language === code}
										onClick={() => setLocale(code)}
									>
										<span>
											{localeNames[code]}
											<small>
												{t('你好，欢迎来到 Novelive。', { lng: code })}
											</small>
										</span>
									</Button>
								))
							) : (
								<>
									<Button
										icon={Clapperboard}
										className={styles.option}
										aria-pressed={path === 'create'}
										onClick={() => setPath('create')}
									>
										{t('创作')}
									</Button>
									<Button
										icon={BookOpen}
										className={styles.option}
										aria-pressed={path === 'play'}
										onClick={() => setPath('play')}
									>
										{t('只游玩')}
									</Button>
								</>
							)}
						</fieldset>
						<div className={styles.next}>
							{step === 0 ? (
								<Button variant="primary" onClick={() => setStep(1)}>
									{t('下一步')}
								</Button>
							) : (
								<>
									<Button
										variant="ghost"
										disabled={saving}
										onClick={() => setStep(0)}
									>
										{t('上一步')}
									</Button>
									<Button
										variant="primary"
										disabled={!ready}
										loading={saving}
										onClick={() => void finish()}
									>
										{t('进入书库')}
									</Button>
								</>
							)}
						</div>
					</Panel>
				</div>
			</div>
		</ScrollArea>
	)
}
