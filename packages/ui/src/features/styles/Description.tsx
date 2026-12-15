import type { StyleDto } from '@novelive/creator/contract'
import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { msg } from '../../i18n'
import { Button, Chip, IconButton, Textarea, TextInput } from '../../kit'
import { useJob } from '../review'
import { call } from './api'
import s from './Styles.module.css'
export function Exclusions({
	tags,
	change,
}: {
	tags: string[]
	change: (tags: string[]) => void
}) {
	const { t } = useTranslation('styles')
	const [value, set] = useState('')
	const next = value.trim()
	function add() {
		if (next && !tags.includes(next)) {
			change([...tags, next])
			set('')
		}
	}
	return (
		<div className={s.tight}>
			<h3>{t('排除要求')}</h3>
			<p>{t('添加需要排除的画面元素，点击标签即可移除。')}</p>
			<div className={s.wrap}>
				{tags.map((tag) => (
					<Chip key={tag} onClick={() => change(tags.filter((x) => x !== tag))}>
						{tag}
						<X size={12} />
					</Chip>
				))}
			</div>
			<div className={s.inlineGroup}>
				<TextInput
					aria-label={t('排除要求')}
					value={value}
					onChange={set}
					onKeyDown={(e) => {
						if (e.key === 'Enter' && !e.nativeEvent.isComposing) add()
					}}
				/>
				<IconButton
					icon={Plus}
					label={t('添加要求')}
					disabled={!next || tags.includes(next)}
					onClick={add}
				/>
			</div>
		</div>
	)
}
export function Description({
	style,
	locked,
}: {
	style: StyleDto
	locked: boolean
}) {
	const { t } = useTranslation('styles')
	const { run, busy } = useJob()
	const [userDescription, user] = useState(style.userDescription)
	// Creator uses these source labels in project data regardless of UI locale.
	const prefix = msg('画法：')
	const separator = '\n' + msg('不要：')
	const [painting, avoid] = style.generatedDescription.split(separator)
	const [technique, generated] = useState(
		painting.startsWith(prefix) ? painting.slice(prefix.length) : painting,
	)
	const [omissions, exclude] = useState(avoid ?? '')
	const generatedDescription = omissions
		? prefix + technique + separator + omissions
		: technique

	const [negativePrompts, change] = useState(style.negativePrompts)
	return (
		<div className={s.stack}>
			<div className={s.columns}>
				<div className={s.tight}>
					<h3>{t('画法')}</h3>
					<Textarea
						rows={6}
						maxRows={10}
						value={technique}
						onChange={generated}
						aria-label={t('画法')}
						placeholder={t('分析后在这里调整线条、色调和光影。')}
					/>
					<h3>{t('补充说明')}</h3>
					<Textarea
						value={userDescription}
						onChange={user}
						aria-label={t('补充说明')}
					/>
				</div>
				<div className={s.tight}>
					<h3>{t('不要')}</h3>
					<Textarea
						rows={4}
						value={omissions}
						onChange={exclude}
						aria-label={t('不要')}
					/>
					<Exclusions tags={negativePrompts} change={change} />
				</div>
			</div>
			<div>
				<Button
					disabled={busy || locked}
					onClick={() =>
						void run(() =>
							call('styleLibrary.updateDescription', {
								styleId: style.id,
								userDescription,
								generatedDescription,
								negativePrompts,
							}),
						)
					}
				>
					{t('保存描述')}
				</Button>
			</div>
		</div>
	)
}
