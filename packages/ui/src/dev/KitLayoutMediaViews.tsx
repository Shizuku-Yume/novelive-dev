import { ImagePlus, MonitorPlay, RefreshCw, Save, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
	BackLink,
	Banner,
	Button,
	Chip,
	CREW_ROLE_IDS,
	type CrewRoleId,
	FlowRail,
	IconButton,
	KvRow,
	ListRow,
	Pane,
	ReadingColumn,
	RoleAvatar,
	SectionLabel,
	SegmentedTabs,
	StageShell,
	StandardPage,
	StatusWord,
	Tile,
	TileActions,
	TileGrid,
	WorkbenchPage,
	WorkCover,
	ZoomImage,
} from '../kit'
import artError from './gallery-art-error.svg'
import artExpression from './gallery-art-expression.svg'
import artLocation from './gallery-art-location.svg'
import artPortrait from './gallery-art-portrait.svg'
import artScene from './gallery-art-scene.svg'
import {
	COPY,
	type GalleryLang,
	type ViewsCopy,
} from './KitLayoutMediaViews.copy'
import styles from './KitLayoutMediaViews.module.css'

/**
 * kit/layout 与 kit/media 原语的整页演示（/__dev/kit?view=standard|workbench）：
 * T1 标准页 + 全部媒体图格、T2 三列工作台 + 1440/1600 断点收起 + 素材出错一屏
 * 布局、T3 舞台（内嵌与全屏）。样例为「雾港来信」改编语境的四语文案。
 */

const FLOW_STAGE_IDS = [
	'import',
	'outline',
	'illustrations',
	'style',
	'characters',
	'first-chapter',
	'serial',
] as const

const OUTFIT_ROLES = [
	'writer',
	'painter',
	'art_supervisor',
	'director',
] as const

const EXPR_TILE_IDS = [
	'calm',
	'down',
	'side',
	'turn',
	'rain',
	'lamp',
	'letter',
	'dawn',
] as const
const SCENE_TILE_IDS = [
	'harbor',
	'pier',
	'beam',
	'boat',
	'rocks',
	'mist',
] as const
const PAINTER_ROLE: CrewRoleId = 'painter'

const PANE_EXPR_IDS = [
	'calm',
	'down',
	'side',
	'turn',
	'rain',
	'lamp',
	'letter',
	'dawn',
	'smile',
	'sigh',
	'gaze',
	'wave',
] as const

type PlainTileDemo = {
	testId: string
	variant:
		| 'portrait'
		| 'scene'
		| 'look'
		| 'style'
		| 'redraw'
		| 'strip'
		| 'cover'
		| 'avatar'
	src: string
	caption: Exclude<keyof ViewsCopy['captions'], 'crew'>
	stripAspect?: 'scene' | 'cast'
	coverSize?: 'default' | 'notice'
	avatarSize?: 'sm' | 'md'
}

const TILE_DEMOS: readonly PlainTileDemo[] = [
	{
		testId: 'kit-tile-portrait',
		variant: 'portrait',
		src: artPortrait,
		caption: 'portrait',
	},
	{
		testId: 'kit-tile-scene',
		variant: 'scene',
		src: artScene,
		caption: 'scene',
	},
	{
		testId: 'kit-tile-look',
		variant: 'look',
		src: artPortrait,
		caption: 'look',
	},
	{
		testId: 'kit-tile-style',
		variant: 'style',
		src: artScene,
		caption: 'style',
	},
	{
		testId: 'kit-tile-redraw',
		variant: 'redraw',
		src: artError,
		caption: 'redraw',
	},
	{
		testId: 'kit-tile-strip',
		variant: 'strip',
		stripAspect: 'scene',
		src: artScene,
		caption: 'stripScene',
	},
	{
		testId: 'kit-tile-strip-cast',
		variant: 'strip',
		stripAspect: 'cast',
		src: artExpression,
		caption: 'stripCast',
	},
	{
		testId: 'kit-tile-cover',
		variant: 'cover',
		src: artPortrait,
		caption: 'cover',
	},
	{
		testId: 'kit-tile-cover-notice',
		variant: 'cover',
		coverSize: 'notice',
		src: artScene,
		caption: 'coverNotice',
	},
	{
		testId: 'kit-tile-avatar',
		variant: 'avatar',
		src: artExpression,
		caption: 'avatar',
	},
	{
		testId: 'kit-tile-avatar-sm',
		variant: 'avatar',
		avatarSize: 'sm',
		src: artExpression,
		caption: 'avatarSm',
	},
]

