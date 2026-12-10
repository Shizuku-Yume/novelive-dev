import type {
	AnchorKindDto,
	BibleAssetsListOutput,
	CanvasKindDto,
	CommandOutput,
	CrewRoleDto,
	SessionSummaryDto,
} from '@novelive/creator/contract'
import { BookOpen, ChevronRight, Images, Palette, Table } from 'lucide-react'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { RoleBadge } from '../../components'
import { assetLabelInfoFromBible, formatAssetLabel } from '../../format/asset'
import { msg, scoped } from '../../i18n'
import {
	assetAnchorKindFromAssetKind,
	type CrewChapterSummary,
	formatAnchorLabel,
	getOriginLabel,
	getRoleLabel,
} from './crew-helpers'
import styles from './SessionChainBar.module.css'

const t = scoped('crew')

type ChapterChainOutput = CommandOutput<'workflow.chapter.chain'>

const QUICK_CANVASES: readonly {
	kind: CanvasKindDto
	label: string
	Icon: typeof Table
}[] = [
	{ kind: 'outline', label: msg('分卷目录'), Icon: Table },
	{ kind: 'illustrations', label: msg('插图筛选'), Icon: Images },
	{ kind: 'bible', label: msg('设定集'), Icon: BookOpen },
	{ kind: 'visual_finalize', label: msg('首章视觉定稿'), Icon: Palette },
]

export interface SessionChainBarProps {
	workId: string
	role: CrewRoleDto
	session: SessionSummaryDto | null
	chapters?: readonly CrewChapterSummary[]
	bibleAssets?: BibleAssetsListOutput | null
	activeCanvas?: CanvasKindDto | null
	onOpenCanvas?: (kind: CanvasKindDto) => void
	onJumpToSession: (params: {
		role: CrewRoleDto
		sessionId?: string
		anchorKind: AnchorKindDto
		anchorId: string
		title: string
	}) => void
}

