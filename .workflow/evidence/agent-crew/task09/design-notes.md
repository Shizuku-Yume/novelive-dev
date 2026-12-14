# Task 09 设计审查与落地指南（`features/crew/` 与侧边栏 v3）

> 依据：`DESIGN.md`、`.workflow/standards.md`、`.workflow/specs/agent-crew.md`（What it does 1/2、How it is built 一）、`.workflow/research/agent-crew-prototype.html`（v3）、`.workflow/tasks/agent-crew/09-crew-ui-and-sidebar.md`、`packages/ui/src/styles/` 与 `packages/ui/src/components/`、`stylelint.config.mjs`、`scripts/stylelint-design-guard.mjs`。

---

## 一、视觉层级与布局对照（原型 v3 vs `DESIGN.md` & 规格）

### 1.1 左侧全局侧边栏（`packages/ui/src/shell/AppShell.tsx`）
- **外壳骨架保留现有 `AppShell` 结构**：固定 `248px` 宽悬浮实底卡（`margin: var(--space-3) 0 var(--space-3) var(--space-3)`，桌面自绘标题栏模式下 `margin-top: 0`，`border-radius: var(--radius-shell)`、`background: var(--surface-sunken)`、`border: 1px solid var(--hairline)`、`box-shadow: var(--shadow-glass)`），内部由 `<ScrollArea>` 承载，不使用原型 v3 中的全高无边距扁平侧栏。
- **分区顺序**：
  1. **品牌头**：现有 `NOVELIVE` 标识（亮/暗 SVG 切换）。
  2. **全局导航（4 项）**：`书库` / `画风库` / `用量` / `设置`（复用 `<SlidingIndicator axis="y" />`）。
  3. **当前作品 / 最近打开分区**：
     - 标题行使用 `.label-caps.label-caps-zh`；
     - 作品摘要行复用 `<WorkCover compact />` + 作品标题/卷进度 + 右侧作品切换 `<Dropdown>`，并补充**作品设置与导出入口**（图标按钮，直开「作品设置与导出」抽屉）。
     - 作品内导航固定为 4 项（纯玩家导入包隐藏后 3 项，仅留概览/游玩）：`游玩` → `编辑` → `设定集` → **`制作`**（置于作品导航最末）。
     - **「制作」可展开行**：主点击区进入制作工作区（默认制片主线或当前选中角色），右侧提供独立折叠按钮（`ChevronRight`，旋转 `90deg` 指示展开，动画用 `transform` + `--dur-move` / `--ease-move`），行内右侧附轻量忙闲汇总角标（`<StatusTag size="sm">`：`空闲` / `N 人在忙` / `待确认` / `已停止`）。
     - **展开的 7 角色状态列表**（使用 `<Collapse>` 包裹）：固定顺序为 `producer`（制片）→ `archivist`（资料员）→ `writer`（编剧）→ `reviewer`（审稿）→ `director`（导演）→ `painter`（画师）→ `art_supervisor`（美术监修）。每项包含：`<RoleBadge size="md" active={...} muted={...} />` + 职务名称 + 单行状态摘要（空闲 / 当前动作 / 警示）+ 活跃计数 `<StatusTag size="sm">`（仅存在进行中或待决定会话时显示）。**禁用旧版侧栏独立 `Novelive Agent`（⌘J）悬浮开关按钮**，防止与新「制作」中心双轨冲突。
  4. **底部固定槽（`.footer`）**：保留现有 `<GlobalProductionQueue />`（全局制作状态：`空闲 / 制作中 / 已停止 / 待确认`，点击展开全局队列/直达占槽或待确认作品）与三态主题切换器（`--radius-control` 容器 + `calc(var(--radius-control) - 2px)` 激活项）。

