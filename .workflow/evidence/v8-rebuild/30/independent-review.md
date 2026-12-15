# Task 30 独立设计评审（欢迎页 · 书库 · 新建作品与系列 · 导入作品包）

## 结论与优先级

**总体判断：需先修复 1 项阻塞级（blocking）缺陷与 5 项主要（major）落差后再合并放行。**

空书库三态（`library-empty` / `library-empty-configured` / `library-empty-play`）与欢迎页基础骨架、导入作品包双列结构工艺扎实，亮/暗黑曜石阶梯与无系统滚动条均达标；但以下高影响问题明显破坏可用性或低于 0.2.0 / v8 原型工艺底线：

1. **[blocking] `import-series`「加入已有系列」弹窗宽仅 560px，右列统计表头被压成单字竖排（`作/品`、`总/卷/数`、`总/章/数`、`已/发/布`）** —— 根因是 `--modal-wide-w: 560px` 过窄且弹窗直接复用了全页版 `<Contents>`。
2. **[major] `series` / `series-characters` 按卷竖排单卡，宽屏右侧空出约 75% 留白，且 1280/1440 下将「共用角色」顶出视口**；同时「共用角色」退化为无头像的裸文字窄卡。
3. **[major] `library` / `library-details` 作品卡缺失 `ProgressMeter` 进度条与当前制作动作行，状态词未分级着色（`待确认` 无警示色）**；展开详情左列动作条悬空、右列章节缺列表行分隔与限高滚动。
4. **[major] `import-encoding` 编码候选做成大号卡片导致 1440×900 截断「改编要求」**；`import` 系列在 1280×800 下过早折为单列，把「作品设置」与主按钮「开始制作」全部推出首屏。
5. **[major] `install` / `install-project` 折叠入口「目录与素材」缺展开箭头、工程模式下残留禁用「可更新」复选框**；且套件 `Checkbox` 在 16px 方框上套用 6px 圆角，视觉呈现为圆形单选框。
6. **[major] 套件 `Stepper` 沿用 0.2.0 灰底边框方块**，未对齐 v8 原型的「圆形编号 + 纯文字」轻量步骤条（`--stepper-dot-size` 已定义却未使用）。

> 注：截图中侧栏全局导航仅显示「书库」系 `packages/ui/src/routes/registry.ts` 尚未挂载后续任务的路由所致，非 Task 30 缺陷；底部主题切换器带文字略显紧凑属于 `features/settings/Settings.tsx` 的既定实现，此处不计入 Task 30 阻断项。

---

## 一、跨屏共性问题（按套件 / 根因归并）

