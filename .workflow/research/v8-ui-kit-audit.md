## 结论

v8 原型实际上已经有一套“共享原语 + 单文件样式表”的雏形：`kit.css`（168 行全局类）给出三套版面骨架与全部控件规格，`kit.js` 用 `t1()/t2()/pane()/btn()/ib()/tabs()/tile()/kv()/status()/chapterNav()/openChat()` 把可复用结构做成函数。ac-integration 的 `components/` 覆盖了控件层（Button/Card/Tabs/StatusTag/Modal/Drawer/ScrollArea/Form…），**但版面层几乎全缺**：没有 T1/T2/T3 模板、没有 pane、没有固定尺寸图块、没有通知浮层、没有统一章节目录、没有系列色与聊天面板尺寸 Token。同一条版面规则目前在 BiblePage、EditorPage、CrewPage 各写一遍，且门禁不检查宽度类数值——这正是新 spec 需要一次性收口的点。

## 一、原语目录

尺寸摘自 `kit.css`；ac 现状均为 `Novelive-worktrees/ac-integration/packages/ui/src`（下称 `U/`）。

| 原语 | 用途 | 规格（尺寸/Token） | 原型出处 | ac-integration 现状 |
|---|---|---|---|---|
| T1 `.standard` 标准页 | 书库/画风库/用量/队列/系列/导出/新建 | `width:min(100%-32px,var(--container-max))` 居中、`padding-top:48`、header 下 48、唯一滚动区 `.scroll` | kit.css:78-81 | **缺失**。`Page.tsx` 有 form/list/workbench/full 宽度档与 `pageHeader`，但无 T1 骨架语义；`Page.module.css:1-41` 用 48px 全向内边距 |
| T1 父级返回 `‹ 父级名` | 二级页唯一返回写法 | 13px、gap 4、`--radius-tag`、位于标题上方 | kit.css:52,80；kit.js `t1()` | **缺失**。`Page` 无 `parent/back` 参数；页面各写 eyebrow（如 `ImportPage.tsx:419` 的 `backToLibrary`） |
| T2 `.workbench` 工作台 | 制作台/设定集/剧本/画风/素材出错/设置… | `height:100%` flex 列；header 64px + panel 撑满 | kit.css:78,82-86 | **缺失为共享原语**。`BiblePage.module.css:92-120` 自建 `.workbench[data-layout]`；`editor.css:6-18` 自建 `.editor-workbench`；`CrewPage.module.css:1-23` 自建 `.page/.workspace/.center` —— 三份同构重复 |
| T2 紧凑页头 | 标题 20/700、上下文 13 灰、页内分段、右侧操作 | 高 64、gap 16、图标按钮 36×36 | kit.css:82-85 | **部分存在**：`Page.tsx` `compactHeader`（`Page.module.css:64-84`）已有 64px 与 20px 标题，但无“上下文”槽与返回图标槽 |
| `.panel` | 页头下的整块悬浮面板 | `--surface-sunken` + hairline + `--shadow-glass` + `--radius-shell`，铺满剩余高度 | kit.css:61,86 | **缺失**；材质类已存在（`base.css` `.glass-panel`、`nl-card`） |
| `.pane` / `.main-pane` | 固定宽列、各自滚动、1px 分隔线 | 非主列 `flex:none;width:var(--pane-width,240px)`；`.pane+.pane{border-left}`；padding 24 | kit.css:86-89 | **缺失**。列宽散落在各页 CSS：280/240/300/340/420/520（`group-b.js:609,826`；`editor.css:373-387`；`BiblePage.module.css:104-120`） |
| `.reading` | 主列阅读宽度 | `width:min(100%,820px)` 居中 | kit.css:91 | **缺失**；`base.css` `.prose` 只限 68ch |
| T3 `.stage` | 游玩/试玩 | `position:fixed;inset:0`、`--stage-frame`/`--stage-text` | kit.css:92；`screens/player.js:496-560` | **存在**：`pages/player/player.css`、`controls.css`（T3 已落地，可原样继承） |
| `.card` | 内容卡 | `--surface-raised` + `--glass-border` + `--shadow-glass` + padding 24 + `--radius-card` | kit.css:25-26 | **存在但偏离**：`Card.tsx`/`Card.module.css:1-4` 只有圆角+`overflow:hidden`，内边距由每页补 → 卡片疏密不一致 |
| `.row` 列表行 | 成员、条目、导航行 | `min-height:52`、padding 8/12、`--radius-inset`、悬停 wash | kit.css:27,45 | **部分存在**：`base.css` 只有 `.hover-row`/`.row-actions`（行为），无行原语；`SessionListItem.tsx` 属会话专用 |
| `.kv` 标签/值行 | 设定集、设置、导入回看 | `grid-template-columns:var(--label-width,88px) 1fr`、`min-height:44`、值 13px 灰 | kit.css:28-29 | **缺失**。各页自写 dl：`CharacterDetail.module.css:99-101`（64px 列）、`RelationCard.module.css:84-92`（64px）、`group-d` 设置行（`group-d.js:846`） |
| `.btn` / `.btn.primary` / `.ghost` / `.sm` | 主/次/小按钮 | 36 高、padding 0 16、13px、`--radius-control`；sm 30 高、12px | kit.css:42-47 | **存在**：`Button.tsx`（36 / sm 28、13px、`radius-control`）。**偏离**：sm 28 vs 30；`secondary` 用 `glass-panel` 玻璃底，原型普通按钮为 `surface-raised + glass-border` |
| `.ib` 图标按钮 | 页头、行内、图块操作 | 32×32；页头内 36×36 | kit.css:44,83 | **存在**：`IconButton` 默认 34，页面传 30/36 散值（`CharacterDetail.module.css:74-89`） |
| `.tabs` 分段控件 | 分区、筛选、二选一 | 容器 36（内 28 高按钮、3px 内衬、`surface-sunken` + hairline）；选中 `surface-container-highest` + inset hairline 描边、无滑动 | kit.css:49-51 | **存在但偏离**：`Tabs.tsx`/`Tabs.module.css` 用 `SlidingIndicator` 位移动画、选中只变字色。原型是静态底色。二选一需统一（建议保留动画，规格写进 DESIGN） |
| `.search` 页头展开搜索 | 列表 >20 条才出现 | 图标 32 → 展开 240px 无边框输入、36 高、`Ctrl+F/K` | kit.css:53-55；kit.js `search()` | **缺失**。`BiblePage.module.css:174-203`、`:1957-1964` 各写搜索框（`white-60` 底、36 高）；`SourceReferencesView.tsx:179` 第三份 |
| `.tile` 固定图块 | 表情 120×120、立绘 180×240、场景/画廊 240×135、look 90×120、封面 32、头像 32 | `--tw/--th` + `--radius-inset` + inset hairline；`.tile-grid{repeat(auto-fill,var(--cell,120px))}` | kit.css:94-100 | **缺失为原语**。比例散落：`DossierAssetSection.module.css:115-121`（3/4、16/9）、`IllustrationScreeningGrid.module.css:25,39`（min 180、4/3）、`BiblePage.module.css:910`（120）、`LocationCard.module.css:321`（136） |
| `.tile-actions` 悬停操作 | 换图/重画只在悬停出现 | 绝对定位右下、`surface-overlay` + `shadow-raised`、`:hover/:focus-within` | kit.css:101 | **部分存在**：`base.css` `.hover-row .row-actions` 同语义；图块版无 |
| `.zoom` 主图上限 | 画风/地点/失败图 | `--th:min(420px,45vh)`，`aspect-ratio:16/9` | `group-c.js:56`；`asset-error.js:85` | **缺失**。`BiblePage.module.css:1961` 只有 `max-width:420px`（无高度上限，v8 报的“巨图”根因） |
| `.kv`+.status 状态词 | 行内状态 | 纯文本 12px/500，alert=error，done=success，无底色 | kit.css:21-24 | **偏离**：ac 用 `StatusTag` 胶囊（`StatusTag.tsx`、5 tone）；原型 `.status` 是安静文字。需二者并存并规定用途 |
| `ProgressBar` | 进度条 | 原型 4px（卷列表）/6px | kit.css 无；`studio.js:98`；`group-a.js:464` | **存在**：`Card.tsx` `ProgressBar height=6` 默认、不定态实现完善 → 直接复用，仅调 4px 变体 |
| `.chapter-nav` / `.chapter-row` | 统一章节目录（剧本/播放器/回看/看板同源） | 行 52 高、序号列 22、当前章展开场次、`selected` 仅加粗不加底 | kit.css:105-112；kit.js `chapterNav()` | **缺失**。`player/controls/controls.css:707` 有 `.nl-chapter-row`（60 高、仅播放器）；`group-b.js:99` 剧本另写 → 三处不一致 |
| `.flow-rail` 流程轨 | 制作台页头下 | flex + `i` 分隔线 1px、13px | `studio.js:94-95` | **缺失** |
| `.need-grid` “需要你”卡 | 制作台看板 | `repeat(3,1fr)`、gap 16 | `studio.js:100-101` | **缺失**（`CrewCard.tsx` 是会话卡，不同用途） |
| `#notifications` 通知浮层 | 铃铛锚定 | 380×70vh、`surface-sunken`、hairline、`shadow-overlay`、24 内边距；组头 28 封面、行 44 高 | kit.css:113-122；`sessions.js:177-201` | **缺失**。ac 只有系统通知跳转（`shell/useShellNavigation.ts:11`），无站内浮层 |
| `#chat` 对话面板 | 右侧浮层 + 全屏 | 392 宽、`--radius-shell`、`--surface-sunken` 不透明、内容 ≤820、`.max` 全屏同底色 | kit.css:135-143 | **部分存在**：`features/crew` 抽屉（`ProducerSideDrawer.tsx:671-677` 宽 `--producer-drawer-width:420`、`mode=overlay/inline`）；主树 `AgentPanel.module.css:18` 440、圆角只左上。**宽度三套值** |
| 对话输入条 | 面板内向上生长 ≤ 面板一半 | `.composer.expanded{height:50%}`、textarea `field-sizing:content;max-height:168` | kit.css:150-155 | **部分存在**：主树 `Composer.tsx:28,94-103` 有 168/50%；ac `CrewComposer.tsx` 无展开控件（仅 `Textarea rows={1}`） |
| `.scroll` 渐隐 | 独立滚动区上下淡出 | `mask-image:linear-gradient(...,var(--fade-top,0),...,var(--fade-bottom,0))` + JS 量取 | kit.css:56；kit.js `fade()` | **缺失**：`ScrollArea` 只有悬浮滑块（`ScrollArea.module.css`），无渐隐 |
| `.kv`/`.stats` 空态 | 无内容 | kit `p.muted`；独立空态见 `library-empty.js` | `Page.tsx` `EmptyState` 56×56 图标、无卡框 | **存在**：与 DESIGN 一致，可直接用 |
| `.av` 头像 | 成员、通知行 | 24 默认、可传尺寸；圆形 | kit.js `av()` | **部分存在**：`RoleBadge` 是字徽，无头像组件；原型头像图来自 `crew-personas/J/roleN.webp`（ac 无该资源） |
| 步骤/向导 | 欢迎两步、设置步骤 | 编号 + 连线 | `Extended.tsx` `Stepper` | **存在**（向导），`SlidingIndicator` 亦齐全 |
| 系列色 `--c1..--c6` | 用量图表系列 | 由 `--stage-accent` 经 `oklch(from …)` 派生，暗色提亮到 .72 | kit.css:124-133 | **缺失**：`UsageChart.tsx` 单序列柱，无系列色 Token |
| 窗口顶栏 | 自绘标题栏 | 高 `--titlebar-height`、按钮 46 宽 | kit.css:58-60 | **存在**：`shell/TitleBar.tsx`/`.module.css`（36 高，按钮尺寸略异） |
| 侧栏 | 全局导航 | 248 宽、`--radius-shell`、`surface-sunken`、间距 12 | kit.css:61-77 | **存在且一致**：`AppShell.module.css:8-21`（248、shell 圆角、`space-3` 外边距） |
| Toast | 操作反馈 | 底部居中、`shadow-overlay`、`radius-card`、2200ms | kit.css:159 | **存在**：`Toast.tsx`（2400ms、`veil-95`、最多 3 条）。差异极小 |

