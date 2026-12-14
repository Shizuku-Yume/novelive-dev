# Agent Crew 设计系统审计

**结论：设计系统验收不通过。** 制作工作台和共享档案使用既有色彩、字号、圆角 Tokens，也使用 `Button`、`Textarea`、`ScrollArea` 等组件。页面骨架、卡片、筛选和部分抽屉仍另建了一层实现。书库、导入、编辑器和全局队列延续 0.2.0 组件体系的程度明显更高。Task 03 交付了基础组件和有效的部分 lint 规则，未完成其「把现有页面中散落重复的卡片/标签/抽屉样式收拢回公共原语层」验收项。已归档的 GO/PASS 不能作为这一项的证明。

范围为 `ac-integration` 0253476f，对照 `main` c1ef193a。下文代码路径默认省略 `packages/ui/src/`。截图与运行记录在 `/tmp/ac-audit/design-system/`。覆盖 Task 03、指定的 5 个既有页面目录、shell 及所有新 feature 和六个新共享组件。播放器侧边制片以新 spec 的明确要求为准，制作细顶栏、画布并排和角色字徽以 v3 布局为准。

## 统计口径与 0.2.0 对照

| 指标 | 结果 |
|---|---|
| 新 `features/` CSS | 16 个模块，3,164 行。`SessionTimeline.module.css` 583 行。|
| 对原设计表面原语的直接引用 | `glass-panel` 0、`Page` 0、`Card` 0、`StatusPill` 0、`Chip` 1。计数按 JSX / 源码拼写。`Button` 自带 `glass-panel`，因此不是运行时玻璃数量。|
| 已复用组件的 JSX 出现次数 | `Button` 56、`IconButton` 8、`ScrollArea` 5、`SideDrawer` 3、`CrewCard` 3、`StatusTag` 27、`FocusChip` 5、`RoleBadge` 16、`SessionListItem` 1。`OverlayScrollbar` 直接引用 0，公共 `Textarea` 内置它。|
| 原生控件 | 28 处 `<button>`，其中制作组 21、档案 7。4 处 `<input>`，其中 2 处隐藏文件选择器、1 处原生颜色选择器、1 处目录编辑文本输入。`<textarea>`、`<select>` 各 0。计数包括语义专用缩略图和列表选项，不等同于 32 项违规。|
| Token 红线快照 | 13 条 `padding` / `margin` / `gap` 混有非零裸 `px`，分布在 7 个 feature CSS；0 条显式裸 `px` 字号；0 处写 `radius-full`、`transition: all`、局部 reduce 媒体块或 `backdrop-filter`。数值 `line-height` 没有通用 Token 阶梯，按 `.prose` 或明确字级角色核对，不逐条当违规。|
| 抽屉层 | 公共 `Drawer` 和 `SideDrawer` 各有一套壳层，制作画布和设定集制片各自再实现一套，共 **4 套壳层**。同一项「侧边制片」另外有 **2 套业务组件**。|

计数依据 `rg -o '<(button|input|textarea|… )\b' packages/ui/src/features -g '*.tsx'` 按标签单独统计，`rg --files … -g '*.css'` 配合 `wc -l`，并逐条查 CSS 属性。`--space-px-*` 已存在于 `tokens.css:376` 起，合法。1px hairline、50px 制作顶栏和媒体尺寸不计入裸间距。

| 0.2.0 表面 | 已读用法和对照 |
|---|---|
| 制作 / 书库 | 基线 `pages/production/ProductionPage.tsx:509,737` 用 `Page` / `Chip`。`pages/library/LibraryPage.tsx:414,479,1264` 用 `headline`、`glass-panel nl-card-interactive`、`Page`，紧凑横卡。集成书库 `pages/library/LibraryPage.tsx:463,1263` 保留模式，生产路由换成独立工作台。|
| 设置 / 设定集 | 基线 `pages/settings/SettingsPage.tsx:193,247,253,301` 用 `Page width="form"`、中日韩小标签、玻璃表面和 `Card`。基线设定集 `pages/bible/BibleProjectionView.tsx:588,768,874` 已用 `ScrollArea` / `Chip`，本来已有自绘三栏页头，因此其未用 `Page` 的缺口在本轮延续。|
| 编辑器 / Agent | 基线 `pages/editor/EditorPage.tsx:54,447` 用 `Page` 与双排版类。`panels/agent/AgentPanel.tsx:609` 用 `ScrollArea`，`panels/agent/Composer.tsx:281` 用 `Chip`。基线会话时标用 `i18n.language`，见 `AgentPanel.tsx:66–75`。|
| 原语 | 基线 `styles/base.css:163–181,383–410` 提供三件套玻璃表面、hover、CJK 小标签、`.prose`、等宽数字及标题。`components/Card.tsx:33,63,129,207` 集中卡片、状态标签及通用文字 Chip。`components/Page.tsx:12–16,41–52` 集中宽度和标题。以上原语仍在集成版。|