| 编号 | 影响屏幕（全宽度 · 亮/暗） | 问题与影响 | 严重度 | 原型 / 0.2.0 参考图 | 具体改动（文件与组件） | 工作量 |
| --- | --- | --- | --- | --- | --- | --- |
| **G1** | `import-series`（1280 / 1440 / 1920，亮/暗） | `<Modal size="wide">` 仅宽 `560px`，左列占去 `260px` 后右列仅剩 ~230px，导致四列统计标签逐字换行（`作/品`、`总/卷/数`、`总/章/数`、`已/发/布`）；底部「选择已有工程」「取消」「确定」挤在右侧；1280×800 下底部「共用角色」被截断；左列缺少 `--surface-sunken` 分层底色。 | **blocking** | `shots-v8/import-series-1440-light.png`、`shots-v8/import-series-1280-light.png` | 1. `packages/ui/src/styles/tokens.css:342`：将 `--modal-wide-w` 从 `560px` 调整为 `840px`（或新增 `--modal-picker-w: 840px` 并在 `kit/feedback/Modal.module.css:51-53` 映射）。<br>2. `packages/ui/src/features/series/Series.tsx:246-262`：「选择已有工程」改为 `variant="ghost"` 并推至底栏左侧（`margin-inline-end: auto`），与右侧「取消 / 确定」两端对齐。<br>3. `packages/ui/src/features/series/Series.tsx:266-315`、`Series.module.css:64-72`：弹窗右列不再复用全页 `<Contents>`，改用紧凑预览（标题 + 单行摘要 `N 卷 · M 部作品 · 共 K 章` + 横向封面网格 `repeat(auto-fill, minmax(74px, 1fr))` + 分隔线 + `共用角色`）；左列给 `background: var(--surface-sunken)` 与独立 `ScrollArea`，主副列高限 `min(490px, 62vh)`。 | M |
| **G2** | `install`、`install-project`（1280 / 1440 / 1920，亮/暗；波及所有复选框） | 16×16 的复选框使用 `border-radius: var(--radius-tag)`（6px），四个圆角几乎相接，视觉上呈圆形 `○`，与单选框 `RadioGroup` 难以区分。 | **major** | `shots-v8/install-1440-light.png`、`shots-v8/install-1440-dark.png` | `packages/ui/src/kit/controls/Checkbox.module.css:34`：将 `.checkBox` 的 `border-radius` 改为 `calc(var(--radius-tag) / 2)`（3px，与 `SeriesChart` 图例方块一致且符合 `radius-token-only` 门禁）。 | S |
| **G3** | `welcome`、`welcome-language`、`welcome-path`、`welcome-purpose`（1280 / 1440 / 1920，亮/暗） | `Stepper` 沿用 0.2.0 的灰底描边圆角方块，视觉沉重；`tokens.css:436` 已定义 `--stepper-dot-size: 24px` 却未接入。 | **major** | `shots-v8/welcome-1440-light.png`、`shots-v8/welcome-purpose-1440-light.png`（对比 `baseline-0.2.0/welcome-language-light.png`） | `packages/ui/src/kit/controls/Stepper.module.css:15-78`：移除 `.step` 的 `border`、`background` 与盒状 `padding`；将 `.stepIndex` 设为 `width: var(--stepper-dot-size); height: var(--stepper-dot-size); border-radius: var(--radius-full)`（当前步实心 `--color-primary` / `--color-on-primary`，已完成步 `--color-surface-container-highest`，未来步 `1px solid var(--hairline-strong)`），当前步文字加粗至 `700`。 | S |
| **G4** | `import`、`import-detected`、`import-encoding`、`import-series`（1280 / 1440 / 1920，亮/暗） | `Tile`（`variant="style"`）下方说明文字默认左对齐且为浅灰 12px，「自由创作」偏贴左下角，缺少居中对齐与选中态加粗。 | **minor** | `shots-v8/import-1440-light.png` | `packages/ui/src/kit/media/Tile.module.css:171-175`：为 `variant="style"` 的 `.caption` 增加 `text-align: center`，选中态 `.tile:has([data-selected="true"]) .caption` 设置 `color: var(--color-on-surface); font-weight: 700`。 | S |

---

## 二、逐屏评审表

### 1. 欢迎流程：`welcome`、`welcome-language`、`welcome-path`、`welcome-purpose`

| 屏幕 · 宽度 · 亮/暗 | 问题与影响 | 严重度 | 原型 / 0.2.0 参考图 | 具体改动（文件与组件） |
| --- | --- | --- | --- | --- |
| `welcome`、`welcome-language` · 1280 / 1440 / 1920 · 亮/暗 | 顶部步骤条为 0.2.0 边框方块（见共性 **G3**）；其余版面（56px 标志、28px 字标、760px 卡片、4 语言卡与原生问候语、亮暗对比度）均准确还原原型。 | major（同 G3） | `shots-v8/welcome-1440-light.png`、`shots-v8/welcome-1440-dark.png` | 按 **G3** 调整 `packages/ui/src/kit/controls/Stepper.module.css`。 |
| `welcome-purpose`、`welcome-path` · 1280 / 1440 / 1920 · 亮/暗 | 除步骤条（**G3**）外，第二步默认预选「创作」并额外增设底栏「进入书库」主按钮，选「只游玩」需点两次；原型不预选、点选卡片直接进入书库，底栏仅留「上一步」。*（交互判断：保留确认按钮可防误触，但按 v8 减法原则直接点卡进入更干脆。）* | minor | `shots-v8/welcome-purpose-1440-light.png`、`baseline-0.2.0/welcome-create-play-light.png` | `packages/ui/src/features/welcome/Welcome.tsx:115-177`：若对齐原型一步完成，取消 `path` 默认选中态，点击卡片直接调用 `void finish(id)`，底栏第二步仅保留「上一步」。 |

