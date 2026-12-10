import type {
	CrewRoleDto,
	MessageFocusDto,
	SessionStatusDto,
} from '@novelive/creator/contract'
import { Crosshair, ImagePlus, Send, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
	Button,
	FocusChip,
	IconButton,
	ScrollArea,
	StatusTag,
	Textarea,
	TextInput,
} from '../../components'
import { scoped } from '../../i18n'
import styles from './CrewComposer.module.css'
import {
	type FocusCandidate,
	fileToBase64,
	getFocusCategoryLabel,
	getRoleLabel,
	humanizeCrewActionError,
	toAttachmentUrl,
} from './crew-helpers'

const t = scoped('crew')

const IMAGE_MIME_TYPES: Record<string, true> = {
	'image/png': true,
	'image/jpeg': true,
	'image/webp': true,
	'image/gif': true,
}

interface UploadedAttachment {
	relativePath: string
	url: string
	name: string
}

export interface CrewComposerProps {
	workId: string
	role: CrewRoleDto
	sessionId: string | null
	sessionStatus: SessionStatusDto | null
	focus: MessageFocusDto | null
	onFocusChange: (focus: MessageFocusDto | null) => void
	focusCandidates: readonly FocusCandidate[]
	onSend: (params: {
		text: string
		focus: MessageFocusDto | null
		attachmentPaths: string[]
		mode: 'auto' | 'steer' | 'follow_up'
		abortFirst?: boolean
	}) => Promise<void>
}

