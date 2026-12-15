# Task 42 独立设计审阅报告（设置、模型与供应商、制作组与流程、作品设置、编剧预设）

审阅对象：`.workflow/evidence/v8-rebuild/42/shots/` 全部 20 屏真机 Electron 截图（覆盖 `1280×800` / `1440×900` / `1920×1080` × `light` / `dark`），对照 `DESIGN.md`、`ux-v8-brief.md`、`ux-direction-v7.md` §10、v8 原型截图（`.workflow/evidence/agent-crew/direction-2026-12-12/shots-v8/`）与 0.2.0 基线（`.workflow/evidence/agent-crew/baseline-0.2.0/`）。

---

## 核心结论与硬性要求核对

当前实现在导航结构、路由分层（顶层 `/settings` 无返回箭头、二级 `/work-settings` 与 `/settings/writer` 单 `ChevronLeft`）和契约功能覆盖上已打通，**但有 2 项阻断级工艺事故（`从接口获取` 弹窗破版、`编剧预设` 提示块居中与分段条拉满全宽）以及 4 项影响平静感与一致性的主干偏差**，尚未达到 0.2.0 与 v8 原型的完成度门槛。

| 所有者硬性要求 | 状态 | 实测摘要 |
| --- | --- | --- |
| 清晰有序结构、克制不杂乱 | 部分达标 | 左侧分组导航与 T2 骨架清晰，但 `Models` 被挤进 760px、底部保存栏在 1280 被裁切、`Workflow` 展开无边界、`Writer` 排版错乱（见 R1–R3、R5） |
| 0.2.0 级多供应商 + 模型能力 + 补全（无云/本地割裂） | 未达标 | 无云/本地割裂，测试与补全链路在，但三栏布局坍塌、`从接口获取` 弹窗破版、缺警示标与图片质量、角色模型错位（见 R1、R6） |
| 统一全局设置 + 单控件本作覆盖 | 未达标 | 已用 `FollowGlobalField` 单控件无双开关，但全局值塞进分段按钮导致参差不齐且 **WCAG AA 失败**，`自定义标记` 伪造全局来源（见 R4） |
| 职务配置超越单模型（工具/提示/流程职责） | 部分达标 | 四区块齐全，但工具行缺少用途说明（无法判断开关后果）、缺职务头像、流程页无拖排与总览表（见 R5） |
| 类 SillyTavern 编剧预设（提示块/文风约束/正则/试写对照） | 未达标 | 功能链路完整，但提示块标题居中、分段控件拉伸成空条、名称与标签栏滚出屏、正则卡臃肿、缺采样滑杆（见 R2） |
| 零原始 JSON / 内部 ID | **达标** | 20 屏均无原始 JSON、未翻译错误码或 `snake_case` 内部字段泄漏（`作品外观` 自定义标记的 CSS 声明框与 v8 原型一致，属用户样式字段） |
| 无丑搜索框 | **有 Kit 缺陷** | 页头统一用 `ExpandableSearch` 图标展开，无常驻大框；但展开输入时 Chromium 原生 `×` 与自定义 `×` 并排出现双清除钮（见 R1） |
| 亮/暗双主题 WCAG AA（≥4.5:1） | **1 项不达标** | 常规文本与 `StatusTag` 实测 4.63:1–8.72:1 达标；但 `FollowGlobalField` 选中态括号值亮色 **4.07:1**、暗色 **4.18:1**，双主题均不达标（见 R4） |

---

## 共性根因分组（按影响力排序）

### R1 · 模型与供应商工作区被锁死在 760px 阅读列，且「从接口获取」弹窗破版 + 双清除钮（`blocking` · 预计 M）