### 1.2 制作区 50px 单行顶栏（`CrewTopBar`）
- **无常驻 7 人顶栏**：角色切换已下沉到左侧边栏「制作」展开列表与链路条，顶部仅保留 `height: 50px` 单行控制条（`border-bottom: 1px solid var(--hairline)`，`background: var(--surface-canvas)`）：
  - **左侧**：
    1. 「会话」开关按钮（`aria-expanded`，内含 `PanelLeft` 细线图标 + 「会话」+ 计数 `<StatusTag size="sm">`：有待决定用 `warning`、有进行中用 `active`、否则 `neutral`）；
    2. 按需返程面包屑（如从制片主线点卡片跳转进入专业角色时显示 `← 回到制片`，平时隐藏）；
    3. 当前身份标：`<RoleBadge size="sm" />` + **当前角色职务** + **当前 Session 标题 / 锚点名**。
  - **右侧**：
    1. 作品总进度区：状态 `<StatusTag>`（`空闲 / 制作中 / 已停止 / 待确认`）+ `<ProgressBar height={4} />`（宽度 `120px`）+ 紧凑进度文案（`.tabular-nums`）；
    2. **规则与模型**按钮（打开右侧「成员规则与模型」抽屉）；
    3. **作品设置与导出**按钮（或图标按钮，打开「作品设置与导出」抽屉，读写同一份 `work.json`）；
    4. **硬「停止 / 继续」按钮**（不经模型、直接调 `@novelive/creator/contract` 硬控制当前作品，空闲/无可停任务时隐藏或禁用）。

### 1.3 可折叠 Session 列表侧栏（`SessionRail`，默认收起）
- **布局定位**：位于主工作区最左侧（`width: 276px`，`border-right: 1px solid var(--hairline)`，`background: var(--surface-canvas)`），由顶栏「会话」按钮展开/收起；内部滚动画布统一用 `<ScrollArea>`。
- **顶部操作区**：**不提供无范围盲聊的空白「新建对话」**，改为仅在允许发起跨对象/规则级话题时展示带显式范围提示的 **「+ 发起专项讨论」**（点击后需带范围标签创建 `rule_topic` 类专项会话）；针对具体章节/角色/素材对象的交流一律通过「就地直达 + FocusChip」落入既有锚定 Session。
- **分组与列表项**：
  - 制片（`producer`）：`作品主线` / `专项讨论`；
  - 其余 6 角色：按自然领域对象（`Session.anchor`：卷/导入/章节/画风/角色/地点/CG）并区分 `进行中与待处理` / `已完成` 分组，组标题使用 `.label-caps.label-caps-zh` + 数量（`.tabular-nums`）。
  - 每条列表项直接复用 `<SessionListItem>`（支持 `statusLabel`/`statusTone`、`currentAction`、`progress` 进度条、`subtitle` 统计、以及可选 `collapsible` 展开子详情）。

### 1.4 中央对话与时间线区（`CrewWorkspaceCenter`）
- **上下文链路条（`SessionOriginBar`）**：非制片主线时在滚动区上方显示紧凑条（`background: var(--surface-sunken)`，`border-bottom: 1px solid var(--hairline)`）：
  - 左侧：诚实流程来源标注（`代码调度 · 第 N 章` / `由制片调度` / `由你发起`，**绝不把常规流水线调度伪装成“由制片派发”**）；
  - 右侧（仅章节链路存在时）：同章跨角色直跳**链路条**（`编剧(第N章) › 审稿(第N章) › 导演(第N章) › 本章素材`，其中「本章素材」可展开或呈现关联画师/美术监修资产 Session 跳转芯片，激活态使用 `--surface-raised` + `--hairline-strong`）。
- **线性时间线（无分支树）**：
  - 居中内容列 `max-width: 740px`（接近 `DESIGN.md` `--page-width-form` 760px），包裹在 `<ScrollArea>` 内。
  - 日期/阶段分隔线（`.divider`）；用户消息右对齐气泡（`max-width: 74%`，`border-radius: var(--radius-card)`，`background: var(--accent-wash)`，可附带 `<FocusChip>` 与附件缩略图）。
  - Agent 消息左对齐：`<RoleBadge size="md" />` + 职务名/动作副标 + 正文（`.prose` 或 `line-height: 1.7`）+ 封装卡片（`<CrewCard>`）+ 交互控件（单选确认 `<RadioGroup>`/选项组、多选勾选 `<Checkbox>`、可撤销变更条目 `.done` + hover/focus-within 显隐撤销按钮、生图候选网格 `.nl-img-thumb`）。
  - **零原始 JSON / 零未封装错误码**：所有工具调用、审稿意见、生图候选、步骤表改动与卡死/失败提示全部映射为 `<CrewCard kind="info|task|confirm|error" />` 或本地化状态条目，不设「查看原始 JSON」折叠开关。