## 二、Token 差异（DESIGN.md / tokens.css 需吸收）

已有且**无需改**：语义圆角 20/16/12/10/6（`tokens.css:226-239`）、字号阶梯含 32/20/18/13、间距 4–64、`--container-max:1280`、`--titlebar-height`、语义表面阶梯、`--stage-*`、`--role-*`、阴影四档、off-scale `--space-px-*`。

需新增或改：

1. `--chat-width:392px`、`--chat-gap`、`--chat-max-content:820px`（原型硬编码 392/820，kit.css:135-138）。
2. 图块尺寸 Token：`--tile-expression:120`、`--tile-portrait-w:180/h:240`、`--tile-scene-w:240/h:135`、`--tile-look:90/120`、`--image-max-h:min(420px,45vh)`、`--tile-grid-cell`（现状散在各页 aspect-ratio）。
3. 列宽 Token：`--pane-w-nav:280`、`--pane-w-index:240`、`--pane-w-aside:300`、`--pane-w-inspector:320/340`、`--pane-w-form:340/420`、`--reading-w:820`、`--board-w:1120`。
4. 行高档：`--row-h:52`、`--kv-label-w:88`、`--chapter-row-h:52`、`--compact-head-h:64`（现 64 写在 `Page.module.css:75`）。
5. 系列色 `--c1..--c6`（oklch from `--stage-accent`，暗色 `--series-lightness:.72`）——`UsageChart` 必须换成这组。
6. 滚动渐隐 `--fade-top/--fade-bottom`（默认 16px）。
7. DESIGN.md 文字冲突需改写：现文“左右各 48px 边距、最大 1280”（§版面与交互）vs 原型 `min(100%-32px,1280)`+`padding-top:48`；现文“内容宽度 form 760/list 960/workbench 1200”需补 “T2 工作台用 `width="full"` + 64px 紧凑页头 + 面板铺满”；现文“并排卡片一行最多 3 张”与 v8 书库 `minmax(360px,1fr)`、重画候选 `minmax(440px,1fr)` 冲突，改为“列宽由 min 决定，卡不放大”；补“三种版面模板 T1/T2/T3 只有这三种”“固定图格不随窗口放大”“少于 20 条不提供搜索”“返回控件仅两种写法”“对话输入条展开 ≤ 面板一半”。
8. `--radius-control` 内次级圆角：原型用 `calc(var(--radius-control) - 3px)`，建议固化为 `--radius-control-inset`。

