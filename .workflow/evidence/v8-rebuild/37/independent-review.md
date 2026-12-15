# Task 37 独立设计审阅报告（原文阅读器 & 剧本编辑器）

审阅对象：`.workflow/evidence/v8-rebuild/37/shots/` 中 14 个真实 Electron 页面（`bible-source*` 4 屏、`script*` 10 屏），覆盖 1280×800 / 1440×900 / 1920×1080 × 亮/暗双主题；参照 `DESIGN.md`、`.workflow/research/ux-v8-brief.md`、`ux-direction-v7.md`、v8 原型（`direction-2026-12-12/shots-v8/`）及 0.2.0 基准（`baseline-0.2.0/`）。

## 核心结论与硬指标核对

当前实现已搭出 T2 悬浮工作台骨架、双主题基础色阶与高对比度文本，但**距离 v8 原型与 0.2.0 工艺下限仍有 3 项阻断级问题**：（1）在剧本编辑、候选图选择、改写审阅与冲突对照中新增 4 处阻断式 `<Dialog>` 弹窗（违背「唯一选择型模态」且打断加行/`@`选人流）；（2）行内细节编辑器直接将 `{speed 1}{ruby に}{em}...{/em}{/ruby}{/speed}{wait 1}` 原始标记语法暴露在文学台词正文中；（3）`1280×800` 开启原文对照时中列台词被挤成 7–8 字/行并出现孤字。

| 所有者硬指标 | 状态 | 观察依据 |
| --- | --- | --- |
| 仅内容区独立滚动、无原生滚动条 | 基本通过 | 所有 14 屏均走 `WorkbenchPage` + `Pane`/`ScrollArea`，外壳与页头固定，无系统滚动条 |
| 无丑陋常驻搜索框 | 通过 | `Reader.tsx:325-333` 使用 `ExpandableSearch` 图标按钮且按 `> 20` 章门控，无常驻框 |
| 选区与出处跳转清晰度 | 不通过（R4/R6） | `bible-source-search` 跳转至第 6 卷后左侧目录未滚动高亮；`highlight/search` 正文顶多出冗余自指 `↗`；会话中用户引用错位到左侧 |
| 剧本批量编辑可用性（直接加行/说话人） | 不通过（R1/R2） | `+ 插入行`、点说话人、`@` 均弹居中模态框；多选依赖悬停才现的隐藏行号列；无行内上移/下移菜单（符合要求）但编辑流被打断 |
| 讨论按场次锚定、非逐行放讨论钮 | 通过（局部见 R6） | `Script.tsx:685-692` 仅在场次标题旁提供「讨论这一场」，逐行无讨论钮 |
| 无原始 JSON / 内部 ID / 原始语法 | 不通过（R3） | `script-inspector` 直接展示 `{speed 1}{ruby に}{em}...` 标记；`script-rewrite` 拼出 `背景表情`；`script-inflight` 仅写 `第 1 项` |
| 1440 一屏内容不滚动 | 基本通过 | 常规短场次、`apply`/`inflight`/`preview` 在 1440×900 可一屏呈现；1280 展开 `inspector` 时底部 Toast 遮挡正文 |
| 暗/亮对比度与 0.2.0 工艺 | 对比度达标，工艺不足（R5/R7） | Token 实测均 ≥ 4.5:1（见文末表），但预览字号错位、裸图缺内描边、`ImpactList` 沉中沉、一级页误加 `<` 返回与非规范状态词拉低完成度 |

---

## 根因分组与具体问题

### R1（Blocking）模态弹窗滥用与阻断式编辑/选图流

`DESIGN.md:63` 明确「加入已有系列」是全产品唯一选择型模态，`DESIGN.md:73` 要求每页仅一个主操作按钮。Task 37 在剧本内引入了 4 处居中 `<Dialog>`，既遮挡上下文又打断文档式连续写作。

