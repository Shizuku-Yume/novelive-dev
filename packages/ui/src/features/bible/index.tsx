import type {
	MessageFocusDto,
	SessionCitation,
} from '@novelive/creator/contract'
import {
	BookOpen,
	Check,
	MessageCircle,
	Palette,
	Play,
	Quote,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { humanizeError } from '../../format/errors'
import { scoped } from '../../i18n'
import {
	Button,
	ChapterNav,
	DataTable,
	Details,
	ErrorNotice,
	ExpandableSearch,
	KvRow,
	Pane,
	ScrollArea,
	SegmentedTabs,
	SelectionToolbar,
	Skeleton,
	StatusWord,
	Tile,
	WorkbenchPage,
} from '../../kit'
import type { LibrarySelection } from '../library'
import { display, useSessions } from '../sessions'
import { call, type Series, Source, SourceLink } from '../source'
import { ArtView, References } from './Art'
import {
	type Archive,
	type Art,
	type Detail,
	image,
	readArchive,
	readArt,
	type Scope,
} from './api'
import s from './Bible.module.css'

const t = scoped('bible')

const sections = () => [
	{ value: 'people', label: t('角色') },
	{ value: 'places', label: t('地点') },
	{ value: 'gallery', label: t('插图') },
	{ value: 'style', label: t('画风') },
	{ value: 'world', label: t('世界与术语') },
	{ value: 'source', label: t('原文') },
	{ value: 'pending', label: t('待确认') },
]
const worldSections = () => [t('世界观'), t('术语'), t('译名表')]
const levels = () => ({
	work: t('本作品'),
	volume: t('本卷'),
	series: t('系列'),
})
const byOwner = (entry: Art, id: string) => entry.assetId.split('/')[0] === id
const withoutMarkup = (value: string) =>
	value.replace(/\{\/?(?:ruby|speed|em)(?:[:= ][^}]*)?\}/g, '')
type Person = Archive['bible']['character'][number]

type Selected = {
	focus: MessageFocusDto
	citation: SessionCitation
	x: number
	y: number
}

function useBibleSelection(
	data: Archive | undefined,
	focus: MessageFocusDto,
	through: string,
) {
	const fields = useRef(new WeakMap<Element, MessageFocusDto>())
	const [selection, select] = useState<Selected>()
	const { open, active } = useSessions()
	const text = (value: string | undefined, field: string, object = focus) =>
		value && (
			<span
				ref={(el) => {
					if (el) fields.current.set(el, { ...object, field })
				}}
			>
				{value}
			</span>
		)
	useEffect(() => {
		if (!data) return
		const { revision, volumeId } = data
		function changed() {
			const selection = document.getSelection()
			const range = selection?.rangeCount ? selection.getRangeAt(0) : undefined
			const element =
				range?.startContainer instanceof Element
					? range.startContainer
					: range?.startContainer.parentElement
			const subject = element && fields.current.get(element)
			if (
				!range ||
				!element ||
				!subject ||
				!element.contains(range.endContainer) ||
				!range.toString().trim()
			) {
				select(undefined)
				return
			}
			const prefix = range.cloneRange()
			prefix.selectNodeContents(element)
			prefix.setEnd(range.startContainer, range.startOffset)
			const startOffset = prefix.toString().length
			const excerpt = range.toString()
			const rect = range.getBoundingClientRect()
			select({
				focus: { ...subject, objectRevision: revision },
				citation: {
					label: [subject.label, subject.field].join(' · '),
					excerpt,
					startOffset,
					endOffset: startOffset + excerpt.length,
					target: {
						kind: subject.kind,
						id: subject.id,
						revision,
						volumeId,
						chapterId: subject.chapterId,
					},
				},
				x: rect.left + rect.width / 2,
				y: rect.top,
			})
		}
		document.addEventListener('selectionchange', changed)
		window.addEventListener('resize', changed)
		document.addEventListener('scroll', changed, true)
		return () => {
			document.removeEventListener('selectionchange', changed)
			document.removeEventListener('scroll', changed, true)
			window.removeEventListener('resize', changed)
		}
	}, [data])
	function discuss(ask: boolean) {
		if (!selection || !data) return
		const { workId } = data
		const conversation = !ask && active?.workId === workId ? active : undefined
		const { focus, citation } = selection
		open({
			workId,
			role: conversation?.role ?? 'producer',
			sessionId: conversation?.sessionId,
			anchorKind: conversation?.anchorKind,
			anchorId: conversation?.anchorId,
			focus,
			page: { workId, view: 'bible', focus, chapterId: through || undefined },
			citations: [citation],
		})
		document.getSelection()?.removeAllRanges()
		select(undefined)
	}
	return {
		text,
		toolbar: (
			<SelectionToolbar
				open={!!selection}
				x={selection?.x}
				y={selection?.y}
				testId="bible-selection"
			>
				<Button
					size="sm"
					variant="ghost"
					icon={MessageCircle}
					onMouseDown={(event) => event.preventDefault()}
					onClick={() => discuss(true)}
				>
					{t('问制作组')}
				</Button>
				<Button
					size="sm"
					variant="ghost"
					icon={Quote}
					onMouseDown={(event) => event.preventDefault()}
					onClick={() => discuss(false)}
				>
					{t('引用到对话')}
				</Button>
			</SelectionToolbar>
		),
	}
}

