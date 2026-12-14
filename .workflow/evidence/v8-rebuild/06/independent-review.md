# 06 独立视觉复核

## 1. 结论

**有 2 条 blocking、7 条 major，08 暂不放行。**

- 两条 blocking 都要修：
  - **B1**：`CandidateCompare` 的图片按卡宽 cover 裁切，问题出在 kit 本身。
  - **B2**：画廊的素材出错示例在 1280 宽时整列“怎么处理”被隐藏，属于画廊拼装问题，但 08 照抄就会丢掉全部处理操作。
- major 里有 4 条要改 kit 或 token：M1、M2、M4、M5。M6 属于 05 的控件。另外两条在画廊上（M3、M7）。

以下几项实测已经达标：

| 项目 | 实测结果 |
|---|---|
| 七种图格尺寸 | 标准页截图与 `kit.spec` 断言一致 |
| `CandidateCompare` 图高 | 220（y 263→483） |
| `Popover` 宽度 | 380（x 826→1206） |
| `ChatPanel` 宽度 | 392，右侧悬浮 |
| `ChatPanel` 底色 | 不透明，底色 `#f4f5f7`（sunken） |
| `ChatPanel` 遮罩 | 左侧舞台没有变暗 |
| 系统滚动条 | 无 |
| 底线滑条 | 无 |
| 文字胶囊 | Chip、标签都用 `--radius-tag` |
| T1 版式 | 「‹ 父级名」13px，标题 32/700，左右边距 48 |
| T2 版式 | 页头 64，面板圆角 20，底部留 12 |

## 2. 截图对应表

| 画廊组（`kit-<组>-{1280,1440,1920}-{light,dark}.png`） | 对照的原型截图 |
|---|---|
| `kit-`（控件：按钮、表单、分段、流程轨） | `studio-*`（页头按钮、流程轨）、`bible-*`（页头分段标签） |
| `kit-content`（状态词、标签、进度） | `script-*`（章节状态词）、`studio-*`（看板行） |
| `kit-standard`（T1 页、全部图格） | `library-*`（T1 页头）、`bible-*`、`bible-appearances-*`（造型与表情格）、`review-visual-*`（240×135 样张） |
| `kit-workbench`（T2 三列、右列 ≥1600 才显示） | `bible-*`、`bible-appearances-*`、`script-*` |
| `kit-error-fit`（剩余空间主图） | `asset-error-*` |
| `kit-data`（`VolumeList` / `NeedGrid` / `ChapterNav`） | `studio-*`、`studio-chain-*`、`script-*` |
| `kit-notifications`（`Popover`） | `notifications-*` |
| `kit-usage`（`KpiGrid` / `SeriesChart` / `DataTable`） | `usage-*` |
| `kit-compare`（`CandidateCompare` / `ImpactList`） | `redraw-candidates-*` |
| `kit-chat`（`ChatPanel` / `MessageList` / `Composer` / 卡片） | `player-chat-*`、`player-chat-max-*` |

质感标杆用的是 `baseline-0.2.0/bible-characters-*` 和 `visual-workbench-real-*`。

## 3. 逐组发现

### compare

**B1 · blocking：候选图按卡宽 cover 裁切，图片比例丢失**

- **看到的问题**：
  - `kit-compare-1280-light.png`：「立绘 · 3:4」两张图被裁成约 275×220 的横图，人物只剩上半身。
  - `kit-compare-1440-light.png`：「场景 · 16:9」被裁成约 193×220 的竖图，画面横向丢了约一半。
  - 失败态只有一张图时，图会铺满整张卡宽（约 400–555 宽）。
  - 原型 `redraw-candidates-1440-*` 中，立绘是 165×220，场景是 232×130，比例完整。
- **违反的规则**：
  - 硬规则 3：图片由容器决定，不由宽度决定；候选用固定尺寸的格子。
  - 三.10：当前图与候选图并排。
  - 原样上线会明显劣于原型：用户在挑候选时看不到完整构图。
- **问题位置**：
  - `kit/compare/CandidateCompare.module.css:96` 的 `.pair` 是 `repeat(auto-fit, minmax(0,1fr))`。
  - `:111` 的 `.image` 写死 `height`。
  - `:129` 的 `img` 用的是 `object-fit: cover`。