- `(script-images · 1280/1440/1920 · light/dark → 「待选结果」以居中 Modal 遮蔽全屏，且每张候选图下各放一个全宽黑色 variant="primary" 按钮「采用画面 1 / 2」，同屏出现 3 个主按钮；立绘未入固定比例 Tile 框、无 1px --hairline 内描边，蓝色竖条裸漂在大量留白中，「放弃这组画面」被 grid 撑成通栏居中 · blocking · 参照 DESIGN.md:20,63,73,169 与 kit/compare/CandidateCompare.tsx · 改为 T2 二级页或流内右列/主列切换并复用 CandidateCompare（portrait/scene 比例框 + 选中外圈勾标 + 单一主按钮「采用所选」），删除 Script.tsx:760-844 的 Dialog 及 PendingImages.tsx:94-126 的重复 primary 按钮)` — 预估工作量：M
- `(script · 1280/1440/1920 · light/dark → [INFERENCE from source] 点击行左「+」、底部「+ 插入行」、说话人名、正文输入 @、批量「改说话人」和「移至场次」全部弹出居中阻断式 <Dialog size="compact">，且底部「+ 插入行」因 current 为空无法插入演出与停顿 · blocking · 参照 ux-direction-v7.md §7.1 与 shots-v8/script-1920-light.png · 将 Rows.tsx:363-442 的 Dialog 替换为锚定在按钮/光标处的 Popover/Dropdown，底部「+ 插入行」默认在末尾直接插入同说话人新行并聚焦，左侧「+」或 @ 弹出轻量锚点菜单)` — 预估工作量：M
- `(script-rewrite · 1280/1440/1920 · light/dark → 改写候选同样用居中 Modal 遮住原剧本，无法对照上下文；差异 2 的「原稿」因 RenderText 返回相邻 <span> 且无分隔符，直接黏连成「背景表情」 · major · 参照 DESIGN.md:63 与 shots-v8/script-apply-1440-light.png · 改为 T2 工作台内流内子视图或右列抽屉（Drawer mode="inline"），并在 Apply.tsx:48-59 将每个指令标签改为块级 <div> 或以「 · 」分隔，同时修复 Rewrite.tsx:89-205 弹窗模式)` — 预估工作量：M
- `(script-conflict · 1280/1440/1920 · light/dark → 并发冲突使用居中 Modal，且把每场全部台词拼接为单条无换行无说话人的 <p>（「雨夜走廊 · 长廊有回声。“你终于来了。”她轻声说。」），真实长场次将彻底不可读；底部两按钮左对齐放进正文区而非 Dialog footer · major · 参照 DESIGN.md:63 与 shots-v8/script-apply-1440-light.png · 将 Script.tsx:845-901 改为复用 Apply 式的 T2 逐行对照子页（按行标出基准/现稿/草稿差异，仅列变化行），若过渡期保留容器则至少将操作放入 footer 并按行展示)` — 预估工作量：M

### R2（Blocking）剧本主列左侧槽过宽与 1280 窄屏挤压

`.speechRow` 在说话人左侧额外塞入 `grip`（48px）+ `index`（24px）两列，静态下说话人与场次标题间出现 ~120px 断层；窄屏开三列时直接挤爆正文。

- `(script-source · 1280 · light/dark → 同时保留 248px 侧栏 + 280px 目录 + 320px 原文对照，留给中列编辑器仅 ~408px，再扣左右内边距与 ~140px 行首槽后，台词区仅剩 ~180px，出现「夜色沉沉，细雨敲 / 打着旧校舍的玻璃 / 窗。」7–8 字断行与孤字 · blocking · 参照 ux-v8-brief.md 硬规则 1 与 shots-v8/script-source-1440-light.png · 参考 v8 原型：开启原文对照且视口 < 1440px 时自动收起左列 ChapterNav（如同 shots-v8/script-source-1440-light.png 已隐藏左列目录），同时压缩 Script.module.css:109-112 行首槽，将拖动柄与行号合并为绝对定位在左留白中的悬停槽，使说话人距场次标题缩至 --space-7 级别)` — 预估工作量：M
- `(script · 1280/1440 · light/dark → <1600px 收起右列后，主列顶部只渲染一条折叠的原生 <details>「> 本场画面与角色」，把画面缩略图和出场角色全部藏在点击后，且右侧「改编自第 1 至 2 段 ↗」与「查看原文」并排冗余，而「查看原文」实际只是重复切换顶栏已有的「原文对照」 · major · 参照 shots-v8/script-1440-dark.png · 参照 v8 原型在每场标题下方直接内联 64px 高画面缩略图（Tile variant="strip"）+ 角色圆形头像 + 「查看原文（跳原文阅读器）/ 改编自第 X-Y 段」，删掉 SceneSource.tsx:124-139 的原生 <details> 折叠条并理清「查看原文」与顶栏「原文对照」分工)` — 预估工作量：S