## 实跑与实测

使用现有 Electron build，`xvfb-run -a node /tmp/ac-audit/design-system/{runtime,extra,playable}.cjs` 分三次启动，使用独立 profile。原文通过真实 `import.file` IPC 建立，之后在这个临时工程补最小旁白剧本、已发布状态和合约合法的会话记录。亮/暗截图使用实际主题 Tokens。覆盖书库空态与作品列表、导入模型拦截、制作亮/暗、会话轨、成员、作品设置、分卷画布、设定集及原文搜索、设定集侧边制片、编辑及内联制片、已发布播放器及制片、全局队列。以下数据取自 DOM / `getComputedStyle` / `getBoundingClientRect`。

| 级别／表面 | 要求 | 实际与证据 |
|---|---|---|
| **blocking · 制作画布与抽屉原语** | Task 03:13「散落重复的卡片/标签/抽屉样式收拢回公共原语层」；`DESIGN.md:17,64`「Drawer 前缘」20px、`--shadow-overlay`。 | 目录画布是 `0px` 圆角、`box-shadow:none`，作品设置为 `20px 0px 0px 20px` 加 overlay shadow。设定集制片也为 20px + overlay shadow，却来自另一独立壳层。编辑器制片内联也为 `0px` / `none`。并排与覆盖可以有布局差异，前三套代码各自维护壳与动效仍直接违反收口。`08-canvas.png`、`07-work-settings.png`、`13-bible-producer.png`、`23-editor-inline-producer.png`，`runtime.log:958,1159`、`extra.log:2`、`playable.log:3`。|
| **major · 播放器窄窗口** | `DESIGN.md:39–40`「快捷控制栏只用图标……快捷按钮在对话框右下角」；spec:44 工程游玩时可唤出制片而仍可游玩。 | 420px 制片抽屉打开后，固定腾出 444px，499px 快捷栏从左侧溢出。`innerWidth=800` 时栏起点 −143px，第一按钮右边 −109px，快存等操作完全离屏。720px 时起点 −223px。宽窗口能避让，因而 gate 的 M-5 只覆盖一部分。`pages/player/controls/controls.css:409,453–456`，`25-player-producer.png`、`26-player-narrow-producer.png`、`playable.log:70` 起。|
| **major · 卡片内部标识** | spec:92「强类型本地化卡片 DTO」、spec:160「不在界面展示任何原始 JSON 或未封装底层错误」；主检出决策 `.workflow/decisions.md:1048`「严禁……内部字段名」，gate M-4 明列机器资产键须封装。 | 合约合法的 fixture 在摘要和「资产编号」两处显示 `traveler/coat/calm`。独立读到真实占位/降敏投递也直接传 `task.assetId`（`packages/creator/src/crew/workflow/asset-pool.ts:496–512,561–564`），`sanitizeCardText` 仅剔除 JSON/堆栈（`packages/creator/src/agent-runtime/presentation.ts:153–162`），UI 的清理也保留 slash key（`features/crew/SessionTimeline.tsx:612–617,825–832`、`features/crew/crew-helpers.ts:418–453`）。`21-crew-copy.png`。截图验证渲染，真实出图失败生产者由源码验证。|
| **minor · Crew 与共用制片时间** | `DESIGN.md:86` 要求四种界面语言，旧 Agent 选择应用语言。AM/PM 是本审计明确要求核查的现象，指南没有全语言 24 小时的逐字规定。 | 中文 UI，系统 locale `en-US`，两处显示 `04:10 AM`。`features/crew/crew-helpers.ts:957–963` 使用 `Intl.DateTimeFormat(undefined,…)`，`SessionTimeline.tsx:1162–1170` 渲染。`21-crew-copy.png`、`25-player-producer.png`。|
| **minor · 新建工程阻断卡文案** | `DESIGN.md:47,91`「不写说明性小字」「创作 Agent 叫 Novelive Agent」；spec:36 明确无配置时需提供可执行引导，且 spec:50 收口七角色。 | 阻断卡已有「前往设置 → 模型」，仍另写长段解释及三遍槽位名单。中文实跑同时出现七职务之外的 `Agent`，也把差分快速槽和图片槽与角色并列列数。`pages/import/ImportPage.tsx:539–563`、`components/ModelPreflightNotice.tsx:35–47`，`02-import-model-guard.png`、`runtime.log:31` 起。|
| **对照 · 系统组件确有复用** | `DESIGN.md:14,17–23,82`。 | 制作条为 50px，`crew-rail-toggle` 原生 12px / 10px 圆角且无玻璃阴影，旁边的公共「规则与模型」确有玻璃阴影；工作台 `main` 中 2 个玻璃元素来自两个次按钮。库中可交互作品卡为 16px 且有玻璃阴影。制作 composer 为 14px，无硬聚焦 outline，阴影落在外壳。设定集原文搜索为 14px / 10px / 36px。全局队列为 20px 浮层。`04-crew-light.png`、`12-library-work.png`、`14-bible-sources.png`、`18-dark-crew.png`、`20-global-queue.png`，`runtime.log:185–319`、`extra.log`。|

