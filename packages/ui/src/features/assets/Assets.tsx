import type {
	CommandOutput,
	CrewItem,
	FailureBinding,
} from '@novelive/creator/contract'
import {
	Check,
	ChevronLeft,
	Images,
	MessageCircle,
	Pencil,
	RotateCcw,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation } from 'react-router-dom'
import {
	Banner,
	Button,
	Card,
	KvRow,
	Pane,
	Skeleton,
	StatusWord,
	Textarea,
	Tile,
	WorkbenchPage,
	ZoomImage,
} from '../../kit'
import { ExpiredAttempt } from '../alerts'
import type { LibrarySelection } from '../library'
import { resolve, reviewStyles as s, useJob } from '../review'
import { display, useSessions } from '../sessions'
import { call, onCreatorEvent, thumbnail } from '../studio'
import a from './Assets.module.css'
import { type PictureData, useCandidates, useLabels, usePictures } from './api'

type Action =
	| 'same'
	| 'rephrase'
	| 'change_visual'
	| 'skip'
	| 'usePlaceholder'
	| 'candidate'
type Proposal = CommandOutput<'workflow.asset.proposeVisual'>
type Result = CommandOutput<'workflow.asset.skip'>
export function Assets({
	selectedWork,
	back,
}: {
	selectedWork?: LibrarySelection
	back: () => void
}) {
	return selectedWork && !selectedWork.imported ? (
		<Page
			key={selectedWork.workId}
			workId={selectedWork.workId}
			title={selectedWork.title}
			back={back}
		/>
	) : (
		<Navigate to="/" replace />
	)
}
function Page({
	workId,
	title,
	back,
}: {
	workId: string
	title: string
	back: () => void
}) {
	const { t } = useTranslation('assets')
	const { data, refresh, error } = usePictures(workId)
	const [selected, select] = useState<CrewItem>()
	const { state } = useLocation()
	const item =
		selected ??
		(state?.itemId
			? data?.issues.find(
					(row) =>
						row.itemId === state.itemId &&
						row.failedAttemptId === state.attemptId &&
						row.groupId === state.groupId,
				)
			: data?.issues[0])
	if (!error && data && item)
		return (
			<Detail
				key={item.itemId + item.failedAttemptId}
				item={item}
				title={title}
				data={data}
				select={select}
				refresh={refresh}
				back={back}
			/>
		)
	return (
		<WorkbenchPage
			title={t('素材出错')}
			context={title}
			testId="asset-error"
			onBack={back}
			backLabel={t('返回制作台')}
		>
			{error ? (
				<Pane>
					<Button onClick={refresh}>{t('读取失败，重试')}</Button>
				</Pane>
			) : !data ? (
				<Pane>
					<Skeleton />
				</Pane>
			) : (
				<Pane>
					<div className={s.stack}>
						{state?.itemId ? <ExpiredAttempt /> : t('没有待处理的出错图片')}
						<Button onClick={back}>{t('返回制作台')}</Button>
					</div>
				</Pane>
			)}
		</WorkbenchPage>
	)
}
function Detail({
	item,
	title,
	data,
	select,
	refresh,
	back,
}: {
	item: CrewItem
	title: string
	data: PictureData
	select: (row: CrewItem) => void
	refresh: () => void
	back: () => void
}) {
	const { t } = useTranslation('assets')
	const { open } = useSessions()
	const { run, busy } = useJob()
	const { label, chapter, uses } = useLabels(data)
	const { workId, itemId, failedAttemptId, groupId, target } = item
	const assetId = target.id
	const asset = data.book.assets.find((a) => a.assetId === assetId)
	const picture = data.targets.find((a) => a.targetId === assetId)
	const candidates = useCandidates(
		workId,
		groupId && item.actions.includes('choose_asset') ? assetId : undefined,
		groupId,
	)
	const [chosen, pick] = useState<string>()
	const [mode, change] = useState<Action>()
	const [text, edit] = useState('')
	const [plan, compare] = useState<Proposal>()
	const [result, complete] = useState<Result>()
	const [processing, wait] = useState(false)
	const [attempt, track] = useState<string>()
	const [failed, report] = useState(false)
	const current = data.issues.find(
		(x) => x.itemId === itemId && x.failedAttemptId === failedAttemptId,
	)
	const latest = data.issues.find((x) => x.itemId === itemId)
	const candidate =
		candidates.find((c) => c.candidateId === chosen) ?? candidates[0]
	const choices = mode === 'candidate'
	const src = choices ? candidate?.cachePath : asset?.cachePath
	const ids = new Set(picture?.uses.map((x) => x.chapterId + ':' + x.sceneId))
	const strip = data.targets.filter(
		(x) =>
			x.targetId !== assetId &&
			x.uses.some((u) => ids.has(u.chapterId + ':' + u.sceneId)),
	)
	const used = uses(picture)
	const available = item.actions
	const next = data.issues.find((x) => x.failedAttemptId !== failedAttemptId)
	const gone = !current && !processing && !busy && !result
	const error = failed || (latest && latest.failedAttemptId !== failedAttemptId)
	useEffect(
		() =>
			onCreatorEvent(({ event: { type, payload } }) => {
				if (
					type !== 'workflow.assetChanged' ||
					payload.workId !== workId ||
					payload.itemId !== itemId ||
					payload.attemptId === failedAttemptId ||
					(attempt && payload.attemptId !== attempt)
				)
					return
				if (['failed', 'unknown', 'interrupted'].includes(payload.status)) {
					report(true)
					wait(false)
				}
				if (
					['adopted', 'candidate', 'placeholder', 'skipped'].includes(
						payload.status,
					)
				) {
					wait(false)
					refresh()
				}
			}),
		[workId, itemId, attempt, failedAttemptId, refresh],
	)
	function finish(value: Result) {
		complete(value)
		wait(false)
		refresh()
	}
	function start(action: Action) {
		if (!failedAttemptId || typeof target.revision !== 'number') return
		const binding: FailureBinding = {
			workId,
			itemId,
			failedAttemptId,
			assetId,
			expectedRevision: target.revision,
		}
		select(item)
		void run(async () => {
			const fresh = await call('crew.item', { workId, itemId })
			if (
				fresh.status !== 'open' ||
				fresh.failedAttemptId !== failedAttemptId ||
				fresh.groupId !== groupId ||
				fresh.target.revision !== binding.expectedRevision
			) {
				refresh()
				throw new Error(t('该图已更新，请重新选择'))
			}
			if (action === 'change_visual') {
				if (!plan) {
					compare(
						await call('workflow.asset.proposeVisual', {
							...binding,
							instruction: text.trim(),
						}),
					)
					return
				}
				const ref = plan.item.decisionRef
				if (
					!ref ||
					ref.proposalId !== plan.proposalId ||
					plan.failedAttemptId !== failedAttemptId
				)
					throw new Error(t('方案已过期'))
				const { receipt } = await resolve(ref, {
					assetId,
					failedAttemptId,
					planRevision: plan.planRevision,
				})
				wait(!['executed', 'returned', 'rejected'].includes(receipt.status))
				compare(undefined)
			} else if (action === 'same' || action === 'rephrase') {
				const r = await call('workflow.asset.retry', {
					...binding,
					mode: action,
					instruction: action === 'rephrase' ? text.trim() : undefined,
				})
				track(r.attemptId)
				wait(['queued', 'painting', 'inspecting'].includes(r.status))
				report(['failed', 'unknown', 'interrupted'].includes(r.status))
			} else if (action === 'skip')
				finish(await call('workflow.asset.skip', binding))
			else if (action === 'usePlaceholder')
				finish(await call('workflow.asset.usePlaceholder', binding))
			else if (groupId && candidate)
				finish(
					await call('workflow.asset.adoptCandidate', {
						...binding,
						groupId,
						candidateId: candidate.candidateId,
					}),
				)
			change(undefined)
			refresh()
		})
	}
	const terminal = processing || result || gone || error
	const rows = processing && !latest ? [item, ...data.issues] : data.issues
	const message = error
		? display(latest?.reason, t('出错'))
		: processing
			? t('处理中，保留上次画面')
			: result
				? result.missingRefs.length
					? t('仍缺 {{count}} 张，暂不可发布', {
							count: result.missingRefs.length,
						})
					: result.publications.some((p) => p.playable)
						? t('已处理，可继续游玩')
						: t('已处理，请检查发布状态')
				: gone
					? t('本次处理已结束')
					: display(item.reason, t('画师未能交付这张图'))
	const buttons: { action: Action; title: string; detail: string }[] = [
		{
			action: 'same',
			title: t('原样重试'),
			detail: t('沿用原方案，只重画这张。'),
		},
		{
			action: 'rephrase',
			title: t('换说法重试'),
			detail: t('调整描述，不改变画面方案。'),
		},
		{
			action: 'change_visual',
			title: t('改画面再画'),
			detail: t('先比较新旧方案，同意后再画。'),
		},
		{
			action: 'usePlaceholder',
			title: t('先用占位发布'),
			detail: t('使用占位图继续检查，保留补图提醒。'),
		},
		{
			action: 'skip',
			title: t('跳过这张'),
			detail: t('不写占位。缺少必需图片时不能发布。'),
		},
		{
			action: 'candidate',
			title: t('挑选候选'),
			detail: t('采用后替换当前图，继续制作相关图片。'),
		},
	]
	const side = buttons.find((b) => b.action === mode)
	const assetAspect =
		asset?.kind === 'character' || asset?.kind === 'expression'
			? 'cast'
			: 'scene'
	const usageSummary =
		used.join(' · ') ||
		[chapter(item.chapterId), label(assetId)].filter(Boolean).join(' · ')
	return (
		<WorkbenchPage
			title={t('素材出错')}
			context={[title, chapter(item.chapterId)].filter(Boolean).join(' · ')}
			testId="asset-error"
			onBack={back}
			backLabel={t('返回制作台')}
			actions={
				!terminal && candidate && !choices ? (
					<Button size="sm" icon={Images} onClick={() => change('candidate')}>
						{t('挑选候选 · {{count}}', { count: candidates.length })}
					</Button>
				) : undefined
			}
		>
			<Pane width={240} padding="compact">
				<div className={s.aside}>
					<h2>
						{t('出错图片')} · {rows.length}
					</h2>
					{rows.map((x) => {
						const path = data.book.assets.find(
							(y) => y.assetId === x.target.id,
						)?.cachePath
						return (
							<Button
								variant="unstyled"
								className={s.choose}
								aria-pressed={x.failedAttemptId === failedAttemptId}
								key={x.itemId + x.failedAttemptId}
								onClick={() => select(x)}
							>
								<Tile variant="thumb" src={path && thumbnail(path)} />
								<span className={s.list}>
									<strong>{label(x.target.id)}</strong>
									{processing && x.itemId === itemId ? (
										<StatusWord tone="accent">{t('处理中')}</StatusWord>
									) : (
										<span className={s.muted}>{chapter(x.chapterId)}</span>
									)}
								</span>
							</Button>
						)
					})}
				</div>
			</Pane>
			<Pane viewportTestId="error-content">
				<div className={a.frame}>
					<div className={s.head}>
						<h2>{choices ? t('挑选候选') : label(assetId)}</h2>
						<span className={s.muted}>{chapter(item.chapterId)}</span>
					</div>
					<div className={s.lineup}>
						{choices ? (
							candidates.map((c, i) => (
								<Tile
									variant="strip"
									stripAspect={assetAspect}
									key={c.candidateId}
									src={c.cachePath && thumbnail(c.cachePath)}
									selected={c === candidate}
									onClick={() => pick(c.candidateId)}
									ariaLabel={t('候选 {{n}}', { n: i + 1 })}
									caption={t('候选 {{n}}', { n: i + 1 })}
								/>
							))
						) : (
							<>
								<Tile
									variant="strip"
									stripAspect={assetAspect}
									invalid={!terminal || !!error}
									src={asset?.cachePath && thumbnail(asset.cachePath)}
									caption={
										asset?.status === 'placeholder'
											? t('占位图')
											: label(assetId)
									}
								/>
								{strip.map((row) => {
									const path = data.book.assets.find(
										(a) => a.assetId === row.targetId,
									)?.cachePath
									return (
										<Tile
											variant="strip"
											stripAspect={row.kind === 'character' ? 'cast' : 'scene'}
											key={row.targetId}
											src={path && thumbnail(path)}
											caption={label(row.targetId)}
										/>
									)
								})}
							</>
						)}
					</div>
					{!choices && (
						<Banner
							testId="resolution"
							kind={
								error || !terminal
									? 'error'
									: result?.missingRefs.length
										? 'warning'
										: 'info'
							}
						>
							{message}
						</Banner>
					)}
					{plan ? (
						<Card padding="compact" data-testid="visual-plan">
							<div className={a.planRows}>
								<KvRow label={t('原画面')} align="start">
									{display(plan.previousVisual, t('未提供原描述'))}
								</KvRow>
								<KvRow label={t('新方案')} align="start">
									{display(
										plan.proposedVisual,
										t('方案内容不可显示，暂不采用'),
									)}
								</KvRow>
							</div>
						</Card>
					) : src ? (
						<ZoomImage
							zoomable
							cap="remaining"
							src={thumbnail(src)}
							alt={label(assetId)}
							testId="failed-image"
						/>
					) : (
						<span className={s.muted}>{t('没有可预览的画面')}</span>
					)}
					<div className={s.head}>
						<span className={s.muted}>
							{used.join(' · ') || display(item.impact)}
						</span>
						<Button
							icon={MessageCircle}
							size="sm"
							variant="ghost"
							onClick={() =>
								open({
									workId,
									role: 'painter',
									sessionId: item.sessionId,
									item,
									focus: item.ownerRoute.focus,
								})
							}
						>
							{t('跟画师说')}
						</Button>
					</div>
				</div>
			</Pane>
			<Pane width={260} viewportTestId="error-actions">
				<div className={s.stack}>
					{terminal ? (
						<>
							<h2>
								{error ? t('出错') : processing ? t('处理中') : t('已处理')}
							</h2>
							<span className={s.muted}>{message}</span>
							<div className={s.list}>
								<h3>{t('使用位置')}</h3>
								<span className={s.muted}>{usageSummary}</span>
							</div>
							{next ? (
								<Button variant="primary" onClick={() => select(next)}>
									{t('查看下一张')}
								</Button>
							) : (
								<Button variant="primary" onClick={back}>
									{t('返回制作台')}
								</Button>
							)}
						</>
					) : side && mode ? (
						<>
							<h2>{side.title}</h2>
							<span>{side.detail}</span>
							{!choices && !plan && (
								<Textarea
									rows={4}
									value={text}
									onChange={edit}
									aria-label={t('修改意见')}
								/>
							)}
							<Button
								variant="primary"
								disabled={
									busy ||
									(choices
										? !candidate
										: plan
											? !display(plan.proposedVisual)
											: !text.trim())
								}
								icon={Check}
								onClick={() => start(mode)}
							>
								{choices
									? t('采用这张')
									: plan
										? t('采用新方案')
										: mode === 'rephrase'
											? t('提交重试')
											: t('比较方案')}
							</Button>
							<Button
								size="sm"
								icon={ChevronLeft}
								onClick={() => {
									change(undefined)
									compare(undefined)
									edit('')
								}}
							>
								{t('返回处理选项')}
							</Button>
						</>
					) : (
						<>
							<h2>{t('怎么处理')}</h2>
							{buttons
								.filter(
									(b) =>
										b.action !== 'candidate' && available.includes(b.action),
								)
								.map(({ action, title, detail }) => (
									<div key={action} className={s.list}>
										<Button
											disabled={busy}
											variant={action === 'same' ? 'primary' : 'secondary'}
											icon={
												action === 'same'
													? RotateCcw
													: action === 'change_visual'
														? Pencil
														: undefined
											}
											onClick={() =>
												['candidate', 'rephrase', 'change_visual'].includes(
													action,
												)
													? change(action)
													: start(action)
											}
										>
											{title}
										</Button>
										<span className={s.muted}>{detail}</span>
									</div>
								))}
						</>
					)}
				</div>
			</Pane>
		</WorkbenchPage>
	)
}