### R3（Blocking）行内细节编辑泄露原始标记语法且表单粗糙

- `(script-inspector · 1280/1440/1920 · light/dark → 文学台词输入框直接暴露内部 DSL 标记「{speed 1}{ruby に}{em}”你终于来了。”她轻声说。{/em}{/ruby}{/speed}{wait 1}」 · blocking · 参照 DESIGN.md:100 与 shots-v8/script-inspector-1440-light.png · 保持正文输入框始终显示纯可读文本，将已应用的强调/注音/变速/停顿以可读标签行展示在 Inspector 底部并支持单点 × 移除（参见 Rows.tsx:218, 522-535, 611-620）)` — 预估工作量：M
- `(script-inspector · 1280/1440 · light/dark → Inspector 嵌在 .speechRow 内复用同色 --surface-sunken，与正文行粘成灰块；分段控件缺「旁白」项；「显示名」「读音」「倍速/秒数」三个 TextInput 均无标签且 36px 高度与同行 30px Button/SegmentedTabs 错位；倍速数字框宽达 240px 放一个字符「1」；演出区同时出现两个无法区分的「× 表情」；素材卡编号用混合数组下标导致表情从「表情 2」起算 · major · 参照 shots-v8/script-inspector-1440-light.png · 在 Script.module.css:183-195 将 .inspector 改为独立抬起卡（--surface-raised + 1px --hairline + --shadow-glass + --radius-card），在 Rows.tsx:538-670 补齐「台词/内心独白/旁白」三段、给输入加标签并统一控件高度、数字框收窄至 --space-8 级、已应用演出显示「角色名 · 表情 · 位置」而非裸「表情」、素材卡片改按类型或真实资产名展示)` — 预估工作量：M

### R4（Major）原文阅读器目录同步与跳转清晰度缺陷

- `(bible-source-search · 1280/1440/1920 · light/dark → 搜索命中跳转到「第6卷 卷册 6 · 第5章 潮汐5」后，左侧 ChapterNav 仍停留在第 1–4 卷顶部且完全看不到当前激活章，读者失去位置感 · major · 参照 ux-direction-v7.md §8.3 · 在 packages/ui/src/kit/data/ChapterNav.tsx 中监听 activeChapterId 变化，将对应章节行 scrollIntoView({ block: 'nearest' }) 并自动展开所属卷)` — 预估工作量：S
- `(bible-source-highlight, bible-source-search · 1280/1440/1920 · light/dark → 章节主标题下方展示指向当前同一章同一段的「雨声 · 第 1 段 ↗」/「第5章 潮汐5 · 第 1 段 ↗」外跳样式引用，点击无任何新跳转，观感像调试残留 · major · 参照 shots-v8/bible-source-1440-light.png · Reader.tsx:469-492 仅在跨多章命中（去重后章节数 > 1）时渲染跳章 Citation 条；单章高亮时不再重复渲染自身链接)` — 预估工作量：S
- `(bible-source · 1280/1440/1920 · light/dark → 多卷目录全部常开且无卷折叠按钮与章数统计，长系列翻找困难；正文 <mark> 高亮无内边距直接紧贴字边（石阶）；插图 <img> 缺少 1px --hairline 内描边与点击放大，上限仅 240px（calc(var(--space-8) * 5)）而非 --image-max-h；页头「出处索引」非 v8 原型主流程入口且切入后不显示目标章段号 · minor · 参照 DESIGN.md:20,69 与 shots-v8/bible-source-1440-light.png · 为 ChapterNav 卷头增加折叠与章数 meta；Source.module.css:57-61 给 .paper mark 加 padding: var(--space-px-1) var(--space-1)；Reader.tsx:72-77 改用 ZoomImage（或补 1px --hairline + --image-max-h）；若保留「出处索引」，Reader.tsx:446-457 补齐章段标签)` — 预估工作量：S

