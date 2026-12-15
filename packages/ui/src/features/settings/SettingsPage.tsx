import type { CommandOutput, MaskedConfig } from '@novelive/creator/contract'
import {
	BookOpen,
	ChevronRight,
	Feather,
	Folder,
	Gauge,
	Info,
	ListChecks,
	Palette,
	Plus,
	Server,
	Settings,
	SlidersHorizontal,
	Users,
} from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useSearchParams } from 'react-router-dom'
import {
	Banner,
	Button,
	CREW_ROLE_IDS,
	CREW_ROLE_META,
	type CrewRoleId,
	ExpandableSearch,
	ListRow,
	Pane,
	ReadingColumn,
	RoleAvatar,
	SectionLabel,
	SegmentedTabs,
	Spinner,
	useToast,
	WorkbenchPage,
} from '../../kit'
import type { LibrarySelection } from '../library'
import { Writer } from '../writer'
import { call, updateConfig } from './api'
import {
	Creation,
	WorkAppearance,
	WorkPreferences,
	WorkRules,
} from './Creation'
import { About, Advanced, General, PlayPreferences, Restore } from './General'
import { Models } from './Models'
import {
	HeaderSaveActions,
	HeaderSaveProvider,
	type PreferencesProps,
} from './Preferences'
import s from './Preferences.module.css'
import { Materials, Role } from './Role'
import { Workflow } from './Workflow'