- **修正方向**：照原型 `redraw-candidates.js:6-9` 的做法改。
  ```css
  .card[data-aspect="portrait"]{--ratio:3/4} .card[data-aspect="scene"]{--ratio:16/9} .card[data-aspect="expression"]{--ratio:1}
  .pair{display:flex;gap:var(--space-4);align-items:flex-end}
  .option{flex:0 1 auto;width:min(100%,calc(var(--compare-image-h) * var(--ratio)))}
  .image{height:auto;aspect-ratio:var(--ratio);max-height:var(--compare-image-h)}
  ```
  - 改完后图框和图片比例一致，`cover` 不会再裁掉内容。
  - 失败时只剩一张图，也保持 `220×ratio` 的宽度，不会铺满整卡。
  - 场景图变矮后，1440×900 下四张卡能一屏放下（硬规则 2）。现在这一屏放不下：`kit-compare-1440-light.png` 的第四张卡被裁在面板底部。
  - 工作量：M。

**M4 · major：比较卡放在 raised 的主列上，卡片和底色分不开**

- **看到的问题**：在 `kit-compare-1440-light.png` 实测，卡片 (255,255,255) 放在主列 (255,255,255) 上；暗色 `-dark` 是卡片 (24,24,28) 放在 (23,23,27) 上。卡片只剩一条 1px 描边能和底色区分。原型的面板底色是 (244,245,247)。
- **依据**：原型 `redraw-candidates.js:4` 有 `.compare-main{background:var(--surface-sunken)}`；DESIGN「表面阶梯」要求暗色靠明度台阶区分层级。
- **修正方向**：
  - 给 `kit/layout/Pane.tsx` 加 `tone?: 'raised' | 'sunken'`，在 `Pane.module.css` 加 `.main[data-tone="sunken"]{background:var(--surface-sunken)}`。
  - 重画候选这类“卡网格主列”统一用 sunken。
  - 工作量：S。

### error-fit

**B2 · blocking：1280 宽时「怎么处理」整列消失**

- **看到的问题**：`kit-error-fit-1280-{light,dark}.png` 只有左列和中列，四种处理方式全都看不到，也没有收进中列。原型 `asset-error-1280-light.png` 在 1280 宽下照样是 240 / 主列 / 260 三列。
- **违反的规则**：三.9 写明右列宽 260，列出处理方式；而 1440 断点在 brief 里只用于新建作品（三.3）。
- **问题位置**：`dev/KitLayoutMediaViews.tsx:755-756`，`width={260} collapseBelow={1440}`。`kit.spec.ts:655-661` 也把这个行为固定成了断言。
- **修正方向**：
  - 去掉错误处理列上的 `collapseBelow`。
  - 把 1440 收起的演示换到 T1 双列的 420 右列上，断言随之迁移。
  - kit 本身不用改。
  - 工作量：S。

**M2 · major：「剩余空间」主图在高视口下浮在中间，和横幅、说明脱开**

- **看到的问题**：`kit-error-fit-1920-light.png` 中，图上方空出约 75px，下方到说明「使用位置…」空出约 90px。原型 `asset-error-1920-light.png` 的图紧贴横幅，说明紧跟在图下面。
- **问题位置**：`kit/media/ZoomImage.module.css:12-19`，`.frame` 用了 `align-items:center`，加上 `:45-49` 的 `flex:1 1 0`。
- **修正方向**：remaining 档不再撑满剩余空间，改为让图自身受 token 限高。
  ```css
  .zoom[data-zoom-cap="remaining"]{flex:0 1 auto}
  .zoom[data-zoom-cap="remaining"] .frame{flex:0 1 auto;align-items:flex-start;max-height:none}
  .zoom[data-zoom-cap="remaining"] .img{max-height:var(--image-error-max-h)}
  ```
  `--image-error-max-h` 本来就是 `calc(100vh - 360px)`，和原型的写法一样。工作量：S。

### chat

**M1 · major：用户气泡里的引用行几乎看不清**

- **看到的问题**：`kit-chat-1440-light.png` 气泡第一行「灯塔门廊的雾气再浓一点…」的对比度实测是 **2.13:1**，暗色 `-dark` 是 **1.63:1**。这行是 12px 小字，标准要 4.5:1。
- **问题位置**：`kit/chat/MessageList.module.css:115-117`。`.mine .quote` 只改了边条颜色，文字还继承 `:110` 的 `--color-on-surface-variant`，这个颜色是给浅底用的，放在 primary 气泡上就不行了。
- **修正方向**：
  ```css
  .mine .quote{color:color-mix(in srgb,var(--color-on-primary) 75%,transparent)}
  ```
  这和原型 `kit.css:161` 的 `.mine small{opacity:.75}` 是同一个做法。工作量：S。