---

### 2. 书库：`library`、`library-details`、`library-empty`、`library-empty-configured`、`library-empty-play`

| 屏幕 · 宽度 · 亮/暗 | 问题与影响 | 严重度 | 原型 / 0.2.0 参考图 | 具体改动（文件与组件） |
| --- | --- | --- | --- | --- |
| `library` · 1280 / 1440 / 1920 · 亮/暗 | 1. 作品卡缺少 `ProgressMeter` 进度条与当前制作动作行（如「第 4 章 · 导演在写演出」），信息密度和质感低于 0.2.0 基线与 v8 原型。<br>2. 右上角状态词用无样式 `<span>` 渲染，`待确认` 与 `已停止` 均为普通灰字，未按 `DESIGN.md` 分级着色（`待确认` 应为 `--color-error`）。 | **major** | `shots-v8/library-1440-light.png`、`shots-v8/library-1440-dark.png`、`baseline-0.2.0/library-light.png` | `packages/ui/src/features/library/BookCard.tsx:24-90, 194-207`：接入 `ProgressMeter`（`size="sm"`，同行右侧放 `tabular-nums` 的 `{{published}} / {{chapters}} 章`）；状态词改用 `StatusWord`（`waiting_confirm` / `needs_attention` 传 `tone="danger"` 映射 `--color-error`，`queued` 传 `tone="muted"`）；将实时制作动作 / 停止章节独立成标题下方次级行。 |
| `library` · 1280 / 1440 / 1920 · 亮/暗 | 「最近打开」与作品卡当 `volumeTitle` 与 `title` 同名时上下两行文字完全重复（如两行均为「第二卷 海港灯影」），且「最近打开」未显示阅读进度（如 `第一卷 · 第 1 章` / `未读`）。 | minor | `shots-v8/library-1440-light.png` | `packages/ui/src/features/library/Library.tsx:396-401`、`BookCard.tsx:196`：副行补充最近阅读章节 / `未读`，若卷名与作品名相同避免无意义重复。 |
| `library-details` · 1280 / 1440 / 1920 · 亮/暗 | 1. 展开后卡片增高，左列因缺进度条显得空洞，「简介与目录 / 继续游玩」悬停在左半列中段且左缘未缩进对齐文字区。<br>2. 右列章节目录是裸 `<div className={s.lineup}>`，既无行高/悬停/分隔，也未包限高 `ScrollArea`（章节多时会拉爆整页）；行尾「▷ 游玩」文字重复，操作按钮顺序「移入回收站」排在「移除工程」之前。 | **major** | `shots-v8/library-details-1440-light.png` | `packages/ui/src/features/library/Library.module.css:142-171`、`BookCard.tsx:272-317`：左列 `.bookActions` 缩进对齐文字起始线（配合进度条填补视觉节奏）；右列章节行改用 kit `ListRow`（带行分隔/悬停）并置于限高 `--details-compact-max-h`（160px）的 `ScrollArea` 中，行尾播放操作收敛为紧凑 `IconButton` 或 `Play` 图标；工具行保持「移除工程」在前、「移入回收站」在后。 |
| `library-empty`、`library-empty-configured`、`library-empty-play` · 1280 / 1440 / 1920 · 亮/暗 | 无缺陷。七位 J 组角色头像、职务名、标题/副标题、主次按钮互换（「只游玩」态「导入作品包」为主按钮）、无多余页头按钮，三宽度亮/暗均与原型高度一致。 | — | `shots-v8/library-empty-1440-light.png`、`shots-v8/library-empty-configured-1440-light.png`、`shots-v8/library-empty-play-1440-light.png` | 无需改动。 |

---

### 3. 新建作品：`import`、`import-detected`、`import-encoding`、`import-series`