function NavLabel() {
	const { t } = useTranslation('settings')
	return <>{t('设置')}</>
}
export const settingsRoute = {
	path: '/settings',
	nav: { path: '/settings', icon: Settings, label: <NavLabel /> },
	Component: SettingsPage,
} as const
type Props = {
	go: (path: string) => void
	back: () => void
	selectedWork?: LibrarySelection
	onSelectWork: (work: LibrarySelection) => void
	config?: CommandOutput<'config.get'>
	onConfig: (value: MaskedConfig) => void
}
export function SettingsPage(props: Props) {
	const { t } = useTranslation('settings')
	const { config, onConfig } = props
	if (!config) return <Spinner />
	if ('configError' in config) {
		const reasons = {
			invalid_json: t('配置文件格式错误。'),
			invalid_fields: t('配置中有无效字段。'),
			unreadable: t('无法读取配置文件。'),
			decrypt_failed: t('无法解密配置文件。'),
		}
		return (
			<WorkbenchPage title={t('设置')}>
				<Pane>
					<ReadingColumn width={760}>
						<Banner kind="error" action={<Restore onReset={onConfig} />}>
							{reasons[config.configError.reason]}
						</Banner>
					</ReadingColumn>
				</Pane>
			</WorkbenchPage>
		)
	}
	return <Editor {...props} config={config} />
}
type Entry = {
	id: string
	label: string
	icon: ReactNode
	keywords?: string
	role?: CrewRoleId
}
function Editor(props: Props & { config: MaskedConfig }) {
	return (
		<HeaderSaveProvider>
			<EditorBody {...props} />
		</HeaderSaveProvider>
	)
}
function EditorBody({
	config,
	onConfig,
	selectedWork,
	onSelectWork,
	go,
	back,
}: Props & { config: MaskedConfig }) {
	const { t } = useTranslation('settings')
	const { pathname } = useLocation()
	const [params] = useSearchParams()
	const creating = params.get('returnTo') === '/create'
	const local = pathname === '/work-settings'
	const work = selectedWork && !selectedWork.imported ? selectedWork : undefined
	const [catalogWork, setWork] = useState(work?.workId)
	const [section, select] = useState(
		pathname === '/settings/models' ? 'models' : local ? 'work' : 'general',
	)
	const [modelsTab, setModelsTab] = useState<'providers' | 'slots'>('providers')
	const [addingProvider, setAddingProvider] = useState(false)
	const [query, search] = useState('')
	const toast = useToast()
	useEffect(() => {
		if (work) {
			setWork(work.workId)
			return
		}
		let active = true
		void call('library.list', {}).then(({ works }) => {
			if (active) setWork(works.find((w) => !w.imported)?.workId)
		})
		return () => {
			active = false
		}
	}, [work])
	const props: PreferencesProps = {
		config,
		save: async (patch) => {
			onConfig(await updateConfig(patch))
			toast(t('已保存'))
		},
	}
	if (pathname === '/settings/writer')
		return (
			<Writer
				materials={(onSaveState) => (
					<Materials
						{...props}
						workId={catalogWork}
						onSaveState={onSaveState}
					/>
				)}
				workId={catalogWork}
				back={back}
			/>
		)
	const crew: Entry[] = CREW_ROLE_IDS.map((role) => ({
		id: 'role-' + role,
		role,
		label: CREW_ROLE_META[role].label,
		icon: <RoleAvatar role={role} size="sm" decorative />,
		keywords: t('模型 工具 提示词 流程职责'),
	}))
	const workflow = {
		id: 'workflow',
		label: t('制作流程'),
		icon: <ListChecks size={16} />,
		keywords: t('门禁 预设 返修 失败处理 自定义检查'),
	}
	const groups: { title: string; items: Entry[] }[] = [
		{
			title: '',
			items: local
				? [
						{
							id: 'work',
							label: t('作品设置'),
							icon: <Folder size={16} />,
							keywords: t('名称 改编要求 输出分辨率'),
						},
						{
							id: 'appearance',
							label: t('外观与画风'),
							icon: <Palette size={16} />,
							keywords: t('主色 自定义标记 画风参考'),
						},
						{
							id: 'rules',
							label: t('作品规则'),
							icon: <Users size={16} />,
							keywords: t('章节 职务 全组'),
						},
					]
				: [
						{
							id: 'general',
							label: t('通用'),
							icon: <SlidersHorizontal size={16} />,
							keywords: t('界面语言 主题 关闭窗口时 桌面通知 提示音 重置配置'),
						},
						{
							id: 'models',
							label: t('模型与供应商'),
							icon: <Server size={16} />,
							keywords: t('密钥 接口地址 角色模型 视觉模型'),
						},
					],
		},
		{ title: t('制作组'), items: crew },
		{
			title: t('制作'),
			items: local
				? [
						workflow,
						{
							id: 'writer',
							label: t('编剧预设'),
							icon: <Feather size={16} />,
							keywords: t('正则 备料 文风 试写'),
						},
					]
				: [
						workflow,
						{
							id: 'creation',
							label: t('创作默认'),
							icon: <SlidersHorizontal size={16} />,
							keywords: t(
								'改编方向 目标语言 演出密度 忠实度检查 文风审稿 输出分辨率',
							),
						},
						{
							id: 'writer',
							label: t('编剧预设'),
							icon: <Feather size={16} />,
							keywords: t('正则 备料 文风 试写'),
						},
						{
							id: 'advanced',
							label: t('制作高级'),
							icon: <Gauge size={16} />,
							keywords: t('文本并发 同时出图数 重试 后处理 放大档位'),
						},
					],
		},
		...(local
			? []
			: [
					{
						title: t('其他'),
						items: [
							{
								id: 'playback',
								label: t('游玩'),
								icon: <BookOpen size={16} />,
								keywords: t('自动播放倍率 字号 全屏'),
							},
							{
								id: 'about',
								label: t('关于'),
								icon: <Info size={16} />,
								keywords: t('检查更新 开源许可 第三方许可 源代码'),
							},
						],
					},
				]),
	]
	const entries = groups.flatMap((g) => g.items)
	const current = entries.find((i) => i.id === section)
	const matches = (item: Entry) =>
		[item.label, item.keywords]
			.join(' ')
			.toLocaleLowerCase()
			.includes(query.trim().toLocaleLowerCase())
	const backToCreate = () => go('/create?resume=1')
	const creatingBanner = creating ? (
		<Banner
			action={
				<Button size="sm" onClick={backToCreate}>
					{t('返回新建作品')}
				</Button>
			}
		>
			{t('配好模型后回到新建作品')}
		</Banner>
	) : undefined
	return (
		<WorkbenchPage
			testId="settings"
			title={creating ? t('模型与供应商') : local ? t('作品设置') : t('设置')}
			context={
				section === 'models' && !creating
					? t('模型与供应商')
					: local
						? work?.title
						: undefined
			}
			onBack={creating ? backToCreate : local ? back : undefined}
			backLabel={creating ? t('新建作品') : undefined}
			tabs={
				section === 'models' ? (
					<SegmentedTabs
						size="sm"
						ariaLabel={t('模型与供应商')}
						value={modelsTab}
						onChange={setModelsTab}
						items={[
							{ value: 'providers', label: t('供应商') },
							{ value: 'slots', label: t('角色模型') },
						]}
					/>
				) : undefined
			}
			actions={
				<>
					<ExpandableSearch
						size="header"
						ariaLabel={t('搜索设置')}
						value={query}
						onChange={search}
					/>
					{section === 'models' &&
					modelsTab === 'providers' &&
					config.providers.length > 0 ? (
						<Button
							variant="primary"
							icon={Plus}
							onClick={() => setAddingProvider(true)}
						>
							{t('添加供应商')}
						</Button>
					) : (
						<HeaderSaveActions />
					)}
				</>
			}
		>
			<Pane width={240} padding="compact" ariaLabel={t('设置导航')}>
				{groups.map((group) => {
					const shown = group.items.filter(matches)
					return (
						shown.length > 0 && (
							<div key={group.title}>
								{group.title && (
									<SectionLabel className={s.navGroup}>
										{group.title}
									</SectionLabel>
								)}
								{shown.map((item) => (
									<ListRow
										key={item.id}
										testId={'nav-' + item.id}
										className={s.navItem}
										leading={item.icon}
										title={item.label}
										selected={section === item.id}
										trailing={
											item.id === 'writer' ? <ChevronRight size={14} /> : null
										}
										onClick={() => {
											search('')
											if (item.id === 'writer') go('/settings/writer')
											else select(item.id)
										}}
									/>
								))}
							</div>
						)
					)
				})}
				{!entries.some(matches) && (
					<Banner>{t('没有匹配的设置，请换个关键词。')}</Banner>
				)}
			</Pane>
			{section === 'models' ? (
				<Models
					{...props}
					tab={modelsTab}
					adding={addingProvider}
					onAddingChange={setAddingProvider}
					banner={creatingBanner}
				/>
			) : (
				<Pane key={section} padding="default" testId="settings-content">
					<ReadingColumn width={760} className={s.stack}>
						{creatingBanner}
						{current?.role ? (
							<div className={s.roleHeader}>
								<RoleAvatar role={current.role} size="md" decorative />
								<h2 className={s.title}>{current.label}</h2>
							</div>
						) : (
							<h2 className={s.title}>{current?.label}</h2>
						)}
						{section === 'general' && <General {...props} onReset={onConfig} />}
						{section === 'advanced' && <Advanced {...props} />}
						{section === 'about' && <About />}
						{section === 'playback' && <PlayPreferences {...props} />}
						{section === 'creation' && <Creation {...props} />}
						{local && !work ? (
							<Banner>{t('请从制作台选择要设置的作品。')}</Banner>
						) : (
							<>
								{current?.role && (
									<Role
										{...props}
										role={current.role}
										workId={local ? work?.workId : catalogWork}
										local={local}
										onManagePresets={() => go('/settings/writer')}
									/>
								)}
								{section === 'workflow' && (
									<Workflow
										{...props}
										workId={local ? work?.workId : undefined}
									/>
								)}
								{work && section === 'work' && (
									<WorkPreferences
										{...props}
										work={work}
										onSelectWork={onSelectWork}
									/>
								)}
								{work && section === 'appearance' && (
									<WorkAppearance {...props} workId={work.workId} />
								)}
								{work && section === 'rules' && (
									<WorkRules workId={work.workId} />
								)}
							</>
						)}
					</ReadingColumn>
				</Pane>
			)}
		</WorkbenchPage>
	)
}