- **输入框与 Focus 定位（`CrewComposer`）**：
  - 顶部状态/焦点行：运行中会话显示实时插话提示与模式切换（如单次任务：`打断重做当前项` / `从下一项起`；循环任务：`下一轮就看到`）；下方紧接已选 `<FocusChip onRemove={...} />` 列表，支持点击 `+ 定位` 或键入 **`@`** 唤起局部对象浮层（场景/台词句/设定条目/立绘/CG），选中后自动转为 `FocusChip`。
  - 复合输入盒：`border-radius: var(--radius-card)`，亮色用 `--surface-sunken`、聚焦提亮为 `--surface-raised` + `--shadow-focus` + `1px solid var(--hairline-strong)`；内嵌 `<Textarea rows={1} maxRows={7} />`（自适应 1 行约 36px 至 ~168px 上限，超出走自带 `<OverlayScrollbar>`）、附件图按钮/拖放缩略图（悬停/聚焦显现放大与移除按钮，复用 `.nl-img-thumb*` 模式）与发送 `<Button variant="primary" />`。

### 1.5 右侧滑出抽屉（`SideDrawer`）
- **两种挂载规范**：
  - **主制作区右侧按需推开停靠**（原型 v3 的分卷/插图/设定集/视觉定稿画布与「成员规则与模型」抽屉）：复用 `<SideDrawer mode="inline" width={410} />`（`--surface-canvas` + `1px solid var(--hairline)` 左分隔线，Esc 关闭，内部 `<ScrollArea>`）。
  - **「作品设置与导出」抽屉**：建议复用 `<SideDrawer mode="overlay" width={440} />`（Portal + `0.36/0.52` 遮罩 + `--surface-overlay` + `--shadow-overlay` + 左前缘 `--radius-shell`），确保从侧边栏作品头或制作顶栏任意一处触发时表现一致、不挤压画布。
- **成员规则与模型抽屉内容**：顶部 `<RoleBadge size="lg" />` + 职务职责 → `<Field>` + `<Select>` 模型槽覆盖（显示继承的全局默认 + 本作品覆盖，画师保留「差分快速模型」子项；编剧保留采样/替换参数分区）→ 长期规则列表（支持启停 `<Toggle>` / 删除 / 新增）。

---

## 二、暗/亮双主题对比度与表面阶梯

### 2.1 表面阶梯与边框用法（严格对应 `tokens.css`）

| 区域 | 亮色语义（实测色值参考） | 暗色语义（黑曜石实色阶梯） | 边框 / 阴影 |
| --- | --- | --- | --- |
| 窗口与侧栏外框、下沉区（左侧边栏、链路条背景、输入框常态、嵌套子块） | `--surface-sunken`（`#f4f5f7`） | `--surface-sunken`（`#131316`） | `1px solid var(--hairline)` |
| 制作主画布（顶栏、Session 侧栏、对话主区、`inline` 右抽屉） | `--surface-canvas`（`#ffffff`） | `--surface-canvas`（`#0f0f12`） | `1px solid var(--hairline)` |
| 抬升卡片与交互控件（`<CrewCard>`、可选中按钮、激活导航、`Select`、聚焦输入盒） | `--surface-raised`（`#ffffff`） | `--surface-raised`（`#18181c`） | `0 0 0 1px var(--hairline-strong)`；hover 加 `--shadow-raised` |
| 浮层（`overlay` 抽屉、`Modal`、`Dropdown`、`<Select>` 弹出菜单、`@` Focus 浮层） | `--surface-overlay`（`#ffffff`） | `--surface-overlay`（`#1f1f24`） | `--shadow-overlay`（内含 `1px var(--hairline-strong)`） |

### 2.2 双主题对比度关键注意点
1. **亮色白底防消失守则**：在 `--surface-canvas` / `--surface-raised`（均为 `#ffffff`）上，`--white-40`~`--white-90` 几乎不可见。所有内嵌框、输入框常态、气泡、分隔条在亮色下必须使用 `--surface-sunken`、`--accent-wash`（`rgba(22, 24, 29, 0.06)`）及 `--hairline` / `--hairline-strong`，禁止依赖 `--white-*` 画边框或底色。
2. **暗色黑曜石防发灰守则**：暗色下 4 级表面是不透明实色（`#0f0f12` → `#131316` → `#18181c` → `#1f1f24`），靠明度阶梯和 `--hairline`（`7%` 白）/ `--hairline-strong`（`11%` 白）区分层级，禁止叠加第二层径向光晕或半透明背景。
3. **警告与错误容器文字对比度**：警告/待确认标签和卡片文字在暗色下禁止直接把 `--color-warning` 用在普通深灰以外的亮底上，统一复用 `<StatusTag tone="warning|error|success" />` 与 `<CrewCard kind="confirm|error" />`——它们已按 `--color-on-warning-container` / `--color-on-error-container` + `color-mix()` 校验过对比度。
4. **严格禁用 `backdrop-filter`**：左侧边栏、50px 顶栏、Session 列表、对话消息、`SideDrawer`（`inline` 与 `overlay`）、`Dropdown`、`@` 定位弹出列表全部为实底界面 chrome，**一律禁止声明 `backdrop-filter` / `-webkit-backdrop-filter`**（仅播放器舞台覆盖层与大图灯箱允许）。