### notifications

**M3 · major：通知浮层的结构和材质偏离三.12**

- **看到的问题**（`kit-notifications-1440-{light,dark}.png`）：
  - 按类型分组（「待你确认 / 制作进度」），不是按作品分组。
  - 每条都是一张带描边的卡，每张卡里同时放了 28 封面和 24 头像，内容写成三行。
  - 没有组头（封面、作品名、待处理数），没有「已处理」折叠区，页头也没有关闭按钮。
  - 暗色下浮层是 (31,31,36)，里面的卡是 (24,24,28)，卡比容器还暗，层级反了。
  - 原型 `notifications-1440-*` 是：组头放 28 封面、作品名和红色待处理数；每条一行，24 头像加事项和相对时间；底部居中「全部标为已读」。
- **依据**：三.12。
- **修正方向**：
  - kit 里没有通知行原语，问题来自 `dev/KitCompositeViews.module.css:50-118` 的 `.noticeItem` 等样式。
  - 建议把原型 `kit.css:117-122` 的 `.notice-group` 结构做成 kit 原语 `NoticeGroup` / `NoticeRow`，放在 `feedback` 组。要求如下：
    - 行高 44，`padding-inline: var(--space-2)`。
    - 组之间用 `border-top: 1px solid var(--hairline)` 分隔。
    - 行用透明底，悬停时换成 `--accent-wash`。
  - 画廊改用这两个原语。08 不能照抄现在的卡片写法。
  - 工作量：M。

### data

**M5 · major：「需要你」卡片网格右侧空出一列**

- **看到的问题**：
  - `kit-data-1440-light.png` 中，三张卡在约 1116 处就结束了，主列宽到 1400，右侧空出约 285px。
  - `kit-data-1920-light.png` 中，三张卡只占看板宽度的约 68%。
  - 两个尺寸下，卡片右沿都和下方目录的右沿对不齐。
  - 原型 `studio-1440-*` 和 `studio-1920-*` 中三张卡铺满整行。
- **依据**：T1 / T2 的网格不能右侧留空（一、T1），也属于硬规则 1 说的留白。
- **问题位置**：`kit/data/NeedGrid.module.css:15-21`，`auto-fill` 会保留空轨道。
- **修正方向**：改成 `repeat(auto-fit, minmax(min(var(--pane-w-260),100%),1fr))`，或者照原型写 `repeat(3,minmax(0,1fr))`。工作量：S。

### 控件 / workbench

**M6 · major（控件属于 05）：流程轨看起来像页签**

- **看到的问题**：
  - `kit-1440-light.png` 和 `kit-workbench-*` 的流程轨上，当前步「画风 / 主要角色」有灰色块底，步骤之间是很短的竖线，已完成步骤是绿色对勾。
  - 结果它和旁边的分段控件长得几乎一样。
  - 原型 `studio-*` 的流程轨是：步骤之间用 `flex:1` 的 hairline-strong 横线连接；已完成步骤是灰色的圆圈对勾；当前步只加粗，没有底色。
- **问题位置**：`kit/controls/FlowRail.module.css:25-27`（done 用了绿色）、`:57-63`（`.sep` 是短竖线）、`:66`（滑动底色块）。
- **修正方向**：
  ```css
  .sep{flex:1;width:auto;height:1px;background:var(--hairline-strong)}
  .step[data-status="done"]{color:var(--color-on-surface-variant)}
  ```
  - 去掉当前步的 `SlidingIndicator`。
  - 已完成步骤的图标换成 lucide `circle-check`。
  - 工作量：S。

**M7 · major：画廊的 T2 页没有应用外框，1280 截图代表不了真实宽度**

- **看到的问题**：
  - `kit-data-*`、`kit-compare-*`、`kit-chat-*`、`kit-notifications-*` 的页头标题从 x≈1 开始。
  - 右侧按钮和面板描边贴在窗口最右缘（x≈1438）。
  - 面板左右都贴到视口边上。
  - 原型中 T2 页的左侧是 248 宽的侧栏，再加 `.nl-frame-body` 的 `padding: 0 24px 12px 12px`。所以 1280 宽时，真实可用内容宽度约 970。
- **影响**：
  - 现在这些截图看起来像出界。
  - “1280 下 T2 不溢出”这件事，在 kit 层没有拿到证据。