## 三、现状的样式写法与漂移风险

- 组件样式：CSS Modules（`X.module.css`），全局工具类在 `base.css`（`nl-card`/`nl-btn*`/`hover-row`/`label-caps`/`prose`/动效关键帧）。页面级有三份**非模块**大文件：`pages/editor/editor.css`（2200+ 行）、`pages/player/player.css`、`pages/player/controls/controls.css`。
- 硬编码值：`BiblePage.module.css:104-120`（264/240/300/1040）、`editor.css:373-387`（520/420/480/360）、`CharacterDetail.module.css:99-101`（64px 标签列）、大量 `aspect-ratio`。门禁不管 `width`/`grid-template-columns`，所以不报。
- 原型自身也漂移：每个 screen 注入 `<style>` 且层层覆盖基础类（`group-a.js:76-97`、`group-c.js:1-85`、`group-d.js:841-865`、`studio.js:93-107`）。spec 必须明确禁止这种 per-screen 覆盖，否则“统一组件库”落不了地。

## 四、样式门禁现状（可复用、需加码）

已启用（`stylelint.config.mjs`）：`color-no-hex`、`color-named:never`、禁止 `rgb/rgba/oklch/…` 函数、颜色属性只允许 `var()/color-mix()/light-dark()`；插件 8 条：`novelive/radius-token-only`、`no-native-scrollbar`、`no-pill-radius-full`、`no-status-dot`、`no-solid-input-focus-outline`、`no-transition-all`、`no-raw-spacing-or-font-size-px`、`no-font-weight-600`。
JSX 门禁（`scripts/check-ui-components.mjs`）：`novelive/no-native-ui-control`（禁止裸 `button/input/select/textarea`）、`novelive/no-inline-ui-style`（禁止 style 内写 spacing/color/尺寸）；`design-guard-allowlist.json` 只允许逐文件计数豁免，上述 6 条为永久规则不可豁免。