export function SessionChainBar({
	workId,
	role,
	session,
	chapters,
	bibleAssets,
	activeCanvas,
	onOpenCanvas,
	onJumpToSession,
}: SessionChainBarProps) {
	const [chain, setChain] = useState<ChapterChainOutput | null>(null)

	const isChapterAnchored = session?.anchorKind === 'chapter'
	const chapterId = isChapterAnchored ? session.anchorId : null

	const sessionStamp = session?.updatedAt
	useEffect(() => {
		void sessionStamp
		if (!workId || !chapterId) {
			setChain(null)
			return
		}
		let cancelled = false
		const req = window.novelive.call('workflow.chapter.chain', {
			workId,
			chapterId,
		})
		void req.promise
			.then((data) => {
				if (!cancelled) setChain(data)
			})
			.catch(() => {
				if (!cancelled) setChain(null)
			})
		return () => {
			cancelled = true
			req.cancel()
		}
	}, [workId, chapterId, sessionStamp])

	const assetLabelInfo = useMemo(() => {
		if (!bibleAssets) return undefined
		return assetLabelInfoFromBible({
			characters: bibleAssets.bible.character,
			locations: bibleAssets.bible.location,
		})
	}, [bibleAssets])

	if (!session) return null

	const anchorLabel = formatAnchorLabel(session, chapters, bibleAssets)
	const chapterSteps: {
		role: CrewRoleDto
		summary: SessionSummaryDto | null
	}[] = chain
		? [
				{ role: 'writer', summary: chain.writer },
				{ role: 'reviewer', summary: chain.reviewer },
				{ role: 'director', summary: chain.director },
			]
		: []

	return (
		<div className={styles.bar} data-testid="crew-chain-bar">
			<div className={styles.origin}>
				<span className={styles.originLabel}>
					{getOriginLabel(session.origin)}
				</span>
				{anchorLabel && (
					<span className={styles.anchorHint}>· {anchorLabel}</span>
				)}
			</div>

			{role === 'producer' && onOpenCanvas && (
				<nav className={styles.chain} aria-label={t('互动核对画布')}>
					{QUICK_CANVASES.map(({ kind, label, Icon }) => (
						<button
							key={kind}
							type="button"
							className={styles.chainNode}
							aria-current={activeCanvas === kind ? 'true' : undefined}
							data-testid={`crew-quick-canvas-${kind}`}
							onClick={() => onOpenCanvas(kind)}
						>
							<Icon size={13} strokeWidth={1.8} aria-hidden="true" />
							<span>{t(label)}</span>
						</button>
					))}
				</nav>
			)}

			{isChapterAnchored && chapterId && (
				<nav className={styles.chain} aria-label={t('章节协作链路')}>
					{chapterSteps.map((step, idx) => {
						const isCurrent =
							role === step.role &&
							(step.summary
								? step.summary.sessionId === session.sessionId
								: true)
						return (
							<Fragment key={step.role}>
								{idx > 0 && (
									<ChevronRight
										size={13}
										strokeWidth={1.8}
										className={styles.chainArrow}
										aria-hidden="true"
									/>
								)}
								<button
									type="button"
									className={styles.chainNode}
									aria-current={isCurrent ? 'true' : undefined}
									data-testid={`crew-chain-node-${step.role}`}
									onClick={() =>
										onJumpToSession({
											role: step.role,
											sessionId: step.summary?.sessionId,
											anchorKind: 'chapter',
											anchorId: chapterId,
											title: anchorLabel,
										})
									}
								>
									<RoleBadge role={step.role} size="sm" active={isCurrent} />
									<span>{getRoleLabel(step.role)}</span>
								</button>
							</Fragment>
						)
					})}

					{chain && chain.assets.length > 0 && (
						<>
							<ChevronRight
								size={13}
								strokeWidth={1.8}
								className={styles.chainArrow}
								aria-hidden="true"
							/>
							<div className={styles.assetsGroup}>
								<span className={styles.assetsTitle}>{t('本章素材')}</span>
								{chain.assets.map((asset) => {
									const assetLabel = formatAssetLabel(
										asset.assetId,
										assetLabelInfo,
									)
									const targetAnchorKind = assetAnchorKindFromAssetKind(
										asset.kind,
									)
									const targetAnchorId =
										targetAnchorKind === 'character' ||
										targetAnchorKind === 'location'
											? asset.assetId.split('/')[0] || asset.assetId
											: asset.assetId
									const painterRole: CrewRoleDto = 'painter'
									const supervisorRole: CrewRoleDto = 'art_supervisor'
									return (
										<Fragment key={asset.assetId}>
											<button
												type="button"
												className={styles.assetChip}
												aria-current={
													role === painterRole &&
													asset.painter?.sessionId === session.sessionId
														? 'true'
														: undefined
												}
												data-testid={`crew-chain-asset-${asset.assetId}-painter`}
												onClick={() =>
													onJumpToSession({
														role: painterRole,
														sessionId: asset.painter?.sessionId,
														anchorKind: targetAnchorKind,
														anchorId: targetAnchorId,
														title: assetLabel,
													})
												}
											>
												<RoleBadge
													role={painterRole}
													size="sm"
													active={
														role === painterRole &&
														asset.painter?.sessionId === session.sessionId
													}
												/>
												<span>{assetLabel}</span>
											</button>
											<button
												type="button"
												className={styles.assetChip}
												aria-current={
													role === supervisorRole &&
													asset.artSupervisor?.sessionId === session.sessionId
														? 'true'
														: undefined
												}
												data-testid={`crew-chain-asset-${asset.assetId}-art_supervisor`}
												onClick={() =>
													onJumpToSession({
														role: supervisorRole,
														sessionId: asset.artSupervisor?.sessionId,
														anchorKind: targetAnchorKind,
														anchorId: targetAnchorId,
														title: t('{{name}} · 监修', {
															name: assetLabel,
														}),
													})
												}
											>
												<RoleBadge
													role={supervisorRole}
													size="sm"
													active={
														role === supervisorRole &&
														asset.artSupervisor?.sessionId === session.sessionId
													}
												/>
												<span>{t('监修')}</span>
											</button>
										</Fragment>
									)
								})}
							</div>
						</>
					)}
				</nav>
			)}
		</div>
	)
}