### 2.3 `stylelint` 红线守卫规则（提交前必过 `pnpm lint`）
`stylelint.config.mjs` 与 `scripts/stylelint-design-guard.mjs` 会强制拦截以下违规：
1. **禁止硬编码颜色**：`color-no-hex: true`，禁止 `rgb()` / `rgba()` / `hsl()` / `oklch()` 等色函数（**仅允许 `var(...)` 与 `color-mix(...)`**），禁止英文颜色关键字（除 `transparent`、`currentcolor`、`inherit` 等）。
2. **圆角只写语义 Token**（`novelive/radius-token-only`）：禁止 `px` 数值及物理 Token（`--radius-sm|md|lg|xl|2xl|shell-px`），只允许 `--radius-shell | --radius-card | --radius-inset | --radius-control | --radius-tag | --radius-full` 或其 `calc(...)` / `0`。
3. **禁止原生滚动条**（`novelive/no-native-scrollbar`）：`features/crew/`、`shell/`、`pages/library/` 的任何 `.css` 均禁止出现 `::-webkit-scrollbar*`、`scrollbar-width`、`scrollbar-color`。
4. **禁止文字胶囊 `radius-full`**（`novelive/no-pill-radius-full`）：凡选择器命中 `pill|tag|badge|chip|status|label|toast|step|crumb|banner|card|tab|button|btn` 且非进度条/开关/圆形图标，禁止使用 `--radius-full` 或 `9999px`。
5. **禁止圆点状态指示**（`novelive/no-status-dot`）：禁止 `*dot*` / `*Dot*` 类名、小圆点宽高元素以及 `pulse` / `breath` 动画；状态统一用 `<StatusTag>` 或 lucide 1.8px 细线图标表达。
6. **禁止输入框实线聚焦描边**（`novelive/no-solid-input-focus-outline`）：`input` / `textarea` / `select` / `.nl-input` 在 `:focus*` 下禁止出现 `outline: ... solid ...` 或非零 `outline-width`；聚焦反馈统一用 `outline: none` + `box-shadow: var(--shadow-focus)` + 背景轻提亮（`--surface-raised` / `--white-90`）。
7. **禁止 `transition: all`**（`novelive/no-transition-all`）：必须写明具体过渡属性（如 `background`、`border-color`、`transform`、`opacity`、`box-shadow`），且禁止直接动画 `width` / `height` 触发布局重排。

---

## 三、间距、圆角与排版规范

### 3.1 同心圆角五档映射

| 语义 Token | 像素值 | `features/crew/` & 侧边栏适用位置 |
| --- | --- | --- |
| `--radius-shell` | `20px` | 左侧全局侧边栏外框、右侧 `SideDrawer`（`overlay` 左前缘）、主内容壳左上圆角、`Modal` |
| `--radius-card` | `16px` | `<CrewCard>`、用户气泡、输入复合盒 `.composerBox`、候选题图网格卡、弹出菜单/`@` 选择浮层、空态图标底座（56×56） |
| `--radius-inset` | `12px` | 侧栏一级导航项、底部全局制作槽按钮、`<SessionListItem>`、消息内嵌摘要框（`.box2`）、章节步骤瓷贴、抽屉内角色/规则/设定条目行、候选缩略图 |
| `--radius-control` | `10px` | `<Button>`、`<IconButton>`、顶栏「会话」开关、侧栏 7 角色成员行、`<TextInput>` / `<Select>`、发送按钮、分段模式切换容器（内部激活项用 `calc(var(--radius-control) - 2px)`）、`<RoleBadge size="md">` 外框环 |
| `--radius-tag` | `6px` | `<StatusTag>`、`<FocusChip>`（内部缩略图与关闭按钮用 `calc(var(--radius-tag) - 2px)`）、`<RoleBadge size="sm">`、链路条节点按钮、面包屑返回按钮、卡片右下角标记、快捷键 `kbd` |
| `--radius-full` | `9999px` | **仅限** `<ProgressBar>` 轨道与填充条、`<Toggle>` 滑槽与圆钮、`<RadioGroup>` 单选圆圈、圆形纯图标浮层按钮（如 `.nl-zoom-btn`） |

