# Task 66 独立视觉复检报告（对应 Task 37 审阅 R1–R7）

复检范围：`.workflow/evidence/v8-rebuild/66/shots/` 全部 84 张真实 Electron 截图（14 屏 × `1280` / `1440` / `1920` × `light` / `dark`），并对照 `.workflow/evidence/v8-rebuild/37/independent-review.md`、`DESIGN.md` 与 `v8-66` 工作树代码逐项核验。

---

## 1. R1–R7 逐项复检结论

| 编号 | 原严重度 | 复检状态 | 核验截图与观察摘要 |
| --- | --- | --- | --- |
| **R1** | Blocking | **已关闭** | `script-images-{1280,1440,1920}-{light,dark}.png`、`script-rewrite-{1280,1440,1920}-{light,dark}.png`、`script-conflict-{1280,1440,1920}-{light,dark}.png`、`script-{1280,1440,1920}-{light,dark}.png`。<br>4 处居中 `<Dialog>` 已全部移除（`features/script/` 下无残留 `Dialog`/`Modal`）：① `待选结果` 改为 T2 二级页并复用 `CandidateCompare`（固定人像/16:9 比例框、1px `--hairline` 内描边、选中外圈与右上勾标），页头仅保留单一主按钮「采用所选」，「放弃这组画面」左对齐置于各卡下方；② `Rows.tsx:373-380,414-519` 底部「+ 插入行」直接末尾插入并聚焦，行内 `+`/说话人/`@`/批量菜单改为锚点 `<Popover>`；③ `改写对照` 改为 T2 内联右列 `<Drawer mode="inline">`（1280 自动收起左列目录，页头「应用修改」降为次按钮，差异 2 拆分为 `背景 · 画面 1` 与 `爱丽丝 · 中央 · 表情 1` 两行）；④ `正式稿已变化` 改为 T2 逐行对照二级页，操作置于页头。 |
| **R2** | Blocking | **已关闭** | `script-source-{1280,1440,1920}-{light,dark}.png`、`script-{1280,1440,1920}-{light,dark}.png`。<br>① `1280` 开启「原文对照」时左列 `ChapterNav` 自动收起（`Script.tsx:901`），中列台词「夜色沉沉，细雨敲打着旧校舍的玻璃窗。」在 1280/1440/1920 双主题下均单行完整呈现，无 7–8 字断行或孤字；行首槽收紧至 `--space-7`（`Script.module.css:181-185`）。② `<1600px` 删除原生 `<details>` 折叠条，主列顶部直接回流 64px 高画面条（`Tile variant="strip"`）+ 32px 圆形头像 + 「改编自第 1 至 2 段 ↗」，并移除冗余「查看原文」按钮。 |
| **R3** | Blocking | **已关闭** | `script-inspector-{1280,1440,1920}-{light,dark}.png`。<br>① 正文输入框保持纯可读文本「“你终于来了。”她轻声说。」，无原始 `{speed 1}{ruby に}{em}` 语法泄露；已应用标记以可读标签行（`× 强调`、`× 注音 · に`、`× 变速 · 1×`、`× 停顿 1 秒`）展示并支持单点移除。② `.inspector` 改为独立抬起卡（`--surface-raised` + 1px `--hairline` + `--shadow-glass` + `--radius-card`）；分段控件补齐「台词 / 内心独白 / 旁白」三项；「显示名」「读音」「倍速/秒数」均配 `<label>` 且统一 `--control-h-sm` 高度，数字框收窄至 `--space-8`；已应用演出与素材卡清晰区分并按类从 1 编号（`背景 · 画面 1`、`爱丽丝 · 中央 · 表情 1`、`爱丽丝 · 左侧 · 表情 2` / `爱丽丝 · 表情 1`、`爱丽丝 · 表情 2`）。 |
| **R4** | Major | **已关闭** | `bible-source-search-{1280,1440,1920}-{light,dark}.png`、`bible-source-highlight-{1280,1440,1920}-{light,dark}.png`、`bible-source-{1280,1440,1920}-{light,dark}.png`。<br>① 搜索跳转至「第6卷 卷册 6 · 第5章 潮汐5」后，左列 `ChapterNav` 在全分辨率双主题下均自动滚入并加粗高亮 `05 第5章 潮汐5`。② 单章高亮/搜索页标题下方冗余自指 `↗` 引用已移除（`Reader.tsx:498` 仅跨多章命中时渲染）。③ R4 附带 Minor 同步落地：多卷目录支持卷头折叠（`⌄`）与章数统计（`2 章`/`6 章`）；正文 `<mark>` 补齐内边距与圆角（`Source.module.css:64-69`）；插图改用 `<ZoomImage cap="default" zoomable />`（`Reader.tsx:73-80`）；「出处索引」补齐章节标题（`Reader.tsx:483`）。 |
| **R5** | Major | **已关闭** | `script-apply-{1280,1440,1920}-{light,dark}.png`、`script-inflight-{1280,1440,1920}-{light,dark}.png`。<br>① 逐行对照改为按句配对卡片（`原稿`/`修改` 间以 1px hairline 分隔，`新增` 独立成卡），场次标题补回 `第 1 场 · 雨夜走廊` 及右侧 `重写演出`/`沿用演出` 状态词；右列 `ImpactList` 启用 `tone="raised"`（`Apply.tsx:408`），在亮/暗双主题下与 `--surface-sunken` 右列层次分明。② `进行中的下游任务` 展示 `RoleAvatar` + `画师 · 绘制画面` + `第一章 旧校舍走廊`（不再裸写 `第 1 项`），下方以全宽纵排单选卡呈现「按新稿重来 / 旧批次跑完」及完整后果文案，1280–1920 全屏无挤压。 |
| **R6** | Major | **已关闭** | `bible-source-citation-{1280,1440,1920}-{light,dark}.png`、`script-discuss-{1280,1440,1920}-{light,dark}.png`。<br>① 用户消息附带的原文引用（`第一章 旧校舍走廊 · 第 2 段 ↗ / 窗外的雨`）通过 `.mineSlot` 贴右对齐在用户气泡正下方，不再错位至左侧。② 成员回复底部常驻无底色「引用」按钮改为 `:hover` / `:focus-within` 浮现并配 `Quote` 图标（`MessageList.module.css:137-148`、`Timeline.tsx:372-389`）；「流程派发」自动指令归入居中 `system` 行而非用户气泡；面板标题统一为规范称谓「编剧」（仅保留 `presentation.ts:15` 旧数据前缀清洗正则）。 |
| **R7** | Major / Minor | **部分关闭**（Major 项与 66 范围内主要 Minor 已关闭） | `script-preview-{1280,1440,1920}-{light,dark}.png`、`script-{1280,1440,1920}-{light,dark}.png`、`bible-source-{1280,1440,1920}-{light,dark}.png`、`script-inspector-{1280,1440,1920}-{light,dark}.png`。<br>- **Major 已关闭**：`script-preview` 内嵌 16:9 预览已将台词缩放至 `--text-16`、`width: 100%` 并与左侧角色名对齐，补齐角色名底部 1px 下划线，删除 `font-style: italic`（`Script.module.css:398-423`）。<br>- **范围内 Minor 已关闭**：一级入口「原文」「剧本」省略 `<` 返回钮，引用跳转覆盖态（`bible-source-highlight`/`search`）保留 `<`；未开始章状态词改为「等待」，`+ 新增场次` 左对齐；1920 右列改用 `<Tile variant="scene">` + 32px 圆形头像 + 左对齐出处链接。<br>- **两项非阻断 Minor 说明**：① 侧栏 `DocumentNav` 沉底属于外壳文件所有权，明确不在 Task 66 范围内；② `Toast.tsx:89` 已在 2400ms 自动消失（1920 截图已消退），但在刚应用后立即展开细节的 1280 截图（`script-inspector-1280-{light,dark}.png`）中，底部居中 Toast 瞬时仍轻压展开卡片底部「背景 · 画面 1」标签文字。 |