## 仅从源码核对的逐表面明细

`blocking` 用于违背 Task 03 明确验收或工程设计红线的独立根因。每行列出表面表现，同一根因在多个表面不重复计作独立阻塞。含实际截图的表面也可能有未触发分支。

### 制作工作台

| 表面 | 级别与要求 | 实现与代码证据 |
|---|---|---|
| 工作台及 50px 顶栏 | minor，`DESIGN.md:14,81`「次要按钮……都用玻璃面板」「优先复用组件」；spec:103 明确特殊 50px 工作台。 | `features/crew/CrewPage.tsx:1035–1057` / `CrewPage.module.css:1–23` 自有满幅骨架，特殊高度本身符合 spec。自造 rail toggle 和返回制片（共 2 原生），其尺寸、背景、hover 各自维护，右侧 3 个操作用 `Button`。已有 `StatusTag`、`ProgressBar`、`.tabular-nums`。`CrewTopBar.tsx:102–196`、`CrewTopBar.module.css:21–73`。|
| 链路条 | major，`DESIGN.md:14,20–21,63,81`「选中指示……共用 SlidingIndicator」「优先复用组件」。 | 4 种原生 quick canvas / 角色 / 素材选择按钮，重复胶签或次操作样式，`aria-current` 改底色和边线。素材和导航可操作按钮共用 tag 圆角、局部小字。链路横跳结构本身符合 v3。`features/crew/SessionChainBar.tsx:131,164,213,243`、`SessionChainBar.module.css:42–70,84–112`。|
| 会话轨 / 新话题 | minor，`DESIGN.md:48,50,63,66,81`「列表行只放必要信息」「列表行高不低于 52px」「列表索引共用 SlidingIndicator」「折叠区统一用 Collapse」。 | 复用 `ScrollArea`、`SessionListItem` 和表头排版；其会话分组不是普通书库行，展示进度/当前动作是 v3 明订。选中项自画底色，定位分组和新话题表单手画，范围项 1 处原生 `scopeChip` 复刻 `Chip`。外轨及新话题展收分别手写进场 / 条件挂载。`features/crew/SessionRail.tsx:94–172,190–226`、`SessionRail.module.css:1–21,57–103`。|
| 消息、进度、思考、提案、画布入口 | **blocking**，Task 03:13–14 指定收口封装信息/确认/动作卡片；`DESIGN.md:50,66,71–72,81`「24px」「折叠区统一用 Collapse」「卡片与空态标题 20px」。 | 通用路径用 `CrewCard`，待确认分支两处手造 `decisionCard`，画布入口另造整张 `<button>` 卡。自造思考折叠及撤销按钮。定稿缩略按钮、标签、选中环及放大按钮与档案资产版重复。`canvasCard` 内边距 12/16px、标题 13px，确认卡内边距 12px、标题 13px，分别用了自配 hairline / inset shadow。共 8 个原生 `<button>`。正文有 `.prose`；局部同步、思考与状态仍各自定义。`features/crew/SessionTimeline.tsx:131–159,242–265,354–421,641–705,802–846,1248–1325`、`SessionTimeline.module.css:292–361,414–542`。|
| Composer / 定位选择 / 插话 | major，`DESIGN.md:54,63,81–82`「36px……168px」「提供放大/收起按钮」「选中指示……共用」。 | 有公共 `Textarea`、`Button`、`ScrollArea`、`FocusChip` 和悬停贴图组件，但两套插话分段各画 `modeBtn`，选择器行与贴图触发另画，共 6 原生 button。隐藏 file input 正常。Textarea 设 `rows=1,maxRows=7`，实跑单行计算高度 44px，未见放大半屏入口；外层 focus 使用柔和阴影，未见硬 outline。`features/crew/CrewComposer.tsx:322–413,448–538`、`CrewComposer.module.css:24–70,160–177,203–218`。|
| 画布：分卷、插图、设定集、首章视觉 | **blocking**，Task 03:13–14「侧抽屉」「同心圆角」，`DESIGN.md:17,64,81`。 | 四画布共用 `CrewCanvasDrawer`，但该组件手写 presence、Escape、标题、ScrollArea 包裹、位移 CSS，重复 `SideDrawer` 的 inline 功能。前缘 0px / 无 shadow，背景 `--surface-canvas`，标题 14px。内文确实复用 `OutlineEditor`、`IllustrationScreeningGrid` 等，并保留公共控制。`features/crew/canvases/CrewCanvasDrawer.tsx:109–149,389–426,695–705`、`CrewCanvasDrawer.module.css:1–45,67–86`。|
| 成员规则与模型 | major，`DESIGN.md:17,47,72,81`「Drawer 前缘」「不写说明性小字」「区块标题 18px」。 | 使用 `SideDrawer mode="inline"`、`Button`、`Select`、`Textarea`、CJK 排版标签。内联壳没有前缘圆角或 overlay shadow，自画 14px profile 名称与多个 section surface。标题下的角色、副标题下角色名和职责说明同时出现。`features/crew/drawers/MemberDrawer.tsx:579–619,647,731,963`、`MemberDrawer.module.css:7–48`，`06-member.png`。|
| 作品设置与导出 | minor，`DESIGN.md:46–47,50,81`「一个主操作」「只用 space Tokens」「优先复用组件」。 | `SideDrawer mode="overlay"`、`Select`、`Textarea`、各类 `Button`，签名清晰。外壳合规。分组手绘，内边距 14px，许多说明占行，抽屉同时提供保存和出口主操作。原生颜色选择保留浏览器 picker，输入本身已去 outline 并取 focus shadow，不作为绕过量计分。`features/crew/drawers/WorkSettingsDrawer.tsx:678–705,782,828,1128–1253`、`WorkSettingsDrawer.module.css:7–14,68–94,282–299`。|
| 侧边制片（编辑器/播放器） | **blocking**，Task 03:13、spec:104「编辑器/设定集/播放器接入侧边唤出制片抽屉」。 | `ProducerSideDrawer.tsx:658–710` 使用共享 `SideDrawer`、`SessionTimeline`、`CrewComposer`，公共复用较完整。与只在 Bible 使用的 `SideProducerDrawer` 各有一套会话读取、流式输入和卡片路径。编辑、播放分别走 inline、overlay，且标题/说明与设定集不同。引用 `pages/editor/EditorPage.tsx:473–483`、`pages/player/PlayerPage.tsx:1281–1291`、`pages/bible/BibleProjectionView.tsx:1481–1488`。|