- **`settings-providers-fetch` · 1280/1440/1920 · light/dark → 弹窗左列零内边距紧贴左边框、无分栏分隔线、右侧已选列表行距巨大、输入搜索后出现原生蓝/白 `×` 与自定义 `×` 双清除钮，且无法逐项选文本/图片** · **blocking** · 参照 `shots-v8/settings-providers-fetch-1440-light.png`
  - 根因与修复：
    1. `packages/ui/src/features/settings/Models.tsx:396-473` 使用 `<Modal size="picker">`（`packages/ui/src/kit/feedback/Modal.module.css:69-74` 的 `.pickerBody` 刻意无 padding，供左右双 `Pane` 自带内边距与分隔线），却直接放了无边距的 `<div className={s.pair}>`。改为常规 `size="default"` 单列表弹窗（同 v8 原型：顶部干净搜索框、每行 `Checkbox` + 模型 ID/显示名 + 右侧 `文本 | 图片` `SegmentedTabs`、底部左侧已选计数 + 右侧 `取消` 与 `添加所选`）；或若坚持双列，每列包 `padding: var(--space-4) var(--space-5)` 并加 `border-inline-start: 1px solid var(--hairline)`，已选列表不用 52px 高的 `ListRow`。
    2. `packages/ui/src/kit/controls/ExpandableSearch.module.css:24-35`（Kit 级问题，影响所有使用 `<input type="search">` 的展开搜索）：补充 `.input::-webkit-search-cancel-button { -webkit-appearance: none; appearance: none; display: none; }` 彻底屏蔽 Chromium 原生清除图标。
- **`settings-providers` · 1280/1440/1920 · light/dark → 整个供应商主从界面被包在 760px `ReadingColumn` 内，1280 宽下接入点格式截断（`OpenAI Chat Completio...`），1920 宽下左右空出近 900px 死白；顶部 `供应商 | 角色模型` 与 `+ 添加供应商` 未放进 `CompactHeader`** · **major** · 参照 `shots-v8/settings-providers-1440-light.png`
  - 修复：`packages/ui/src/features/settings/SettingsPage.tsx:312-335` 对 `section === 'models'` 不要包 `<ReadingColumn width={760}>`。将 `供应商 | 角色模型` `SegmentedTabs` 与 `+ 添加供应商`（`variant="primary"`）提升到 `WorkbenchPage` 的 `CompactHeader`（`context={t('模型与供应商')}`）；供应商页在 `WorkbenchPage` 内拆为独立 3 列 `Pane`：左导航 `240px` + 供应商列表 `Pane width={240}`（自带 hairline 分隔与独立滚动）+ 右主列详情（内部卡片可限宽 `ReadingColumn width={820}`）。删去 `Preferences.module.css:78-82` 的 `.providers` 内嵌双列网格。
- **`settings-providers-empty` · 1280/1440/1920 · light/dark → 空态 CTA「+ 添加供应商」渲染为弱次级按钮，整屏无主操作按钮** · **major** · 参照 `baseline-0.2.0/settings-models-light.png`、`baseline-0.2.0/settings-models-dark.png`、`DESIGN.md` 第 23 行
  - 修复：`packages/ui/src/features/settings/Models.tsx:834-851` 给 `add` 按钮传 `variant="primary"`。

---

### R2 · 编剧预设三栏交互与排版失序（提示块标题居中、分段条全宽拉空、顶部标签滚出屏、正则卡臃肿）（`blocking` · 预计 M）

- **`writer-preset` · 1280/1440/1920 · light/dark → 全部提示块名称在行正中央悬空，左侧开关与名称之间出现 200–400px 空白断层** · **blocking** · 参照 `shots-v8/writer-preset-1440-light.png`
  - 根因与修复：`packages/ui/src/features/writer/Writer.tsx:413-420` 用 `<Button className={s.grow} variant="ghost">` 承载块名，而 `packages/ui/src/kit/controls/Button.module.css:6` 全局设定 `justify-content: center`。改为左对齐的语义行按钮（`display: flex; justify-content: flex-start; text-align: left; flex: 1; min-width: 0; font-weight: 500;`），并在右侧补上折叠/展开 `ChevronDown` / `ChevronUp` 图标。