## 五、建议的 UI Kit 目录与新增门禁

```
U/kit/
  layout/    StandardPage(T1) · WorkbenchPage(T2) · CompactHeader · BackLink
             Panel · Pane · ReadingColumn · StageShell(T3)
  controls/  Button · IconButton · SegmentedTabs · ExpandableSearch · Select
             Field · Toggle · Checkbox · Stepper · FlowRail
  content/   Card · ListRow · KvRow · SectionLabel · StatusWord · Chip
             ProgressMeter · EmptyState · MetaLine
  media/     Tile(expression|portrait|scene|look|cover) · TileGrid · TileActions
             ZoomImage · WorkCover · Avatar · RoleBadge(dossier 图块)
  data/      ChapterNav（唯一目录组件）· VolumeList · NeedGrid · KpiGrid
  feedback/  Toast · Banner · ConfirmDialog · Modal · Drawer · NotificationPopover
             LoadingState · Skeleton
  chat/      ChatPanel · ChatMessageList · Composer(expand≤50%) · AttachmentStrip
             ContextChip · DecisionCard
  index.ts   // 唯一出口；pages/ 只允许 import from '../../kit'
U/styles/tokens.css  (新增 §二 的 Token)
U/styles/kit.css     (仅 kit 内部可写的原语样式；替代原型全局类)
```