### 共享档案与画布内文

| 表面 | 级别与要求 | 实现与代码证据 |
|---|---|---|
| 角色、地点、画风详情 | major，`DESIGN.md:18–19,50,71–73,81`「卡片内边距 24px」「长文用 prose」「优先复用」。 | 三者共用 `DossierDetail.module.css`，也确实跨 Bible 和画布共用详情。外层手写 `surface-raised`/hairline、16px（紧凑 12px）padding、16px 标题、13px/1.65 prose，`.tagItem` 再造标签并写 `2px 8px`。角色与画风各有一处原生媒体按钮，地点无裸按钮。状态、表单和主要动作确实走 `StatusTag`、`Textarea`、`Button`。`features/shared-dossier/DossierDetail.module.css:1–14,75–120,160–185`、`CharacterDossierDetail.tsx:252,283,540`、`LocationDossierDetail.tsx:137,168,237`、`StyleDossierDetail.tsx:159,331`。|
| 素材上传、版本采用和历史 | major，`DESIGN.md:21,50,80–81`「文字标签语义圆角」「阴影只从 Tokens 取值」。 | 上传、采用和恢复使用 `Button`，文件输入为隐藏。3 处原生预览/灯箱按钮，重复 Timeline 的缩略卡和放大视觉。3 条 `padding:1px 5px` 的标签重复，选中环拼 `0 0 0 2px var(--color-primary)`。版本用本地化状态，检查未发现直接渲染 UUID。`features/shared-dossier/DossierAssetSection.tsx:99–165,228,274,294–347`、`DossierAssetSection.module.css:72–177`。|
| CG / 原书插图浏览 | minor，`DESIGN.md:50,72,81`「卡片内边距 24px」「区块标题 18px」。 | 两个 gallery section 自画卡壳，16px padding / 16px 标题 / 实线 hairline，继续复用 `DossierAssetSection`。`features/shared-dossier/CgIllustrationGallery.tsx:63–110`、`CgIllustrationGallery.module.css:7–35`。|
| 插图筛选、裁剪、详情 | major，`DESIGN.md:19–21,50,80–81`。 | 复用 `Modal`、`Textarea`、`Button` 处理保存/批量动作。网格卡及缩略图/裁剪两个原生 button 自写，裁剪用 tag 圆角、`3px` gap、`2px 6px`，选择阴影拼值。`features/shared-dossier/IllustrationScreeningGrid.tsx:207–244,278–335`、`IllustrationScreeningGrid.module.css:38–64,93–113`。|
| 分卷目录编辑 | major，`DESIGN.md:20,23,50,81`「Input 10px」「不用生硬实线描边」「只用 space Tokens」。 | 1 个可见原生文本输入绕过 `Input`，6px tag 圆角，裸 `3px 6px`，focus 取消 outline 并加 `--shadow-focus`，同时把透明 solid border 改成实色 hairline，底色是 `--surface-raised`。同一功能在制作画布、设定集骨架使用。`features/shared-dossier/OutlineEditor.tsx:188–225`、`OutlineEditor.module.css:78–101`。|
| 设定集制片浮层 | **blocking**，Task 03:13、`DESIGN.md:17,47,61,64,81`。 | 自己 createPortal、监听 Escape、维护 scrim 与 4 组 keyframe 和 16px 标题，形成第二份覆盖层壳。`ScrollArea`、`CrewCard`、`StatusTag`、`Textarea` 复用，消息布局和 form 与主时间线/Composer 分叉。两种覆盖壳都取同一 scrim Token，暗色值为 `.52`（亮色 `.36`），与指南 `.35` 的精确值不符，该共享 Token 在基线上已存在。`features/shared-dossier/SideProducerDrawer.tsx:167–199,401–459,589–619`、`SideProducerDrawer.module.css:1–83,109–113,285–329`、`styles/tokens.css:72,172`。|

