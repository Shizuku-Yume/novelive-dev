# 54: 控件库视觉返工（06 独立复核）

**Effort:** v8-rebuild
**Blocked by:** 06
**Covers:** W3
**Delivers:** 修完 06 独立视觉复核的 2 条 blocking、7 条 major 和同文件的 minor，并补拍复核缺的截图，之后放行 08
**Files:** `packages/ui/src/kit/**`、`packages/ui/src/dev/**`、`tests/e2e-v8/kit.spec.ts`、`DESIGN.md`（控件与版面规格节）
**Read first:** `.workflow/evidence/v8-rebuild/06/independent-review.md`（每条的位置、依据和修正方向都在里面）；`.workflow/research/prototype-v8/` 下的 `kit.css`、`kit.js` 与 `screens/redraw-candidates.js`；`.workflow/research/ux-v8-brief.md`「二、硬规则」、三.5、三.9、三.10、三.12
**Base commit:** 401abae1a67dee2f19a3095c7acca34a64574596

验收项编号对应复核报告的条目。每条都要有断言或截图证据。截图需要的视觉判断由主会话在第 2 轮复核时做，第 2 轮只核对这些条目和更新过的截图。

- [x] B1 `CandidateCompare` 的图框跟随素材比例（立绘 3:4、场景 16:9、表情 1:1），高度上限 220，不再用 cover 裁切。失败态只剩一张图时也不铺满卡宽。1440×900 下四张卡一屏放下。断言：各比例下图框宽高比等于素材比例，图高 ≤ 220。
- [x] B2 画廊素材出错示例的「怎么处理」列（宽 260）在三档宽度都显示；1440 收起的演示改放到 T1 双列的 420 右列上，`kit.spec.ts` 里的对应断言随之迁移。
- [x] M1 用户气泡里引用行的文字颜色取 on-primary 的 75%，亮色和暗色的对比度都 ≥ 4.5:1，有断言。
- [x] M2 `ZoomImage` 的 remaining 档改为按自身内容排布：图紧贴上方横幅，说明紧跟图下方，限高用 `--image-error-max-h`。1920 下图和横幅、图和说明之间都没有空带。
- [x] M3 在 `kit/feedback` 新增 `NoticeGroup` / `NoticeRow`，按三.12 实现：
  - 按作品分组；组头放 28 封面、作品名和待处理数。
  - 每条一行，行高 44，放 24 头像、事项和相对时间；行透明底，悬停时用 `--accent-wash`。
  - 组之间用 hairline 分隔；有「已处理」折叠区；页头有关闭按钮；底部居中「全部标为已读」。
  - 暗色下层级不反。
  - 画廊通知示例改用这两个原语，删除 `dev/KitCompositeViews.module.css` 里的 `.noticeItem` 等卡片样式。
- [x] M4 `Pane` 增加 `tone: 'raised' | 'sunken'`；重画候选这类卡网格主列用 sunken，卡片和底色在亮色、暗色下都能分开。
- [x] M5 `NeedGrid` 的卡片铺满整行，右沿和下方目录对齐，1440 和 1920 下右侧没有空轨道。
- [x] M6 `FlowRail`：步骤之间用 `flex:1` 的 hairline-strong 横线连接；已完成步骤用灰色 `circle-check`；当前步只加粗，去掉滑动底色。外观不能再和分段控件相同。
- [x] M7 画廊 T2 示例套上与 AppShell 相同的外框：248 侧栏占位，加 `padding: 0 var(--space-6) var(--space-3) var(--space-3)`。断言：1280 宽下 T2 各组没有溢出。
- [x] minor（kit）：
  - `SeriesChart` 图例色块改为 2–3px 圆角的方块。
  - 删掉 `KpiGrid` 顶部的彩色短横。
  - `ChapterNav` 里用于正文的 `--color-outline` 改为 `--color-on-surface-variant`，对比度 ≥ 4.5:1。
  - `CandidateCompare` 失败文字只出现一次。
  - 「已发布」统一用 `circle-check`。
- [x] minor（画廊）：
  - workbench 主列改为 `gap: var(--space-5)` 的纵向栈，段落之间留段距，meta 条和阅读栏对齐。
  - 左列改用 `ChapterNav`，不再每个场次重复写章名。
  - 列标题统一为 18/700。
  - 处理方式按钮改为整列宽、36 高、带图标。
  - `ChapterNav` 默认不进多选态，卷行用 13px 灰色卷标题，章节行不加摘要行。
  - 非舞台的会话示例去掉 `overStage`。
  - 删除画廊里露出的调试文字（「返回链接未触发」「当前处置」）。
  - 控件页左列不再留出大片空白。
- [x] 补拍截图，三档 × 亮暗：
  - `ChatPanel` 最大化态（同底色，内容限宽 820）。
  - `ChapterNav` 放在 280 宽列、非多选态。
  - 套上外框后 T2 各组的截图。
  - `CandidateCompare` 在 1440 下四张卡一屏。

## Check

`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/54/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/kit.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入，含上面补拍的各组。第 2 轮视觉复核由主会话在合入后做。 (on base: fails：B1、M1、M5、M7 的新断言尚不存在)

## Progress

- Check after: 运行本任务 Check（`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.../shots headless playwright test -c playwright.v8.config.ts tests/e2e-v8/kit.spec.ts`）与完整套件（`NL_REPLAY=strict pnpm check && pnpm build` + `tests/e2e/agent-crew-w4-journey.spec.ts` + `playwright.v8.config.ts`）：
  - `.workflow/evidence/v8-rebuild/54/check.log`：`exit=0`（边界检查、类型检查、lint、vitest、desktop 构建与 `tests/e2e-v8/kit.spec.ts` 16 项用例均零报错）
  - `.workflow/evidence/v8-rebuild/54/suite.log`：`exit=0`（`NL_REPLAY=strict pnpm check`、`pnpm build`、`tests/e2e/agent-crew-w4-journey.spec.ts` 1 项与 `playwright.v8.config.ts` 16 项用例均零报错）
  - `.workflow/evidence/v8-rebuild/54/shots/`：写入 12 组 × 三档（1280×800 / 1440×900 / 1920×1080）× 亮暗共 72 张 PNG，含 `kit-chat-max`、`kit-chapternav-280` 补拍
  - `.workflow/evidence/v8-rebuild/54/acceptance-map.md`：全部 34 项验收条均已对应，0 项「缺」
- Review: waived - 逐任务代码审查改为验收对账（acceptance-map.md）; user, 2026-12-14
- 剩余事项：第 2 轮独立视觉复核与所有者签收由主会话在合入后执行；`packages/ui/src/styles/tokens.css` 中的 `--flow-rail-sep-w`/`--flow-rail-sep-h` 不在本任务文件范围，待后续清理。