新增门禁（写入 spec 的验收条件）：

1. `novelive/no-literal-layout-dimension`：`width/height/min-*/max-*/flex-basis/grid-template-columns/aspect-ratio` 中除 `0`、`100%`、`auto`、`1fr`、`minmax(0,…)` 外必须取 Token——把现在散落的 240/280/300/420/820 一次性收口。
2. `novelive/no-page-style-block`：禁止 `pages/**`、`features/**` 新增 `.css`/`.module.css` 中重新定义版面模板类；只允许局部排版（文本流、表格）。现有 `editor.css` 列为限期迁移清单。
3. 扩充 `check-ui-components.mjs`：`novelive/no-native-ui-control` 目前只覆盖 `surfaces`，补 `pages/**` 已有内容；新增 `novelive/kit-import-only`（`pages/**` 不得 deep-import `components/*`，只能走 `kit` 出口）。
4. 组件清单测试：`kit/index.ts` 导出的每个原语必须有 `*.module.css` 与一处真实屏幕引用，防止“建了不用”。
5. 视觉回归脚本按 `ux-v8-brief` 的 1280/1440/1920 × 亮暗 六张截图逐屏对比，作为 shift-left 门禁。
6. 沿用现有 `no-raw-spacing-or-font-size-px`（现只查间距/字号）与 `radius-token-only`，不改动。

[INFERENCE] 原型 `--container-max` 与 ac `--container-max` 同为 1280、侧栏同为 248 且圆角一致，说明 v8 是在 0.2.0 骨架上收紧规格，而非换视觉语言——因此迁移成本主要在“把散落数值收进 Token + 补版面层”，不需要重做配色。