- **`writer-preset` & `writer-preset-regex` · 1280/1440/1920 · light/dark → 展开提示块中的 `系统 | 用户`、`系统首段 | 正文前 | 指定深度 | 末尾` 及正则卡中的 `正文 | 完整剧本` 分段条横向拉满 100% 宽度，右侧露出大段空轨** · **blocking** · 参照 `shots-v8/writer-preset-1440-light.png`、`shots-v8/writer-preset-regex-1440-light.png`
  - 根因与修复：`SegmentedTabs` 虽为 `display: inline-flex`（`SegmentedTabs.module.css:5`），但其父容器 `.group`（`Writer.module.css:1-8`）是 `flex-direction: column` 且默认 `align-items: stretch`，把未包行的 `SegmentedTabs` 强行拉满全宽。修复：`packages/ui/src/kit/controls/SegmentedTabs.module.css:3-14` 为 `.tabs:not(.fullWidth)` 加 `width: fit-content; align-self: flex-start;`（根治所有列容器内意外拉宽），同时在 `Writer.tsx:485-523` 用 `<div className={s.inline}>` 将「角色」与「注入位置」两个分段条并排放在同一行（同 v8 原型）。
- **`writer-preset` · 1280/1440 · light/dark → 预设名输入框与 `落笔 | 备料 | 正则` 分段切换条随正文滚出视口，用户看不到当前处于哪个子页、也无法切到备料/正则** · **major** · 参照 `shots-v8/writer-preset-1440-light.png`
  - 修复：`packages/ui/src/features/writer/Writer.tsx:345-376` 将中列 `Pane` 改为 `scroll={false}` + `contentClassName={s.column}`：顶部固定一行工具栏（左侧预设名——常态为 20px 标题、点击就地编辑，或限宽 `--pane-w-280` 的紧凑输入框，不再拉满 700px；右侧固定 `落笔 | 备料 | 正则` `SegmentedTabs`），下方再用 `<ScrollArea className={s.list}>` 承载块列表/备料/正则滚动。
- **`writer-preset-regex` · 1280/1440/1920 · light/dark → 每条正则占 5 行极度臃肿（仅放 2 条即满屏），且顶部 `导入正则` 悬在空白正中央** · **major** · 参照 `shots-v8/writer-preset-regex-1440-light.png`
  - 修复：
    1. `packages/ui/src/features/writer/Writer.tsx:543-567` 将 `导入正则` 与 `+ 添加正则` 收进同一个 `<div className={s.inline}>` 靠右成组（消除 3 子项 `space-between` 悬空问题）。
    2. `Writer.tsx:581-644` 压缩为 v8 原型的 2 行紧凑排布：第 1 行 `拖柄 + Toggle + 规则名称(flex:1) + 标志标签 + 窄标志输入框(72px) + 删除图标`；第 2 行 `匹配(flex:1) + → + 替换为(flex:1) + [正文 | 完整剧本]`。
- **`writer-preset-materials` · 1280/1440/1920 · light/dark → 备料工具用裸复选框且无用途说明；切到「备料」后顶栏「保存」消失、改在中列底部冒出「还原 + 保存」，主按钮跳位** · **major** · 参照 `shots-v8/writer-preset-materials-1440-light.png`
  - 修复：`packages/ui/src/features/settings/Role.tsx:469-496` 改为与职务页统一的 `ListRow` + `Toggle` + 单行用途说明（复用同一份工具描述映射）；并将备料保存状态与 `Writer.tsx:236-261` 的 `CompactHeader` 右侧唯一 `保存` 主按钮统一对接，避免切换页签时保存入口来回跳动。
- **`writer-preset` / `writer-preset-regex` · 1280/1440/1920 · light/dark → 右列采样仅用数字框无滑杆，试写结果无编剧头像与消息容器区分** · **minor** · 参照 `shots-v8/writer-preset-1440-light.png`、`ux-direction-v7.md` §10.3
  - 修复：`packages/ui/src/features/writer/Writer.tsx:202-229` 为 `温度`、`核采样`、`最大输出` 增加 `Slider` + `NumberInput` 组合；`Writer.tsx:691-708` 在结果顶部显示 `<RoleAvatar role="writer" size="sm" />` + `编剧` 标题，并将 `替换前` / `替换后` 包入柔和 `--surface-sunken` 区块便于扫读对比。

---