### 3.2 间距尺度
- 主体留白与间距优先取 `--space-1`（4px）~ `--space-8`（64px）：
  - 卡片内边距标准 `--space-5`（24px）或紧凑消息卡 `--space-px-14`（14px，已封装在 `CrewCard.module.css`）；
  - 同组按钮/芯片间距 `--space-2`（8px）或 `--space-3`（12px）；
  - 时间线消息间距 `--space-px-14`（14px）~ `--space-4`（16px）；
  - 列表行高保持触控与阅读舒适度（侧栏导航与核心操作行不矮于 `36px`~`52px`，具体由 `SessionListItem` / `CrewCard` 内边距承接）。
- 需要原型级紧凑微调（如 2px/3px/5px/6px/9px/10px/14px/18px）时，直接取 `tokens.css` 已定义的 `--space-px-*`，不写未入表的魔数。

### 3.3 字号阶梯、字体族与排版辅助类
- **字号仅用 `--text-*` 整数阶梯**（禁用 `13.5px` 等半像素）：
  - `--text-10` / `--text-11`：角标、计数徽章、次要元信息（如 `14 场 · 380 句`）、分组小标题。
  - `--text-12`：顶栏按钮、`<StatusTag size="md">`、`<FocusChip>`、链路条、消息发信人行、`<Field>` 标签。
  - `--text-13`：侧边栏导航与 7 角色行、`<SessionListItem>` 标题、`<CrewCard>` 标题与正文、`<Button>`。
  - `--text-14`：消息正文与长文（`.prose`：`line-height: 1.75; max-width: 68ch`）、`<Textarea>` 输入框、抽屉标题（`--text-16` 更佳，`SideDrawer` 已内置 `--text-16`）。
  - `--text-20` / `--text-24`：空态标题（`20px`）、抽屉/弹窗大标题（`.headline` `24px`）。
- **字体族与 CJK 字重**：
  - 展示标题、角色字徽单字用 `--font-display`；正文、**文学台词、旁白与剧本修订 diff** 必须用 `--font-body`（严禁用 `--font-mono` 排文学台词）；仅技术性编号/快捷键等才用 `--font-mono`。
  - 全局已设 `font-synthesis-weight: none`，中文/日文仅加载 `400 / 500 / 700` 真实字重，标题与强调优先用 `500` 或 `700`。
- **辅助类精确落点**：
  - `.tabular-nums`：所有动态/对齐数字——顶栏待决定/进行中计数、总进度百分比与 `已发布 X / Y 章`、侧栏角色活跃任务数、`<SessionListItem>` 进度计数（`40/222`、`18/26`）、批量章节进度表、费用/时长统计。
  - `.label-caps.label-caps-zh`：必须**成对叠用**于所有中文分组标签——侧边栏「当前作品 / 最近打开」、Session 侧栏分组头（`进行中 / 已完成`）、`<CrewCard eyebrow>`、`SideDrawer` 内分节标题（`角色 / 地点 / 长期规则`）。绝不单独对中文使用 `.label-caps`（否则 `0.12em` 宽字距会拉散方块字）。

---

## 四、P0 原语复用清单（`packages/ui/src/components/`）

实施阶段禁止在 `features/crew/`、`shell/`、`pages/library/` 中重复实现卡片、抽屉、芯片、状态标签、自定义滚动条或表单控件，按以下映射直接组合：

