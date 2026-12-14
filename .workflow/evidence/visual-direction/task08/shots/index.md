# 任务 08 视觉设定工作台截图索引

数据来源：`tests/fixtures/cassettes/visual-workbench/` + `m1b-art` 合并磁带 strict 回放，
真实 Electron（私有 Xvfb 2000×1200），走「导入 → 准备 → 视觉设定工作台」全程——
与 `tests/e2e/visual-workbench.spec.ts` 同一驱动序列（插图全选的主旅程 + 不选插图的纯文字兜底旅程）。
窗口内容尺寸用 `BrowserWindow.setContentSize` 精确设为 1440×900 / 1920×1080。
深色主题经 `config.update` 写盘 + `<html data-theme>` 直写双保险（Xvfb 无桌面门户，
`prefers-color-scheme` 解析为 light，默认 system 主题不会是深色——这不是应用 bug，
是无头 Linux 的通行事实）。

## 程序化布局核查（逐张执行，结果随图列出）

- **卡不被 Agent 面板遮挡**：面板打开时卡内容列（centerColumn）与面板 rect 的水平重叠 ≤ 0；
- **无横向溢出**：document 与工作台容器不产生横向滚动内容；
- **无原生滚动条**：滚动容器全部走 `<ScrollArea>` 覆盖层（`scrollbar-width: none` 或 nl-scroll 家族），
  textarea 的 auto-grow 上限内滚动是全局 `scrollbar-width: thin` 豁免面（base.css 刻意设计，非工作台回归）；
- **左栏行全部可见**：rail 每项完整落在滚动视口内。

## 画风卡（插图来源，自动选择）

### `style-dark-1440x900-agent-closed.png`

画风卡（插图来源，草稿）：来源与自动选择理由、画风描述、候选/样张区，无纯文字告警

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `style-dark-1440x900-agent-open.png`

画风卡（插图来源，草稿）· Agent 面板打开

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

### `style-dark-1920x1080-agent-closed.png`

画风卡已定稿 · 1920×1080

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `style-dark-1920x1080-agent-open.png`

画风卡已定稿 · 1920×1080 · Agent 面板打开

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

### `style-final-dark-1440x900-agent-closed.png`

画风卡已定稿（锁定态）：定稿按钮消失、状态徽章「已定稿」

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `style-light-1440x900-agent-closed.png`

画风卡已定稿 · 浅色 1440×900

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `style-light-1440x900-agent-open.png`

画风卡已定稿 · 浅色 1440×900 · Agent 面板打开

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

### `style-light-1920x1080-agent-closed.png`

画风卡已定稿 · 浅色 1920×1080

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `style-light-1920x1080-agent-open.png`

画风卡已定稿 · 浅色 1920×1080 · Agent 面板打开

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

## 画风卡（画风库来源 + 本作补充）

### `style-library-dark-1440x900-agent-closed.png`

画风卡（画风库来源，草稿）：只读描述 + 「在画风库中编辑」链接 + 本作补充 textarea（已填内容来自 bible.patch 同字段）

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `style-library-dark-1440x900-agent-open.png`

画风卡（画风库来源 + 本作补充）· Agent 面板打开

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

### `style-library-dark-1920x1080-agent-closed.png`

画风卡（画风库来源 + 本作补充）· 深色 1920×1080

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `style-library-final-dark-1440x900-agent-closed.png`

画风卡（画风库来源，已定稿）：只读描述 + 本作补充只读行（「本作补充:夜景霓虹…」）

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `style-library-light-1440x900-agent-closed.png`

画风卡（画风库来源 + 本作补充）· 浅色 1440×900

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `style-library-light-1440x900-agent-open.png`

画风卡（画风库来源 + 本作补充）· 浅色 1440×900 · Agent 面板打开

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

### `style-library-light-1920x1080-agent-closed.png`

画风卡（画风库来源 + 本作补充）· 浅色 1920×1080

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

## 画风卡（纯文字兜底告警）

### `style-textonly-dark-1440x900-agent-closed.png`

画风卡纯文字兜底：「没有参考图，画风会偏 AI 默认」告警 + 去画风库新建/画几张画风样张出口 + 仅文字来源说明 + 自动起批的样张候选

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `style-textonly-dark-1440x900-agent-open.png`

画风卡纯文字兜底 · Agent 面板打开

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