### R3 · 表单「还原 / 保存」栏下沉至滚动区底部：1280×800 裁切、页面腰斩与主操作失焦（`major` · 预计 M）

- **`settings` / `settings-creation` / `work-settings` · 1280 · light/dark → 底部 `还原` 与 `✓ 保存` 按钮被窗口底缘与 16px 滚动渐隐拦腰裁切，且暗色禁用 `还原`（#656563 on #18181c，实测 3.03:1）近乎隐形** · **major** · 参照 `shots-v8/settings-1440-light.png`、`shots-v8/work-settings-1440-light.png`
- **`work-settings-appearance` / `work-settings-style` · 1280/1440/1920 · light/dark → `还原` 与 `✓ 保存` 卡在「作品外观」与「画风参考」两张卡片中间，将页面一分为二，用户难以判断下方画风选择是否受保存按钮控制** · **major** · 参照 `shots-v8/work-settings-appearance-1440-light.png`
- **`settings-role` / `settings-workflow` / `work-settings-workflow` · 1280/1440/1920 · light/dark → 长表单下保存按钮沉在首屏外，改完模型或步骤必须滚动到底部才能保存** · **major**
  - 修复：将 `SettingsPage.tsx:266-273` 的 `WorkbenchPage actions` 扩展为 `[ExpandableSearch, 脏态才显示的「放弃更改」ghost 按钮, 唯一「✓ 保存」primary 按钮]`（同 v8 原型所有设置页与当前 `Writer.tsx:236-261` 的一致做法）。各子页（`General`、`PlayPreferences`、`Advanced`、`Creation`、`WorkPreferences`、`WorkAppearance`、`Role`、`Workflow`、`Slots`）通过回调注册当前脏态与 `save/reset` 句柄，移除文内散落的 `<Save />`；`WorkAppearance` 中将「画风参考」移到顶部或统一并入草稿保存，不再在卡片之间插保存栏。

---

### R4 · `FollowGlobalField` 把全局值塞进分段按钮：双主题 WCAG AA 失败、右列锯齿错位与伪造全局来源（`major` · 预计 S）

- **`work-settings` · 1280/1440/1920 · light/dark → 选中「跟随全局」时，括号内当前全局值对比度在亮暗双主题下均低于 WCAG AA 4.5:1；每行控件宽度参差不齐，长文案（如 `改编要求`）会撑爆或截断按钮；切到「本作自定」后展开的控件紧贴下一行文字、缺乏分隔与对齐** · **major** · 参照 `shots-v8/work-settings-1440-light.png`
  - 实测证据：
    - `packages/ui/src/kit/controls/FollowGlobalField.module.css:23-27` 对 `.value` 使用 `color: var(--color-outline)`，在 `SegmentedTabs` 选中滑块 `var(--color-surface-container-highest)`（`SlidingIndicator.module.css:9`）上实测：
      - 亮色：`#686d79` on `#e1e4ea` = **4.07:1（FAIL < 4.5:1）**
      - 暗色：`#8c8b84` on `#2a2a2f` = **4.18:1（FAIL < 4.5:1）**
    - 展开态 `.custom`（`FollowGlobalField.module.css:29-31`）与父行共用无底边距结构，在 `Preferences.module.css:49` `.fields` 里与下一行 `目标语言` 几乎相撞。
  - 修复：对齐 v8 原型 `work-settings-1440-light.png` 的三列固定栅格——左 `label`（`var(--kv-label-w-wide)` 140px）、中固定宽 `[跟随全局 | 本作自定]` `SegmentedTabs`（不含动态文案，全部行垂直严格对齐）、右 `1fr` 区域（跟随态用 `var(--color-on-surface-variant)` 显示全局值，亮 7.64:1 / 暗 8.72:1；自定态在同列或带 `padding-bottom: var(--space-3)` 的下方展开区渲染具体控件）。若保留括号写法，也必须将 `.value` 改为 `color: var(--color-on-surface-variant)`（亮 6.45:1 / 暗 6.38:1）并限制 `max-width` 省略号。