### 既有页面、shell

| 表面 | 级别与要求 | 实现与代码证据 |
|---|---|---|
| Bible 工作台、页签、筛选 | major，`DESIGN.md:50–51,63,81–82`「设定集……用 Page width=full」「列表索引共用 SlidingIndicator」。 | 延续自绘 64px 满幅页头，标题 `--text-14`，页签有 `SlidingIndicator`，三栏主滚动有 `ScrollArea`。新增状态筛选及重置等原生按钮另绘，页签横滚只用 `.nl-scroll-hidden`，无公共滚动原语，该部分是基线已有的刻意特判。`pages/bible/BibleProjectionView.tsx:187–207,743–784,866–951,975,1307`、`BiblePage.module.css:7–55,1854–1921`。|
| Bible 新增条目与原文参考 | minor，`DESIGN.md:48,71,81`「行内操作平时隐藏」。 | 新增条目使用公共 `Modal`、表单和 `Button`。原文搜索原生 input 直接套 `.nl-input`，样式已共享。正文用 `.prose`，行尾两动作常驻，缺 `.hover-row` / `.row-actions`。`pages/bible/AddBibleEntryModal.tsx:329–349`、`SourceReferencesView.tsx:185–202,222–256`、`BiblePage.module.css:2015–2056`。|
| Bible 状态与圆点判读 | minor，`DESIGN.md:16,90`「用语义 Token」「未核对安静呈现」。 | 新详情用 neutral `StatusTag`；时间线 6px `.bullet` 由 `radius-full` 改成同形 `50%`，非语义写法，语义上是时间线节点。书库与 Bible 另有百分比圆角图标按钮，同样不按 10px，但不能当文字胶囊或状态圆点。`pages/bible/TimelineView.module.css:120–126`、`BiblePage.module.css:1150–1159,1557–1566`、`features/shared-dossier/dossier-utils.ts:99–113`。|
| 编辑器舞台、检查器、原文、制片 | major，`DESIGN.md:17,48,81–82`。 | 保留 `Page` 和覆盖原语，用共享 `Button` 或 `IconButton` 接入顶栏。原文两种上下文操作原生 button 共用 `editor-source-ask` 视觉类，已遵守 hover/focus 行动作，非独立样式。CastStrip 用 `ScrollArea`。检查器主体和对照 grid 是自定义可滚区加 `.nl-scroll-hidden` / `OverlayScrollbar`，没显示原生灰轨，按字面仍不是 `ScrollArea`。新制片以 inline sticky 挤压编辑工作区，此形态与既有覆盖 Agent 的 `DESIGN.md:29` 不同，spec 明确了接入制片，未逐字要求沿用覆盖。`pages/editor/EditorPage.tsx:55,473–483`、`SourcePanel.tsx:125–196`、`EditorMain.tsx:442–445`、`SentenceInspector.tsx:216,431,461`、`CompareModal.tsx:54,79`、`editor.css:18–30,1040–1045,2092–2118`。对照 grid 裸间距是遗留。|
| 播放器系统菜单及叠层 | minor（窄窗问题另列 major），`DESIGN.md:36,39,81`「默认……沿用应用 Tokens」「只用图标」；新 spec:44 明确创作入口。 | 工程分支新快捷入口复用播放器自己的 `.nl-qbtn`，菜单项沿用已有原生按钮。现有快控图标用 lucide 1.8，叠层重用 Tokens。`controls.css:436,458–460` 内现有 `color-mix(... white ...)` 固定白组件色，lint 放行；它属作品画面上的快控，不能据此断言默认菜单换成作品皮肤。设置下拉沿用专用 CSS，`--radius-inset` 12px 偏离 Select 的 10px。`pages/player/controls/QuickBar.tsx:49–70,119–125`、`MenuScreen.tsx:88–101`、`controls.css:845–855,990–998`。|
| 导入 | minor，`DESIGN.md:46–47,72,81`「一个主操作……标题右边」「卡片标题 20px」。 | 页骨架、模型阻断卡、DropZone、控件和进度均已有组件。阻断卡另定义 18px 标题和解释文案，主操作位于表单页脚，阻断时仍见第二个禁用 primary。真实阻断和指路是 spec 可见功能。`pages/import/ImportPage.tsx:539–580,783–796`、`ImportPage.module.css:370–400`。|
| 书库 | minor，`DESIGN.md:20,22,50,53,76`「控件圆角 10px」「空态不再套大卡框」「计数……tabular-nums」。 | 延续基线玻璃横卡、`Page`、`Chip`，状态切到 `StatusTag` 和文本；多选改原生整卡 button，玻璃视觉完整，适合作为整卡语义。空态仍给 `EmptyState card`，原始 0.2.0 已有；菜单圆角 `50%` 为本轮迁移写法。`pages/library/LibraryPage.tsx:393–419,461–493,1263–1320`、`LibraryPage.module.css:370–382,492–503`。|
| AppShell 新制作角色行 | major，`DESIGN.md:48,50,63,81`「列表行……52px」「侧边栏导航……共用 SlidingIndicator」。 | 壳全局/作品导航继续用 `ScrollArea` 和 `SlidingIndicator`，分组用 `Collapse`，子行用 `RoleBadge` / `StatusTag`；3 处原生行/展开/角色控件重做交互视觉，子角色 active 自设 `data-selected` 背景 ring，`.crewRoleBtn` 最小约 28px。紧凑 7 角色结构来自 v3，列表高度和共享选中体系存在具体偏差。`shell/AppShell.tsx:453–544,1104–1111,1242`、`AppShell.module.css:211–343`。|
| 全局制作状态与队列 | minor，`DESIGN.md:27,81,88`「全局制作状态（点开看队列）」和固定四态。 | 底部玻璃和四态正确，按钮使用静态 lucide；活跃或排队作品存在时主状态按钮跳到制作页，另一个图标专开队列。队列继续公共 `Drawer`，多行使用既有玻璃和 `SectionLabel`。新图标按钮为 `IconButton`，状态计数小标签仍私写。`shell/GlobalProductionQueue.tsx:217–236,274–328`、`shell/ProductionQueuePanel.tsx:97–174`。|

