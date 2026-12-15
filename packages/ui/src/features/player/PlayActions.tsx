import type { DecisionRef, MessageFocusDto } from '@novelive/creator/contract'
import { Check, Layers, MessageCircle, NotebookPen, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { humanizeError } from '../../format/errors'
import { scoped } from '../../i18n'
import {
	Button,
	CREW_ROLE_META,
	IconButton,
	ScrollArea,
	useToast,
} from '../../kit'
import { openItems } from '../sessions'

const t = scoped('player')

export function PlayActions({
	workId,
	chapterId,
	publicationId,
	open,
	ask,
	close,
	edit,
	layers,
}: {
	workId: string
	chapterId: string
	publicationId?: string | null
	open: boolean
	ask: (
		focus?: MessageFocusDto,
		role?: 'producer' | 'writer' | 'director' | 'painter' | 'art_supervisor',
	) => void
	close: () => void
	edit: () => void
	layers: MessageFocusDto[]
}) {
	const toast = useToast()
	const [layerFocus, setLayerFocus] = useState<MessageFocusDto>()
	const [gate, setGate] = useState<DecisionRef>()
	const approved = useRef<string | undefined>(undefined)
	const [saving, setSaving] = useState(false)
	const [pendingLayer, setPendingLayer] = useState<string>()
	const active = useRef({ open, workId, chapterId, publicationId, layers })
	useEffect(() => {
		active.current = { open, workId, chapterId, publicationId, layers }
		return () => {
			active.current = { ...active.current, open: false }
		}
	}, [open, workId, chapterId, publicationId, layers])

	async function askLayer(layer: MessageFocusDto) {
		const target = active.current
		const { assetId } = layer
		if (!assetId || !target.publicationId) return
		setPendingLayer(assetId)
		const current = () => {
			const latest = active.current
			return (
				latest.open &&
				latest.workId === target.workId &&
				latest.chapterId === target.chapterId &&
				latest.publicationId === target.publicationId &&
				latest.layers.some(
					(item) =>
						item.assetId === assetId &&
						item.sceneId === layer.sceneId &&
						item.sentenceId === layer.sentenceId,
				)
			)
		}
		try {
			const [published, { asset }] = await Promise.all([
				window.novelive.call('production.playerChapter', {
					workId: target.workId,
					chapterId: target.chapterId,
				}).promise,
				window.novelive.call('bibleAssets.get', {
					workId: target.workId,
					assetId,
				}).promise,
			])
			if (!current()) return
			const resource = published.registry.entries.find(
				(entry) => entry.id === assetId,
			)
			// The publication cache path is addressed by the actual bytes. A
			// formal asset updated elsewhere is not the layer being played.
			const version = resource?.path.match(
				/^player\/([a-f0-9]{64})\.[^/]+$/i,
			)?.[1]
			if (
				published.publication?.publicationId !== target.publicationId ||
				!asset?.currentContent ||
				!version ||
				version !== asset.currentContent.contentId
			) {
				toast(t('本章已经更新，请重新查看。'))
				return
			}
			const selected: MessageFocusDto = {
				...layer,
				objectRevision: asset.revision,
				contentRef: asset.currentContent,
			}
			setLayerFocus(selected)
			ask(selected)
		} catch (error) {
			if (current()) toast(humanizeError(error).message)
		} finally {
			setPendingLayer(undefined)
		}
	}
	useEffect(() => {
		let revision = 0
		const refresh = () => {
			const ticket = ++revision
			void openItems(workId).then(
				(items) => {
					if (ticket === revision)
						setGate(
							items.find(
								({ decisionRef: ref, chapterId: id, ownerRoute }) =>
									ref?.decisionKind === 'playtest' &&
									`${ref.itemId}:${ref.resultRevision}` !== approved.current &&
									ref.allowedActions.includes('approve') &&
									(ref.target.chapterId ??
										id ??
										ownerRoute.chapterId ??
										ref.target.id) === chapterId,
							)?.decisionRef,
						)
				},
				(cause) => {
					if (ticket === revision) toast(humanizeError(cause).message)
				},
			)
		}
		refresh()
		const off = window.novelive.on('event', ({ event }) => {
			if (
				(event.type === 'crew.itemsChanged' ||
					event.type === 'crew.decisionChanged') &&
				event.payload.workId === workId
			)
				refresh()
		})
		return () => {
			revision++
			off()
		}
	}, [workId, chapterId, toast])
	async function approve(ref: DecisionRef) {
		setSaving(true)
		try {
			const current = await window.novelive.call('workflow.publication', {
				workId,
				chapterId,
			}).promise
			if (
				!current.playable ||
				!publicationId ||
				publicationId !== current.publicationId
			) {
				toast(t('本章已经更新，请重新查看。'))
				return
			}
			const { proposalId, gateId, itemId, partId, target, resultRevision } = ref
			await window.novelive.call('session.proposal.resolve', {
				workId,
				proposalId,
				gateId,
				itemId,
				partId,
				target,
				expectedRevision: resultRevision,
				decision: 'approve',
				selection: { publicationId },
				decisionId: crypto.randomUUID(),
			}).promise
			approved.current = `${itemId}:${resultRevision}`
			setGate(undefined)
			toast(t('已确认本章'))
		} catch (error) {
			toast(humanizeError(error).message)
		} finally {
			setSaving(false)
		}
	}
	return (
		<div className="play-play-actions" data-panel={open || undefined}>
			{open ? (
				<>
					<div className="play-focus-row">
						<Button
							size="sm"
							variant={layerFocus ? 'ghost' : 'secondary'}
							aria-pressed={!layerFocus}
							onClick={() => {
								setLayerFocus(undefined)
								ask()
							}}
						>
							{t('当前句')}
						</Button>
						<IconButton
							size="sm"
							icon={X}
							label={t('关闭会话')}
							onClick={() => {
								setLayerFocus(undefined)
								close()
							}}
						/>
					</div>
					<div className="play-focus-roles">
						{(layerFocus
							? (['painter', 'art_supervisor'] as const)
							: (['writer', 'director'] as const)
						).map((role) => (
							<Button
								key={role}
								size="sm"
								variant="ghost"
								onClick={() => ask(layerFocus, role)}
							>
								{CREW_ROLE_META[role].label}
							</Button>
						))}
					</div>
					{layers.length > 0 && (
						<>
							<span className="play-layer-title">
								<Layers size={14} strokeWidth={1.8} aria-hidden="true" />
								{t('舞台图层')}
							</span>
							<ScrollArea>
								<div className="play-layer-list">
									{layers.map((layer) => (
										<Button
											key={layer.id}
											disabled={pendingLayer !== undefined}
											variant={
												layerFocus?.id === layer.id ? 'secondary' : 'ghost'
											}
											aria-pressed={layerFocus?.id === layer.id}
											size="sm"
											onClick={() => void askLayer(layer)}
										>
											{layer.label}
										</Button>
									))}
								</div>
							</ScrollArea>
						</>
					)}
				</>
			) : (
				<>
					<IconButton
						className="play-action"
						icon={MessageCircle}
						label={t('问制作组')}
						onClick={() => {
							setLayerFocus(undefined)
							ask()
						}}
					/>
					<IconButton
						className="play-action"
						icon={NotebookPen}
						label={t('去剧本')}
						onClick={edit}
					/>
					{gate && publicationId && (
						<Button
							size="sm"
							variant="ghost"
							icon={Check}
							className="play-action play-approve"
							loading={saving}
							onClick={() => void approve(gate)}
						>
							{t('确认本章')}
						</Button>
					)}
				</>
			)}
		</div>
	)
}