- **`work-settings-appearance` & `work-settings-style` · 1280/1440/1920 · light/dark → `自定义标记` 显示 `跟随全局 (0) | 本作自定`，但全局设置中并无自定义标记入口，属于伪造全局来源** · **minor** · 参照 `ux-direction-v7.md` §10.1（「不伪造全局来源」）、`shots-v8/work-settings-appearance-1440-light.png`
  - 修复：`packages/ui/src/features/settings/Creation.tsx:434-497` 移除 `自定义标记` 外层的 `FollowGlobalField`（或仅在全局确实支持配置 `customMarks` 后再提供跟随），按 v8 原型以单行紧凑表单展示已有标记与新增栏。

---

### R5 · 制作流程页与职务页信息架构退化（流程无总览/无拖排/展开失框；工具无用途说明）（`major` · 预计 M）

- **`settings-workflow` & `work-settings-workflow` · 1280/1440/1920 · light/dark → (1) 展开某步骤（如 `绘制画面`）后的编辑表单毫无缩进、底色或边框，直接散落在卡片底部，且行尾 `ChevronDown` 未旋转提示已展开；(2) 顶部 `自定义` 标签因 3 子项 `space-between` 悬停在正中；(3) 缺失步骤拖动排序（`SortableList`）与「等待确认」门禁总览，全部参数藏在手风琴内无法一屏扫视** · **major** · 参照 `shots-v8/settings-workflow-1440-light.png`、`ux-direction-v7.md` §10.2
  - 修复：
    1. 立即可修（S）：`packages/ui/src/features/settings/Workflow.tsx:309-319` 将 `<Presets>` 与 `{changed && <StatusTag>自定义</StatusTag>}` 放入左侧同一个 `<div className={s.inline}>`；`Workflow.tsx:372` 展开态改为 `ChevronUp`（或旋转 180°）；`Workflow.tsx:377` 展开面板包入独立 inset 容器（`background: var(--surface-sunken); border-radius: var(--radius-inset); padding: var(--space-3) var(--space-4); margin: 0 0 var(--space-3);`）。
    2. 结构对齐 v8 原型（M）：在 `Workflow.tsx` 顶部呈现 `流程预设 + 制作节奏` 卡片、`等待确认` 横排门禁开关条（目录/插图/画风/主要角色/首章/章末复核），并将「每章步骤」升级为基于 `SortableList` 的表格式行（支持依赖合法范围内拖排，直接露出启用/职务/模型/轮数/失败处理，高级项如停顿说明再折叠）。
- **`settings-role` & `settings-role-binding` · 1280/1440/1920 · light/dark → 工具列表 8–12 行占满整屏却无任何用途说明（用户无法判断关闭 `读取相邻章节` 或 `同步进度` 的影响）；标题旁缺少职务头像，顶部多出冗余 `全局` 标签 + `从下一次请求生效` 空行；编剧职务页未直接挂出「编剧预设」快捷选择** · **major** · 参照 `shots-v8/settings-role-1440-light.png`、`ux-direction-v7.md` §10.1
  - 修复：
    1. `packages/ui/src/features/settings/SettingsPage.tsx:329-331` 当 `current?.role` 存在时，在 `<h2 className={s.title}>` 前渲染 `<RoleAvatar role={current.role} size="md" decorative />`。
    2. `packages/ui/src/features/settings/Role.tsx:322-325` 移除独立占位行（作用域本身已由页面路由 `设置` vs `作品设置` 明确表达，如需说明放 `InfoTooltip`）。
    3. `packages/ui/src/features/settings/labels.ts:32-65` 新增 `toolDescription(name)` 映射（一句 8–16 字中文用途说明），在 `Role.tsx:368` 传给 `<ListRow subtitle={toolDescription(name)} />`（作品设置 `FollowGlobalField` 与编剧 `Materials` 同步复用）。
    4. `Role.tsx:326-333` 当 `role === 'writer'` 时在「模型」卡片末行接入当前「编剧预设」选择（同 v8 原型），减少用户在职务页与预设页之间折返。
