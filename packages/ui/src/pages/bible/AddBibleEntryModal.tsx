import type { BibleAssetsListOutput } from '@novelive/creator/contract'
import { Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
	Button,
	CompactSelect,
	Field,
	Modal,
	Textarea,
	TextInput,
} from '../../components'
import { glossaryCategoryLabel } from '../../format/bible-fields'
import { scoped } from '../../i18n'
import styles from './BiblePage.module.css'
import type { BibleCharacter } from './bibleHelpers'
import type { BibleEntryCategoryKey, CategoryKey } from './categories'
import type { BibleCollectionKey } from './useBibleAssetsHub'

const t = scoped('bible')

export type AddEntryKind =
	| 'character'
	| 'location'
	| 'relation'
	| 'timeline'
	| 'foreshadowing'
	| 'glossary'

const KIND_TO_CATEGORY: Record<AddEntryKind, BibleEntryCategoryKey> = {
	character: 'characters',
	location: 'locations',
	relation: 'relations',
	timeline: 'timeline',
	foreshadowing: 'foreshadowing',
	glossary: 'glossary',
}

const ID_PREFIX: Record<AddEntryKind, string> = {
	character: 'char',
	location: 'loc',
	relation: 'rel',
	timeline: 'tl',
	foreshadowing: 'fs',
	glossary: 'term',
}

const GLOSSARY_CATEGORY_KEYS = [
	'term',
	'person',
	'place',
	'organization',
	'faction',
	'item',
	'ability',
	'magic',
	'concept',
	'title',
	'event',
] as const

function defaultKindForCategory(category: CategoryKey): AddEntryKind {
	switch (category) {
		case 'locations':
			return 'location'
		case 'relations':
			return 'relation'
		case 'timeline':
			return 'timeline'
		case 'foreshadowing':
			return 'foreshadowing'
		case 'glossary':
			return 'glossary'
		default:
			return 'character'
	}
}

function makeEntityId(kind: AddEntryKind): string {
	const stamp = Date.now().toString(36)
	const rand = Math.floor(Math.random() * 1296)
		.toString(36)
		.padStart(2, '0')
	return `${ID_PREFIX[kind]}_${stamp}${rand}`
}

export interface AddBibleEntryModalProps {
	open: boolean
	activeCategory: CategoryKey
	characters: readonly BibleCharacter[]
	chapterOptions: readonly { value: string; label: string }[]
	onClose: () => void
	onSaveEntry: <K extends BibleCollectionKey>(
		collection: K,
		entry: BibleAssetsListOutput['bible'][K][number],
	) => Promise<void>
	onCreated: (targetCategory: BibleEntryCategoryKey, entryId: string) => void
}

