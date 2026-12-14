import {
	ArrowLeft,
	Copy,
	FileUp,
	Inbox,
	Pencil,
	Plus,
	Search,
	Star,
	Trash2,
	X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { i18n, type Locale, locales } from '../i18n'
import {
	Button,
	buttonClasses,
	Card,
	ChapterStatusMark,
	Checkbox,
	Chip,
	Collapse,
	ColorInput,
	CompactSelect,
	Dropdown,
	EmptyState,
	ExpandableSearch,
	Field,
	FileDrop,
	FlowRail,
	FollowGlobalField,
	IconButton,
	KvRow,
	ListRow,
	MetaLine,
	NumberInput,
	PasswordInput,
	ProgressMeter,
	RadioGroup,
	ScrollArea,
	SectionLabel,
	SegmentedTabs,
	Select,
	Slider,
	Spinner,
	StatusPill,
	StatusTag,
	StatusWord,
	Stepper,
	Textarea,
	TextInput,
	Toggle,
} from '../kit'
import markDark from './gallery-mark-dark.svg'
import markLight from './gallery-mark-light.svg'
import {
	ChatDemoView,
	CompareView,
	DataWorkspaceView,
	UsageFeedbackView,
} from './KitCompositeViews'
import styles from './KitGallery.module.css'
import { StandardMediaView, WorkbenchLayoutView } from './KitLayoutMediaViews'

/**
 * 控件画廊（/__dev/kit）：kit/controls 与 kit/content 全量原语的实物页，
 * 供 e2e-v8 行为断言与三档×亮暗截图矩阵使用。样例内容取自「雾港来信」式
 * 小说改编语境——不暴露内部字段名、错误码或原始 JSON。
 */

type Lang = 'zh-CN' | 'zh-TW' | 'en' | 'ja'

type RowSample = { title: string; subtitle: string }

type GalleryCopy = {
	title: string
	search: string
	language: string
	theme: string
	light: string
	dark: string
	secButtons: string
	secFlow: string
	secForms: string
	secContent: string
	secSurfaces: string
	start: string
	save: string
	abandon: string
	disabled: string
	submitting: string
	back: string
	close: string
	newWork: string
	all: string
	active: string
	doneTab: string
	flowAria: string
	flowStages: string[]
	stepperSteps: string[]
	workTitle: string
	initialTitle: string
	viewControls: string
	viewStandard: string
	viewWorkbench: string
	viewData: string
	viewUsage: string
	viewCompare: string
	viewChat: string
	preset: string
	presetFaithful: string
	presetCondensed: string
	presetPolished: string
	resolution: string
	synopsis: string
	initialSynopsis: string
	concurrency: string
	concurrencyUnit: string
	density: string
	accent: string
	autoplay: string
	checks: string
	fidelity: string
	review: string
	proofread: string
	proofVerbatim: string
	proofPara: string
	proofDigest: string
	sourceFiles: string
	fileTitle: string
	fileDesc: string
	fileAction: string
	modelKey: string
	keyHint: string
	pace: string
	paceGlobalValue: string
	paceSteady: string
	paceRush: string
	pacePolish: string
	chapterList: string
	rows: RowSample[]
	statusRow: string
	swDraft: string
	swQueued: string
	swDone: string
	swPending: string
	swFailed: string
	stIdle: string
	stPainting: string
	stPublished: string
	stPending: string
	stFailed: string
	stAnalyzing: string
	chips: string[]
	pmIllustration: string
	pmChapter: string
	pmStyle: string
	meta: string[]
	moreActions: string
	chapterActions: string
	ddRename: string
	ddCopy: string
	ddDelete: string
	collapseShow: string
	collapseHide: string
	collapseBody: string
	emptyTitle: string
	emptyText: string
	sunkenNote: string
	seriesLabel: string
	flowView: (stage: string) => string
	filesPicked: (files: string[]) => string
	lastAction: (label: string) => string
}

const COPY: Record<Lang, GalleryCopy> = {
	'zh-CN': {
		title: '控件画廊',
		search: '搜索控件…',
		language: '界面语言',
		viewControls: '控件',
		viewStandard: '标准页',
		viewWorkbench: '工作台',
		viewData: '数据',
		viewUsage: '用量',
		viewCompare: '比较',
		viewChat: '会话',
		theme: '主题',
		light: '亮色',
		dark: '暗色',
		secButtons: '按钮与图标按钮',
		secFlow: '分段、流程轨与步骤',
		secForms: '表单与输入控件',
		secContent: '内容与状态原语',
		secSurfaces: '下沉表面与系列色',
		start: '开始制作',
		save: '保存草稿',
		abandon: '放弃导入',
		disabled: '暂不可用',
		submitting: '提交中…',
		back: '返回目录',
		close: '关闭',
		newWork: '新建作品',
		all: '全部',
		active: '进行中',
		doneTab: '已完成',
		flowAria: '制作流程',
		flowStages: [
			'导入',
			'目录',
			'插图',
			'画风',
			'主要角色',
			'首章',
			'连续制作',
		],
		stepperSteps: ['整理目录', '插图筛选', '画风定稿', '首章试玩'],
		workTitle: '作品名',
		initialTitle: '雾港来信',
		preset: '文风预设',
		presetFaithful: '忠实原著',
		presetCondensed: '再创作（精简）',
		presetPolished: '润色扩写',
		resolution: '输出分辨率',
		synopsis: '改编说明',
		initialSynopsis:
			'保留原著雨夜初遇的悬念节奏，把内心独白转成可视的雾港意象。',
		concurrency: '章节并发',
		concurrencyUnit: '章',
		density: '出图密度',
		accent: '主色调',
		autoplay: '自动续章',
		checks: '检查项',
		fidelity: '忠实度检查',
		review: '文风审稿',
		proofread: '原文核对',
		proofVerbatim: '逐字对照',
		proofPara: '段落通读',
		proofDigest: '摘要浏览',
		sourceFiles: '原文文件',
		fileTitle: '拖入原文文件',
		fileDesc: '支持 EPUB、TXT、PDF，可多选导入',
		fileAction: '选择文件',
		modelKey: '模型密钥',
		keyHint: '仅保存在本机，用于调用模型接口',
		pace: '制作节奏',
		paceGlobalValue: '匀速推进（全局默认）',
		paceSteady: '匀速推进',
		paceRush: '赶稿优先',
		pacePolish: '精修慢工',
		chapterList: '章节列表',
		rows: [
			{ title: '雨夜初遇', subtitle: '约 3,200 字 · 已发布' },
			{ title: '信箱里的名字', subtitle: '约 2,800 字 · 插图绘制中' },
			{ title: '雾中列车', subtitle: '约 3,600 字 · 等待定稿' },
		],
		statusRow: '状态标记',
		swDraft: '草稿',
		swQueued: '排队中',
		swDone: '已完成',
		swPending: '待确认',
		swFailed: '失败',
		stIdle: '队列空',
		stPainting: '绘制中',
		stPublished: '已发布',
		stPending: '待确认',
		stFailed: '渲染失败',
		stAnalyzing: '分析中',
		chips: ['角色', '场景', '道具', '世界观'],
		pmIllustration: '插图进度',
		pmChapter: '章节进度',
		pmStyle: '风格分析中',
		meta: ['第 3 章 · 雾中列车', '2 个待处理', '10 分钟前更新'],
		moreActions: '更多操作',
		chapterActions: '章节操作',
		ddRename: '重命名',
		ddCopy: '复制预设',
		ddDelete: '删除',
		collapseShow: '展开补充说明',
		collapseHide: '收起补充说明',
		collapseBody:
			'补充说明只在定稿前生效：它会随本章草稿一起提交给编剧，写清这一场该压住的悬念与不能提前抖出的设定。',
		emptyTitle: '暂无通知',
		emptyText: '制作完成或需要处理时会在这里提醒。',
		sunkenNote:
			'下沉表面上的小号说明文字，用来核对亮色与暗色两档主题下的对比度是否仍然清晰可读。',
		seriesLabel: '系列色样',
		flowView: (stage) => `回看阶段：${stage}`,
		filesPicked: (files) =>
			files.length
				? `已选择 ${files.length} 个文件：${files.join('、')}`
				: '尚未选择文件：—',
		lastAction: (label) => `最近操作：${label}`,
	},
	'zh-TW': {
		title: '控制項畫廊',
		search: '搜尋控制項…',
		language: '介面語言',
		viewControls: '控制項',
		viewStandard: '標準頁',
		viewWorkbench: '工作台',
		viewData: '資料',
		viewUsage: '用量',
		viewCompare: '比較',
		viewChat: '會話',
		theme: '主題',
		light: '亮色',
		dark: '暗色',
		secButtons: '按鈕與圖示按鈕',
		secFlow: '分段、流程軌與步驟',
		secForms: '表單與輸入控制項',
		secContent: '內容與狀態原語',
		secSurfaces: '下沉表面與系列色',
		start: '開始製作',
		save: '儲存草稿',
		abandon: '放棄匯入',
		disabled: '暫不可用',
		submitting: '提交中…',
		back: '返回目錄',
		close: '關閉',
		newWork: '新建作品',
		all: '全部',
		active: '進行中',
		doneTab: '已完成',
		flowAria: '製作流程',
		flowStages: [
			'導入',
			'目錄',
			'插圖',
			'畫風',
			'主要角色',
			'首章',
			'連續製作',
		],
		stepperSteps: ['整理目錄', '插圖篩選', '畫風定稿', '首章試玩'],
		workTitle: '作品名',
		initialTitle: '霧港來信',
		preset: '文風預設',
		presetFaithful: '忠實原著',
		presetCondensed: '再創作（精簡）',
		presetPolished: '潤色擴寫',
		resolution: '輸出解析度',
		synopsis: '改編說明',
		initialSynopsis:
			'保留原著雨夜初遇的懸念節奏，把內心獨白轉成可視的霧港意象。',
		concurrency: '章節並發',
		concurrencyUnit: '章',
		density: '出圖密度',
		accent: '主色調',
		autoplay: '自動續章',
		checks: '檢查項',
		fidelity: '忠實度檢查',
		review: '文風審稿',
		proofread: '原文核對',
		proofVerbatim: '逐字對照',
		proofPara: '段落通讀',
		proofDigest: '摘要瀏覽',
		sourceFiles: '原文檔案',
		fileTitle: '拖入原文檔案',
		fileDesc: '支援 EPUB、TXT、PDF，可多選匯入',
		fileAction: '選擇檔案',
		modelKey: '模型金鑰',
		keyHint: '僅儲存在本機，用於呼叫模型介面',
		pace: '製作節奏',
		paceGlobalValue: '勻速推進（全域預設）',
		paceSteady: '勻速推進',
		paceRush: '趕稿優先',
		pacePolish: '精修慢工',
		chapterList: '章節列表',
		rows: [
			{ title: '雨夜初遇', subtitle: '約 3,200 字 · 已發布' },
			{ title: '信箱裡的名字', subtitle: '約 2,800 字 · 插圖繪製中' },
			{ title: '霧中列車', subtitle: '約 3,600 字 · 等待定稿' },
		],
		statusRow: '狀態標記',
		swDraft: '草稿',
		swQueued: '排隊中',
		swDone: '已完成',
		swPending: '待確認',
		swFailed: '失敗',
		stIdle: '佇列空',
		stPainting: '繪製中',
		stPublished: '已發布',
		stPending: '待確認',
		stFailed: '渲染失敗',
		stAnalyzing: '分析中',
		chips: ['角色', '場景', '道具', '世界觀'],
		pmIllustration: '插圖進度',
		pmChapter: '章節進度',
		pmStyle: '風格分析中',
		meta: ['第 3 章 · 霧中列車', '2 個待處理', '10 分鐘前更新'],
		moreActions: '更多操作',
		chapterActions: '章節操作',
		ddRename: '重新命名',
		ddCopy: '複製預設',
		ddDelete: '刪除',
		collapseShow: '展開補充說明',
		collapseHide: '收起補充說明',
		collapseBody:
			'補充說明只在定稿前生效：它會隨本章草稿一起提交給編劇，寫清這一場該壓住的懸念與不能提前抖出的設定。',
		emptyTitle: '暫無通知',
		emptyText: '製作完成或需要處理時會在這裡提醒。',
		sunkenNote:
			'下沉表面上的小號說明文字，用來核對亮色與暗色兩檔主題下的對比度是否仍然清晰可讀。',
		seriesLabel: '系列色樣',
		flowView: (stage) => `回看階段：${stage}`,
		filesPicked: (files) =>
			files.length
				? `已選擇 ${files.length} 個檔案：${files.join('、')}`
				: '尚未選擇檔案：—',
		lastAction: (label) => `最近操作：${label}`,
	},
	en: {
		title: 'Kit Gallery',
		search: 'Search controls…',
		language: 'Language',
		viewControls: 'Controls',
		viewStandard: 'Standard Page',
		viewWorkbench: 'Workbench',
		viewData: 'Data',
		viewUsage: 'Usage',
		viewCompare: 'Compare',
		viewChat: 'Chat',
		theme: 'Theme',
		light: 'Light',
		dark: 'Dark',
		secButtons: 'Buttons & Icon Buttons',
		secFlow: 'Segments, Flow Rail & Steps',
		secForms: 'Form & Input Controls',
		secContent: 'Content & Status Primitives',
		secSurfaces: 'Sunken Surface & Series Colors',
		start: 'Start Production',
		save: 'Save Draft',
		abandon: 'Discard Import',
		disabled: 'Unavailable',
		submitting: 'Submitting…',
		back: 'Back to Outline',
		close: 'Close',
		newWork: 'New Work',
		all: 'All',
		active: 'In Progress',
		doneTab: 'Done',
		flowAria: 'Production flow',
		flowStages: [
			'Import',
			'Outline',
			'Illustrations',
			'Style',
			'Characters',
			'First Chapter',
			'Serialization',
		],
		stepperSteps: [
			'Organize Outline',
			'Pick Illustrations',
			'Lock Style',
			'Chapter One Preview',
		],
		workTitle: 'Work Title',
		initialTitle: 'Letters from Fogport',
		preset: 'Style Preset',
		presetFaithful: 'Faithful to Source',
		presetCondensed: 'Condensed Rework',
		presetPolished: 'Polish & Expand',
		resolution: 'Output Resolution',
		synopsis: 'Adaptation Notes',
		initialSynopsis:
			'Keep the rainy-night meeting suspense and turn inner monologue into fogport imagery.',
		concurrency: 'Chapter Concurrency',
		concurrencyUnit: 'ch',
		density: 'Illustration Density',
		accent: 'Accent Color',
		autoplay: 'Auto-continue',
		checks: 'Checks',
		fidelity: 'Fidelity Check',
		review: 'Style Review',
		proofread: 'Source Proofing',
		proofVerbatim: 'Verbatim',
		proofPara: 'By Paragraph',
		proofDigest: 'Digest',
		sourceFiles: 'Source Files',
		fileTitle: 'Drop source files',
		fileDesc: 'EPUB, TXT and PDF supported; multiple files allowed',
		fileAction: 'Browse Files',
		modelKey: 'Model API Key',
		keyHint: 'Stored locally only, used for model requests',
		pace: 'Production Pace',
		paceGlobalValue: 'Steady pace (global default)',
		paceSteady: 'Steady Pace',
		paceRush: 'Rush First',
		pacePolish: 'Slow Polish',
		chapterList: 'Chapters',
		rows: [
			{
				title: 'Rainy-Night Encounter',
				subtitle: 'About 3,200 words · Published',
			},
			{
				title: 'The Name in the Mailbox',
				subtitle: 'About 2,800 words · Illustrating',
			},
			{
				title: 'Train in the Fog',
				subtitle: 'About 3,600 words · Awaiting final',
			},
		],
		statusRow: 'Status Marks',
		swDraft: 'Draft',
		swQueued: 'Queued',
		swDone: 'Done',
		swPending: 'Pending',
		swFailed: 'Failed',
		stIdle: 'Queue Empty',
		stPainting: 'Painting',
		stPublished: 'Published',
		stPending: 'Pending',
		stFailed: 'Render Failed',
		stAnalyzing: 'Analyzing',
		chips: ['Character', 'Scene', 'Prop', 'Worldbuilding'],
		pmIllustration: 'Illustration progress',
		pmChapter: 'Chapter progress',
		pmStyle: 'Analyzing style',
		meta: ['Ch. 3 · Train in the Fog', '2 pending', 'Updated 10 min ago'],
		moreActions: 'More actions',
		chapterActions: 'Chapter actions',
		ddRename: 'Rename',
		ddCopy: 'Copy Preset',
		ddDelete: 'Delete',
		collapseShow: 'Show Additional Notes',
		collapseHide: 'Hide Additional Notes',
		collapseBody:
			'Additional notes only apply before finalization: they ship with the chapter draft to the writer, spelling out which suspense to hold and which lore must not surface yet.',
		emptyTitle: 'No Notifications',
		emptyText:
			'You will be reminded here when production finishes or needs attention.',
		sunkenNote:
			'Small helper text on a sunken surface, used to verify contrast stays readable in both light and dark themes.',
		seriesLabel: 'Series Swatches',
		flowView: (stage) => `Reviewing stage: ${stage}`,
		filesPicked: (files) =>
			files.length
				? `${files.length} files chosen: ${files.join(', ')}`
				: 'No files chosen: —',
		lastAction: (label) => `Last action: ${label}`,
	},
	ja: {
		title: 'キットギャラリー',
		search: 'コントロールを検索…',
		language: '表示言語',
		viewControls: 'コントロール',
		viewStandard: '標準ページ',
		viewWorkbench: 'ワークベンチ',
		viewData: 'データ',
		viewUsage: '利用量',
		viewCompare: '比較',
		viewChat: 'チャット',
		theme: 'テーマ',
		light: 'ライト',
		dark: 'ダーク',
		secButtons: 'ボタンとアイコンボタン',
		secFlow: 'セグメント・フローレール・ステップ',
		secForms: 'フォームと入力コントロール',
		secContent: 'コンテンツとステータスプリミティブ',
		secSurfaces: 'サンクンサーフェスとシリーズカラー',
		start: '制作を開始',
		save: '下書きを保存',
		abandon: 'インポートを破棄',
		disabled: '利用できません',
		submitting: '送信中…',
		back: '目次に戻る',
		close: '閉じる',
		newWork: '新しい作品',
		all: 'すべて',
		active: '進行中',
		doneTab: '完了',
		flowAria: '制作フロー',
		flowStages: [
			'インポート',
			'目次',
			'挿絵',
			'画風',
			'主要キャラクター',
			'第一章',
			'連続制作',
		],
		stepperSteps: ['目次を整理', '挿絵を選定', '画風を確定', '第一章を試す'],
		workTitle: '作品名',
		initialTitle: '霧港からの手紙',
		preset: '文体プリセット',
		presetFaithful: '原作に忠実',
		presetCondensed: '再構成（簡潔）',
		presetPolished: '推敲して拡写',
		resolution: '出力解像度',
		synopsis: '翻案メモ',
		initialSynopsis:
			'原作の雨夜の出会いのサスペンスを保ち、内心独白を霧港のイメージへ変換する。',
		concurrency: '章の同時制作数',
		concurrencyUnit: '章',
		density: '挿絵の密度',
		accent: 'アクセントカラー',
		autoplay: '自動で次章へ',
		checks: 'チェック項目',
		fidelity: '忠実度チェック',
		review: '文体レビュー',
		proofread: '原文の照合',
		proofVerbatim: '逐字照合',
		proofPara: '段落通読',
		proofDigest: '要約表示',
		sourceFiles: '原文ファイル',
		fileTitle: '原文ファイルをドロップ',
		fileDesc: 'EPUB・TXT・PDF に対応、複数選択可',
		fileAction: 'ファイルを選択',
		modelKey: 'モデルAPIキー',
		keyHint: 'この端末にのみ保存され、モデル呼び出しに使われます',
		pace: '制作ペース',
		paceGlobalValue: '一定ペース（グローバル既定）',
		paceSteady: '一定ペース',
		paceRush: '納期優先',
		pacePolish: 'じっくり推敲',
		chapterList: '章の一覧',
		rows: [
			{ title: '雨夜の出会い', subtitle: '約 3,200 字 · 公開済み' },
			{ title: '郵便箱の名前', subtitle: '約 2,800 字 · 挿絵制作中' },
			{ title: '霧の列車', subtitle: '約 3,600 字 · 定稿待ち' },
		],
		statusRow: 'ステータス表示',
		swDraft: '下書き',
		swQueued: '待機中',
		swDone: '完了',
		swPending: '要確認',
		swFailed: '失敗',
		stIdle: 'キュー空',
		stPainting: '描画中',
		stPublished: '公開済み',
		stPending: '要確認',
		stFailed: 'レンダリング失敗',
		stAnalyzing: '解析中',
		chips: ['キャラクター', 'シーン', '小道具', '世界観'],
		pmIllustration: '挿絵の進捗',
		pmChapter: '章の進捗',
		pmStyle: '画風を解析中',
		meta: ['第 3 章 · 霧の列車', '対応待ち 2 件', '10 分前に更新'],
		moreActions: 'その他の操作',
		chapterActions: '章の操作',
		ddRename: '名前を変更',
		ddCopy: 'プリセットをコピー',
		ddDelete: '削除',
		collapseShow: '補足説明を開く',
		collapseHide: '補足説明を閉じる',
		collapseBody:
			'補足説明は定稿前だけ有効です。章の下書きと一緒に脚本家へ渡り、この場面で伏せるべき謎とまだ出してはいけない設定を明記します。',
		emptyTitle: '通知はありません',
		emptyText: '制作が完了したり対応が必要になると、ここでお知らせします。',
		sunkenNote:
			'サンクンサーフェス上の小さな説明文。ライト・ダーク両テーマでコントラストが読みやすさを保つか確かめます。',
		seriesLabel: 'シリーズカラー',
		flowView: (stage) => `ステージを確認：${stage}`,
		filesPicked: (files) =>
			files.length
				? `${files.length} 件のファイルを選択：${files.join('、')}`
				: 'ファイル未選択：—',
		lastAction: (label) => `最近の操作：${label}`,
	},
}

const LANG_ITEMS: readonly { value: Lang; label: string; testId: string }[] = [
	{ value: 'zh-CN', label: '简体中文', testId: 'kit-lang-zh-CN' },
	{ value: 'zh-TW', label: '繁體中文', testId: 'kit-lang-zh-TW' },
	{ value: 'en', label: 'English', testId: 'kit-lang-en' },
	{ value: 'ja', label: '日本語', testId: 'kit-lang-ja' },
]

const FLOW_STAGE_IDS = [
	'import',
	'outline',
	'illustrations',
	'style',
	'characters',
	'first-chapter',
	'serial',
] as const

type GalleryView =
	| 'controls'
	| 'standard'
	| 'workbench'
	| 'data'
	| 'usage'
	| 'compare'
	| 'chat'

const GALLERY_VIEWS: readonly GalleryView[] = [
	'controls',
	'standard',
	'workbench',
	'data',
	'usage',
	'compare',
	'chat',
]

export function KitGallery() {
	const [lang, setLang] = useLanguage()
	const copy = COPY[lang]
	const [theme, setTheme] = useTheme()

	const [searchParams, setSearchParams] = useSearchParams()
	const rawView = searchParams.get('view')
	const view: GalleryView = GALLERY_VIEWS.includes(rawView as GalleryView)
		? (rawView as GalleryView)
		: 'controls'
	const setView = (next: GalleryView) => {
		setSearchParams(next === 'controls' ? {} : { view: next }, {
			replace: true,
		})
	}

	const [search, setSearch] = useState('')
	const [tab, setTab] = useState<'all' | 'active' | 'done'>('all')
	const [flowStage, setFlowStage] = useState('')
	const [step, setStep] = useState(1)
	const [title, setTitle] = useState(copy.initialTitle)
	const [preset, setPreset] = useState('faithful')
	const [resolution, setResolution] = useState('2k')
	const [synopsis, setSynopsis] = useState(copy.initialSynopsis)
	const [concurrency, setConcurrency] = useState<number | '' | undefined>(2)
	const [density, setDensity] = useState(65)
	const [accent, setAccent] = useState('#3f6ea8')
	const [autoplay, setAutoplay] = useState(true)
	const [fidelity, setFidelity] = useState(true)
	const [review, setReview] = useState(false)
	const [proofread, setProofread] = useState<'verbatim' | 'para' | 'digest'>(
		'para',
	)
	const [secret, setSecret] = useState('')
	const [secretVisible, setSecretVisible] = useState(false)
	const [files, setFiles] = useState<string[]>([])
	const [customPace, setCustomPace] = useState(false)
	const [pace, setPace] = useState('steady')
	const [selectedRow, setSelectedRow] = useState(0)
	const [chip, setChip] = useState('role')
	const [collapseOpen, setCollapseOpen] = useState(false)
	const [lastAction, setLastAction] = useState('')

	return (
		<div className={styles.gallery} data-testid="kit-gallery">
			<header className={styles.header}>
				<img
					className={styles.brandMark}
					src={theme === 'dark' ? markDark : markLight}
					alt=""
					data-testid="kit-brand-img"
				/>
				<h1 className={styles.title} data-testid="kit-title">
					{copy.title}
				</h1>
				<SegmentedTabs
					items={[
						{
							value: 'controls' as const,
							label: copy.viewControls,
							testId: 'kit-view-controls',
						},
						{
							value: 'standard' as const,
							label: copy.viewStandard,
							testId: 'kit-view-standard',
						},
						{
							value: 'workbench' as const,
							label: copy.viewWorkbench,
							testId: 'kit-view-workbench',
						},
						{
							value: 'data' as const,
							label: copy.viewData,
							testId: 'kit-view-data',
						},
						{
							value: 'usage' as const,
							label: copy.viewUsage,
							testId: 'kit-view-usage',
						},
						{
							value: 'compare' as const,
							label: copy.viewCompare,
							testId: 'kit-view-compare',
						},
						{
							value: 'chat' as const,
							label: copy.viewChat,
							testId: 'kit-view-chat',
						},
					]}
					value={view}
					onChange={setView}
					ariaLabel={copy.title}
					size="sm"
				/>
				<SegmentedTabs
					items={LANG_ITEMS}
					value={lang}
					onChange={setLang}
					ariaLabel={copy.language}
					size="sm"
				/>
				<SegmentedTabs
					items={[
						{
							value: 'light' as const,
							label: copy.light,
							testId: 'kit-theme-light',
						},
						{
							value: 'dark' as const,
							label: copy.dark,
							testId: 'kit-theme-dark',
						},
					]}
					value={theme}
					onChange={setTheme}
					ariaLabel={copy.theme}
					size="sm"
				/>
				<ExpandableSearch
					value={search}
					onChange={setSearch}
					placeholder={copy.search}
					shortcut
					size="header"
					testId="kit-search"
				/>
			</header>
			{view === 'controls' ? (
				<ScrollArea className={styles.scroll}>
					<div className={styles.body}>
						<div className={styles.column}>
							{/* Section 1 — 按钮与图标按钮 */}
							<section
								className={`${styles.section} ${styles.secButtons}`}
								data-testid="kit-sec-buttons"
							>
								<h2 className={styles.sectionTitle}>{copy.secButtons}</h2>
								<div className={styles.group}>
									<Button variant="primary" data-testid="kit-btn-primary">
										{copy.start}
									</Button>
									<Button variant="secondary" data-testid="kit-btn-secondary">
										{copy.save}
									</Button>
									<Button variant="ghost" data-testid="kit-btn-ghost">
										{copy.back}
									</Button>
									<Button variant="danger" data-testid="kit-btn-danger">
										{copy.abandon}
									</Button>
								</div>
								<div className={styles.group}>
									<Button
										variant="secondary"
										size="sm"
										data-testid="kit-btn-sm"
									>
										{copy.save}
									</Button>
									<Button disabled data-testid="kit-btn-disabled">
										{copy.disabled}
									</Button>
									<Button
										variant="primary"
										loading
										data-testid="kit-btn-loading"
									>
										{copy.submitting}
									</Button>
									<span data-testid="kit-spinner">
										<Spinner size={20} />
									</span>
								</div>
								<div className={styles.group}>
									<IconButton
										icon={Search}
										label={copy.search}
										variant="ghost"
										data-testid="kit-ib-md"
									/>
									<IconButton
										icon={Pencil}
										label={copy.save}
										variant="secondary"
										data-testid="kit-ib-secondary"
									/>
									<IconButton
										icon={Plus}
										label={copy.newWork}
										variant="primary"
										data-testid="kit-ib-primary"
									/>
									<IconButton
										icon={ArrowLeft}
										label={copy.back}
										variant="secondary"
										size="header"
										data-testid="kit-ib-header"
									/>
									<IconButton
										icon={X}
										label={copy.close}
										variant="ghost"
										size="sm"
										data-testid="kit-ib-sm"
									/>
								</div>
							</section>

							{/* Section 2 — 分段、流程轨与步骤 */}
							<section
								className={`${styles.section} ${styles.secFlow}`}
								data-testid="kit-sec-flow"
							>
								<h2 className={styles.sectionTitle}>{copy.secFlow}</h2>
								<div className={styles.group} data-testid="kit-tabs-demo">
									<SegmentedTabs
										items={[
											{
												value: 'all' as const,
												label: copy.all,
												badge: 12,
												testId: 'kit-tab-all',
											},
											{
												value: 'active' as const,
												label: copy.active,
												badge: 3,
												testId: 'kit-tab-active',
											},
											{
												value: 'done' as const,
												label: copy.doneTab,
												badge: 9,
												testId: 'kit-tab-done',
											},
										]}
										value={tab}
										onChange={setTab}
										ariaLabel={copy.chapterList}
									/>
								</div>
								<div data-testid="kit-flowrail">
									<FlowRail
										items={FLOW_STAGE_IDS.map((id, index) => ({
											id,
											label: copy.flowStages[index] ?? id,
											status:
												index < 3
													? ('done' as const)
													: index === 3
														? ('current' as const)
														: ('upcoming' as const),
											onClick:
												index < 3
													? () => setFlowStage(copy.flowStages[index] ?? id)
													: undefined,
										}))}
										ariaLabel={copy.flowAria}
									/>
								</div>
								<p className={styles.note} data-testid="kit-flow-state">
									{flowStage ? copy.flowView(flowStage) : copy.flowView('—')}
								</p>
								<div data-testid="kit-stepper">
									<Stepper
										steps={copy.stepperSteps}
										current={step}
										onStepClick={setStep}
									/>
								</div>
							</section>

							{/* Section 3 — 表单与输入控件 */}
							<section
								className={`${styles.section} ${styles.secForms}`}
								data-testid="kit-sec-forms"
							>
								<h2 className={styles.sectionTitle}>{copy.secForms}</h2>
								<Card>
									<div className={styles.formGrid}>
										<div data-testid="kit-kvrow-specimen">
											<KvRow label={copy.workTitle}>
												<div data-testid="kit-field-title">
													<TextInput value={title} onChange={setTitle} />
												</div>
											</KvRow>
										</div>
										<KvRow label={copy.preset}>
											<div data-testid="kit-field-preset">
												<Select
													value={preset}
													onChange={setPreset}
													options={[
														{ value: 'faithful', label: copy.presetFaithful },
														{ value: 'condensed', label: copy.presetCondensed },
														{ value: 'polished', label: copy.presetPolished },
													]}
												/>
											</div>
										</KvRow>
										<KvRow label={copy.resolution}>
											<div data-testid="kit-field-resolution">
												<CompactSelect
													value={resolution}
													onChange={setResolution}
													options={[
														{ value: '2k', label: '2K' },
														{ value: '4k', label: '4K' },
													]}
												/>
											</div>
										</KvRow>
										<KvRow
											label={copy.synopsis}
											align="start"
											className={styles.fieldWide}
										>
											<div data-testid="kit-field-synopsis">
												<Textarea
													value={synopsis}
													onChange={setSynopsis}
													rows={3}
												/>
											</div>
										</KvRow>
										<KvRow label={copy.concurrency}>
											<div data-testid="kit-field-concurrency">
												<NumberInput
													value={concurrency}
													onChange={setConcurrency}
													min={1}
													max={8}
													step={1}
													ariaLabel={copy.concurrency}
													suffix={copy.concurrencyUnit}
												/>
											</div>
										</KvRow>
										<KvRow label={copy.density}>
											<div data-testid="kit-field-density">
												<Slider
													value={density}
													onChange={setDensity}
													min={0}
													max={100}
													suffix="%"
													aria-label={copy.density}
												/>
											</div>
										</KvRow>
										<KvRow label={copy.accent}>
											<div data-testid="kit-field-accent">
												<ColorInput
													value={accent}
													onChange={setAccent}
													aria-label={copy.accent}
												/>
											</div>
										</KvRow>
										<KvRow label={copy.autoplay}>
											<div data-testid="kit-field-autoplay">
												<Toggle
													on={autoplay}
													onChange={setAutoplay}
													aria-label={copy.autoplay}
													data-testid="kit-toggle-autoplay"
												/>
											</div>
										</KvRow>
										<KvRow label={copy.checks}>
											<div
												className={styles.group}
												data-testid="kit-field-checks"
											>
												<Checkbox
													checked={fidelity}
													onChange={setFidelity}
													label={copy.fidelity}
												/>
												<Checkbox
													checked={review}
													onChange={setReview}
													label={copy.review}
												/>
											</div>
										</KvRow>
										<KvRow label={copy.proofread}>
											<div data-testid="kit-field-proofread">
												<RadioGroup
													value={proofread}
													onChange={setProofread}
													options={[
														{ value: 'verbatim', label: copy.proofVerbatim },
														{ value: 'para', label: copy.proofPara },
														{ value: 'digest', label: copy.proofDigest },
													]}
												/>
											</div>
										</KvRow>
										<KvRow label={copy.modelKey}>
											<div data-testid="kit-field-secret">
												<Field label={copy.modelKey} hint={copy.keyHint}>
													<PasswordInput
														value={secret}
														onChange={setSecret}
														visible={secretVisible}
														onVisibleChange={setSecretVisible}
														aria-label={copy.modelKey}
													/>
												</Field>
											</div>
										</KvRow>
										<KvRow
											label={copy.sourceFiles}
											align="start"
											className={styles.fieldWide}
										>
											<div data-testid="kit-field-files">
												<FileDrop
													onFiles={(picked: File[]) =>
														setFiles(picked.map((file: File) => file.name))
													}
													accept=".epub,.txt,.pdf"
													multiple
													title={copy.fileTitle}
													description={copy.fileDesc}
													actionLabel={copy.fileAction}
													icon={<FileUp size={28} strokeWidth={1.5} />}
													testId="kit-filedrop"
												/>
												<p
													className={styles.note}
													data-testid="kit-files-state"
												>
													{copy.filesPicked(files)}
												</p>
											</div>
										</KvRow>
										<KvRow label={copy.pace} className={styles.fieldWide}>
											<div data-testid="kit-field-pace">
												<FollowGlobalField
													label={copy.pace}
													globalValue={copy.paceGlobalValue}
													isCustom={customPace}
													onModeChange={setCustomPace}
													testId="kit-follow-global"
												>
													<Select
														value={pace}
														onChange={setPace}
														options={[
															{ value: 'steady', label: copy.paceSteady },
															{ value: 'rush', label: copy.paceRush },
															{ value: 'polish', label: copy.pacePolish },
														]}
													/>
												</FollowGlobalField>
											</div>
										</KvRow>
									</div>
								</Card>
							</section>

							{/* Section 4 — 内容与状态原语 */}
							<section
								className={`${styles.section} ${styles.secContent}`}
								data-testid="kit-sec-content"
							>
								<h2 className={styles.sectionTitle}>{copy.secContent}</h2>
								<SectionLabel>{copy.chapterList}</SectionLabel>
								<Card padding="default" data-testid="kit-card">
									<div className={styles.rows}>
										{copy.rows.map((row, index) => (
											<ListRow
												key={row.title}
												leading={
													<span className={styles.rowNum}>{index + 1}</span>
												}
												title={row.title}
												subtitle={row.subtitle}
												trailing={
													<ChapterStatusMark
														status={
															(['published', 'producing', 'waiting'] as const)[
																index
															] ?? 'published'
														}
														attention={index === 2}
													/>
												}
												actions={
													<IconButton
														icon={Pencil}
														label={copy.save}
														size="sm"
														data-testid={`kit-row-action-${index + 1}`}
													/>
												}
												interactive
												selected={selectedRow === index}
												onClick={() => setSelectedRow(index)}
												testId={`kit-row-${index + 1}`}
											/>
										))}
									</div>
								</Card>
								<KvRow label={copy.statusRow} labelWidth="wide">
									<div className={styles.group} data-testid="kit-status-words">
										<StatusWord tone="neutral">{copy.swDraft}</StatusWord>
										<StatusWord tone="accent">{copy.swQueued}</StatusWord>
										<StatusWord tone="success">{copy.swDone}</StatusWord>
										<StatusWord tone="warning">{copy.swPending}</StatusWord>
										<StatusWord tone="danger">{copy.swFailed}</StatusWord>
									</div>
								</KvRow>
								<div className={styles.group} data-testid="kit-status-tags">
									<StatusTag tone="neutral">{copy.stIdle}</StatusTag>
									<StatusTag tone="active">{copy.stPainting}</StatusTag>
									<StatusTag tone="success" icon={Star}>
										{copy.stPublished}
									</StatusTag>
									<StatusTag tone="warning">{copy.stPending}</StatusTag>
									<StatusTag tone="error">{copy.stFailed}</StatusTag>
									<StatusTag tone="active" busy>
										{copy.stAnalyzing}
									</StatusTag>
								</div>
								<div className={styles.group}>
									<StatusPill status="published" />
									<StatusPill status="producing" />
									<StatusPill status="waiting" />
								</div>
								<div className={styles.group} data-testid="kit-chips">
									{(['role', 'scene', 'prop', 'world'] as const).map(
										(value, index) => (
											<Chip
												key={value}
												active={chip === value}
												aria-pressed={chip === value}
												onClick={() => setChip(value)}
											>
												{copy.chips[index]}
											</Chip>
										),
									)}
								</div>
								<div className={styles.stack} data-testid="kit-progress">
									<ProgressMeter
										value={0.62}
										ariaLabel={copy.pmIllustration}
										active
									/>
									<ProgressMeter
										value={0.4}
										size="sm"
										tone="success"
										ariaLabel={copy.pmChapter}
									/>
									<ProgressMeter indeterminate ariaLabel={copy.pmStyle} />
								</div>
								<MetaLine items={copy.meta} />
								<div className={styles.group}>
									<Button
										variant="secondary"
										size="sm"
										onClick={() => setCollapseOpen((open) => !open)}
										data-testid="kit-collapse-toggle"
									>
										{collapseOpen ? copy.collapseHide : copy.collapseShow}
									</Button>
									<Dropdown
										trigger={copy.moreActions}
										label={copy.chapterActions}
										className={buttonClasses('secondary', 'sm')}
										triggerTestId="kit-dropdown"
										items={[
											{
												label: copy.ddRename,
												icon: Pencil,
												testId: 'kit-dd-rename',
												onSelect: () => setLastAction(copy.ddRename),
											},
											{
												label: copy.ddCopy,
												icon: Copy,
												testId: 'kit-dd-copy',
												onSelect: () => setLastAction(copy.ddCopy),
											},
											{
												label: copy.ddDelete,
												icon: Trash2,
												danger: true,
												testId: 'kit-dd-delete',
												onSelect: () => setLastAction(copy.ddDelete),
											},
										]}
									/>
								</div>
								<p className={styles.note} data-testid="kit-action-state">
									{lastAction
										? copy.lastAction(lastAction)
										: copy.lastAction('—')}
								</p>
								<Collapse open={collapseOpen}>
									<p className={styles.note} data-testid="kit-collapse-body">
										{copy.collapseBody}
									</p>
								</Collapse>
								<div data-testid="kit-empty">
									<EmptyState
										icon={Inbox}
										title={copy.emptyTitle}
										text={copy.emptyText}
									/>
								</div>
							</section>

							{/* Section 5 — 下沉表面与系列色 */}
							<section
								className={`${styles.section} ${styles.secSurfaces}`}
								data-testid="kit-sec-surfaces"
							>
								<h2 className={styles.sectionTitle}>{copy.secSurfaces}</h2>
								<div className={styles.sunkenPanel}>
									<p
										className={styles.sunkenNote}
										data-testid="kit-sunken-note"
									>
										{copy.sunkenNote}
									</p>
									<div className={styles.swatches}>
										<span className={styles.swatchLabel}>
											{copy.seriesLabel}
										</span>
										{(
											[
												styles.swatchC1,
												styles.swatchC2,
												styles.swatchC3,
												styles.swatchC4,
												styles.swatchC5,
												styles.swatchC6,
											] as const
										).map((swatch, index) => (
											<span
												key={swatch}
												className={`${styles.swatch} ${swatch}`}
												data-testid={`kit-series-c${index + 1}`}
											/>
										))}
									</div>
								</div>
							</section>
						</div>
					</div>
				</ScrollArea>
			) : (
				<div className={styles.viewStage}>
					{view === 'standard' ? (
						<StandardMediaView lang={lang} />
					) : view === 'workbench' ? (
						<WorkbenchLayoutView lang={lang} />
					) : view === 'data' ? (
						<DataWorkspaceView lang={lang} />
					) : view === 'usage' ? (
						<UsageFeedbackView lang={lang} />
					) : view === 'compare' ? (
						<CompareView lang={lang} />
					) : (
						<ChatDemoView lang={lang} />
					)}
				</div>
			)}
		</div>
	)
}

/**
 * 画廊页四语切换：同时驱动全局 i18n（kit 原语内 scoped('kit') 的真实翻译）
 * 与 <html lang>；languageChanged 订阅保证 i18n.t() 取值的原语随语言重渲染。
 */
function useLanguage(): [Lang, (lang: Lang) => void] {
	const [lang, setLangState] = useState<Lang>(() =>
		locales.includes(i18n.language as Locale)
			? (i18n.language as Lang)
			: 'zh-CN',
	)
	const [, bump] = useState(0)
	useEffect(() => {
		const rerender = () => bump((n) => n + 1)
		i18n.on('languageChanged', rerender)
		return () => {
			i18n.off('languageChanged', rerender)
		}
	}, [])
	useEffect(() => {
		document.documentElement.lang = lang
		if (i18n.language !== lang) void i18n.changeLanguage(lang)
	}, [lang])
	const setLang = (next: Lang) => {
		void i18n.changeLanguage(next)
		setLangState(next)
	}
	return [lang, setLang]
}

/**
 * 画廊页主题：写入并跟随 <html data-theme>——MutationObserver 让 e2e 侧
 * 直接改属性（shoot.setTheme）时，分段选择器仍能保持高亮同步。
 */
function useTheme(): ['light' | 'dark', (theme: 'light' | 'dark') => void] {
	const [theme, setThemeState] = useState<'light' | 'dark'>('light')
	useEffect(() => {
		const root = document.documentElement
		if (root.dataset.theme !== 'light' && root.dataset.theme !== 'dark') {
			root.dataset.theme = 'light'
		}
		setThemeState(root.dataset.theme === 'dark' ? 'dark' : 'light')
		const observer = new MutationObserver(() => {
			const next = root.dataset.theme
			if (next === 'light' || next === 'dark') setThemeState(next)
		})
		observer.observe(root, {
			attributes: true,
			attributeFilter: ['data-theme'],
		})
		return () => observer.disconnect()
	}, [])
	useEffect(() => {
		document.documentElement.dataset.theme = theme
	}, [theme])
	return [theme, setThemeState]
}