| 屏幕 · 宽度 · 亮/暗 | 问题与影响 | 严重度 | 原型 / 0.2.0 参考图 | 具体改动（文件与组件） |
| --- | --- | --- | --- | --- |
| `import`、`import-detected`、`import-encoding` · 1280 · 亮/暗 | 1280×800 下因 `@media (min-width: 1440px)` 过早折为单列，「作品设置」与唯一主按钮「开始制作」整块掉出首屏，需要滚动才能提交；原型在 1280×800 下通过收紧间距仍保持左右双列、一屏完整展示。 | **major** | `shots-v8/import-1280-light.png`、`shots-v8/import-detected-1280-light.png` | `packages/ui/src/features/create/Create.module.css:7-12`：在 1200px–1439px 区间保留双列（右列取 `--pane-w-340` 或 `--pane-w-420` 配合 `gap: var(--space-4)`、紧凑卡内边距），低于 1200px 再折单列（并同步更新 `DESIGN.md:58` 的断点说明）。 |
| `import-encoding` · 1280 / 1440 / 1920 · 亮/暗 | 1. 编码候选项复用了 `.kind` 大卡片样式（`padding: 16px`、大阴影、编码名与预览折成两行），两项即撑高 ~180px，导致 1440×900 下「改编要求」文本域被底部裁切。<br>2. 未完成解析时底栏缺失左侧摘要，`.lineup` 的 `space-between` 使 `+ 添加文件` 跳至最左侧。 | **major** | `shots-v8/import-encoding-1440-light.png`、`shots-v8/import-encoding-1440-dark.png` | 1. `packages/ui/src/features/create/Create.module.css:57-68`：将 `.candidate` 从 `.kind` 拆离，改为单行紧凑水平行（`display: flex; align-items: center; gap: var(--space-3); padding: var(--space-2) var(--space-3); border-radius: var(--radius-inset); border: 0; box-shadow: none`），预览文本单行省略。<br>2. `packages/ui/src/features/create/Create.tsx:415-438`：`+ 添加文件` 按钮设置 `margin-inline-start: auto` 始终右对齐。 |
| `import-detected` · 1280 / 1440 / 1920 · 亮/暗 | 1. `2 卷 · 2 章 · 0 张插图` 为可展开目录的按钮，但未配展开箭头图标，看不出可交互。<br>2. 文件图标裸放无原型 `--surface-sunken` 衬底框，且 `markdown` 被 `.toUpperCase()` 渲染为 `MARKDOWN`。 | minor | `shots-v8/import-detected-1440-light.png` | `packages/ui/src/features/create/Create.tsx:365-376, 417-428`：摘要按钮补 `icon={preview ? ChevronDown : ChevronRight}`；为 `FileText` 包一层 `--surface-sunken` 圆角衬底盒；格式名将 `markdown` 映射为 `Markdown`。 |
| `import-series` · 1280 / 1440 / 1920 · 亮/暗 | 1. 弹窗宽仅 560px，统计表头单字竖排、底栏拥挤、1280 裁切「共用角色」（详见共性 **G1**）。<br>2. 弹窗背后页面已回填的系列名 `雾港夜色` 被挤成两行（`雾港夜\n色`）。 | **blocking**（G1）+ minor | `shots-v8/import-series-1440-light.png`、`shots-v8/import-series-1440-dark.png` | 1. 按 **G1** 修复 `tokens.css`、`Modal.module.css` 与 `SeriesPicker`。<br>2. `packages/ui/src/features/create/Create.tsx:546-563`：系列名加 `className={s.fill}`（防窄挤压折行），右侧卷序 `Select` 保持紧凑宽度。 |
| `import` 系列 · 1280 / 1440 / 1920 · 亮/暗 | 右栏「画风」中 `自由创作` 标签左对齐偏灰（见共性 **G4**）。 | minor（同 G4） | `shots-v8/import-1440-light.png` | 按 **G4** 调整 `packages/ui/src/kit/media/Tile.module.css`。 |

---

### 4. 系列总览：`series`、`series-characters`