| UI 区块 | 必须复用的 P0 原语 | 组合方式 / 补充说明 |
| --- | --- | --- |
| **侧边栏 7 角色区** | `<Collapse>`、`<RoleBadge>`、`<StatusTag size="sm">`、`<SlidingIndicator>`、`<ScrollArea>` | 用 `<Collapse open={crewOpen}>` 包裹 7 角色列表；每个角色项传入 `<RoleBadge role={id} size="md" active={isActive} muted={!isBusy && !isSelected} />`，计数用 `<StatusTag size="sm">`；侧边栏整体仍在 `<ScrollArea>` 内。 |
| **顶部 50px 控制栏** | `<Button size="sm">`、`<IconButton>`、`<RoleBadge size="sm">`、`<StatusTag>`、`<ProgressBar height={4}>` | 仅编写轻薄的布局条 `CrewTopBar`（`flex; height: 50px`），内部所有按钮、进度条、状态标签均直接复用原语。 |
| **Session 列表侧栏** | `<ScrollArea>`、`<SessionListItem>`、`<Button>`、`<IconButton>`、`<StatusTag>`、`<EmptyState>` | 列表滚动用 `<ScrollArea>`；每条会话直接用 `<SessionListItem>`（通过 `statusLabel`/`statusTone`、`currentAction`、`progress`、`collapsible`+`details` 展示状态与进度）；折叠面板收起/展开建议用平铺容器或 `clip-path`/条件挂载，避免直接动画 `width`。 |
| **会话链路条 & 来源条** | `<RoleBadge size="sm">`、`<Chip>`、`<Button>` | 纯横排 flex 组合，激活节点与可点节点样式取 `--radius-tag` + `--surface-raised` / `--hairline-strong`。 |
| **时间线消息与封装卡片** | `<ScrollArea>`、`<RoleBadge size="md">`、`<CrewCard>`、`<StatusTag>`、`<Button>`、`<Checkbox>`、`<RadioGroup>`、`<Spinner>`、`<Banner>`、`<ErrorNotice>`、`<Skeleton delay={150}>` | 常规任务进度/审稿退回/确认提案（`kind="confirm"`）/结构化报错（`kind="error"`）全部复用 `<CrewCard>`；确认选项用 `<RadioGroup>` 或次级 `<Button>`，多选清单用 `<Checkbox>`；进行中等待条用 `<Spinner>`；列表加载用 `<Skeleton delay={150}>`。 |
| **FocusChip 与输入框** | `<FocusChip>`、`<Textarea>`、`<OverlayScrollbar>`（内置于 `<Textarea>`）、`<Button>`、`<IconButton>`、`<Popover>`/玻璃浮层 | 定位芯片直接用 `<FocusChip label={...} category={...} thumbnailSrc={...} onRemove={...} />`；多行输入直接用 `<Textarea rows={1} maxRows={7} />`（禁止手写原生 `<textarea>` + 滚动条）；插话模式切换复用 `<Tabs>` 或分段 `<SlidingIndicator>` 容器；附件图片缩略图复用 `base.css` 的 `.nl-img-thumb*` 类。 |
| **右侧画布与成员/设置抽屉** | `<SideDrawer>`、`<ScrollArea>`、`<Field>`、`<Select>`、`<CompactSelect>`、`<TextInput>`、`<Toggle>`、`<Button>`、`<ConfirmDialog>`、`<RoleBadge size="lg">` | 画布与规则抽屉用 `<SideDrawer mode="inline" width={410} />`；作品设置与导出用 `<SideDrawer mode="overlay" width={440} />`；表单项全用 `<Field>` + `<Select>`（原生 `appearance: base-select` 自绘列表）+ `<Toggle>` + `<TextInput>`；画布中的角色/地点详情卡片结构需与「设定集」抽屉详情保持同一套共享子组件，便于 Task 10 复用。 |
| **书库卡片状态对齐** | `<Card>`、`<WorkCover>`、`<Chip>` / `<StatusTag>`、`<ProgressBar>`、`<Dropdown>` | 更新状态映射为 `制作中 / 待确认 / 排队中 / 已暂停 / 需要处理 / 已完成`，复用已有组件，不新增自定义状态胶囊。 |

---

## 五、需要修正原型 v3 细节的注意事项（落地纠偏清单）

`.workflow/research/agent-crew-prototype.html`（v3）仅作静态交互与布局参考，**以下原型实现方式违反 `DESIGN.md`、`agent-crew.md` 或 `stylelint` 门禁，落地编码时必须按对应方案替换**：

1. **删除所有原生滚动条 CSS**：
   - 原型 L49–50 写了 `scrollbar-width: thin` 与 `::-webkit-scrollbar*`。
   - **修正**：CSS 中完全不写滚动条伪元素/属性；`.rail-list`、`.scroll`、`.dbody` 与侧边栏统一包进 `<ScrollArea>`；输入框直接用 `<Textarea>`（自带 `.nl-scroll-hidden` + `<OverlayScrollbar>`）。