export function CrewComposer({
	workId,
	role,
	sessionId,
	sessionStatus,
	focus,
	onFocusChange,
	focusCandidates,
	onSend,
}: CrewComposerProps) {
	const [text, setText] = useState('')
	const [attachments, setAttachments] = useState<UploadedAttachment[]>([])
	const [uploading, setUploading] = useState(false)
	const [sending, setSending] = useState(false)
	const [errorText, setErrorText] = useState('')

	// Running intervention choices
	const [painterChoice, setPainterChoice] = useState<
		'interrupt_redraw' | 'next_image'
	>('next_image')
	const [steerMode, setSteerMode] = useState<'steer' | 'follow_up'>('steer')

	// Focus picker state
	const [pickerOpen, setPickerOpen] = useState(false)
	const [pickerSearch, setPickerSearch] = useState('')
	const [atTrigger, setAtTrigger] = useState<{
		startIndex: number
		query: string
	} | null>(null)
	const [highlightedIndex, setHighlightedIndex] = useState(0)

	const fileInputRef = useRef<HTMLInputElement>(null)
	const composerRef = useRef<HTMLDivElement>(null)

	// Close picker on outside click
	useEffect(() => {
		if (!pickerOpen) return
		const handlePointerDown = (event: MouseEvent) => {
			if (
				composerRef.current &&
				!composerRef.current.contains(event.target as Node)
			) {
				setPickerOpen(false)
				setAtTrigger(null)
			}
		}
		window.addEventListener('mousedown', handlePointerDown)
		return () => window.removeEventListener('mousedown', handlePointerDown)
	}, [pickerOpen])

	const prevSessionIdRef = useRef(sessionId)
	useEffect(() => {
		if (prevSessionIdRef.current !== sessionId) {
			prevSessionIdRef.current = sessionId
			setAttachments([])
			setErrorText('')
		}
	}, [sessionId])
	const activeQuery = atTrigger ? atTrigger.query : pickerSearch
	const filteredCandidates = useMemo(() => {
		const q = activeQuery.trim().toLowerCase()
		if (!q) return focusCandidates.slice(0, 40)
		return focusCandidates
			.filter(
				(c) =>
					c.label.toLowerCase().includes(q) ||
					c.category.toLowerCase().includes(q) ||
					(c.subtitle?.toLowerCase().includes(q) ?? false),
			)
			.slice(0, 40)
	}, [activeQuery, focusCandidates])

	const activeFocusThumb = useMemo(() => {
		if (!focus) return undefined
		const matched = focusCandidates.find(
			(c) =>
				(c.focus.kind === focus.kind && c.focus.id === focus.id) ||
				(focus.assetId && c.focus.assetId === focus.assetId),
		)
		return matched?.thumbnailSrc
	}, [focus, focusCandidates])

	const handleSelectCandidate = (candidate: FocusCandidate) => {
		onFocusChange(candidate.focus)
		if (atTrigger) {
			const before = text.slice(0, atTrigger.startIndex)
			const after = text.slice(
				atTrigger.startIndex + 1 + atTrigger.query.length,
			)
			const merged = `${before}${after}`.replace(/\s{2,}/g, ' ').trimStart()
			setText(merged)
			setAtTrigger(null)
		}
		setPickerOpen(false)
		setPickerSearch('')
	}

	const handleTextChange = (nextValue: string) => {
		setText(nextValue)
		const atMatch = /(?:^|\s)@([^\s@]*)$/.exec(nextValue)
		if (atMatch) {
			const query = atMatch[1]
			const startIndex = nextValue.lastIndexOf('@')
			setAtTrigger({ startIndex, query })
			setHighlightedIndex(0)
			setPickerOpen(true)
		} else if (atTrigger) {
			setAtTrigger(null)
			setPickerOpen(false)
		}
	}

	const handleUploadFiles = async (files: File[]) => {
		const images = files.filter((f) => Boolean(IMAGE_MIME_TYPES[f.type]))
		if (images.length === 0) return
		setUploading(true)
		setErrorText('')
		try {
			for (const file of images) {
				if (attachments.length >= 4) break
				const dataBase64 = await fileToBase64(file)
				const uploaded = await window.novelive.call(
					'session.attachment.upload',
					{
						workId,
						filename: file.name || 'reference.png',
						mimeType: file.type || 'image/png',
						dataBase64,
					},
				).promise
				setAttachments((prev) => [
					...prev,
					{
						relativePath: uploaded.relativePath,
						url: toAttachmentUrl(workId, uploaded.relativePath, uploaded.url),
						name: file.name || t('参考图'),
					},
				])
			}
		} catch (cause) {
			setErrorText(humanizeCrewActionError(cause))
		} finally {
			setUploading(false)
		}
	}

	const handleSend = async () => {
		const trimmed = text.trim()
		if (sending || uploading || (!trimmed && attachments.length === 0)) return
		setSending(true)
		setErrorText('')

		const isRunning = sessionStatus === 'running'
		let mode: 'auto' | 'steer' | 'follow_up' = 'auto'
		let abortFirst = false

		if (isRunning) {
			if (role === 'painter') {
				if (painterChoice === 'interrupt_redraw') {
					abortFirst = true
					mode = 'auto'
				} else {
					mode = 'steer'
				}
			} else {
				mode = steerMode
			}
		}

		try {
			await onSend({
				text: trimmed || t('请参考附带图片继续处理。'),
				focus,
				attachmentPaths: attachments.map((a) => a.relativePath),
				mode,
				abortFirst,
			})
			setText('')
			setAttachments([])
			setAtTrigger(null)
			setPickerOpen(false)
		} catch (cause) {
			setErrorText(humanizeCrewActionError(cause))
		} finally {
			setSending(false)
		}
	}

	const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
		if (pickerOpen && filteredCandidates.length > 0) {
			if (event.key === 'ArrowDown') {
				event.preventDefault()
				setHighlightedIndex((i) => (i + 1) % filteredCandidates.length)
				return
			}
			if (event.key === 'ArrowUp') {
				event.preventDefault()
				setHighlightedIndex(
					(i) =>
						(i - 1 + filteredCandidates.length) % filteredCandidates.length,
				)
				return
			}
			if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
				event.preventDefault()
				const chosen = filteredCandidates[highlightedIndex]
				if (chosen) handleSelectCandidate(chosen)
				return
			}
			if (event.key === 'Escape') {
				event.preventDefault()
				setPickerOpen(false)
				setAtTrigger(null)
				return
			}
		}

		if (
			event.key === 'Enter' &&
			!event.shiftKey &&
			!event.nativeEvent.isComposing
		) {
			event.preventDefault()
			void handleSend()
		}
	}

	const isRunning = sessionStatus === 'running'
	const roleLabel = getRoleLabel(role)

	return (
		<div
			ref={composerRef}
			className={styles.composer}
			data-testid="crew-composer"
		>
			<div className={styles.inner}>
				{pickerOpen && (
					<div
						className={styles.pickerPopover}
						role="listbox"
						aria-label={t('选择定位对象')}
						data-testid="crew-focus-picker"
					>
						{!atTrigger && (
							<div className={styles.pickerHeader}>
								<TextInput
									value={pickerSearch}
									onChange={(value) => {
										setPickerSearch(value)
										setHighlightedIndex(0)
									}}
									aria-label={t('搜索定位对象')}
								/>
								<IconButton
									icon={X}
									label={t('关闭定位选择')}
									size={28}
									onClick={() => setPickerOpen(false)}
								/>
							</div>
						)}
						<ScrollArea className={styles.pickerScroll}>
							<div className={styles.pickerList}>
								{filteredCandidates.length === 0 ? (
									<div className={styles.pickerEmpty}>
										{t('没有匹配的章节或设定条目')}
									</div>
								) : (
									filteredCandidates.map((candidate, index) => (
										<button
											key={candidate.key}
											type="button"
											role="option"
											aria-selected={index === highlightedIndex}
											data-highlighted={
												index === highlightedIndex ? 'true' : 'false'
											}
											className={styles.pickerItem}
											onClick={() => handleSelectCandidate(candidate)}
										>
											{candidate.thumbnailSrc && (
												<img
													src={candidate.thumbnailSrc}
													alt={candidate.label}
													className={styles.pickerThumb}
												/>
											)}
											<StatusTag size="sm" tone="neutral">
												{candidate.category}
											</StatusTag>
											<span className={styles.pickerText}>
												<span className={styles.pickerLabel}>
													{candidate.label}
												</span>
												{candidate.subtitle && (
													<span className={styles.pickerSub}>
														{candidate.subtitle}
													</span>
												)}
											</span>
										</button>
									))
								)}
							</div>
						</ScrollArea>
					</div>
				)}

				<div className={styles.topRow}>
					{isRunning && role === 'painter' && (
						<div
							className={styles.modeGroup}
							data-testid="crew-painter-interrupt-choice"
						>
							<button
								type="button"
								className={styles.modeBtn}
								aria-pressed={painterChoice === 'interrupt_redraw'}
								onClick={() => setPainterChoice('interrupt_redraw')}
							>
								{t('打断重画')}
							</button>
							<button
								type="button"
								className={styles.modeBtn}
								aria-pressed={painterChoice === 'next_image'}
								onClick={() => setPainterChoice('next_image')}
							>
								{t('下一张生效')}
							</button>
						</div>
					)}

					{isRunning && role !== 'painter' && (
						<div className={styles.modeGroup} data-testid="crew-steer-mode">
							<button
								type="button"
								className={styles.modeBtn}
								aria-pressed={steerMode === 'steer'}
								onClick={() => setSteerMode('steer')}
							>
								{t('下一轮立即生效')}
							</button>
							<button
								type="button"
								className={styles.modeBtn}
								aria-pressed={steerMode === 'follow_up'}
								onClick={() => setSteerMode('follow_up')}
							>
								{t('本轮结束后发送')}
							</button>
						</div>
					)}

					{focus && (
						<FocusChip
							testId="crew-active-focus-chip"
							label={focus.label || getFocusCategoryLabel(focus.kind)}
							category={getFocusCategoryLabel(focus.kind)}
							thumbnailSrc={activeFocusThumb}
							active
							onRemove={() => onFocusChange(null)}
						/>
					)}

					<Button
						variant="ghost"
						size="sm"
						icon={Crosshair}
						onClick={() => {
							setAtTrigger(null)
							setPickerOpen((prev) => !prev)
						}}
						data-testid="crew-focus-trigger"
					>
						{t('定位')}
					</Button>
				</div>

				<section
					aria-label={t('消息输入区')}
					className={styles.box}
					onDragOver={(event) => {
						event.preventDefault()
					}}
					onDrop={(event) => {
						event.preventDefault()
						const files = [...event.dataTransfer.files]
						if (files.length > 0) void handleUploadFiles(files)
					}}
				>
					{attachments.length > 0 && (
						<div className={styles.attachmentsStrip}>
							{attachments.map((att) => (
								<span key={att.relativePath} className="nl-img-thumb">
									<span className={`nl-img-thumb-btn ${styles.attachThumbBtn}`}>
										<img src={att.url} alt={att.name} />
									</span>
									<button
										type="button"
										className="nl-img-thumb-close"
										aria-label={t('移除图片')}
										onClick={() =>
											setAttachments((prev) =>
												prev.filter(
													(item) => item.relativePath !== att.relativePath,
												),
											)
										}
									>
										<X size={12} strokeWidth={1.8} aria-hidden="true" />
									</button>
								</span>
							))}
						</div>
					)}

					<div className={styles.inputRow}>
						<div className={styles.textareaWrap}>
							<Textarea
								data-testid="crew-composer-input"
								className={styles.textarea}
								rows={1}
								maxRows={7}
								value={text}
								onChange={handleTextChange}
								onKeyDown={handleKeyDown}
								onPaste={(event) => {
									const files = [...event.clipboardData.files]
									if (files.some((f) => Boolean(IMAGE_MIME_TYPES[f.type]))) {
										event.preventDefault()
										void handleUploadFiles(files)
									}
								}}
								placeholder={
									isRunning
										? t('正在运行，可直接插话补充要求（@ 可定位对象）…')
										: t('告诉{{role}}你的想法，输入 @ 可定位章节与设定…', {
												role: roleLabel,
											})
								}
								aria-label={t('发送给{{role}}的消息', { role: roleLabel })}
							/>
						</div>

						<input
							ref={fileInputRef}
							type="file"
							accept="image/png,image/jpeg,image/webp,image/gif"
							multiple
							className={styles.hiddenFile}
							onChange={(event) => {
								const files = event.target.files ? [...event.target.files] : []
								event.target.value = ''
								if (files.length > 0) void handleUploadFiles(files)
							}}
						/>

						<div className={styles.controls}>
							<IconButton
								icon={ImagePlus}
								label={t('上传参考图')}
								size={32}
								disabled={uploading || attachments.length >= 4}
								onClick={() => fileInputRef.current?.click()}
							/>
							<Button
								variant="primary"
								size="sm"
								icon={Send}
								loading={sending}
								disabled={
									sending ||
									uploading ||
									(!text.trim() && attachments.length === 0)
								}
								onClick={() => void handleSend()}
								data-testid="crew-composer-send"
							>
								{isRunning ? t('插话') : t('发送')}
							</Button>
						</div>
					</div>
				</section>

				{errorText && <div className={styles.errorLine}>{errorText}</div>}
			</div>
		</div>
	)
}
