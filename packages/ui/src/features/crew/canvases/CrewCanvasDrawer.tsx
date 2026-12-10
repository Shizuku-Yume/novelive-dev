import type {
	AnchorKindDto,
	BibleAssetsListOutput,
	CanvasKindDto,
	CanvasSnapshotDto,
	CrewOverviewDto,
	CrewRoleDto,
} from '@novelive/creator/contract'
import {
	BookOpen,
	Check,
	CheckCircle2,
	CircleAlert,
	Images,
	Palette,
	Table,
	X,
} from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
	Button,
	ErrorNotice,
	IconButton,
	LoadingState,
	Modal,
	ScrollArea,
	StatusTag,
	usePresence,
	useRetained,
	useToast,
} from '../../../components'
import { Tabs } from '../../../components/Tabs'
import { assetLabelInfoFromBible } from '../../../format/asset'
import { scoped } from '../../../i18n'
import {
	CharacterDossierDetail,
	type DossierCharacter,
	type DossierJumpRole,
	type DossierLocation,
	type DossierStyle,
	IllustrationScreeningGrid,
	LocationDossierDetail,
	OutlineEditor,
	type OutlineRowDraft,
	StyleDossierDetail,
} from '../../shared-dossier'
import {
	assetAnchorKindFromAssetKind,
	fileToBase64,
	humanizeCrewActionError,
	sanitizeCrewText,
} from '../crew-helpers'
import styles from './CrewCanvasDrawer.module.css'

const t = scoped('crew')

type BibleTabKey = 'character' | 'location' | 'style' | 'glossary'

export interface CrewCanvasDrawerProps {
	open: boolean
	workId: string
	kind: CanvasKindDto | null
	overview: CrewOverviewDto | null
	bibleAssets: BibleAssetsListOutput | null
	onClose: () => void
	onConfirmed: (kind: CanvasKindDto) => Promise<void> | void
	onAssetsChanged: () => Promise<void> | void
	onJumpToSession: (params: {
		role: CrewRoleDto
		anchorKind: AnchorKindDto
		anchorId: string
		title: string
	}) => Promise<void> | void
}

function canvasHeaderMeta(kind: CanvasKindDto): {
	title: string
	subtitle: string
	Icon: typeof Table
} {
	switch (kind) {
		case 'outline':
			return {
				title: t('分卷与章节目录'),
				subtitle: t('核对分卷边界与章节标题，确认后即可开始读取'),
				Icon: Table,
			}
		case 'illustrations':
			return {
				title: t('原作插图筛选'),
				subtitle: t('勾选要纳入改编参考的原作插图并标注裁切焦点'),
				Icon: Images,
			}
		case 'bible':
			return {
				title: t('作品设定集核对'),
				subtitle: t('核对角色、地点、画风与术语，支持直接编辑或找画师修改'),
				Icon: BookOpen,
			}
		case 'visual_finalize':
			return {
				title: t('首章视觉与画风定稿'),
				subtitle: t('点击候选缩略图定稿，也可直接对画师提调整意见'),
				Icon: Palette,
			}
	}
}

