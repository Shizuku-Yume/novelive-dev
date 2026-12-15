import type { CommandOutput } from '@novelive/creator/contract'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
	Button,
	ErrorNotice,
	ImpactList,
	Pane,
	ReadingColumn,
	WorkbenchPage,
} from '../../kit'
import { display } from '../sessions'
import { type Editor, plain, readLine, type Scene } from './document'
import s from './Script.module.css'
export type Impact = CommandOutput<'editor.previewImpact'>
export type Decision = 'restart_new' | 'finish_old'
export type Review = { impact: Impact; draftId: string }
export function RenderText({ text, editor }: { text: string; editor: Editor }) {
	const { t } = useTranslation('script')
	if (!text) return <span className={s.muted}>{t('无')}</span>
	const seen = new Map<string, number>()
	return text
		.split(/\r?\n/)
		.filter(Boolean)
		.map((raw) => {
			const seenCount = (seen.get(raw) ?? 0) + 1
			seen.set(raw, seenCount)
			const key = raw + seenCount
			const line = readLine(raw, [], '')
			const value = raw.trim()
			if (value.startsWith('scene '))
				return <strong key={key}>{display(value.slice(6), t('场次'))}</strong>
			if (value.startsWith('source ')) {
				const ids = value.slice(7).split('-')
				const nums = ids.map(
					(id) => editor.chapter.paragraphs.findIndex((p) => p.id === id) + 1,
				)
				return (
					<span key={key}>
						{t('改编自第 {{from}} 至 {{to}} 段', {
							from: nums[0],
							to: nums.at(-1),
						})}
					</span>
				)
			}
			if (value.startsWith('@') && !value.startsWith('@caption'))
				return (
					<span key={key}>
						{value.startsWith('@show')
							? t('表情')
							: value.startsWith('@bg')
								? t('背景')
								: value.startsWith('@wait')
									? t('停顿')
									: t('演出指令')}
					</span>
				)
			return (
				<div key={key}>
					<strong>
						{line.alias ||
							editor.speakerNames[line.speaker] ||
							(value.includes(':') ? t('旁白') : '')}
					</strong>{' '}
					{display(plain(line.body), t('演出指令'))}
				</div>
			)
		})
}
export function Apply({
	editor,
	scenes,
	review,
	applying,
	error,
	confirm,
	back,
}: {
	editor: Editor
	scenes: Scene[]
	review: Review
	applying: boolean
	error?: string
	confirm: (choice?: Decision) => void
	back: () => void
}) {
	const { t } = useTranslation('script')
	const { impact } = review
	const [choice, choose] = useState<Decision>()
	const active = impact.affectedTasks.length
	const count = impact.sceneIds.length
	const options = [
		{ value: 'restart_new', label: t('按新稿重来') },
		{ value: 'finish_old', label: t('旧批次跑完') },
	]
	const items = [
		{
			id: 'chapter',
			title: t('正式剧本'),
			detail: editor.chapter.title,
			affectedCount: count,
			affectedLabel: t('场修改'),
		},
		{
			id: 'stage',
			title: t('演出与画面'),
			detail: impact.targets.some((target) =>
				target.steps.includes('chapter_direct'),
			)
				? t('{{count}} 场需核对演出，涉及 {{assets}} 张图。', {
						count,
						assets: impact.assetIds.length,
					})
				: t('仅修改文字，沿用当前演出。'),
		},
		...(impact.sharedUses.length
			? [
					{
						id: 'shared',
						title: t('共用素材'),
						affectedCount: impact.sharedUses.length,
						affectedLabel: t('张'),
					},
				]
			: []),
		...(active
			? [
					{
						id: 'running',
						title: t('进行中的下游任务'),
						affectedCount: active,
						affectedLabel: t('项'),
						tone: 'warning' as const,
						dispositions: options,
						selectedDisposition: choice ?? '',
						detail:
							choice === 'finish_old'
								? t('旧任务沿用原稿，不覆盖本次修改。')
								: choice === 'restart_new'
									? t('仅重启清单内的旧任务。')
									: t('请先选择如何处理。'),
					},
				]
			: []),
	]
	return (
		<WorkbenchPage
			testId="script-apply"
			title={t('应用修改')}
			context={editor.chapter.title}
			onBack={applying ? undefined : back}
			actions={
				<Button
					icon={Check}
					variant="primary"
					disabled={(!!active && !choice) || !impact.diff.length}
					loading={applying}
					onClick={() => confirm(choice)}
				>
					{t('确认应用')}
				</Button>
			}
		>
			<Pane>
				<ReadingColumn width={820}>
					<h2 className={s.title}>{t('逐行对照')}</h2>
					{impact.diff.map(({ field, before, after }) => {
						const scene =
							scenes.find((item) => item.sceneId === field) ??
							editor.chapter.scenes.find((item) => item.sceneId === field)
						return (
							<section key={field} className={s.block}>
								<h3>
									{scene && 'title' in scene
										? scene.title
										: field === 'sceneIds'
											? t('场次顺序')
											: t('场次')}
								</h3>
								{field === 'sceneIds' ? (
									<p>{scenes.map((item) => item.title).join(' · ')}</p>
								) : (
									<>
										<div className={s.diff}>
											<span>{t('原稿')}</span>
											<div>
												<RenderText text={before} editor={editor} />
											</div>
										</div>
										<div className={s.diff}>
											<span>{t('修改')}</span>
											<div>
												<RenderText text={after} editor={editor} />
											</div>
										</div>
									</>
								)}
							</section>
						)
					})}
					{!impact.diff.length && <p>{t('没有差异，不会派发任务。')}</p>}
				</ReadingColumn>
			</Pane>
			<Pane width={active ? 420 : 340}>
				{error && <ErrorNotice error={{ message: error }} />}
				<ImpactList
					heading={t('影响范围')}
					items={items}
					testId="script-impact"
					onDispositionChange={(_, value) =>
						choose(value === 'restart_new' ? 'restart_new' : 'finish_old')
					}
				/>
				{!!active && (
					<div className={s.list}>
						{impact.affectedTasks.map((task, i) => (
							<p key={task.executionId}>
								{t('第 {{n}} 项', { n: i + 1 })} · {editor.chapter.title}
							</p>
						))}
					</div>
				)}
			</Pane>
		</WorkbenchPage>
	)
}
