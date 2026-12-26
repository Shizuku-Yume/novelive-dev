import type { StoryRunHead, StoryWorld } from '@novelive/creator/contract'
import { Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
	Button,
	Drawer,
	IconButton,
	ProgressMeter,
	SegmentedTabs,
	ZoomTile,
} from '../../kit'
import type { StoryWork } from './api'
import { Portrait } from './Portrait'
import type { Play } from './play'
import type { Memo } from './run'
import { SideStory } from './SideStory'
import s from './story.module.css'

type Tab = 'log' | 'people' | 'self' | 'runs'

/** 一个人和我的关系：称呼、关系、好感、他怎么看我。 */
export function Person({
	name,
	known,
}: {
	name: string
	known?: Memo['people'][string]
}) {
	const { t } = useTranslation('story')
	const score = Math.max(4, Math.min(100, 50 + (known?.score ?? 0) * 6))
	return (
		<div className={s.person}>
			<strong>{name}</strong>
			<small>{known?.relation || t('刚认识')}</small>
			<ProgressMeter
				className={s.warmth}
				size="sm"
				ariaLabel={t('好感')}
				value={score}
				max={100}
			/>
			{known?.view && <p>{known.view}</p>}
		</div>
	)
}

export function Panel({
	open,
	onClose,
	play,
	work,
	runs,
	portraitOf,
	pictureOf,
	onBack,
	onSwitch,
	onRemove,
	onNextChapter,
}: {
	open: boolean
	onClose: () => void
	play: Play
	work: StoryWork
	runs: StoryRunHead[]
	portraitOf: (id: string) => StoryWorld['assets'][number] | undefined
	pictureOf: (id: string) => StoryWorld['assets'][number] | undefined
	onBack: (index: number) => void
	onSwitch: (runId: string) => void
	onRemove: (runId: string) => void
	onNextChapter: () => void
}) {
	const { t } = useTranslation('story')
	const [tab, setTab] = useState<Tab>('log')
	const [selecting, select] = useState(false)
	const viewport = useRef<HTMLDivElement>(null)
	const { beats, divergedAt, memo } = play.run.state
	const me = play.run.role.characterId
	useEffect(() => {
		if (open && tab === 'log' && !selecting)
			requestAnimationFrame(() => {
				if (viewport.current)
					viewport.current.scrollTop = viewport.current.scrollHeight
			})
		if (!open) select(false)
	}, [open, tab, selecting])
	if (selecting && open)
		return (
			<SideStory
				key={play.run.runId}
				play={play}
				work={work}
				onBack={() => select(false)}
			/>
		)
	const people = [
		...new Set(beats.flatMap((b) => b.characterId ?? []).reverse()),
	].filter((id) => id !== me && (portraitOf(id) || memo.people[id]))
	return (
		<Drawer
			open={open}
			title={t('回看与现状')}
			onClose={onClose}
			viewportRef={viewport}
			testId="story-panel"
			footer={
				tab === 'log' &&
				!!beats.length && (
					<Button onClick={() => select(true)}>{t('整理成番外')}</Button>
				)
			}
		>
			<div className={s.views}>
				<SegmentedTabs<Tab>
					size="sm"
					ariaLabel={t('回看与现状')}
					value={tab}
					onChange={setTab}
					items={[
						{ value: 'log', label: t('回看') },
						{ value: 'people', label: t('人物') },
						{ value: 'self', label: t('我') },
						{ value: 'runs', label: t('走过的线') },
					]}
				/>
			</div>
			{tab === 'log' && (
				<ol className={s.log}>
					{beats.map((beat, i) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: 记录只在末尾增长
						<li key={i} data-me={beat.me}>
							{divergedAt === i && (
								<p className={s.fork}>{t('从这里开始和原作不同')}</p>
							)}
							<Button
								variant="unstyled"
								className={s.entry}
								title={t('回到这里')}
								onClick={() => onBack(i)}
							>
								{beat.name && <strong>{beat.name}</strong>}
								<span>{beat.text}</span>
							</Button>
							{beat.picture && pictureOf(beat.picture) && (
								<ZoomTile
									variant="scene"
									className={s.picture}
									src={window.novelive.resourceUrl(
										pictureOf(beat.picture)?.path ?? '',
									)}
									alt={t('这一幕的画')}
								/>
							)}
						</li>
					))}
				</ol>
			)}
			{tab === 'people' && (
				<ul className={s.people}>
					{people.map((id) => (
						<li key={id}>
							<Portrait asset={portraitOf(id)} />
							<Person name={play.nameOf(id)} known={play.relationOf(id)} />
						</li>
					))}
					{!people.length && <li>{t('还没遇见谁。')}</li>}
				</ul>
			)}
			{tab === 'self' && (
				<div className={s.self}>
					{(memo.where || memo.goal || memo.self) && (
						<section>
							<h3>{t('眼下')}</h3>
							{memo.where && <p>{play.publicText(memo.where)}</p>}
							{memo.goal && <p>{play.publicText(memo.goal)}</p>}
							{memo.self && <p>{play.publicText(memo.self)}</p>}
						</section>
					)}
					{!!Object.keys(memo.items).length && (
						<section>
							<h3>{t('随身')}</h3>
							{Object.entries(memo.items).map(([name, note]) => (
								<p key={name}>
									{play.publicText(name)}
									{note && <small>{play.publicText(note)}</small>}
								</p>
							))}
						</section>
					)}
					<section>
						<h3>{t('已经发生')}</h3>
						{memo.facts.toReversed().map((fact) => (
							<p key={fact}>{play.publicText(fact)}</p>
						))}
						{!memo.facts.length && <p>{t('还在按原作走，没有不同。')}</p>}
					</section>
					{play.diverged && play.nextChapter && (
						<Button onClick={onNextChapter}>
							{t('进入下一章')} · {play.publicText(play.nextChapter.title)}
						</Button>
					)}
				</div>
			)}
			{tab === 'runs' && (
				<ul className={s.runs}>
					{runs.map((run) => (
						<li key={run.runId}>
							<Button
								variant="unstyled"
								className={s.entry}
								aria-current={run.runId === play.run.runId || undefined}
								onClick={() => onSwitch(run.runId)}
							>
								<strong>{[run.role.name, run.title].join(' · ')}</strong>
								<small>{run.diverged ? run.last : t('照着原作')}</small>
							</Button>
							{run.runId !== play.run.runId && (
								<IconButton
									className={s.drop}
									icon={Trash2}
									size="sm"
									label={t('删除这条线')}
									onClick={() => onRemove(run.runId)}
								/>
							)}
						</li>
					))}
				</ul>
			)}
		</Drawer>
	)
}