---

## 2. 本轮新引入的问题

- **Blocking**：无
- **Major**：无
- **Minor**：
  1. **暗色下在途处置选中卡明度微倒置**（`packages/ui/src/features/script/Script.module.css:515-518`，见 `script-inflight-{1280,1440,1920}-dark.png`）：`.choiceCard[data-selected="true"]` 使用 `background: var(--surface-canvas)`，亮色下为提亮，暗色下 `#0f0f12` 略暗于未选卡的 `--surface-sunken`（`#131316`），与 `DESIGN.md:10` 暗色逐级提亮阶梯略有反差（当前靠边框与实心单选点仍清晰可辨）。最小改法：改为 `background: var(--color-surface-container-high)`（或 `--surface-overlay`），同步调整 `.radioBox[data-active="true"]` 内环底色。
  2. **单选卡语义角色仍沿用 `tablist`/`tab`**（`packages/ui/src/features/script/Apply.tsx:431-447`）：视觉上已改为纵排单选圆点卡，但为兼容 `tests/e2e-v8/script.spec.ts:159` 保留了 `role="tablist"` / `role="tab"`。最小改法：改为 `role="radiogroup"` / `role="radio"` + `aria-checked`，同步更新测试选择器。

---

## 3. 最终门禁结论

**PASS**

依据：原审阅全部 3 项 Blocking（R1、R2、R3）与全部 4 组 Major（R4、R5、R6 及 R7 中的 `script-preview` Major）均已对照 84 张真实 Electron 截图（1280/1440/1920 × light/dark）确认关闭，且本轮未引入新的 Blocking 或 Major 问题；仅余 2 项轻微 Minor 抛光与 1 项范围外 Minor，不影响合入放行。