### `style-textonly-dark-1920x1080-agent-closed.png`

画风卡纯文字兜底 · 深色 1920×1080

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `style-textonly-dark-1920x1080-agent-open.png`

画风卡纯文字兜底 · 深色 1920×1080 · Agent 面板打开

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

### `style-textonly-light-1440x900-agent-closed.png`

画风卡纯文字兜底 · 浅色 1440×900

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `style-textonly-light-1440x900-agent-open.png`

画风卡纯文字兜底 · 浅色 1440×900 · Agent 面板打开

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

### `style-textonly-light-1920x1080-agent-closed.png`

画风卡纯文字兜底 · 浅色 1920×1080

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `style-textonly-light-1920x1080-agent-open.png`

画风卡纯文字兜底 · 浅色 1920×1080 · Agent 面板打开

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

## 角色卡：画风未定稿空态

### `char-empty-dark-1440x900-agent-closed.png`

角色卡（Ada）画风未定稿空态：人物标签下方造型区是「画风定稿后开始画造型候选」空态 + 去定稿画风按钮

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `char-empty-dark-1440x900-agent-open.png`

角色卡（Ada）画风未定稿空态 · Agent 面板打开：中区让位不被遮挡

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

## 角色卡：草稿全要素（参考图/外形/人物标签/造型候选/在这张基础上改）

### `char-full-dark-1440x900-agent-closed.png`

角色卡（Ada，草稿）造型区：候选首批（版本 1 三张 radio 选用）+ 在这张基础上改行（基底缩略图/修改意见/张数/重画）

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `char-full-dark-1440x900-agent-open.png`

角色卡（Ada，草稿）造型区（候选 + 在这张基础上改）· Agent 面板打开：中区让位不被面板遮挡

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

### `char-full-top-dark-1440x900-agent-closed.png`

角色卡（Ada，草稿）上半：全身/脸部参考、外形卡字段来源标记（来自插图图标）、人物标签（性别/年龄段）

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `char-redraw-dark-1440x900-agent-closed.png`

角色卡（Ada）重画后：造型候选版本 2（「在这张基础上改」批次）+ 修改意见行

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

## 版本历史抽屉

### `version-history-dark-1440x900-agent-closed.png`

版本历史抽屉：版本 1/2 候选与逐候选恢复按钮

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

## 角色卡：定稿锁定态（含开工后）

### `char-final-after-start-dark-1440x900-agent-closed.png`

角色卡（Bob）已定稿 · 第一章开工后：页头换成「第一章制作中 · 去制作页」

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `char-final-dark-1440x900-agent-closed.png`

角色卡（Ada）已定稿锁定态：输入只读、重画行隐藏、状态徽章「已定稿」

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `char-final-dark-1440x900-agent-open.png`

角色卡（Ada）已定稿锁定态 · Agent 面板打开

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

### `char-final-dark-1920x1080-agent-closed.png`

角色卡（Ada）已定稿锁定态 · 1920×1080

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `char-final-dark-1920x1080-agent-open.png`

角色卡（Ada）已定稿锁定态 · 1920×1080 · Agent 面板打开

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

### `char-final-light-1440x900-agent-closed.png`

角色卡（Ada）已定稿锁定态 · 浅色 1440×900

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `char-final-light-1440x900-agent-open.png`

角色卡（Ada）已定稿锁定态 · 浅色 1440×900 · Agent 面板打开

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

### `char-final-light-1920x1080-agent-closed.png`

角色卡（Ada）已定稿锁定态 · 浅色 1920×1080

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `char-final-light-1920x1080-agent-open.png`

角色卡（Ada）已定稿锁定态 · 浅色 1920×1080 · Agent 面板打开

- 核查：卡内容列与面板无重叠（间距 52px）；无横向溢出；无原生滚动条；左栏行全部可见

## 对话框

### `dialog-reopen-dark-1440x900-agent-closed.png`

「改回草稿」重开警告弹窗：说明尚未开工的图会重新等待（0 过期分支）

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `dialog-reopen-light-1440x900-agent-closed.png`

「改回草稿」重开警告弹窗 · 浅色（实况文案:改回草稿后，已用它画好的 1 张图会标为过期。）

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `dialog-reopen-stale-dark-1440x900-agent-closed.png`