### R5（Major）应用修改对照与在途处置层级偏弱

- `(script-apply, script-inflight · 1280/1440/1920 · light/dark → 逐行对照将整场修改前后堆成两大块「原稿/修改」而非逐句配对，场次标题缺「第 N 场 ·」序号及右侧「重写演出/沿用演出」状态词；右列 ImpactList 容器本身使用 --surface-sunken 叠在同样 --surface-sunken 的右列 Pane 上，边界几乎消失 · major · 参照 shots-v8/script-apply-1440-light.png · 在 Apply.tsx:169-202 改为按句配对的原稿/修改/新增块并用 hairline 分隔、补回场次序号与处置词；调整 ImpactList.module.css:11（或增加 tone="raised"）使置于 sunken 右列内的卡片采用 --surface-raised + --hairline 分层)` — 预估工作量：M
- `(script-inflight · 1280/1440/1920 · light/dark → 「进行中的下游任务」将 SegmentedTabs（「按新稿重来 | 旧批次跑完」）并排挤在窄卡右侧，导致说明文字折成狭窄两行；卡外下方裸漂一行「第 1 项 · 第一章 旧校舍走廊」，没有成员头像、职务名与具体步骤名 · major · 参照 shots-v8/script-apply-1440-light.png 与 ux-direction-v7.md §7.3 · 将在途任务独立成「正在进行」区块（RoleAvatar + 职务 · 章名 · 步骤名），下方用全宽纵排单选卡呈现「中止旧工作按新依据重来 / 先让当前工作跑完」及清晰后果文案，修正 Apply.tsx:94-147, 216-224)` — 预估工作量：S

### R6（Major）会话引用排布错位与常驻按钮干扰

- `(bible-source-citation · 1280/1440/1920 · light/dark → 用户消息所附原文引用「第一章 旧校舍走廊 · 第 2 段 ↗ / 窗外的雨」因 MessageList.tsx:89 将 {message.slot} 放在 .mine 之外且未设 align-self: flex-end，贴到最左缘并紧挨成员头像上方，看起来像成员回复的标题 · major · 参照 DESIGN.md:163 · 在 packages/ui/src/kit/chat/MessageList.module.css 中为 .row[data-sender="user"] > :not(.mine) 补齐 align-self: flex-end（或用 .mineSlot 包裹并右对齐）)` — 预估工作量：S
- `(script-discuss, bible-source-citation · 1280/1440/1920 · light/dark → 每条成员回复底部常驻一个无底色「引用」按钮，在无附件/引文时酷似空节标题；同时「流程派发」的自动指令被包在用户右对齐黑色气泡中；面板副标题出现非规范称谓「总编剧」 · major · 参照 DESIGN.md:73,108 与 ux-direction-v7.md §6.3 · Timeline.tsx:365-383 的「引用」按钮改为仅在消息行 :hover / :focus-within 浮现并配 Quote 图标；流程派发消息归入 system 样式而非 user 气泡；排查并统一职务名称为「编剧」)` — 预估工作量：S

### R7（Major / Minor）工艺细节与规范偏差汇总