### Task 03 六个公共组件

| 原语 | 级别与要求 | 实现与代码证据 |
|---|---|---|
| `CrewCard` | **blocking**（与时间线卡片同根因），Task 03:13–14、`DESIGN.md:50,72,80–81`。 | 复用 `ProgressBar`，自己实现卡壳和 4 种状态。`info/task` 重复同一 CSS，基本卡不共用 `Card` / `.glass-panel`，自拼 ring 和不同阴影，14px 水平 padding，title 13px。相比 v3 确实沿用 `surface-raised` 方向，和产品既有 `Card` 没收口。`components/CrewCard.tsx:41–109`、`CrewCard.module.css:3–61,67–76,114–154`。|
| `FocusChip` | minor，`DESIGN.md:20–21,81`。 | 6px 主体正确，标签内容和移除分别是同级 button，避免嵌套。实现自己写底色、描边、hover 和小圆角控件，和旧 `Chip` 不共用基础样式。`components/FocusChip.tsx:63–84`、`FocusChip.module.css:3–43,77–94`。|
| `RoleBadge` | minor，`DESIGN.md:14–16,80`「图标底座……玻璃面板」「阴影只从 Tokens 取值」；spec:164 允许用职务与字徽占位。 | 字徽角色色和主圆角取 Tokens。激活时自配 inset ring 与 1.5px 外描边，非玻璃外壳；专用的小/中/大徽不是普通文字胶囊。`components/RoleBadge.module.css:10–36,40–71`。|
| `SessionListItem` | minor，`DESIGN.md:20,50,63,66,81`。 | 确实统一状态、`ProgressBar` 和 `Collapse`。主点击区和展开按钮均原生、自写 hover，展开作为控件却用 6px，未统一 52px 最小行高和 SlidingIndicator。业务需要的会话元信息为 v3 明订。`components/SessionListItem.tsx:77–154`、`SessionListItem.module.css:3–42,105–136`。|
| `SideDrawer` | **blocking**（与抽屉收口同根因），Task 03:13–14、`DESIGN.md:17,50,64,81`。 | overlay 与旧 `Drawer` 并列，分别维护 presence / scrim / transform / heading / `ScrollArea`，保留两套近同 CSS。overlay 的圆角和阴影正确；inline 缺它们。`viewportStyle` 直接写 `padding:'16px 18px'`，躲过 CSS lint。`components/SideDrawer.tsx:44–60,69–94,101–141`、`SideDrawer.module.css:39–89`，对照 `components/Extended.tsx:408–469` / `Extended.module.css:272–320`。|
| `StatusTag` | minor，`DESIGN.md:16,66,81`。 | Tag 圆角、spacing、状态色合规，未画状态点。部分 active 分支可挂 Spinner，使顶部运行进度和 spinner 同时动。`StatusPill`/`Chip` 与其继续各自维护，同样使用柔角状态字形。已存在的 `ProgressBar` 自带 `transition: width`，本轮调用把旧动效带进制作状态，违反「禁止直接动画 width」。`components/StatusTag.tsx:24–55`、`StatusTag.module.css:3–49`、`Card.tsx:118,171,207`、`Card.module.css:30–43`；实际顶栏组合 `features/crew/CrewTopBar.tsx:142–156`。|