| 屏幕 · 宽度 · 亮/暗 | 问题与影响 | 严重度 | 原型 / 0.2.0 参考图 | 具体改动（文件与组件） |
| --- | --- | --- | --- | --- |
| `series`、`series-characters` · 1280 / 1440 / 1920 · 亮/暗 | 1. 「阅读顺序」按卷各自渲染独立网格，每卷 1 部作品时退化为单列纵排，1440 / 1920 宽屏右侧约 75% 为空白，直接违反「不能大片留白」与「一屏能放下就不滚动」硬规则（1280 与 1440 下「共用角色」均被顶出底边裁切）。<br>2. 每张卡均写 `第 1 部`（使用了卷内序号而非全系列序号），缺失 `ProgressMeter` 进度条、状态词与右向 `ChevronRight` 跳转箭头。 | **major** | `shots-v8/series-1440-light.png`、`shots-v8/series-1920-light.png`、`shots-v8/series-1440-dark.png` | `packages/ui/src/features/series/Series.tsx:84-126`、`Series.module.css:42-63`：将全部作品平铺进同一个 `auto-fill, minmax(min(100%, var(--library-card-min-w)), 1fr)` 网格；每卡顶部写 `{v.title} · 第 {globalIndex} 部` + 状态词，中段标题配 `ChevronRight`，底部配 `ProgressMeter`（`size="sm"`）+ `{{published}} / {{total}} 章`。 |
| `series-characters` · 1280 / 1440 / 1920 · 亮/暗 | 「共用角色」渲染为单张 ~300px 窄卡堆叠 4 行纯文本，无圆形角色头像/占位图，右侧留白约 75%，与原型全宽横向角色条落差明显。 | **major** | `shots-v8/series-1440-light.png`、`shots-v8/series-1440-dark.png` | `packages/ui/src/features/series/Series.tsx:128-142`、`Series.module.css`：改为单张全宽 `<Card>` 承接 `grid-template-columns: repeat(auto-fit, minmax(var(--pane-w-240), 1fr))` 横向角色项，每项左置圆形头像（`Tile variant="avatar"` 或首字占位），右置姓名、出场部数及以 `·` 连接的出场作品行。 |

---

### 5. 导入作品包：`install`、`install-project`

| 屏幕 · 宽度 · 亮/暗 | 问题与影响 | 严重度 | 原型 / 0.2.0 参考图 | 具体改动（文件与组件） |
| --- | --- | --- | --- | --- |
| `install`、`install-project` · 1280 / 1440 / 1920 · 亮/暗 | 1. 每部作品下方的「目录与素材」为可展开按钮，但无任何展开箭头图标，视觉上与右侧静态文字「安装后查看目录」无法区分。<br>2. 「可更新」复选框在 16px 下呈圆形（见共性 **G2**）。 | **major** | `shots-v8/install-1440-light.png`、`shots-v8/install-1440-dark.png` | 1. `packages/ui/src/features/install/Install.tsx:124-131`：给「目录与素材」按钮添加 `icon={open ? ChevronDown : ChevronRight}`（或改用 kit `Collapse`）。<br>2. 按 **G2** 修复 `packages/ui/src/kit/controls/Checkbox.module.css:34`。 |
| `install-project` · 1280 / 1440 / 1920 · 亮/暗 | 切至「另存独立工程」模式后，左侧作品行仍残留置灰的禁用复选框 `○ 可更新`；工程模式是整包另存为新工程，不按单部勾选更新，保留禁用勾框易造成误解。 | **major** | `shots-v8/install-project-1440-light.png`、`shots-v8/install-project-1440-dark.png` | `packages/ui/src/features/install/Install.tsx:106-115, 344-350`：将 `project` 模式与 `busy`/`done` 拆开，仅在 `!project && w.relation === 'update'` 时渲染 `Checkbox`，`project` 模式下改渲染纯状态词 `StatusWord`。 |
| `install`、`install-project` · 1280 / 1440 / 1920 · 亮/暗 | 右栏提示文案「不会修改原工程或安装版」含「安装版」一词（`ux-v8-brief.md:82` 要求界面避免出现「安装版」）；左栏版本副行 `本地 2 · 包内 1` 略短于原型的 `本地 2 · 包内版本 1`。 | minor | `shots-v8/install-project-1440-light.png`、`shots-v8/install-1440-light.png` | `packages/ui/src/features/install/Install.tsx:119, 396`：将「安装版」改为「已导入作品」，「包内 {{version}}」改为「包内版本 {{version}}」。 |