- `(script-preview · 1280/1440/1920 · light/dark → 内嵌草稿预览直接继承了全屏播放器的 .nl-text-viewport（font-size: 30px; width: 78%; margin-inline: auto），导致「去看看灯吧。」在 16:9 预览小框内异常硕大并向右侧剧烈缩进、与左侧「爱丽丝」错位且缺少角色名细下划线；Script.module.css:286-288 给内心独白加了 font-style: italic 违背中文不斜体规范 · major · 参照 DESIGN.md:42,94 与 shots-v8/script-preview-1440-light.png · 在 Script.module.css:261-288 为预览容器覆盖缩小台词字号至 --text-16 / width: 100%、补全角色名底部 1px 下划线、删除 font-style: italic)` — 预估工作量：S
- `(bible-source, script · 1280/1440/1920 · light/dark → 作为侧栏一级入口打开时，CompactHeader 仍渲染二级返回箭头「<」；同时剧本左列未发布章状态词写「待制作」而非规范词「等待」，且左列「+ 新增场次」按钮居中漂浮破坏左对齐 · minor · 参照 DESIGN.md:64,105 与 shots-v8/script-1920-light.png · Reader.tsx:321 与 Script.tsx:566 仅在作为二级/引用跳转覆盖打开时传 onBack，一级入口省略返回按钮；Script.tsx:222 将「待制作」改为「等待」（运行中标「制作中」）；Script.module.css:54-73 将「+ 新增场次」设为 justify-content: flex-start)` — 预估工作量：S
- `(script · 1920 · light/dark → 1920 右列「本场画面」用裸 <img className={s.picture}> 缺 1px --hairline 内描边；「出场角色」头像为 24px 圆角方图而非 32px 圆形头像；「查看原文」按钮被 .stack grid 撑成 100% 满列宽 · minor · 参照 DESIGN.md:20,68,140 与 shots-v8/script-1920-light.png · SceneSource.tsx:90-149 改用 <Tile variant="scene"> 与 32px 圆形头像（--radius-full），按钮置入 flex-start 行或 justify-self: start)` — 预估工作量：S
- `(bible-source, script · 1280/1440/1920 · light/dark → 侧栏中 DocumentNav（「原文」「剧本」）被推到最底端「空闲」槽上方，与「制作台 / > 空闲·7」之间出现大片空白断层 · minor · 参照 DESIGN.md:32 与 shots-v8/script-1920-light.png · 检查 main.tsx:106-113 与 Crew 布局，使「设定集/原文」「剧本」「试玩」紧跟在成员列表下方而非沉底；同时将「原文」归入设定集标签内按 v8 架构收敛)` — 预估工作量：S
- `(script-inspector · 1280 · light/dark → 底部居中 Toast（「修改已应用，播放器已更新。」）在窄屏展开 Inspector 时直接压住下方台词「爱丽丝 下一次别走散。」 · minor · 参照 DESIGN.md · 仅在操作触发瞬时显示并确认自动消失，或在 Toast 容器底部留出足够避让)` — 预估工作量：S

---

## 对比度实测附表（WCAG AA 校验）

基于 `packages/ui/src/styles/tokens.css` 实际色值计算，Task 37 所用亮/暗文字与背景组合均达到 WCAG AA（≥ 4.5:1），问题主要出在布局、信息层级与组件复用而非色彩对比度：

| 组合 | 亮色实测 | 暗色实测 | 结论 |
| --- | --- | --- | --- |
| `<mark>` 高亮（`on-warning-container` / `warning-container`） | 6.54:1 | 8.32:1 | 达标（需补内边距） |
| 次级文字 / 下沉面（`on-surface-variant` / `surface-sunken`） | 7.64:1 | 8.72:1 | 达标 |
| 引用摘录（`outline` / `surface-raised` · `sunken`） | 5.18:1 / 4.75:1 | 5.18:1 / 5.42:1 | 达标 |
| 在途警告数（`warning` / `surface-sunken`） | 4.61:1 | 10.13:1 | 达标 |
| 章节「已发布」（`success` / `surface-sunken`） | 5.64:1 | 10.02:1 | 达标 |
| 禁用主按钮（`on-primary-disabled` / `primary-disabled`） | 4.63:1 | 5.57:1 | 达标 |

## 建议修复优先级

1. **第一批（解除阻断，M×3）**：清理 R3（正文去原始 DSL 标记 + 重排 Inspector 卡片）、R1（拆掉 `line-menu` 与 `PendingImages` 弹窗，接入 `Popover` 与 `CandidateCompare`）、R2（1280 开原文对照自动收起左列目录 + 压缩行首槽）。
2. **第二批（修复高影响体验，S×4 + M×1）**：R4（`ChapterNav` 滚动同步 + 去掉单章冗余自指 `↗`）、R5（`Apply` 逐句对照 + `ImpactList` 抬起层 + 在途角色卡）、R6（用户引用右对齐 + 悬停显示「引用」钮）。
3. **第三批（工艺打磨，S×4）**：R7（预览字号/下划线/去斜体、去一级页 `<`、修正「等待」状态词、1920 右列 `Tile` 与圆形头像、`mark` 内边距）。