## Task 03 与样式门禁的实际交付

**blocking · 验收缺口。** `git show --stat ca115c27` 显示 Task 03 改动 75 文件，同时新增 6 个组件、586 行 stylelint plugin 和 632 行单位测试。`git show ca115c27 --format= -- packages/ui/src/{pages,panels,shell}` 筛新增公共卡片/标签/抽屉调用，只命中一条给已有书库多选卡加 `glass-panel`。确实有共享标准色、语义 radius 大规模迁移、native scroll CSS 收到 base、可复用组件导出，后续也确实使用这些组件。Task 03:13 的旧样式迁移验收缺口由上面 4 套抽屉壳与同功能卡片分支直接证明。spec:101 要求后续所有界面「只复用原语、无法偏离规范」，Task 03:15 承诺「拦截页面样式中硬编码色值/非 Token 圆角、原生滚动条规则、细长 radius-full 文字胶囊、圆点状态指示与输入框实线聚焦描边」。

实测使用当前工作树安装的 Stylelint 18.1.0 和现有 config，分别对 `SessionTimeline.module.css` 的两份临时副本追加 CSS。命令为 `node_modules/.bin/stylelint --config stylelint.config.mjs /tmp/ac-audit/design-system/guard-positive.css` 和同命令下的 `guard-gaps.css`。正例 9 条 error，退出 **2**。漏检样本无输出，退出 **0**。