2. **禁止硬编码颜色、圆角与 `9999px` / `50%`**：
   - 原型 L8–37 自建了 `--fg`/`--muted`/`--wash`/`--error-c` 等简写变量，L73 写了 `#3d5470` 与 `border-radius: 4px`，L103–107 写了 `8px` / `6px` / `9px`，L128/L163 写了 `9999px`，L208 写了 `50%`，L255 写了 `rgba(0,0,0,.48)` 与 `#fff`，L282/L303 写了 `8px` / `6px`。
   - **修正**：全部改用 `tokens.css` 标准变量（`--color-on-surface`、`--color-outline`、`--accent-wash`、`--color-error-container`、`--veil-90`、`--radius-tag`、`--radius-control`、`--radius-inset`、`--radius-full` 仅用于进度条/开关）。封面缩略图用 `<WorkCover>`，图片角标用 `.nl-tag-quiet` / `--veil-90` 或反白语义 Token。
3. **禁止用纯 CSS `.spin` 与 `transition: width`**：
   - 原型 L208 自写了 `.spin` 圆圈；L146（`.rail`）与 L290（`.drawer`）直接写了 `transition: width ...`。
   - **修正**：加载旋转统一用 `<Spinner />` 或 `<StatusTag busy />`；右抽屉用 `<SideDrawer mode="inline" />`；Session 列表侧栏收起/展开避免直接动画 `width`（改为条件挂载配合 `transform`/`clip-path` 位移进入，或无宽度动画的即刻收起 + 内容区 `flex: 1` 平滑衔接），严格遵守 `DESIGN.md`「禁止直接动画 `width` / `height`」。
4. **替换拟人化角色名称为「职务 + 单字徽」**：
   - 原型 L412–420 使用了「小诺 / 阿卷 / 墨白 / 严老师 / 阿镜 / 小彩 / 老周」及「诺/卷/墨/严/镜/彩/周」。
   - **修正**：按 `agent-crew.md`「What it must not do」与 `RoleBadge.tsx`（`CREW_ROLE_META`）统一展示 **职务 + 单字徽**（`制片`/`制`、`资料员`/`资`、`编剧`/`编`、`审稿`/`审`、`导演`/`导`、`画师`/`画`、`美术监修`/`监`），对应 CSS Token 也已定名为 `--role-producer` / `--role-archivist` / `--role-writer` / `--role-reviewer` / `--role-director` / `--role-painter` / `--role-art-supervisor`。
5. **取消空白「新建对话」，改用「就地直达 + FocusChip + 专项讨论」**：
   - 原型 L376 / L846 为各角色提供了无范围的 `新建对话` 按钮。
   - **修正**：按规格取消无范围盲聊新建；Session 侧栏按领域锚点分组并仅提供 **「+ 发起专项讨论」**（附带显式范围标签）；用户输入区接入 `<FocusChip>` 与 `@` 局部焦点选择器。
6. **修正原型中的「由小诺派发」来源文案与缺失入口**：
   - 原型 L587–697 全部写死 `由小诺派发`。
   - **修正**：按 `session.origin` 诚实展示来源（`pipeline` 展示「常规流程调度」，仅 `producer` 调度或 `user` 发起时才标对应来源）。
   - 同时补齐原型顶栏和侧栏缺失的 **「作品设置与导出」** 统一入口（管理改编强度、演出密度、目标语言、输出分辨率、作品主色、自定义文本标记、步骤表预设及导出 `.novelive`）。
7. **表单与选择控件替换**：
   - 原型 L1019 用了原生 `<select class="select">`，L917 用了裸 `<input type="checkbox">`。
   - **修正**：全部替换为 `<Select>`（已内置 `appearance: base-select` 玻璃弹出列表与 lucide 对勾）和 `<Checkbox>` / `<Toggle>` / `<RadioGroup>`，不要在业务 CSS 中重写 `:focus` 实线边框。
8. **避免触发 `stylelint-design-guard.mjs` 命名误报**：
   - 编写 `*.module.css` 时，禁止使用 `dot`、`statusDot`、`indicator`（除非配合 `<SlidingIndicator>` 且不含小圆点尺寸）或 `pill`（配合 `--radius-full`）等触发守卫正则的类名；所有 `transition` 必须明确写出属性名，杜绝 `transition: all`。