/** T1 标准页：媒体原语全集（图格、网格、悬停操作、头像、封面、主图上限）。 */
export function StandardMediaView({ lang }: { lang: GalleryLang }) {
	const copy = COPY[lang]
	const [backDone, setBackDone] = useState(false)
	const [tileAction, setTileAction] = useState('')
	const [selected, setSelected] = useState(false)

	const caption = (text: string) => <p className={styles.tileCaption}>{text}</p>

	return (
		<StandardPage
			title={copy.t1Title}
			titleLabel={copy.t1Title}
			parentLabel={copy.t1Parent}
			onBack={() => setBackDone(true)}
			actions={
				<>
					<Button variant="secondary" data-testid="kit-t1-edit">
						{copy.t1Edit}
					</Button>
					<Button variant="primary" data-testid="kit-t1-newlook">
						{copy.t1NewLook}
					</Button>
				</>
			}
			testId="kit-t1-page"
			scrollTestId="kit-t1-scroll"
		>
			<div className={styles.stack}>
				{/* 独立 BackLink 演示 + 交互状态 */}
				<section className={styles.sec} data-testid="kit-t1-sec-back">
					<div className={styles.inlineRow}>
						<BackLink
							label={copy.backLibrary}
							onClick={() => setBackDone(true)}
							testId="kit-t1-backlink"
						/>
						<p className={styles.note} data-testid="kit-t1-back-state">
							{backDone ? copy.backDone : copy.backIdle}
						</p>
					</div>
				</section>

				{/* 固定图格九档 */}
				<section className={styles.sec} data-testid="kit-t1-sec-tiles">
					<SectionLabel>{copy.secTiles}</SectionLabel>
					<div className={styles.tileRow}>
						<div className={styles.tileDemo}>
							<Tile
								variant="expression"
								src={artExpression}
								alt={copy.t1Title}
								actions={
									<TileActions testId="kit-tile-actions-demo">
										<IconButton
											icon={ImagePlus}
											label={copy.actionReplace}
											size="sm"
											onClick={() => setTileAction(copy.actionReplace)}
											data-testid="kit-tile-action-replace"
										/>
										<IconButton
											icon={RefreshCw}
											label={copy.actionRedraw}
											size="sm"
											onClick={() => setTileAction(copy.actionRedraw)}
											data-testid="kit-tile-action-redraw"
										/>
									</TileActions>
								}
								testId="kit-tile-expression"
							/>
							{caption(copy.captions.expression)}
						</div>
						{TILE_DEMOS.map((demo) => (
							<div className={styles.tileDemo} key={demo.testId}>
								<Tile
									variant={demo.variant}
									src={demo.src}
									alt={copy.captions[demo.caption]}
									stripAspect={demo.stripAspect}
									coverSize={demo.coverSize}
									avatarSize={demo.avatarSize}
									testId={demo.testId}
								/>
								{caption(copy.captions[demo.caption])}
							</div>
						))}
						<div className={styles.tileDemo}>
							<Tile
								variant="expression"
								src={artExpression}
								alt={copy.captions.selectable}
								selected={selected}
								onClick={() => setSelected((v) => !v)}
								testId="kit-tile-selectable"
							/>
							<p
								className={styles.tileCaption}
								data-testid="kit-tile-selected-state"
							>
								{selected
									? copy.captions.selectedOn
									: copy.captions.selectedOff}
							</p>
						</div>
					</div>
					<p className={styles.note} data-testid="kit-tile-action-state">
						{tileAction ? copy.lastTileAction(tileAction) : copy.tileActionIdle}
					</p>
				</section>

				{/* 图格网格：auto-fill，列数随窗口宽度增加 */}
				<section className={styles.sec} data-testid="kit-t1-sec-grid">
					<SectionLabel>{copy.gridExpr}</SectionLabel>
					<TileGrid cell="expression" testId="kit-tile-grid-expr">
						{EXPR_TILE_IDS.map((id) => (
							<Tile
								key={id}
								variant="expression"
								src={artExpression}
								alt={`${copy.t1Title} · ${id}`}
								testId={`kit-grid-expr-${id}`}
							/>
						))}
					</TileGrid>
					<SectionLabel>{copy.gridScene}</SectionLabel>
					<TileGrid cell="scene" testId="kit-tile-grid-scene">
						{SCENE_TILE_IDS.map((id) => (
							<Tile
								key={id}
								variant="scene"
								src={artScene}
								alt={`${copy.captions.scene} · ${id}`}
								testId={`kit-grid-scene-${id}`}
							/>
						))}
					</TileGrid>
				</section>

				{/* 制作组头像与作品封面 */}
				<section className={styles.sec} data-testid="kit-t1-sec-crew">
					<SectionLabel>{copy.secCrew}</SectionLabel>
					<div className={styles.crewRow}>
						{CREW_ROLE_IDS.map((role, index) => (
							<div className={styles.crewItem} key={role}>
								<RoleAvatar
									role={role}
									size="md"
									testId={`kit-role-avatar-${role}`}
								/>
								<span className={styles.tileCaption}>
									{copy.captions.crew[index]}
								</span>
							</div>
						))}
						<div className={styles.crewItem}>
							<RoleAvatar
								role={PAINTER_ROLE}
								size="sm"
								testId="kit-role-avatar-sm"
							/>
							<span className={styles.tileCaption}>24</span>
						</div>
						<div className={styles.crewItem}>
							<RoleAvatar
								role={PAINTER_ROLE}
								size="lg"
								testId="kit-role-avatar-lg"
							/>
							<span className={styles.tileCaption}>56</span>
						</div>
					</div>
					<div className={styles.coverRow}>
						<div className={styles.crewItem}>
							<WorkCover
								seed="fogport"
								coverUrl={artPortrait}
								title={copy.workTitle}
								size="sm"
								testId="kit-workcover-sm"
							/>
							<span className={styles.tileCaption}>
								{copy.captions.coverSm}
							</span>
						</div>
						<div className={styles.crewItem}>
							<WorkCover
								seed="fogport"
								coverUrl={artScene}
								title={copy.workTitle}
								size="notice"
								testId="kit-workcover-notice"
							/>
							<span className={styles.tileCaption}>
								{copy.captions.coverNotice}
							</span>
						</div>
						<div className={styles.crewItem}>
							<span className={styles.coverCard}>
								<WorkCover
									seed="fogport"
									coverUrl={artPortrait}
									title={copy.workTitle}
									size="fill"
									testId="kit-workcover-fill"
								/>
							</span>
							<span className={styles.tileCaption}>
								{copy.captions.coverFill}
							</span>
						</div>
					</div>
				</section>

				{/* 主图与地点上限 */}
				<section className={styles.sec} data-testid="kit-t1-sec-zoom">
					<SectionLabel>{copy.secZoom}</SectionLabel>
					<ZoomImage
						src={artScene}
						alt={copy.captions.zoomScene}
						cap="default"
						zoomable
						caption={copy.captions.zoomScene}
						testId="kit-zoom-default"
					/>
					<ZoomImage
						src={artLocation}
						alt={copy.captions.zoomLocation}
						cap="location"
						caption={copy.captions.zoomLocation}
						testId="kit-zoom-location"
					/>
				</section>
			</div>
		</StandardPage>
	)
}