「改回草稿」重开警告弹窗 · 非零计数分支：已用这张卡画好的 2 张图会标为过期（计数与 asset 表实账/scope 判定一致——单人与双人同框各一，仅 Bob 的不计入）

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `dialog-start-confirm-dark-1440x900-agent-closed.png`

触发开工的那次定稿确认弹窗：「第一章开始制作」去留选择 + 页头「第一章制作中」

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

### `dialog-start-confirm-light-1440x900-agent-closed.png`

触发开工确认弹窗 · 浅色

- 核查：面板关闭；无横向溢出；无原生滚动条；左栏行全部可见

## 布局核查结论

全部 45 张截图四项核查全过：卡与打开的 Agent 面板无重叠、无横向溢出、
滚动容器无原生滚动条、左栏三张卡行在任何尺寸下全部可见。

## 界面实况备注（截图可见，非布局断言）

- 候选缩略图是纯色块：磁带是合成图像响应（author.ts 的合成渲染），真实出图管线的
  位置/裁切/选择交互与真实图片一致，颜色不代表真实模型画质。
- 左栏角色名的时间线：快照卡行先于造型候选组注册，`visualCardName` 在还没有候选组
  可读时按序数兜底「角色 1 / 角色 2」（设计如此——绝不显示内部 id），首批候选画完后
  组携带实体卡角色名，行名翻成 Ada/Bob。早段截图（char-empty、style 草稿）是序数态，
  char-full 起为真名态，两个态都是产品的真实呈现。
- 纯文字兜底旅程的角色保持在「角色 1 / 角色 2」：不选插图时实体卡走纯文字合成，
  responder 未给角色起名（磁带夹具侧的事实）。
- 「第一章开始制作」确认弹出时背景里页头已翻「第一章制作中」——确认是去留提示不是闸门，
  与设计一致（制作在后台已开工）。
- 画风库来源截图（style-library-*）的到达路径：磁带旅程不经过画风库绑定（cassette README
  明记不覆盖），截图脚本在工程落盘后把 work 级 style.json 的条目来源改写成库绑定形状
  （kind/styleId/version 与真实绑定逐字段同构）并写入 supplement，重启应用让会话重读——
  到达方式与真实绑定不同，到达的状态与真实绑定逐字节同形状。重开画风卡回草稿走真实
  命令通道（含非零过期计数的警告确认），supplement textarea 的值与 bible.patch 落盘同字段。
- dialog-reopen-stale 的非零计数：开工后制作管线真实画出成图（asset 表 drawn 行），
  脚本等到 Ada 范围第一张成图落账再开警告——计数与 reopenStaleCount 同一判定面，
  不是摆拍的数字。
- version-history 抽屉按设计是右侧覆盖式 drawer（scrim + 面板滑入），遮住中区是这类
  组件的本意，不归入「卡不被 Agent 面板遮挡」核查（该项只测 Agent 面板开/关两种稳态）。
- char-final 深色 1440 两张顶部可见定稿/重开提示条的退场瞬时态（连续操作的 toast
  尚未消完）——操作反馈的正常暂态，不是布局问题。
- dialog-start-confirm-light 的存在原因：firstChapterReady 是活闸门，重开 Bob 翻回
  false、重新定稿再翻 true——去留确认按设计在每次 false→true 翻转时弹出（不是幂等
  一次性）。这张浅色弹窗因此不是摆拍，是真实二次翻转的产物。
- 定稿锁定态里全身参考槽为空（「还没有参考图」）：磁带旅程的参考图操作按录制顺序
  删除了全身参考（e2e 同序列）——锁定态的空槽渲染（安静 ——/空槽边框）本就是修复轮
  要覆盖的状态；带参考图的全身/脸部槽位见 char-full-top（操作前截取）。

## 返工第 1 轮重拍（rw08-*，2026-12-07）

范围：只重拍返工改动波及的界面（打回反馈 D-02/03/04/05/07/09/11、V-02/V-04、W2-04/W2-06）。
采集脚本 `/tmp/vd-08/rework-impl/capture-rework.mts`（任务 10 `capture-workbench.mts` 的裁剪版：
同一驱动序列、同一合并磁带 strict 回放、同一程序化核查——序列不可裁剪是磁带逐字节回放
的刚性约束，裁剪的只是截图调用）。逐张核查结果：**84/84 全部零横向溢出、零原生滚动条、
零文本裁剪、零 i18n 缺键、零意外重叠；Agent 面板打开时卡内容列与面板间距恒 52px；
console 全程零错误零警告**（明细 `rework-findings.json`）。