- **`work-settings`（全 5 屏）· 1280/1440/1920 · light/dark → 作品设置左侧导航「制作」组缺少「编剧预设」直达入口** · **minor** · 参照 `shots-v8/work-settings-1440-light.png`
  - 修复：`packages/ui/src/features/settings/SettingsPage.tsx:201-205` 在 `local` 模式的「制作」分组中保留 `编剧预设` 入口（与全局一致，进入时带上 `workId`），或明确在 `作品设置` 首页已有 `编剧预设` 下拉时增加「管理预设 →」跳转链接。

---

### R6 · 供应商与角色模型信息完整度与列对齐偏差（`major` · 预计 S）

- **`settings-role-models` · 1280/1440/1920 · light/dark → (1) 第 5 行「图片模型」的下拉框拉宽到整行最右侧，`测试` 与 3 个能力标签换行到下方，导致 5 个下拉框右缘参差不齐；(2) 五个槽位未标明分别服务哪些制作组职务，用户不知「快速模型 / 视觉模型」改完影响谁** · **major** · 参照 `shots-v8/settings-role-models-1440-light.png`、`ux-v8-brief.md` 第三轮 §3
  - 根因与修复：`packages/ui/src/features/settings/Models.tsx:238-272` 与 `Preferences.module.css:90-93`（`.assigned { flex: 1 1 var(--pane-w-320); }`）中，`.inline` 开着 `flex-wrap: wrap`，图片测试结果一多就把 `Test` 挤换行并让 `Select` 伸展占满整行。改为两层稳定结构：槽位左侧放 `图标 + 槽位名 + 对应职务副标题`（快速：资料员、画师差分；主：制片、审稿、导演、画师；写作：编剧；视觉：美术监修；图片：画师出图），右侧固定两列 `[固定宽/等宽 Select] [测试按钮]`，测试结果标签（`通过` / `文生图 · 透明底 · 图片编辑`）统一放在 `Select` 下方一行，5 个下拉框右缘永久对齐。
- **`settings-providers` · 1280/1440/1920 · light/dark → (1) 左列供应商缺少密钥缺失/地址无效时的警示图标；(2) 图片模型仅显示 `最长边 1536` 漏掉了 `图片质量`；(3) 文本模型上下文未知时仅显示 `上下文长度 未知`（未提示可去编辑填写），大数字显示原始 `128000` 而非易读 `128K`；(4) 类型标签写 `文字` 而非全站统一的 `文本`** · **minor** · 参照 `shots-v8/settings-providers-1440-light.png`、`ux-v8-brief.md` 第三轮 §3
  - 修复：
    1. `packages/ui/src/features/settings/Models.tsx:868-877` 当 `p.apiKeyLength === 0` 或 `!URL.canParse(p.baseUrl)` 时，在 `trailing` 数字前加 `<KeyRound size={14} />`（`--color-error`）提示。
    2. `Models.tsx:748-757` 文本模型在 `contextWindow == null` 时展示 `t('上下文未知 · 请在编辑中填写')`，已知时格式化为 `128K` / `4K`（tabular-nums）；图片模型拼接 `t('质量') + qualityLabel + ' · ' + t('长边上限') + ' ' + (m.nativeMaxEdge ?? 1536)`。
    3. `Models.tsx:234, 469, 528, 730` 统一文案 `文字` → `文本`。

---

### R7 · 单页控件打磨与细节一致性（`minor` · 预计 S）

- **`settings` · 1280/1440/1920 · light/dark → 「存储与恢复」中 `作品文件夹` 与 `重置配置` 的说明文字浮在中间列，与 0.2.0 / v8 原型左对齐标题+副标题的安静排布不符** · **minor** · 参照 `baseline-0.2.0/settings-dark.png`、`shots-v8/settings-1440-light.png`
  - 修复：`packages/ui/src/features/settings/General.tsx:117-143` 将两行 `<KvRow>` 改为 `<ListRow title={...} subtitle={...} trailing={<Button ... />} />`（与同页 `About` 的 `ListRow` 及 0.2.0 保持一致）。