type WorkbenchTab = 'workbench' | 'errorfit' | 'stage'

/** T2 工作台页：三列滚动 + 1600 右列收起回流 + 素材出错一屏布局 + 1440 断点。 */
export function WorkbenchLayoutView({ lang }: { lang: GalleryLang }) {
	const copy = COPY[lang]
	const [tab, setTab] = useState<WorkbenchTab>('workbench')
	const [navSel, setNavSel] = useState(2)
	const [outfitSel, setOutfitSel] = useState(0)
	const [stageOpen, setStageOpen] = useState(false)

	useEffect(() => {
		if (!stageOpen) return
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') setStageOpen(false)
		}
		document.addEventListener('keydown', onKey)
		return () => document.removeEventListener('keydown', onKey)
	}, [stageOpen])

	const navRows = Array.from({ length: 24 }, (_, i) => {
		const chapter = Math.floor(i / 3) + 1
		const scene = (i % 3) + 1
		return {
			num: `${chapter}-${scene}`,
			title: copy.chapterTitle(chapter, copy.chapterTitles[chapter - 1] ?? ''),
			subtitle: `${copy.sceneNames[scene - 1]} · ${
				copy.sceneStatus[(chapter + scene) % 3]
			}`,
		}
	})

	return (
		<>
			<WorkbenchPage
				title={copy.t2Title}
				titleLabel={copy.t2Title}
				context={copy.t2Context}
				onBack={() => undefined}
				backLabel={copy.t2Back}
				tabs={
					<SegmentedTabs
						items={[
							{
								value: 'workbench' as const,
								label: copy.tabWorkbench,
								testId: 'kit-t2-tab-workbench',
							},
							{
								value: 'errorfit' as const,
								label: copy.tabErrorfit,
								testId: 'kit-t2-tab-errorfit',
							},
							{
								value: 'stage' as const,
								label: copy.tabStage,
								testId: 'kit-t2-tab-stage',
							},
						]}
						value={tab}
						onChange={setTab}
						ariaLabel={copy.t2Context}
						size="sm"
					/>
				}
				actions={
					<Button
						variant="primary"
						size="sm"
						icon={Save}
						data-testid="kit-t2-save"
					>
						{copy.t2Save}
					</Button>
				}
				rail={
					<FlowRail
						items={FLOW_STAGE_IDS.map((id, index) => ({
							id,
							label: copy.railStages[index] ?? id,
							status:
								index < 4
									? ('done' as const)
									: index === 4
										? ('current' as const)
										: ('upcoming' as const),
						}))}
						ariaLabel={copy.railStages.join(' · ')}
					/>
				}
				testId="kit-t2-page"
				headerTestId="kit-t2-header"
				panelTestId="kit-t2-panel"
			>
				{tab === 'workbench' ? (
					<>
						<Pane
							width={240}
							testId="kit-pane-left"
							viewportTestId="kit-pane-left-vp"
							ariaLabel={copy.navSection}
						>
							<SectionLabel>{copy.navSection}</SectionLabel>
							<div className={styles.rows}>
								{navRows.map((row, index) => (
									<ListRow
										key={row.num}
										leading={<span className={styles.rowNum}>{row.num}</span>}
										title={row.title}
										subtitle={row.subtitle}
										interactive
										selected={navSel === index}
										onClick={() => setNavSel(index)}
										testId={`kit-nav-row-${index + 1}`}
									/>
								))}
							</div>
						</Pane>
						<Pane
							width="main"
							testId="kit-pane-main"
							viewportTestId="kit-pane-main-vp"
							collapsedAside={
								<div
									className={styles.chipBar}
									data-testid="kit-collapsed-aside-1600"
								>
									<Chip>{copy.collapsedAside}</Chip>
								</div>
							}
							collapsedAsideBelow={1600}
						>
							<ReadingColumn width={820} testId="kit-reading-820">
								<SectionLabel>{copy.profileSection}</SectionLabel>
								<div className={styles.profileHead}>
									<Tile
										variant="portrait"
										src={artPortrait}
										alt={copy.t2Title}
										testId="kit-profile-portrait"
									/>
									<div className={styles.profileFields}>
										{copy.kvRows.map(([label, value]) => (
											<KvRow key={label} label={label}>
												{value}
											</KvRow>
										))}
									</div>
								</div>
								<SectionLabel>{copy.exprSection}</SectionLabel>
								<TileGrid cell="expression">
									{EXPR_TILE_IDS.slice(0, 6).map((id) => (
										<Tile
											key={id}
											variant="expression"
											src={artExpression}
											alt={`${copy.t2Title} · ${id}`}
										/>
									))}
								</TileGrid>
								{copy.bio.map((para) => (
									<p className={styles.bio} key={para}>
										{para}
									</p>
								))}
							</ReadingColumn>
							{/* 非限宽图格带：列数随主列实际宽度增长（断点校验锚点）。 */}
							<div className={styles.sec} data-testid="kit-pane-grid">
								<SectionLabel>{copy.gridScene}</SectionLabel>
								<TileGrid cell="scene" testId="kit-pane-grid-scene">
									{SCENE_TILE_IDS.map((id) => (
										<Tile
											key={id}
											variant="scene"
											src={artScene}
											alt={`${copy.captions.scene} · ${id}`}
											testId={`kit-pane-scene-${id}`}
										/>
									))}
								</TileGrid>
								<SectionLabel>{copy.gridExpr}</SectionLabel>
								<TileGrid cell="expression" testId="kit-pane-grid-expr">
									{PANE_EXPR_IDS.map((id) => (
										<Tile
											key={id}
											variant="expression"
											src={artExpression}
											alt={`${copy.t2Title} · ${id}`}
										/>
									))}
								</TileGrid>
							</div>
						</Pane>
						<Pane
							width={300}
							collapseBelow={1600}
							testId="kit-pane-right-1600"
							viewportTestId="kit-pane-right-1600-vp"
							ariaLabel={copy.outfitsSection}
						>
							<SectionLabel>{copy.outfitsSection}</SectionLabel>
							<div className={styles.rows}>
								{copy.outfitNames.map((name, index) => (
									<div className={styles.tileDemo} key={name}>
										<Tile
											variant="expression"
											src={artExpression}
											alt={name}
											selected={outfitSel === index}
											onClick={() => setOutfitSel(index)}
											testId={`kit-outfit-${index + 1}`}
										/>
										<p className={styles.tileCaption}>{name}</p>
									</div>
								))}
							</div>
							<SectionLabel>{copy.relatedSection}</SectionLabel>
							<div className={styles.rows}>
								{OUTFIT_ROLES.map((role) => (
									<div className={styles.relatedRow} key={role}>
										<RoleAvatar role={role} size="sm" />
										<span className={styles.relatedName}>
											{copy.captions.crew[CREW_ROLE_IDS.indexOf(role)]}
										</span>
										<StatusWord tone="neutral">·</StatusWord>
										<span className={styles.relatedMeta}>{copy.t2Context}</span>
									</div>
								))}
							</div>
							<SectionLabel>{copy.appearsSection}</SectionLabel>
							<div className={styles.rows}>
								{copy.appears.map((line) => (
									<p className={styles.note} key={line}>
										{line}
									</p>
								))}
							</div>
						</Pane>
					</>
				) : null}

				{tab === 'errorfit' ? (
					<>
						<Pane
							width={240}
							testId="kit-pane-error-left"
							viewportTestId="kit-pane-error-left-vp"
							ariaLabel={copy.errSection}
						>
							<SectionLabel>{copy.errSection}</SectionLabel>
							<div className={styles.rows}>
								{copy.errItems.map((item, index) => (
									<ListRow
										key={item.title}
										leading={<span className={styles.rowNum}>{index + 1}</span>}
										title={item.title}
										subtitle={item.subtitle}
										interactive
										selected={index === 0}
										testId={`kit-err-row-${index + 1}`}
									/>
								))}
							</div>
						</Pane>
						<Pane
							width="main"
							scroll={false}
							testId="kit-pane-error-main"
							ariaLabel={copy.errScene}
						>
							<ReadingColumn width={820} fillHeight testId="kit-reading-error">
								<div className={styles.errorCol}>
									<section className={styles.sec}>
										<SectionLabel>{copy.errScene}</SectionLabel>
										<div className={styles.stripRow}>
											<Tile
												variant="strip"
												stripAspect="scene"
												src={artError}
												alt={copy.errItems[0]?.title}
												invalid
												testId="kit-err-strip-failed"
											/>
											<Tile
												variant="strip"
												stripAspect="cast"
												src={artExpression}
												alt={copy.t2Title}
												testId="kit-err-strip-cast"
											/>
											<Tile
												variant="strip"
												stripAspect="scene"
												src={artScene}
												alt={copy.errItems[1]?.title}
												testId="kit-err-strip-bg"
											/>
										</div>
									</section>
									<Banner
										kind="error"
										action={
											<Button
												variant="ghost"
												size="sm"
												data-testid="kit-err-ask"
											>
												{copy.errAsk}
											</Button>
										}
										testId="kit-err-banner"
									>
										{copy.errBanner}
									</Banner>
									<ZoomImage
										src={artError}
										alt={copy.errItems[0]?.title ?? ''}
										cap="remaining"
										testId="kit-zoom-remaining"
									/>
									<div className={styles.spread}>
										<span className={styles.note}>{copy.errUsage}</span>
									</div>
								</div>
							</ReadingColumn>
						</Pane>
						<Pane
							width={260}
							collapseBelow={1440}
							testId="kit-pane-right-1440"
							viewportTestId="kit-pane-right-1440-vp"
							ariaLabel={copy.errActionsTitle}
						>
							<SectionLabel>{copy.errActionsTitle}</SectionLabel>
							<div className={styles.actionStack}>
								{copy.errActions.map((action) => (
									<div className={styles.actionItem} key={action.label}>
										<Button
											variant={action.primary ? 'primary' : 'secondary'}
											size="sm"
											className={styles.actionBtn}
										>
											{action.label}
										</Button>
										<p className={styles.note}>{action.desc}</p>
									</div>
								))}
							</div>
						</Pane>
					</>
				) : null}

				{tab === 'stage' ? (
					<Pane width="main" testId="kit-pane-stage">
						<div className={styles.stageWrap}>
							<SectionLabel>{copy.stagePreview}</SectionLabel>
							<div className={styles.stageFrame} data-testid="kit-stage-frame">
								<StageShell contained testId="kit-stage-contained">
									<StageScene copy={copy} />
								</StageShell>
							</div>
							<Button
								variant="primary"
								icon={MonitorPlay}
								onClick={() => setStageOpen(true)}
								data-testid="kit-stage-open"
							>
								{copy.stageOpen}
							</Button>
							<p className={styles.note}>{copy.stageHint}</p>
						</div>
					</Pane>
				) : null}
			</WorkbenchPage>

			{stageOpen ? (
				<StageShell testId="kit-stage-fullscreen">
					<StageScene copy={copy} />
					<div className={styles.stageClose}>
						<IconButton
							icon={X}
							label={copy.stageClose}
							variant="ghost"
							onClick={() => setStageOpen(false)}
							data-testid="kit-stage-close"
						/>
					</div>
				</StageShell>
			) : null}
		</>
	)
}

/** 舞台内演示内容：场景图 + 底部渐变对话条。 */
function StageScene({ copy }: { copy: ViewsCopy }) {
	return (
		<div className={styles.stageInner}>
			<img
				className={styles.stageBg}
				src={artScene}
				alt=""
				aria-hidden="true"
			/>
			<div className={styles.stageDialog}>
				<div className={styles.stageSpeaker}>{copy.stageSpeaker}</div>
				<div className={styles.stageText}>{copy.stageLine}</div>
			</div>
		</div>
	)
}