返工重拍对旧图的替换关系：同状态同机位——`rw08-style-draft-*` ↔ `style-*`（草稿）、
`rw08-style-final-*` ↔ `style-final-*` 与 `style-light/dark-*` 定稿组、
`rw08-char-draft-*` ↔ `char-full*`、`rw08-char-refempty-*` ↔ 定稿锁定态的空槽、
`rw08-char-redraw-form-*` ↔ `char-redraw-*`、`rw08-char-versions-*` ↔ `version-history-*`、
`rw08-char-candidates-v2-*` ↔ 重画后候选区、`rw08-char-final-*` ↔ `char-final-*` 矩阵。
`rw08-header-agentopen-*` 是本轮新增的页头让位实证（D-04），旧证据无对应物。
未重拍的旧图（纯文字兜底、对话框、开工后页头、画风库来源）涉及的界面本轮未变。

### 返工修复的可视证据点

- **D-03 候选选择可供性**（`rw08-char-draft-*` / `rw08-char-candidates-v2-*` / `rw08-char-redraw-form-*` /
  `rw08-char-final-*`）：未选中候选右上角恒显空圈、与选中态对勾徽章同位；候选网格下方恒显
  提示行——未选用时「点一张选用 · 不选时定稿将采用方案 1」，选用后「已选用方案 N · 点其他方案
  可以改选」。不再依赖悬停浮起。键盘/读屏语义仍是 radio 组不变。
- **D-04 页头让位**（`rw08-header-agentopen-dark/light-1440x900.png` + 各 `-agentopen` 矩阵）：
  Agent 面板打开时页头操作组完整可见。程序化测量（两主题同值）：`visual-count` 与面板间距
  286px、`finalize-all` 156px、「更多」52px——三者水平重叠量全部 ≤0。矩阵图中面板间距恒 52px。
- **D-05 画风参考图加大不裁切**（`rw08-style-draft-*` / `rw08-style-final-*`）：参考图 160px 高、
  `object-fit: contain` 完整不裁（@container 宽卡 200px）；缩略图可点、 Expand IconButton 进
  预览 Modal（与样张组同一组件）。
- **D-07 版本历史时间戳**（`rw08-char-versions-*`）：`toLocaleString` 传界面语言
  （zh-CN 下 24 小时制中文格式），不再随系统 locale。
- **D-09 来源图标 tooltip**（`rw08-char-draft-*-full` 上半）：外形卡字段的「来自插图/来自原文」
  图标包 Tooltip，悬停出文字（图标本身的 aria-label 之外的可视层）。
- **V-02/V-04 caption 识别前置**（`rw08-char-draft-*-full`）：参考图 caption 形如
  「illustration-1 · 全身参考」（磁带世界的插图 id 形状），识别信息在省略号之前；caption
  左对齐、宽度收在图宽内。
- **D-11 空槽虚线**（`rw08-char-refempty-*`）：上传空槽虚线提一档（1.5px `color-outline`），
  深色下可辨；「用这张」主色中重 vs「在这张基础上改」ghost 的层次差见
  `rw08-char-candidates-v2-*` 每张候选的操作行。
- **W2-06 真名**（全部 `rw08-char-*`）：左栏从候选批次落库前起即显示 Ada/Bob——
  设定集角色名直接投影在卡数据上，序数兜底「角色 N」不再出现于时间线任何一点。
- **W2-04 空组重试入口**：无静态截图——磁带世界没有任何整组失败的造型组
  （候选总是画出）。该入口的覆盖在 `tests/unit/ui-costume-empty-retry.test.ts`
  （5 例：空态渲染、失败计数透出、点击发首批语义输入、定稿态隐藏、绘制中切换文案）
  与 `tests/unit/visual-workbench-state.test.ts` 的 prepareRedraw 空组放行用例。

### 浅色输入底色（D-02）的说明

`rw08-char-redraw-form-light-*` 与 `rw08-char-final-light-*` 里修改意见输入框在白色卡片上
可见：`--hairline-strong` 边框 + `--surface-sunken` 纸感下沉底（旧 `--white-60` 玻璃层在
`--surface-raised` 纯白上全隐形）。暗色主题的白玻璃层不动——暗色截图里输入框观感与旧证据一致。