export function CrewCanvasDrawer({
	open,
	workId,
	kind,
	overview,
	bibleAssets,
	onClose,
	onConfirmed,
	onAssetsChanged,
	onJumpToSession,
}: CrewCanvasDrawerProps) {
	const { mounted, state } = usePresence(open && kind !== null, 140)
	const retainedKind = useRetained(kind, open && kind !== null)
	const headingId = useId()
	const toast = useToast()

	const [snapshot, setSnapshot] = useState<CanvasSnapshotDto | null>(null)
	const [loading, setLoading] = useState(false)
	const [loadError, setLoadError] = useState('')
	const [confirming, setConfirming] = useState(false)
	const [bibleTab, setBibleTab] = useState<BibleTabKey>('character')

	const [outlineNote, setOutlineNote] = useState('')
	const [outlineRows, setOutlineRows] = useState<readonly OutlineRowDraft[]>([])
	const [selectedIllustrationIds, setSelectedIllustrationIds] = useState<
		string[]
	>([])
	const [illustrationNote, setIllustrationNote] = useState('')
	const [confirmNonce, setConfirmNonce] = useState(0)
	const [preview, setPreview] = useState<{ src: string; title: string } | null>(
		null,
	)
	const fetchReqRef = useRef(0)
	const fetchHandleRef = useRef<{ cancel: () => void } | null>(null)
	const prevWorkIdRef = useRef(workId)

	useEffect(() => {
		if (prevWorkIdRef.current !== workId) {
			prevWorkIdRef.current = workId
			setSnapshot(null)
		}
		if (!kind) return
		setOutlineNote('')
		setOutlineRows([])
		setIllustrationNote('')
		setSelectedIllustrationIds([])
		setLoadError('')
	}, [kind, workId])

	const fetchCanvas = useCallback(async () => {
		const reqId = ++fetchReqRef.current
		fetchHandleRef.current?.cancel()
		fetchHandleRef.current = null
		if (!workId || !kind) {
			setLoading(false)
			return
		}
		setLoading(true)
		setLoadError('')
		const handle = window.novelive.call('canvas.get', { workId, kind })
		fetchHandleRef.current = handle
		try {
			const data = await handle.promise
			if (reqId !== fetchReqRef.current) return
			setSnapshot(data)
			if (kind === 'illustrations') {
				setSelectedIllustrationIds(
					data.items.filter((i) => i.selected !== false).map((i) => i.itemId),
				)
			}
		} catch (cause) {
			if (reqId !== fetchReqRef.current) return
			setLoadError(humanizeCrewActionError(cause))
		} finally {
			if (fetchHandleRef.current === handle) {
				fetchHandleRef.current = null
			}
			if (reqId === fetchReqRef.current) {
				setLoading(false)
			}
		}
	}, [workId, kind])

	useEffect(() => {
		if (!open || !kind) {
			fetchReqRef.current += 1
			fetchHandleRef.current?.cancel()
			fetchHandleRef.current = null
			setLoading(false)
			return
		}
		void fetchCanvas()
		return () => {
			fetchReqRef.current += 1
			fetchHandleRef.current?.cancel()
			fetchHandleRef.current = null
		}
	}, [open, kind, fetchCanvas])
	useEffect(() => {
		if (!open) return
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.stopPropagation()
				onClose()
			}
		}
		window.addEventListener('keydown', onKeyDown)
		return () => window.removeEventListener('keydown', onKeyDown)
	}, [open, onClose])

	const assetInfo = useMemo(() => {
		if (!bibleAssets) return undefined
		return assetLabelInfoFromBible({
			characters: bibleAssets.bible.character,
			locations: bibleAssets.bible.location,
		})
	}, [bibleAssets])

	const firstChapterCharacters = useMemo(() => {
		const chars = bibleAssets?.bible.character ?? []
		const firstChapterId = overview?.chapters[0]?.chapterId
		if (!firstChapterId) return chars
		const ch1 = chars.filter(
			(c) =>
				c.firstSeenChapter === firstChapterId ||
				c.revealedChapter === firstChapterId ||
				c.major === true,
		)
		return ch1.length > 0 ? ch1 : chars.slice(0, 6)
	}, [bibleAssets?.bible.character, overview?.chapters])

	const handleSaveCharacter = async (updated: DossierCharacter) => {
		await window.novelive.call('bibleAssets.updateEntry', {
			workId,
			collection: 'character',
			entry: updated,
		}).promise
		toast(t('已保存角色档案'), CheckCircle2)
		await onAssetsChanged()
		await fetchCanvas()
	}

	const handleSaveLocation = async (updated: DossierLocation) => {
		await window.novelive.call('bibleAssets.updateEntry', {
			workId,
			collection: 'location',
			entry: updated,
		}).promise
		toast(t('已保存地点档案'), CheckCircle2)
		await onAssetsChanged()
		await fetchCanvas()
	}

	const handleSaveStyle = async (updated: DossierStyle) => {
		await window.novelive.call('bibleAssets.updateEntry', {
			workId,
			collection: 'style',
			entry: updated,
		}).promise
		toast(t('已保存画风设定'), CheckCircle2)
		await onAssetsChanged()
		await fetchCanvas()
	}

	const handleAdoptCandidate = async (assetId: string, versionId: string) => {
		try {
			await window.novelive.call('bibleAssets.adoptCandidate', {
				workId,
				assetId,
				versionId,
			}).promise
			toast(t('已设为定稿版本'), CheckCircle2)
			await onAssetsChanged()
			await fetchCanvas()
		} catch (cause) {
			toast(humanizeCrewActionError(cause), CircleAlert)
		}
	}

	const handleRestoreVersion = async (assetId: string, versionId: string) => {
		try {
			await window.novelive.call('bibleAssets.restoreVersion', {
				workId,
				assetId,
				versionId,
			}).promise
			toast(t('已恢复该历史版本'), CheckCircle2)
			await onAssetsChanged()
			await fetchCanvas()
		} catch (cause) {
			toast(humanizeCrewActionError(cause), CircleAlert)
		}
	}

	const handleReplaceUpload = async (assetId: string, file: File) => {
		try {
			const dataBase64 = await fileToBase64(file)
			await window.novelive.call('bibleAssets.replaceUpload', {
				workId,
				assetId,
				filename: file.name,
				dataBase64,
			}).promise
			toast(t('已上传并替换当前图像'), CheckCircle2)
			await onAssetsChanged()
			await fetchCanvas()
		} catch (cause) {
			toast(humanizeCrewActionError(cause), CircleAlert)
		}
	}

	const handleJumpToRole = (
		targetRole: DossierJumpRole,
		assetId: string,
		label: string,
	) => {
		const asset = bibleAssets?.assets.find((a) => a.assetId === assetId)
		const anchorKind = assetAnchorKindFromAssetKind(asset?.kind ?? 'style')
		const anchorId =
			anchorKind === 'character' || anchorKind === 'location'
				? assetId.split('/')[0] || assetId
				: assetId
		void onJumpToSession({
			role: targetRole,
			anchorKind,
			anchorId,
			title:
				targetRole === 'art_supervisor'
					? t('{{name}} · 监修', { name: label })
					: label,
		})
	}

	const handleConfirmCanvas = async () => {
		if (!workId || !retainedKind) return
		setConfirming(true)
		try {
			let notePayload: string | undefined
			if (retainedKind === 'outline') {
				const renamed = outlineRows
					.filter((r) => r.title.trim() && r.title !== r.originalTitle)
					.map((r) => `${r.originalTitle} → ${r.title.trim()}`)
				const parts = [
					renamed.length > 0
						? t('标题调整：{{list}}', { list: renamed.join(t('；')) })
						: '',
					outlineNote.trim(),
				].filter(Boolean)
				notePayload = parts.join('\n') || undefined
			} else if (retainedKind === 'illustrations') {
				notePayload = illustrationNote.trim() || undefined
			}

			const updated = await window.novelive.call('canvas.confirm', {
				workId,
				kind: retainedKind,
				...(retainedKind === 'illustrations'
					? { selectedIds: selectedIllustrationIds }
					: {}),
				...(notePayload ? { note: notePayload } : {}),
			}).promise
			setSnapshot(updated)
			setOutlineNote('')
			setIllustrationNote('')
			setConfirmNonce((n) => n + 1)
			toast(t('画布已确认并更新进度'), CheckCircle2)
			await onConfirmed(retainedKind)
		} catch (cause) {
			toast(humanizeCrewActionError(cause), CircleAlert)
		} finally {
			setConfirming(false)
		}
	}

	if (!mounted || !retainedKind) return null

	const meta = canvasHeaderMeta(retainedKind)
	const HeaderIcon = meta.Icon
	const motionClass = state === 'enter' ? styles.panelEnter : styles.panelExit
	const activeSnapshot =
		snapshot && snapshot.kind === retainedKind ? snapshot : null
	const isConfirmed = activeSnapshot?.confirmed ?? false

	return (
		<>
			<aside
				aria-labelledby={headingId}
				data-testid="crew-canvas-drawer"
				data-canvas-kind={retainedKind}
				className={[styles.panel, motionClass].join(' ')}
				style={{ width: 410 }}
			>
				<header className={styles.header}>
					<div className={styles.iconBadge}>
						<HeaderIcon size={16} strokeWidth={1.8} aria-hidden="true" />
					</div>
					<div className={styles.titleGroup}>
						<div className={styles.titleRow}>
							<h2 id={headingId} className={styles.title}>
								{sanitizeCrewText(activeSnapshot?.title, meta.title)}
							</h2>
							<StatusTag size="sm" tone={isConfirmed ? 'success' : 'warning'}>
								{isConfirmed ? t('已确认') : t('待确认')}
							</StatusTag>
						</div>
						<p className={styles.subtitle}>{meta.subtitle}</p>
					</div>
					<IconButton
						icon={X}
						label={t('关闭画布')}
						size={30}
						iconSize={16}
						data-testid="crew-canvas-close"
						onClick={onClose}
					/>
				</header>

				<ScrollArea className={styles.scroll}>
					<div className={styles.body}>
						{loading && !activeSnapshot && (
							<LoadingState text={t('正在加载画布…')} />
						)}

						{loadError && (
							<ErrorNotice
								message={loadError}
								onDismiss={() => setLoadError('')}
								onRetry={() => void fetchCanvas()}
							/>
						)}

						{retainedKind === 'outline' && activeSnapshot && (
							<OutlineEditor
								key={`${workId}:${confirmNonce}`}
								title={activeSnapshot.title}
								summary={activeSnapshot.summary}
								confirmed={activeSnapshot.confirmed}
								items={activeSnapshot.items}
								busy={confirming}
								onChangeItems={setOutlineRows}
								onNoteChange={setOutlineNote}
							/>
						)}

						{retainedKind === 'illustrations' && activeSnapshot && (
							<IllustrationScreeningGrid
								key={`${workId}:${confirmNonce}`}
								items={activeSnapshot.items}
								assets={bibleAssets?.assets}
								confirmed={activeSnapshot.confirmed}
								busy={confirming}
								onSelectionChange={(ids, noteText) => {
									setSelectedIllustrationIds(ids)
									setIllustrationNote(noteText)
								}}
							/>
						)}

						{retainedKind === 'bible' && (
							<div className={styles.stack}>
								<Tabs
									id="crew-canvas-bible-tabs"
									label={t('设定集分类')}
									active={bibleTab}
									onChange={setBibleTab}
									tabs={[
										{
											key: 'character',
											label: t('角色 ({{count}})', {
												count: bibleAssets?.bible.character.length ?? 0,
											}),
										},
										{
											key: 'location',
											label: t('地点 ({{count}})', {
												count: bibleAssets?.bible.location.length ?? 0,
											}),
										},
										{
											key: 'style',
											label: t('画风 ({{count}})', {
												count: bibleAssets?.bible.style.length ?? 0,
											}),
										},
										{
											key: 'glossary',
											label: t('术语 ({{count}})', {
												count: bibleAssets?.bible.glossary.length ?? 0,
											}),
										},
									]}
								/>

								{bibleTab === 'character' && (
									<div className={styles.stack}>
										{(bibleAssets?.bible.character ?? []).length === 0 ? (
											<div className={styles.emptyHint}>
												{t('资料员尚未整理出角色条目。')}
											</div>
										) : (
											(bibleAssets?.bible.character ?? []).map((char) => (
												<CharacterDossierDetail
													key={char.id}
													character={char}
													assets={bibleAssets?.assets}
													provenance={
														bibleAssets?.provenance.character[char.id]
													}
													assetInfo={assetInfo}
													compact
													onSaveEntry={handleSaveCharacter}
													onAdoptCandidate={handleAdoptCandidate}
													onRestoreVersion={handleRestoreVersion}
													onReplaceUpload={handleReplaceUpload}
													onPreviewImage={(src, title) =>
														setPreview({ src, title })
													}
													onJumpToRole={handleJumpToRole}
												/>
											))
										)}
									</div>
								)}

								{bibleTab === 'location' && (
									<div className={styles.stack}>
										{(bibleAssets?.bible.location ?? []).length === 0 ? (
											<div className={styles.emptyHint}>
												{t('资料员尚未整理出地点条目。')}
											</div>
										) : (
											(bibleAssets?.bible.location ?? []).map((loc) => (
												<LocationDossierDetail
													key={loc.id}
													location={loc}
													assets={bibleAssets?.assets}
													provenance={bibleAssets?.provenance.location[loc.id]}
													assetInfo={assetInfo}
													compact
													onSaveEntry={handleSaveLocation}
													onAdoptCandidate={handleAdoptCandidate}
													onRestoreVersion={handleRestoreVersion}
													onReplaceUpload={handleReplaceUpload}
													onPreviewImage={(src, title) =>
														setPreview({ src, title })
													}
													onJumpToRole={handleJumpToRole}
												/>
											))
										)}
									</div>
								)}

								{bibleTab === 'style' && (
									<div className={styles.stack}>
										{(bibleAssets?.bible.style ?? []).length === 0 ? (
											<div className={styles.emptyHint}>
												{t('尚未建立画风设定。')}
											</div>
										) : (
											(bibleAssets?.bible.style ?? []).map((st) => (
												<StyleDossierDetail
													key={st.id}
													styleEntry={st}
													assets={bibleAssets?.assets}
													provenance={bibleAssets?.provenance.style[st.id]}
													assetInfo={assetInfo}
													compact
													onSaveEntry={handleSaveStyle}
													onAdoptCandidate={handleAdoptCandidate}
													onRestoreVersion={handleRestoreVersion}
													onReplaceUpload={handleReplaceUpload}
													onPreviewImage={(src, title) =>
														setPreview({ src, title })
													}
													onJumpToRole={handleJumpToRole}
												/>
											))
										)}
									</div>
								)}

								{bibleTab === 'glossary' && (
									<div className={styles.glossaryList}>
										{(bibleAssets?.bible.glossary ?? []).length === 0 ? (
											<div className={styles.emptyHint}>
												{t('暂未登记专有名词与译名术语。')}
											</div>
										) : (
											(bibleAssets?.bible.glossary ?? []).map((term) => (
												<div key={term.id} className={styles.glossaryRow}>
													<div className={styles.glossaryTop}>
														<span className={styles.glossaryTerm}>
															{sanitizeCrewText(term.written, term.original)}
														</span>
														<StatusTag size="sm" tone="neutral">
															{sanitizeCrewText(term.category, t('术语'))}
														</StatusTag>
													</div>
													{term.original && term.original !== term.written && (
														<span className={styles.glossaryOriginal}>
															{t('原文：{{text}}', {
																text: sanitizeCrewText(term.original, ''),
															})}
															{term.pronunciation
																? ` · ${sanitizeCrewText(term.pronunciation, '')}`
																: ''}
														</span>
													)}
													{term.note && (
														<span className={styles.glossaryNote}>
															{sanitizeCrewText(term.note, '')}
														</span>
													)}
												</div>
											))
										)}
									</div>
								)}
							</div>
						)}

						{retainedKind === 'visual_finalize' && (
							<div className={styles.stack}>
								<span className={styles.sectionLabel}>
									{t('画风基准与样张定稿')}
								</span>
								{(bibleAssets?.bible.style ?? []).length === 0 ? (
									<div className={styles.emptyHint}>
										{t('尚未生成画风基准设定。')}
									</div>
								) : (
									(bibleAssets?.bible.style ?? []).map((st) => (
										<StyleDossierDetail
											key={st.id}
											styleEntry={st}
											assets={bibleAssets?.assets}
											provenance={bibleAssets?.provenance.style[st.id]}
											assetInfo={assetInfo}
											compact
											onSaveEntry={handleSaveStyle}
											onAdoptCandidate={handleAdoptCandidate}
											onRestoreVersion={handleRestoreVersion}
											onReplaceUpload={handleReplaceUpload}
											onPreviewImage={(src, title) =>
												setPreview({ src, title })
											}
											onJumpToRole={handleJumpToRole}
										/>
									))
								)}

								<span className={styles.sectionLabel}>
									{t('第一章主要角色定稿')}
								</span>
								{firstChapterCharacters.length === 0 ? (
									<div className={styles.emptyHint}>
										{t('暂未识别到第一章主要角色。')}
									</div>
								) : (
									firstChapterCharacters.map((char) => (
										<CharacterDossierDetail
											key={char.id}
											character={char}
											assets={bibleAssets?.assets}
											provenance={bibleAssets?.provenance.character[char.id]}
											assetInfo={assetInfo}
											compact
											onSaveEntry={handleSaveCharacter}
											onAdoptCandidate={handleAdoptCandidate}
											onRestoreVersion={handleRestoreVersion}
											onReplaceUpload={handleReplaceUpload}
											onPreviewImage={(src, title) =>
												setPreview({ src, title })
											}
											onJumpToRole={handleJumpToRole}
										/>
									))
								)}
							</div>
						)}
					</div>
				</ScrollArea>

				<footer className={styles.footer}>
					<span className={styles.footerMeta}>
						{isConfirmed
							? t('已完成确认，可随时复核调整')
							: t('确认后将放行后续制作流程')}
					</span>
					<Button
						variant="primary"
						size="sm"
						icon={Check}
						loading={confirming}
						disabled={confirming}
						data-testid="crew-canvas-confirm"
						onClick={() => void handleConfirmCanvas()}
					>
						{isConfirmed ? t('更新确认') : t('确认并继续')}
					</Button>
				</footer>
			</aside>

			<Modal
				open={preview !== null}
				title={preview?.title ?? t('图片预览')}
				onClose={() => setPreview(null)}
				width={720}
			>
				{preview && (
					<img
						src={preview.src}
						alt={preview.title}
						className={styles.previewImage}
					/>
				)}
			</Modal>
		</>
	)
}