- **`settings-playback` · 1280/1440/1920 · light/dark → 四个数值项（`35`、`1.5`、`26`、`0.7`）均无单位标识且无滑杆，`每字毫秒数` 偏技术术语** · **minor** · 参照 `shots-v8/settings-playback-1440-dark.png`
  - 修复：`packages/ui/src/features/settings/General.tsx:164-206` 为 `Count` 传入 `suffix`（`ms/字`、`×`、`px`，并将不透明度按百分比或加 `Slider` + 数值显示），标签 `每字毫秒数` 改为 `文字速度`、`跳过已读` 改为 `已读跳过`（与 `ux-direction-v7.md` §11 播放器术语一致）。
- **`work-settings-style` & `work-settings-appearance` · 1280/1440/1920 · light/dark → (1) 主色处于「从主视觉派生」时，色块显示纯黑 `#000000` 且「恢复派生取色」按钮仍可点击；(2) 「画风参考」列表无「自由创作」选项，空态下也无法选择自由创作** · **minor** · 参照 `shots-v8/work-settings-appearance-1440-light.png`、`ux-direction-v7.md` §10.1
  - 修复：`packages/ui/src/features/settings/Creation.tsx:422-431` 当 `accent == null` 时传入作品实际派生主色（或展示柔和渐变占位色而非 `<input type="color" value="" />` 浏览器默认 `#000000`），并给 `恢复派生取色` 加 `disabled={!accent}`；`Creation.tsx:504-559` 首位固定提供「自由创作」选项，有样张时展示固定缩略图块。
- **`work-settings-rules` · 1280/1440/1920 · light/dark → 「添加规则」大卡片常驻压在规则列表上方，缺少 `全作规则 | 章节规则` 分段筛选与「从首章修改学到的」来源区分** · **minor** · 参照 `shots-v8/work-settings-rules-1440-light.png`、`ux-direction-v7.md` §10.1
  - 修复：`packages/ui/src/features/settings/Creation.tsx:579-675` 顶部改为 `[全作规则 | 章节规则]` `SegmentedTabs` + 右侧 `+ 添加规则` 按钮（点击展开新增表单），让已有规则居于视觉首位；若规则对象含来源元数据，在列表分组或副标题标明来源。
- **`settings-creation` & `settings-role` · 1280/1440/1920 · light/dark → 多行 `Textarea`（`改编要求`、`追加要求`）左侧标签垂直居中而非顶对齐** · **minor** · `KvRow.module.css:18-20` 已内置 `.alignStart`
  - 修复：`packages/ui/src/features/settings/Creation.tsx:113`（当字段为 `requirements` 时）与 `Role.tsx:403` 为 `<KvRow>` 传入 `align="start"`。
- **`settings-creation` · 1280 · light（以及多屏底部）→ 连续保存触发重复 `已保存` Toast 叠罗汉并遮挡底部表单行** · **minor**
  - 修复：`packages/ui/src/kit/feedback/Toast.tsx` 对同文案短时 Toast 做去重/刷新计时，避免重复堆叠遮挡内容。

---

## 建议最小修复顺序

1. **先修阻断项（R1 + R2，预计 1–2h）**：补齐 `ExpandableSearch` 隐藏原生清除钮、修复 `从接口获取` 弹窗内边距与选型、将 `Models` 移出 760px `ReadingColumn` 并把标签/主按钮上移页头；修复 `Writer` 块名左对齐、`SegmentedTabs` `fit-content` 防拉伸、固定中列顶栏与紧凑 2 行正则卡。
2. **再修结构与无障碍（R3 + R4 + R6，预计 1–2h）**：把各设置页 `保存` 统一收进 `CompactHeader` 解决 1280 裁切与腰斩；重构 `FollowGlobalField` 消除双主题 4.07/4.18:1 AA 不达标并修复锯齿对齐；对齐 `角色模型` 5 行下拉框并补全职务归属说明。
3. **最后打磨信息深度（R5 + R7，预计 1–2h）**：为职务工具补全中文用途说明与头像、为流程页展开区加 inset 容器并补齐门禁/拖排，以及 `PlayPreferences` 单位/滑杆、`WorkAppearance` 主色占位与自由创作、`WorkRules` 筛选与新增折叠。
