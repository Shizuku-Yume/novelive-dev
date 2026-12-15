import type { CommandOutput } from '@novelive/creator/contract'
import { ArrowUp, Brush, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { humanizeError } from '../../format/errors'
import { Button, CREW_ROLE_META, RoleAvatar, Skeleton } from '../../kit'
import { display, useSessions } from '../sessions'
import { type Chapter, call } from './api'
import s from './Studio.module.css'
import type { Destination } from './StudioDialog'
export function ChapterChain({
	row,
	priority,
	setPriority,
	stopped,
	refresh,
	show,
}: {
	row: Chapter
	priority: boolean
	setPriority: (priority: boolean) => void
	stopped: boolean
	refresh: () => void
	show: (target: Destination) => void
}) {
	const { workId, chapterId, revision, title } = row
	const { open } = useSessions()
	const { t } = useTranslation('studio')
	const [chain, setChain] = useState<CommandOutput<'workflow.chapter.chain'>>()
	const [error, setError] = useState<string>()
	const [busy, setBusy] = useState(false)
	useEffect(() => {
		let live = true
		call('workflow.chapter.chain', {
			workId: row.workId,
			chapterId: row.chapterId,
		}).then(
			(result) => {
				if (live) setChain(result)
			},
			(reason) => {
				if (live) setError(humanizeError(reason).message)
			},
		)
		return () => {
			live = false
		}
	}, [row])
	async function act(fn: () => Promise<unknown>) {
		setBusy(true)
		setError(undefined)
		try {
			await fn()
		} catch (reason) {
			setError(humanizeError(reason).message)
		} finally {
			refresh()
			setBusy(false)
		}
	}
	const statuses = {
		pending: t('未开始'),
		running: t('进行中'),
		completed: t('已完成'),
		failed: t('失败'),
		interrupted: t('已中断'),
		disabled: t('已跳过'),
		waiting: t('待确认'),
	}
	const focus = {
		kind: 'chapter',
		id: chapterId,
		chapterId,
		label: title,
		objectRevision: revision,
	} as const
	const page = { workId, view: 'studio', chapterId }
	return (
		<div className={s.detail} data-testid="chapter-chain">
			{error && (
				<span role="alert" className={s.warning}>
					{error}
				</span>
			)}
			{!chain ? (
				<Skeleton />
			) : (
				<>
					<div className={s.steps}>
						{chain.steps.map((step) => (
							<div className={s.step} key={step.stepId}>
								{step.role && (
									<div className={s.actions}>
										<RoleAvatar role={step.role} size="sm" />
										{CREW_ROLE_META[step.role].label}
									</div>
								)}
								<strong
									className={step.status === 'failed' ? s.warning : s.muted}
								>
									{statuses[step.status]}
								</strong>
								{step.sessionId && step.role && (
									<Button
										variant="ghost"
										size="sm"
										onClick={() =>
											open({
												workId,
												role: step.role ?? 'producer',
												sessionId: step.sessionId,
												focus,
												page,
											})
										}
									>
										{t('查看会话')}
									</Button>
								)}
							</div>
						))}
					</div>
					{chain.steps
						.filter(
							(step) =>
								step.status === 'failed' ||
								step.status === 'interrupted' ||
								step.status === 'running',
						)
						.map((step) => (
							<div
								className={step.status === 'failed' ? s.warning : s.muted}
								key={step.stepId}
								data-testid="step-result"
							>
								{[
									display(step.action),
									display(
										step.lastResult,
										step.status === 'failed' ? t('执行失败，请查看会话') : '',
									),
								]
									.filter(Boolean)
									.join(' · ')}
							</div>
						))}
					<div className={s.muted}>
						{t('出图 {{paint}}，监修 {{inspect}}', {
							paint: row.paint.done + ' / ' + row.paint.total,
							inspect: row.inspect.done + ' / ' + row.inspect.total,
						})}
					</div>
					{chain.scenes.length > 0 && (
						<div className={s.actions}>
							{chain.scenes.map(({ sceneId }, index) => {
								const label = t('第 {{number}} 场', { number: index + 1 })
								return (
									<Button
										key={sceneId}
										size="sm"
										variant="ghost"
										onClick={() =>
											open({
												workId,
												role: 'director',
												anchorKind: 'chapter',
												anchorId: chapterId,
												page,
												focus: {
													kind: 'scene',
													id: sceneId,
													sceneId,
													chapterId,
													label: title + ' · ' + label,
												},
											})
										}
									>
										{label} · {t('讨论')}
									</Button>
								)
							})}
						</div>
					)}
					<div className={s.actions}>
						{chain.steps.some((step) => step.status === 'failed') && (
							<Button
								icon={RotateCcw}
								size="sm"
								disabled={busy}
								onClick={() =>
									void act(() =>
										call('workflow.chapter.retry', {
											workId,
											chapterId,
											startProduction: !stopped,
										}),
									)
								}
							>
								{t('重试本章')}
							</Button>
						)}
						{(chain.resumeRefs.length > 0 || stopped) && (
							<Button
								size="sm"
								disabled={busy}
								onClick={() =>
									void act(() => call('crew.resume', { workId, chapterId }))
								}
							>
								{t('恢复本章制作')}
							</Button>
						)}
						<Button
							size="sm"
							icon={RotateCcw}
							disabled={busy}
							onClick={() => show({ type: 'redo', title: t('重做本章'), row })}
						>
							{t('重做本章')}
						</Button>
						<Button
							icon={ArrowUp}
							size="sm"
							disabled={busy}
							onClick={() =>
								void act(async () => {
									const result = await call('workflow.chapter.setPriority', {
										workId,
										chapterId,
										expectedRevision: revision,
										priority: !priority,
									})
									setPriority(result.priorityOrder !== null)
								})
							}
						>
							{priority ? t('取消优先') : t('优先制作')}
						</Button>
						<Button
							icon={Brush}
							size="sm"
							variant="ghost"
							disabled={busy}
							onClick={() =>
								show({ type: 'redraw', title: t('重画本章'), row })
							}
						>
							{t('重画本章')}
						</Button>
						<Button
							size="sm"
							variant="ghost"
							onClick={() =>
								open({
									workId,
									role: 'writer',
									anchorId: chapterId,
									anchorKind: 'chapter',
									page,
									focus,
								})
							}
						>
							{t('讨论本章')}
						</Button>
					</div>
				</>
			)}
		</div>
	)
}