export function BibleLink() {
	const go = useNavigate()
	const { pathname } = useLocation()
	return (
		<Button
			icon={BookOpen}
			size="sm"
			variant="ghost"
			className={s.link}
			aria-current={pathname === '/bible' ? 'page' : undefined}
			onClick={() => go('/bible')}
		>
			{t('设定集')}
		</Button>
	)
}
export function PlayLink({ workId }: { workId: string }) {
	const go = useNavigate()
	return (
		<Button
			className={s.link}
			icon={Play}
			size="sm"
			variant="ghost"
			onClick={() => go('/player', { state: { player: { workId } } })}
		>
			{t('试玩')}
		</Button>
	)
}

type Switcher = { onSelectWork: (work: LibrarySelection) => void }
export function Bible({
	selectedWork,
	onSelectWork,
}: { selectedWork?: LibrarySelection } & Switcher) {
	return selectedWork && !selectedWork.imported ? (
		<Book work={selectedWork} onSelectWork={onSelectWork} />
	) : (
		<Navigate to="/" replace />
	)
}
function Book({ work, onSelectWork }: { work: LibrarySelection } & Switcher) {
	const workId = work.workId
	const [series, setSeries] = useState<Series>()
	const [through, setThrough] = useState('')
	const [data, setData] = useState<Archive>()
	const [error, fail] = useState<string>()
	const [version, invalidate] = useState(0)
	const [tab, show] = useState('people')
	const wide = useMemo(() => window.matchMedia('(min-width: 1600px)'), [])
	const [split, setSplit] = useState(wide.matches)
	useEffect(() => {
		const resize = () => setSplit(wide.matches)
		wide.addEventListener('change', resize)
		return () => wide.removeEventListener('change', resize)
	}, [wide])
	const [query, search] = useState('')
	const [object, pick] = useState('')
	const [world, part] = useState(0)
	const refresh = useCallback(() => invalidate((n) => n + 1), [])
	const { open } = useSessions()
	const go = useNavigate()
	const volume = series?.volumes.find((v) =>
		v.works.some((w) => w.workId === workId),
	)
	const current = volume?.works.find((w) => w.workId === workId)
	const chapters = current?.chapters ?? []
	const title = (id?: string) => chapters.find((c) => c.chapterId === id)?.title
	const scope = useMemo<Scope>(
		() => ({
			workId,
			volumeId: volume?.volumeId,
			throughChapterId: through || undefined,
		}),
		[workId, volume?.volumeId, through],
	)
	useEffect(() => {
		let live = true
		void call('crew.series', { workId }).then(
			(value) => {
				if (live) setSeries(value)
			},
			(error) => {
				if (live) fail(humanizeError(error).message)
			},
		)
		const off = window.novelive.on('event', ({ event }) => {
			if (
				(event.type === 'asset.changed' ||
					event.type === 'bible.changed' ||
					event.type === 'asset.candidateCreated') &&
				event.payload.workId === workId
			)
				refresh()
		})
		return () => {
			live = false
			off()
		}
	}, [workId, refresh])
	useEffect(() => {
		if (!scope.volumeId) return
		void version
		let live = true
		fail(undefined)
		void readArchive(scope).then(
			(value) => {
				if (live) setData(value)
			},
			(error) => {
				if (live) fail(humanizeError(error).message)
			},
		)
		return () => {
			live = false
		}
	}, [scope, version])
	const person =
		data?.bible.character.find((c) => c.id === object) ??
		data?.bible.character.find((c) => c.major) ??
		data?.bible.character[0]
	const place =
		data?.bible.location.find((c) => c.id === object) ?? data?.bible.location[0]
	const style =
		data?.bible.style.find((c) => c.id === object) ?? data?.bible.style[0]
	const [library, setLibrary] = useState<{
		name?: string
		version: number
	}>()
	useEffect(() => {
		setLibrary(undefined)
		if (tab !== 'style' || !style) return
		const source = style.source
		if (source ? source.kind !== 'library' : style.noReferenceImage) return
		let live = true
		async function resolve() {
			const reference = await call('styleLibrary.workReference', {
				workId,
			}).catch((error) => {
				if (error?.code !== 'not_found') throw error
				return undefined
			})
			if (source?.kind !== 'library') return reference
			if (
				reference?.styleId === source.styleId &&
				reference.version === source.version
			)
				return reference
			const { styles } = await call('styleLibrary.list', {})
			return {
				name: styles.find((item) => item.id === source.styleId)?.name,
				version: source.version,
			}
		}
		void resolve().then(
			(value) => {
				if (live) setLibrary(value)
			},
			(error) => {
				if (live) fail(humanizeError(error).message)
			},
		)
		return () => {
			live = false
		}
	}, [workId, tab, style])
	const artwork = data?.assets ?? []
	const gallery = artwork.filter(
		(a) => a.kind === 'illustration' || a.kind === 'cg',
	)
	const pending = artwork.filter(
		(a) =>
			a.pendingCount ||
			a.status === 'stale' ||
			a.status === 'needs_attention' ||
			a.status === 'placeholder',
	)
	const currentList = tab === 'gallery' ? gallery : pending
	const visual =
		tab === 'people' && person
			? artwork.filter(
					(a) =>
						byOwner(a, person.id) &&
						(a.kind === 'character' || a.kind === 'expression'),
				)
			: tab === 'places' && place
				? artwork.filter(
						(a) =>
							byOwner(a, place.id) &&
							(a.kind === 'location' || a.kind === 'variant'),
					)
				: tab === 'style'
					? artwork.filter((a) => a.kind === 'style')
					: tab === 'gallery' || tab === 'pending'
						? currentList
						: []
	const art =
		visual.find((a) => a.assetId === object) ??
		visual.find((a) => !a.baseAssetId) ??
		visual[0]
	const [detail, read] = useState<Detail>()
	useEffect(() => {
		read(undefined)
		if (!art) return
		let live = true
		void readArt(scope, art).then(
			(value) => {
				if (live) read(value)
			},
			(error) => {
				if (live) fail(humanizeError(error).message)
			},
		)
		return () => {
			live = false
		}
	}, [scope, art])
	const tabName = sections().find((x) => x.value === tab)?.label
	const artName = (a: Art) => {
		const [owner, look, pose] = a.assetId.split('/')
		const ownerPerson = data?.bible.character.find((p) => p.id === owner)
		const ownerPlace = data?.bible.location.find((p) => p.id === owner)
		if (a.kind === 'expression')
			return (
				ownerPerson?.expressions?.find((x) => x.id === pose)?.description ??
				t('表情')
			)
		if (a.kind === 'character')
			return (
				ownerPerson?.costumes?.find((x) => x.id === look)?.description ??
				t('立绘')
			)
		if (a.kind === 'location' || a.kind === 'variant')
			return (
				ownerPlace?.variants?.find((x) => x.id === look)?.description ??
				t('地点')
			)
		if (a.kind === 'style') return t('画风')
		return [
			a.kind === 'cg' ? t('剧情插图') : t('原书插图'),
			gallery.indexOf(a) + 1,
		].join(' ')
	}
	const glossary = (
		row: Archive['bible']['glossary'][number],
	): MessageFocusDto => ({ kind: 'glossary', id: row.id, label: row.written })
	const term = data?.bible.glossary.find((row) => row.id === object)
	const focus: MessageFocusDto =
		tab === 'people' && person
			? { kind: 'character', id: person.id, label: person.name }
			: tab === 'places' && place
				? { kind: 'location', id: place.id, label: place.name }
				: tab === 'style' && style
					? { kind: 'style', id: style.id, label: t('画风') }
					: tab === 'world' && term
						? glossary(term)
						: art
							? {
									kind: 'asset',
									id: art.assetId,
									assetId: art.assetId,
									contentRef: art.currentContent ?? undefined,
									objectRevision: art.revision,
									label: artName(art),
								}
							: { kind: 'custom', id: workId, label: tabName }
	const { text, toolbar } = useBibleSelection(data, focus, through)
	const ask = (target = focus) =>
		open({
			workId,
			role: 'producer',
			focus: target,
			page: {
				workId,
				view: 'bible',
				focus: target,
				chapterId: through || undefined,
			},
		})
	if (tab === 'source')
		return (
			<Source selectedWork={{ ...work, workId }} back={() => show('people')} />
		)
	const body = data?.bible
	const names = (id: string) => body?.character.find((c) => c.id === id)?.name
	const status = (entry: { conflict?: string; status: string }) => (
		<StatusWord
			tone={
				entry.conflict
					? 'danger'
					: entry.status === 'confirmed'
						? 'success'
						: 'neutral'
			}
		>
			{entry.conflict
				? t('冲突')
				: entry.status === 'confirmed'
					? t('已确认')
					: t('未核对')}
		</StatusWord>
	)
	const empty = <p className={s.hint}>{t('当前范围内暂无记录。')}</p>
	const citations = (
		id: string,
		kind: 'term' | 'translation' | 'evidence' = 'evidence',
	) =>
		data?.citations
			?.filter((row) => row.target.id === id && row.kind === kind)
			.map((row) => (
				<SourceLink
					key={[
						row.target.id,
						row.kind,
						row.citation.anchors[0].originalParagraphId,
						row.citation.startOffset,
						row.citation.endOffset,
					].join(':')}
					workId={workId}
					label={t('查看出处')}
					citation={row.citation}
				/>
			))
	const history = (
		entry: {
			conflict?: string
			changes?: { chapterId: string; value: string }[]
		},
		object = focus,
	) => (
		<>
			{entry.conflict && (
				<KvRow label={t('冲突')}>
					{text(display(entry.conflict, t('待确认')), t('冲突'), object)}
				</KvRow>
			)}
			{entry.changes?.length ? (
				<Details summary={t('变化时间线')}>
					{entry.changes.map((change) => (
						<KvRow
							key={[change.chapterId, change.value].join(':')}
							labelWidth="wide"
							label={title(change.chapterId)}
						>
							{text(change.value, t('变化时间线'), {
								...object,
								chapterId: change.chapterId,
							})}
						</KvRow>
					))}
				</Details>
			) : null}
		</>
	)
	const pictures = (rows: Art[], variant: 'scene' | 'expression') => (
		<div className={s.grid}>
			{rows.map((a) => (
				<ArtView
					key={a.assetId}
					art={a}
					name={artName(a)}
					variant={variant}
					refresh={refresh}
				/>
			))}
		</div>
	)
	const upload = art && (
		<References key={art.assetId} art={art} refresh={refresh} />
	)
	const referenceTiles = detail?.references.map((row) => (
		<Tile
			fit="contain"
			key={row.referenceId}
			variant="expression"
			src={image(row.cachePath)}
			caption={row.note || row.filename}
			alt={t('参考图')}
		/>
	))
	const references = art && (
		<div className={s.references}>
			{upload}
			{!!referenceTiles?.length && (
				<div className={s.grid}>{referenceTiles}</div>
			)}
		</div>
	)
	const related =
		(person &&
			body?.relation.filter(
				(rel) => rel.from === person.id || rel.to === person.id,
			)) ||
		[]
	const hasAside =
		!!detail?.candidates.length ||
		(tab === 'people' && related.length > 0) ||
		!!detail?.uses.length
	const profile = tab === 'people' || tab === 'places'
	const compact = profile && !split
	const aside = hasAside && (
		<div className={s.side}>
			{art && !!detail?.candidates.length && (
				<section>
					<h3>
						{t('新造型候选')}
						{tab === 'pending' && <StatusWord>{t('待确认')}</StatusWord>}
					</h3>
					<div className={s.grid}>
						{detail.candidates.map((c) => (
							<Tile
								fit="contain"
								key={c.candidateId}
								variant={
									art.kind === 'character'
										? compact
											? 'look'
											: 'portrait'
										: art.kind === 'expression'
											? 'expression'
											: 'scene'
								}
								src={image(c.cachePath)}
								alt={t('基于候选修改')}
								onClick={() =>
									go('/redraw', {
										state: { assetId: art.assetId, candidateId: c.candidateId },
									})
								}
							/>
						))}
					</div>
				</section>
			)}
			{tab === 'people' && related.length > 0 && (
				<section>
					<h3>{t('相关角色')}</h3>
					{related.map((row) => {
						const id = row.to === person?.id ? row.from : row.to
						const relation: MessageFocusDto = {
							kind: 'relation',
							id: row.id,
							label: [names(row.from), names(row.to)].join(' · '),
						}
						return (
							<div key={row.id}>
								<Button size="sm" variant="ghost" onClick={() => pick(id)}>
									{names(id) ?? t('角色')}
								</Button>
								{text(row.description, t('相关角色'), relation)}
								{citations(row.id)}
								{history(row, relation)}
							</div>
						)
					})}
				</section>
			)}
			{detail && detail.uses.length > 0 && (
				<section>
					<h3>{t('出现位置')}</h3>
					{Array.from(new Set(detail.uses.map((x) => x.chapterId)), (id) => (
						<div key={id}>
							{title(id)} ·{' '}
							{t('{{count}} 场', {
								count: new Set(
									detail.uses
										.filter((x) => x.chapterId === id)
										.map((x) => x.sceneId),
								).size,
							})}
						</div>
					))}
				</section>
			)}
		</div>
	)
	const mediaRow = (label: string, variant: 'scene' | 'expression') => (
		<>
			{(visual.length > 0 || (compact && hasAside)) && (
				<div className={s.mediaRow}>
					{visual.length > 0 && (
						<section>
							<h3>{label}</h3>
							{pictures(visual, variant)}
						</section>
					)}
					{compact && aside}
					{!!referenceTiles?.length && (
						<section>
							<h3>{t('参考图')}</h3>
							<div className={s.grid}>{referenceTiles}</div>
						</section>
					)}
				</div>
			)}
			{upload}
		</>
	)
	const select = (id: string) => {
		pick(id)
		search('')
	}
	const personRow = (c: Person) => (
		<Button
			variant="unstyled"
			className={s.entry}
			key={c.id}
			aria-pressed={c.id === person?.id}
			onClick={() => select(c.id)}
		>
			<Tile
				fit="cover"
				variant="avatar"
				fallback={<span aria-hidden="true">{Array.from(c.name)[0]}</span>}
				src={image(
					artwork.find((a) => byOwner(a, c.id) && a.kind === 'character')
						?.cachePath,
				)}
			/>
			<span>
				{c.name}
				<small>{title(c.firstSeenChapter)}</small>
			</span>
		</Button>
	)
	const matches =
		body?.character.filter((c) =>
			[c.name, c.originalName, ...c.aliases].some((x) =>
				x?.toLowerCase().includes(query.toLowerCase()),
			),
		) ?? []
	const cutoff = (id: string) => {
		if (id === through) return
		setData(undefined)
		setThrough(id)
		select('')
	}
	const index = (
		<Pane width={240} padding="compact" contentClassName={s.index}>
			{series && series.volumes.flatMap((v) => v.works).length > 1 && (
				<nav aria-label={t('分卷')}>
					<h3>{t('分卷')}</h3>
					<ScrollArea className={s.volumeList}>
						{series.volumes.flatMap((vol) =>
							vol.works.map((project) => (
								<Button
									key={project.workId}
									variant="unstyled"
									className={s.entry}
									aria-pressed={project.workId === workId}
									onClick={() => {
										if (project.workId === workId) return
										setData(undefined)
										onSelectWork({
											workId: project.workId,
											imported: false,
											title: project.title,
											volumeTitle: vol.title,
											published: project.chapters.filter((c) => c.published)
												.length,
											chapters: project.chapters.length,
										})
										setThrough('')
										select('')
									}}
								>
									{vol.title && vol.title !== project.title
										? [vol.title, project.title].join(' · ')
										: project.title}
								</Button>
							)),
						)}
					</ScrollArea>
				</nav>
			)}
			{volume && chapters.length > 0 && (
				<nav aria-label={t('截至章节')}>
					<ScrollArea className={s.chapterList}>
						<ChapterNav
							height="auto"
							volumes={[
								{
									volumeId: volume.volumeId,
									title: t('截至章节'),
									meta: (
										<Button
											variant="ghost"
											size="sm"
											icon={through ? undefined : Check}
											aria-pressed={!through}
											onClick={() => cutoff('')}
										>
											{t('全部章节')}
										</Button>
									),
									chapters: chapters.map(({ chapterId, title }) => ({
										chapterId,
										title,
										numberLabel: '',
									})),
								},
							]}
							activeChapterId={through}
							onSelectChapter={cutoff}
						/>
					</ScrollArea>
				</nav>
			)}
			{tab === 'people' &&
				[true, false].map((major) => {
					const group = matches.filter((c) => !!c.major === major)
					return (
						group.length > 0 && (
							<section key={String(major)}>
								<h3>{major ? t('主要角色') : t('其他角色')}</h3>
								{group.map(personRow)}
							</section>
						)
					)
				})}
			{tab === 'places' &&
				body?.location.map((row) => {
					const thumb = artwork.find(
						(a) => byOwner(a, row.id) && a.kind === 'location',
					)?.cachePath
					return (
						<Button
							variant="unstyled"
							key={row.id}
							className={s.entry}
							aria-pressed={place?.id === row.id}
							onClick={() => select(row.id)}
						>
							{thumb && <Tile variant="thumb" src={image(thumb)} />}
							<span>
								{row.name}
								<small>{title(row.firstSeenChapter)}</small>
							</span>
						</Button>
					)
				})}
			{tab === 'world' &&
				worldSections().map((name, i) => (
					<Button
						variant="unstyled"
						className={s.entry}
						key={name}
						aria-pressed={world === i}
						onClick={() => {
							part(i)
							pick('')
						}}
					>
						{name}
					</Button>
				))}
			{tab === 'style' &&
				body?.style.map((row, index) => (
					<Button
						key={row.id}
						variant="unstyled"
						className={s.entry}
						icon={Palette}
						aria-pressed={row.id === style?.id}
						onClick={() => pick(row.id)}
					>
						{t('画风')} {index + 1}
					</Button>
				))}
			{(tab === 'pending' || tab === 'gallery') && currentList.length > 0 && (
				<h3>
					{tabName} · {currentList.length}
				</h3>
			)}
		</Pane>
	)
	const main = () => {
		if (!body || !data) return <Skeleton />
		if (tab === 'people' && person) {
			const c = person
			const colors = c.appearance?.keyColors
			const source = data.provenance.character[c.id]
			return (
				<>
					<div className={s.profile}>
						{art ? (
							<ArtView
								art={art}
								variant="portrait"
								refresh={refresh}
								name={person.name}
							/>
						) : (
							<Tile variant="portrait" fallback={t('等待')} />
						)}
						<div className={s.facts}>
							<div className={s.tools}>
								<h2>{text(c.name, t('角色'))}</h2>
								{status(c)}
								{citations(c.id)}
								{source && <span className={s.hint}>{levels()[source]}</span>}
							</div>
							{c.originalName && (
								<KvRow label={t('原文名')}>
									{text(c.originalName, t('原文名'))}
								</KvRow>
							)}
							{!!c.aliases.length && (
								<KvRow label={t('别名')}>
									{text(c.aliases.join(' · '), t('别名'))}
								</KvRow>
							)}
							{c.identity && (
								<KvRow label={t('身份')}>{text(c.identity, t('身份'))}</KvRow>
							)}
							{c.personality && (
								<KvRow label={t('性格')}>
									{text(c.personality, t('性格'))}
								</KvRow>
							)}
							{c.speech && (
								<KvRow label={t('说话方式')}>
									{text(c.speech, t('说话方式'))}
								</KvRow>
							)}
							{c.appearance && (
								<KvRow label={t('外貌')}>
									{text(c.appearance.description, t('外貌'))}
								</KvRow>
							)}
							{colors && (
								<KvRow label={t('关键颜色')}>
									{text(
										[colors.hair, colors.eyes, colors.clothing].join(' · '),
										t('关键颜色'),
									)}
								</KvRow>
							)}
							{!!c.appearance?.anchorFeatures?.length && (
								<KvRow label={t('外形锚点')}>
									{text(c.appearance.anchorFeatures.join(' · '), t('外形锚点'))}
								</KvRow>
							)}
						</div>
					</div>
					{history(c)}
					{mediaRow(t('造型与表情'), 'expression')}
					{!!c.addresses?.length && (
						<KvRow label={t('称呼')}>
							{text(
								c.addresses
									.map((r) =>
										[names(r.speakerId), r.name].filter(Boolean).join(' · '),
									)
									.join(' / '),
								t('称呼'),
							)}
						</KvRow>
					)}
					{!!c.knows?.length && (
						<KvRow label={t('已知事实')}>
							{text(c.knows.map((x) => x.fact).join(' · '), t('已知事实'))}
						</KvRow>
					)}
					{c.voice && (
						<Details summary={t('语音例句')}>
							{text(c.voice.notes, t('语音例句'))}
							{c.voice.samples.map((x) => (
								<p key={x.paragraphId}>
									{text(withoutMarkup(x.quote), t('语音例句'))}
								</p>
							))}
						</Details>
					)}
				</>
			)
		}
		if (tab === 'places' && place)
			return (
				<>
					<div className={s.tools}>
						<h2>{text(place.name, t('地点'))}</h2>
						{status(place)}
					</div>
					{art && (
						<ArtView
							variant="location"
							name={place.name}
							art={art}
							refresh={refresh}
						/>
					)}
					<p>{text(place.description, t('地点'))}</p>
					{citations(place.id)}
					{history(place)}
					{mediaRow(t('变体'), 'scene')}
				</>
			)
		if (tab === 'style' && style) {
			const origins = {
				library: t('画风库'),
				illustration: t('原书插图'),
				sample: t('画风样张'),
				none: t('纯文字'),
			}
			const scope = data.provenance.style[style.id]
			const libraryLabel =
				library &&
				[origins.library, library.name, `v${library.version}`]
					.filter(Boolean)
					.join(' · ')
			const kind =
				style.source?.kind ?? (style.noReferenceImage ? 'none' : undefined)
			const source = kind
				? kind === 'library' && libraryLabel
					? libraryLabel
					: origins[kind]
				: [
						scope && levels()[scope],
						!style.references?.length && t('未记录来源类型'),
					]
						.filter(Boolean)
						.join(' · ')
			return (
				<>
					<h2>{t('画风')}</h2>
					{!kind && libraryLabel ? (
						<KvRow label={t('本作所选画风')}>{libraryLabel}</KvRow>
					) : (
						<KvRow label={t('参考来源')}>{source}</KvRow>
					)}
					<p>{text(style.description, t('画风'))}</p>
					{style.narration && <p>{text(style.narration, t('画风'))}</p>}
					{style.supplement && <p>{text(style.supplement, t('画风'))}</p>}
					{style.references?.map((r) => (
						<KvRow
							key={r.path}
							label={
								r.origin === 'original'
									? t('原书插图')
									: r.origin === 'sample'
										? t('画风样张')
										: t('参考图')
							}
						>
							{text(r.description, t('参考图'))}
						</KvRow>
					))}
					{pictures(visual, 'scene')}
					{references}
					{citations(style.id)}
					{history(style)}
				</>
			)
		}
		if (tab === 'world') {
			if (world === 2) {
				if (!body.glossary.length) return empty
				return (
					<DataTable
						testId="translations"
						ariaLabel={t('译名表')}
						rows={body.glossary}
						getRowId={(item) => item.id}
						onRowClick={(row) => pick(row.id)}
						columns={[
							{
								id: 'original',
								header: t('原文'),
								render: (row) => text(row.original, t('原文'), glossary(row)),
							},
							{
								id: 'written',
								header: t('译名'),
								render: (row) => text(row.written, t('译名'), glossary(row)),
							},
							{
								id: 'pronunciation',
								header: t('注音'),
								render: (row) =>
									text(row.pronunciation, t('注音'), glossary(row)),
							},
							{
								id: 'note',
								header: t('备注'),
								render: (row) => (
									<>
										{text(row.note, t('备注'), glossary(row))}
										{citations(row.id, 'translation')}
									</>
								),
							},
						]}
					/>
				)
			}
			if (world === 1)
				return body.glossary.length
					? body.glossary.map((row) => (
							<section key={row.id}>
								<Button variant="ghost" onClick={() => pick(row.id)}>
									{row.written}
								</Button>
								{text(row.note, t('备注'), glossary(row))}
								{citations(row.id, 'term')}
								{citations(row.id)}
								{history(row, glossary(row))}
							</section>
						))
					: empty
			const hasOutline =
				!!data.outline?.overview || !!data.outline?.chapters.length
			if (
				!hasOutline &&
				!body.location.length &&
				!body.relation.length &&
				!body.timeline.length &&
				!body.foreshadowing.length
			)
				return empty
			return (
				<>
					{hasOutline && <h2>{t('分卷大纲')}</h2>}
					{data.outline?.overview && (
						<p>
							{text(data.outline.overview, t('分卷大纲'), {
								kind: 'custom',
								id: data.volumeId,
								label: t('分卷大纲'),
							})}
						</p>
					)}
					{data.outline?.chapters.map((c) => (
						<KvRow
							key={c.chapterId}
							labelWidth="wide"
							label={title(c.chapterId)}
						>
							{text(display(c.progress), t('分卷大纲'), {
								kind: 'chapter',
								id: c.chapterId,
								chapterId: c.chapterId,
								label: title(c.chapterId),
							})}
						</KvRow>
					))}
					{body.location.map((c) => (
						<KvRow key={c.id} label={c.name}>
							{text(c.description, t('地点'), {
								kind: 'location',
								id: c.id,
								label: c.name,
							})}
						</KvRow>
					))}
					{body.relation.map((c) => (
						<KvRow key={c.id} label={[names(c.from), names(c.to)].join(' · ')}>
							{text(c.description, t('相关角色'), {
								kind: 'relation',
								id: c.id,
								label: [names(c.from), names(c.to)].join(' · '),
							})}
						</KvRow>
					))}
					{body.timeline.length > 0 && <h3>{t('时间线')}</h3>}
					{body.timeline.map((c) => (
						<KvRow key={c.id} labelWidth="wide" label={title(c.chapterId)}>
							{text(
								[c.storyTime, c.event].filter(Boolean).join(' '),
								t('时间线'),
								{
									kind: 'timeline',
									id: c.id,
									chapterId: c.chapterId,
									label: title(c.chapterId),
								},
							)}
						</KvRow>
					))}
					{body.foreshadowing.length > 0 && <h3>{t('伏笔')}</h3>}
					{body.foreshadowing.map((c) => (
						<KvRow key={c.id} labelWidth="wide" label={title(c.plantedChapter)}>
							{text(c.description, t('伏笔'), {
								kind: 'foreshadowing',
								id: c.id,
								chapterId: c.plantedChapter,
								label: title(c.plantedChapter),
							})}{' '}
							{title(c.resolvedChapter)}
						</KvRow>
					))}
				</>
			)
		}
		if (tab === 'gallery' || tab === 'pending')
			return (
				<>
					{tab === 'pending' &&
						data.conflicts.map((row) => (
							<div key={row.domain + row.id}>
								{display(row.reason, t('冲突'))}
								<Button
									variant="ghost"
									size="sm"
									onClick={() =>
										ask({
											id: row.id,
											kind: 'custom',
											label: display(row.reason, t('冲突')),
										})
									}
								>
									{t('让制作组改')}
								</Button>
								{citations(row.id)}
							</div>
						))}
					<div className={s.grid}>
						{currentList.map((a) => (
							<ArtView
								key={a.assetId}
								name={artName(a)}
								art={a}
								variant={
									a.kind === 'character'
										? 'portrait'
										: a.kind === 'expression'
											? 'expression'
											: 'scene'
								}
								refresh={refresh}
								selected={a.assetId === art?.assetId}
								select={() => pick(a.assetId)}
							/>
						))}
					</div>
					{!currentList.length &&
						(tab === 'gallery' || !data.conflicts.length) &&
						empty}
				</>
			)
		return empty
	}
	return (
		<WorkbenchPage
			testId="bible"
			title={t('设定集')}
			context={current?.title}
			tabs={
				<SegmentedTabs
					size="sm"
					items={sections()}
					value={tab}
					onChange={(next) => {
						show(next)
						select('')
					}}
				/>
			}
			actions={
				<>
					{tab === 'people' && (body?.character.length ?? 0) > 20 && (
						<ExpandableSearch
							value={query}
							onChange={search}
							ariaLabel={t('搜索角色')}
						/>
					)}
					<Button
						icon={MessageCircle}
						variant="primary"
						size="sm"
						disabled={!data}
						onClick={() => ask()}
					>
						{t('让制作组改')}
					</Button>
				</>
			}
		>
			{index}
			<Pane contentClassName={s.main} viewportTestId="bible-main">
				{error && <ErrorNotice error={{ message: error }} onRetry={refresh} />}
				{main()}
			</Pane>
			{toolbar}
			{profile && split && hasAside && <Pane width={300}>{aside}</Pane>}
			{(tab === 'gallery' || tab === 'pending') && art && (
				<Pane width={300} contentClassName={s.main}>
					<h2>{artName(art)}</h2>
					{tab === 'gallery' && (
						<>
							{art.cachePath && (
								<Tile
									variant="scene"
									fit="contain"
									src={image(art.cachePath)}
									alt={artName(art)}
								/>
							)}
							<KvRow label={t('来源')}>
								{levels()[art.provenance ?? art.scopeLevel]} ·{' '}
								{art.kind === 'illustration' ? t('原书插图') : t('剧情插图')}
							</KvRow>
						</>
					)}
					<StatusWord>
						{
							{
								drawn: tab === 'pending' ? t('当前图：已确认') : t('已确认'),
								pending: t('等待'),
								stale: t('过期'),
								placeholder: t('占位图'),
								needs_attention: t('待确认'),
							}[art.status]
						}
					</StatusWord>
					{aside}
					{references}
				</Pane>
			)}
		</WorkbenchPage>
	)
}