| 规则 | 实测结果与边界 |
|---|---|
| 硬编码色值 | 报 `#f00` 和 `rgb(0 0 0)`。放行 `background:red`、`border:1px solid red`、`box-shadow:0 0 8px black`。配置只在某些 longhand 上拦颜色关键字，inline style 与 JSX 不经此门禁。`stylelint.config.mjs:1–28`，`package.json:24`，`guard-positive.css:584` / `guard-gaps.css:584`。|
| 非 Token 圆角与细文字胶囊 | 报 `border-radius:16px` 与 `.pill { border-radius:var(--radius-full) }`。放行 50%、卡片用 6px `--radius-tag`，以及 CSS 单独写 `.root {border-radius:var(--radius-full)}`；最后一种是否为文字要看实际 DOM。生产代码有多处把 `radius-full` 换成等形 `50%`，测试证明 guard 不强制语义阶梯。`scripts/stylelint-design-guard.mjs:17,237–249,339–399`。|
| 圆点指示 | 报 `.statusDot`，放行 6×6 的泛名伪元素圆点。规则测试选择器和部分动画名，不知道元素表达的状态。新 feature 未确认有禁止的状态圆点或脉冲点。时间线点单列为几何样式。`scripts/stylelint-design-guard.mjs:409–458`，`guard-gaps.css:586`。|
| 输入硬聚焦线 | 报 `textarea:focus {outline:1px solid …}`，放行 `.field:focus-visible` 的同款 outline 以及 `textarea:focus {outline:0; border-color:…}`。CSS Module 自定义类、wrapper focus 和改实线 border 的情况无覆盖。目录输入是实际相邻例子。`scripts/stylelint-design-guard.mjs:51–57,484–497`，`guard-gaps.css:587–588`。|
| 滚动条 | 报 `scrollbar-width` 与 `::-webkit-scrollbar`，放行未接组件的 `overflow:auto`。全局兜底会皮肤化系统 scrollbar，因此「零手写 scrollbar 规则」和「所有滚区都用 ScrollArea」是两条证明。`scripts/stylelint-design-guard.mjs:268–307`，`guard-gaps.css:589`，`styles/base.css:8–51`。|
| 动效、字级和间距 | 报 `transition:all 1s`。放行 `transition:width .2s linear`、局部 reduce、13.5px 字号、7px gap、自定义 line-height。测试也放行 `.card::after` 加 hover 的底边滑动线（`guard-gaps.css:591–592`）。未见 feature 卡片底边滑动线；已知布局动画在共享 `ProgressBar`。`scripts/stylelint-design-guard.mjs:549–573`，`guard-gaps.css:584,590`。|

补充边界：`DESIGN.md:7–14` 规定暖灰纸感和语义 Tokens，集成版 `--surface-canvas` 的白色是继承的（`styles/tokens.css:87`），新 Crew 全幅直接用它。缺 `.glass-panel` 拼写不表示所有表面偏离玻璃，也不要求对实底 chrome 加 blur。未把原型 HTML 的局部裸 px、宽度动画当作覆盖强制规范的放宽。源文件未改动。此次运行没有用真实模型触发生图失败、卡死或走纯玩家导包，已入合约的记录用于验证上述渲染，不能替代 W3 的完整异常流、所有语言、所有响应尺寸与状态覆盖。