export function AddBibleEntryModal({
	open,
	activeCategory,
	characters,
	chapterOptions,
	onClose,
	onSaveEntry,
	onCreated,
}: AddBibleEntryModalProps) {
	const [kind, setKind] = useState<AddEntryKind>(() =>
		defaultKindForCategory(activeCategory),
	)
	const [submitting, setSubmitting] = useState(false)
	const [errorText, setErrorText] = useState('')

	// 通用 / 角色 / 地点字段
	const [name, setName] = useState('')
	const [aliases, setAliases] = useState('')
	const [identity, setIdentity] = useState('')
	const [personality, setPersonality] = useState('')
	const [description, setDescription] = useState('')

	// 关系字段
	const [fromCharId, setFromCharId] = useState('')
	const [toCharId, setToCharId] = useState('')

	// 时间线 / 伏笔章节字段
	const [chapterId, setChapterId] = useState('')
	const [storyTime, setStoryTime] = useState('')
	const [resolvedChapterId, setResolvedChapterId] = useState('')

	// 术语字段
	const [written, setWritten] = useState('')
	const [original, setOriginal] = useState('')
	const [pronunciation, setPronunciation] = useState('')
	const [glossaryCategory, setGlossaryCategory] = useState<string>('term')
	const [note, setNote] = useState('')

	const effectiveChapters = useMemo(
		() =>
			chapterOptions.length > 0
				? chapterOptions
				: [{ value: 'ch01', label: t('第 {{chapter}} 章', { chapter: 1 }) }],
		[chapterOptions],
	)

	useEffect(() => {
		if (!open) return
		setKind(defaultKindForCategory(activeCategory))
		setSubmitting(false)
		setErrorText('')
		setName('')
		setAliases('')
		setIdentity('')
		setPersonality('')
		setDescription('')
		setFromCharId(characters[0]?.id ?? '')
		setToCharId(characters[1]?.id ?? characters[0]?.id ?? '')
		setChapterId(effectiveChapters[0]?.value ?? 'ch01')
		setStoryTime('')
		setResolvedChapterId('')
		setWritten('')
		setOriginal('')
		setPronunciation('')
		setGlossaryCategory('term')
		setNote('')
	}, [open, activeCategory, characters, effectiveChapters])

	const kindOptions = useMemo(
		() => [
			{ value: 'character', label: t('角色') },
			{ value: 'location', label: t('地点') },
			{ value: 'relation', label: t('关系') },
			{ value: 'timeline', label: t('时间线事件') },
			{ value: 'foreshadowing', label: t('伏笔') },
			{ value: 'glossary', label: t('世界观与术语') },
		],
		[],
	)

	const characterOptions = useMemo(
		() =>
			characters.map((char) => ({
				value: char.id,
				label: char.name || t('未命名角色'),
			})),
		[characters],
	)

	const glossaryCategoryOptions = useMemo(
		() =>
			GLOSSARY_CATEGORY_KEYS.map((key) => ({
				value: key,
				label: glossaryCategoryLabel(key),
			})),
		[],
	)

	const canSubmit = useMemo(() => {
		if (submitting) return false
		switch (kind) {
			case 'character':
			case 'location':
				return Boolean(name.trim())
			case 'relation':
				return Boolean(
					fromCharId &&
						toCharId &&
						fromCharId !== toCharId &&
						description.trim(),
				)
			case 'timeline':
				return Boolean(chapterId && description.trim())
			case 'foreshadowing':
				return Boolean(chapterId && description.trim())
			case 'glossary':
				return Boolean(written.trim())
		}
	}, [
		submitting,
		kind,
		name,
		fromCharId,
		toCharId,
		description,
		chapterId,
		written,
	])

	const handleSubmit = async () => {
		if (!canSubmit) return
		setSubmitting(true)
		setErrorText('')
		const newId = makeEntityId(kind)
		try {
			switch (kind) {
				case 'character': {
					const aliasList = aliases
						.split(/[、,，]/)
						.map((item) => item.trim())
						.filter(Boolean)
					await onSaveEntry('character', {
						id: newId,
						status: 'confirmed',
						name: name.trim(),
						aliases: aliasList,
						...(identity.trim() ? { identity: identity.trim() } : {}),
						...(personality.trim() ? { personality: personality.trim() } : {}),
						...(description.trim()
							? { appearance: { description: description.trim() } }
							: {}),
					})
					break
				}
				case 'location': {
					await onSaveEntry('location', {
						id: newId,
						status: 'confirmed',
						name: name.trim(),
						description: description.trim(),
					})
					break
				}
				case 'relation': {
					await onSaveEntry('relation', {
						id: newId,
						status: 'confirmed',
						from: fromCharId,
						to: toCharId,
						description: description.trim(),
					})
					break
				}
				case 'timeline': {
					await onSaveEntry('timeline', {
						id: newId,
						status: 'confirmed',
						chapterId,
						event: description.trim(),
						...(storyTime.trim() ? { storyTime: storyTime.trim() } : {}),
					})
					break
				}
				case 'foreshadowing': {
					await onSaveEntry('foreshadowing', {
						id: newId,
						status: 'confirmed',
						plantedChapter: chapterId,
						...(resolvedChapterId
							? { resolvedChapter: resolvedChapterId }
							: {}),
						description: description.trim(),
					})
					break
				}
				case 'glossary': {
					await onSaveEntry('glossary', {
						id: newId,
						status: 'confirmed',
						written: written.trim(),
						original: original.trim() || written.trim(),
						...(pronunciation.trim()
							? { pronunciation: pronunciation.trim() }
							: {}),
						category: glossaryCategory,
						...(note.trim() ? { note: note.trim() } : {}),
					})
					break
				}
			}
			onCreated(KIND_TO_CATEGORY[kind], newId)
			onClose()
		} catch (failure: unknown) {
			setErrorText(
				failure instanceof Error && failure.message
					? t('保存条目失败，请检查填写内容后重试。')
					: t('保存条目失败，请重试。'),
			)
		} finally {
			setSubmitting(false)
		}
	}

	return (
		<Modal
			open={open}
			title={t('新增设定条目')}
			onClose={onClose}
			closeDisabled={submitting}
			width={520}
			footer={
				<div className={styles.modalFooter}>
					<Button variant="ghost" disabled={submitting} onClick={onClose}>
						{t('取消')}
					</Button>
					<Button
						variant="primary"
						icon={Plus}
						loading={submitting}
						disabled={!canSubmit}
						data-testid="bible-add-entry-submit"
						onClick={() => void handleSubmit()}
					>
						{t('创建条目')}
					</Button>
				</div>
			}
		>
			<div className={styles.addForm} data-testid="bible-add-entry-modal">
				<Field label={t('条目类型')}>
					<CompactSelect
						aria-label={t('条目类型')}
						value={kind}
						onChange={(value) => setKind(value as AddEntryKind)}
						options={kindOptions}
					/>
				</Field>

				{kind === 'character' && (
					<>
						<Field label={t('角色名')}>
							<TextInput
								value={name}
								onChange={setName}
								placeholder={t('例如：林雾')}
							/>
						</Field>
						<Field label={t('别名（用顿号或逗号分隔）')}>
							<TextInput
								value={aliases}
								onChange={setAliases}
								placeholder={t('例如：阿雾、小林')}
							/>
						</Field>
						<div className={styles.addRow}>
							<Field label={t('身份')}>
								<TextInput
									value={identity}
									onChange={setIdentity}
									placeholder={t('职业或立场')}
								/>
							</Field>
							<Field label={t('性格')}>
								<TextInput
									value={personality}
									onChange={setPersonality}
									placeholder={t('性格关键词')}
								/>
							</Field>
						</div>
						<Field label={t('外貌描述')}>
							<Textarea
								value={description}
								onChange={setDescription}
								rows={3}
								placeholder={t('发型、瞳色、常穿服饰与体型特征')}
							/>
						</Field>
					</>
				)}

				{kind === 'location' && (
					<>
						<Field label={t('地点名称')}>
							<TextInput
								value={name}
								onChange={setName}
								placeholder={t('例如：旧灯塔二层')}
							/>
						</Field>
						<Field label={t('环境与视觉描述')}>
							<Textarea
								value={description}
								onChange={setDescription}
								rows={4}
								placeholder={t('空间结构、光线氛围与重要陈设')}
							/>
						</Field>
					</>
				)}

				{kind === 'relation' && (
					<>
						{characterOptions.length < 2 ? (
							<p className={styles.muted}>
								{t('请先创建至少两个角色，再添加人物关系。')}
							</p>
						) : (
							<div className={styles.addRow}>
								<Field label={t('角色甲')}>
									<CompactSelect
										aria-label={t('角色甲')}
										value={fromCharId}
										onChange={setFromCharId}
										options={characterOptions}
									/>
								</Field>
								<Field label={t('角色乙')}>
									<CompactSelect
										aria-label={t('角色乙')}
										value={toCharId}
										onChange={setToCharId}
										options={characterOptions}
									/>
								</Field>
							</div>
						)}
						<Field label={t('关系描述')}>
							<Textarea
								value={description}
								onChange={setDescription}
								rows={3}
								placeholder={t('双方的关系定位、羁绊或冲突点')}
							/>
						</Field>
					</>
				)}

				{kind === 'timeline' && (
					<>
						<div className={styles.addRow}>
							<Field label={t('所属章节')}>
								<CompactSelect
									aria-label={t('所属章节')}
									value={chapterId}
									onChange={setChapterId}
									options={[...effectiveChapters]}
								/>
							</Field>
							<Field label={t('故事时间（可选）')}>
								<TextInput
									value={storyTime}
									onChange={setStoryTime}
									placeholder={t('例如：深秋傍晚')}
								/>
							</Field>
						</div>
						<Field label={t('事件内容')}>
							<Textarea
								value={description}
								onChange={setDescription}
								rows={3}
								placeholder={t('简述发生的关键事件')}
							/>
						</Field>
					</>
				)}

				{kind === 'foreshadowing' && (
					<>
						<div className={styles.addRow}>
							<Field label={t('埋设章节')}>
								<CompactSelect
									aria-label={t('埋设章节')}
									value={chapterId}
									onChange={setChapterId}
									options={[...effectiveChapters]}
								/>
							</Field>
							<Field label={t('回收章节（可选）')}>
								<CompactSelect
									aria-label={t('回收章节')}
									value={resolvedChapterId}
									onChange={setResolvedChapterId}
									options={[
										{ value: '', label: t('尚未回收') },
										...effectiveChapters,
									]}
								/>
							</Field>
						</div>
						<Field label={t('伏笔内容')}>
							<Textarea
								value={description}
								onChange={setDescription}
								rows={3}
								placeholder={t('埋下的线索、异常细节或悬念')}
							/>
						</Field>
					</>
				)}

				{kind === 'glossary' && (
					<>
						<div className={styles.addRow}>
							<Field label={t('术语写法')}>
								<TextInput
									value={written}
									onChange={setWritten}
									placeholder={t('标准写法')}
								/>
							</Field>
							<Field label={t('原文写法（可选）')}>
								<TextInput
									value={original}
									onChange={setOriginal}
									placeholder={t('留空则与标准写法一致')}
								/>
							</Field>
						</div>
						<div className={styles.addRow}>
							<Field label={t('类别')}>
								<CompactSelect
									aria-label={t('类别')}
									value={glossaryCategory}
									onChange={setGlossaryCategory}
									options={glossaryCategoryOptions}
								/>
							</Field>
							<Field label={t('注音（可选）')}>
								<TextInput
									value={pronunciation}
									onChange={setPronunciation}
									placeholder={t('读音标注')}
								/>
							</Field>
						</div>
						<Field label={t('释义与备注（可选）')}>
							<Textarea
								value={note}
								onChange={setNote}
								rows={3}
								placeholder={t('术语在世界观中的含义与使用注意')}
							/>
						</Field>
					</>
				)}

				{errorText && <p className={styles.formError}>{errorText}</p>}
			</div>
		</Modal>
	)
}