- **修正方向**：
  - 画廊给 T2 示例套一层与 AppShell 相同的外框：248 宽的侧栏占位，加 `padding: 0 var(--space-6) var(--space-3) var(--space-3)`。
  - 之后重拍三档截图。
  - 工作量：S。

## 4. minor 汇总

**kit 本身**

- **图例色块是圆的**（`kit-usage-*`）：12px 的色块配 6px 圆角，结果是正圆，看起来像状态圆点。原型是 2px 圆角的方块。改法：`SeriesChart.module.css:35-40` 的圆角改成 2–3px，和柱子的 `rx={2}` 一致。
- **KPI 卡顶部多了彩色短横**（`kit-usage-*`）：原型没有这个元素。改法：删掉 `KpiGrid.module.css:25-49` 的 `.accent`。
- **目录里部分弱化文字对比度不够**：
  - 「不参与改编」状态词和被排除的章名是 **4.01:1**。
  - 选中场次行的元信息是 **4.07:1**。
  - 两者都低于 4.5:1。改法：`ChapterNav.module.css:252/261/280` 里，用于正文的 `--color-outline` 改成 `--color-on-surface-variant`（实测 5.18:1）。
- **失败态把错误说了两遍**（`kit-compare-1920-*`）：图上方一行「本次重绘连接中断」，图下方又有「上次生成未完成」，而且上方这一行把图片整体往下推。改法：在 `CandidateCompare.tsx:118-130` 中，失败文字只保留在卡头的 meta 位置，或只保留图下方那一行。
- **「已发布」的图标前后不一致**（`kit-content-*`）：一处是星形，一处是圆圈对勾。统一用 `circle-check`。

**画廊拼装**

这些问题不在 kit 里，但 08 很可能照着画廊抄。

- **主列元素之间没有间距**（`kit-workbench-*`）：
  - 立绘、「表情库」标签、表情网格、正文之间没有纵向间距。
  - 正文段落之间也没有段距。
  - 顶部那条 meta 标签条在 x=267，和阅读栏的起点 x=431 对不上。
  - 改法：用 `gap: var(--space-5)` 的纵向栈来排，段落之间加 `margin-block: var(--space-3)`。
- **左列没用统一章节目录**（`kit-workbench-*`）：每个场次都重复写一遍章名，例如「1-1 第 1 章 · 雨夜初遇」。三.5 规定只用 `ChapterNav` 这一个组件。
- **列标题有两套写法**：「需要你」是 18/700，而「分卷目录 / 出错图片 / 本场画面 / 怎么处理」是 12px 的 `SectionLabel`。原型的列标题统一是 18/700。
- **处理方式按钮太弱**（`kit-error-fit-*`）：用的是贴着文字宽度的 sm 按钮，没有图标，看起来像标签。原型是整列宽的 36px 按钮，带图标。
- **目录行太重**（`kit-data-*`）：
  - 章节行下面多了一行摘要，不符合 DESIGN「列表行只放必要信息」。
  - 卷行用的是 14/700 加复选框，原型是 13px 的灰色卷标题。
  - 复选框只该在 `selectable` 模式出现。现在画廊默认就是多选态，08 照抄到剧本左列会显得很杂。
- **会话面板压住了窗口控件**（`kit-chat-*`）：示例不在舞台上却开了 `overStage`，面板顶距 12，窗口的最小化 / 最大化 / 关闭按钮叠在面板页头上。非舞台的示例去掉 `overStage`。
- **画廊调试文字露了出来**：标准页标题下多出一行「‹ 书库 返回链接未触发」（`kit-standard-*`），比较页底部有一行「当前处置：…」（`kit-compare-1920-*`）。
- **控件页左列大片空白**（`kit-1440-*`）：y 320–580 之间是空的，原因是两列行高对齐。这只是画廊排版问题。

**我没有拿到的截图（需要补拍）**

本次没有启动画廊补拍。下面几项分别影响 M7、B1、`ChapterNav` 在剧本页的效果，需要补齐：

- `ChatPanel` 最大化态，1440 亮色和暗色各一张。按源码 `ChatPanel.module.css` 中 `[data-maximized]` 的写法，最大化后应该保持 sunken 同底色、内容限宽 820，但没有截图证实。
- `ChapterNav` 放在 280 宽的列里、非多选态的截图（对应剧本左列）。
- 套上侧栏外框之后，T2 各组在 1280 宽下的截图（M7 修完后重拍）。
- `CandidateCompare` 修完后，1440 下四张卡的一屏截图（验证硬规则 2）。