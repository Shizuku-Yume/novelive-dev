# 63: 33 视觉复核返工：会话原语、队列用词与布局、制作台与侧栏结构

**Effort:** v8-rebuild
**Blocked by:** 33
**Covers:** W3
**Files:** `packages/ui/src/features/{studio,queue,sessions}/**`、`packages/ui/src/kit/chat/**`、`packages/ui/src/kit/{navigation,lists}/**`（只限 SwitchList、SlidingIndicator 这类会话列表要用的原语）、`DESIGN.md`（同步）、对应 locales、`tests/e2e-v8/{studio,sessions}.spec.ts`（只在 DOM 结构变化时更新定位，不放宽断言）
**Read first:** `.workflow/evidence/v8-rebuild/33/independent-review.md`；`DESIGN.md`（104-105 状态用词）；`.workflow/research/ux-v8-brief.md`
**Base commit:** b554d5aef132f29d4e942e914dba8e80cc09b2dd

- [x] blocking：SessionListItem 选中态清楚可辨（SlidingIndicator 或 data-active 底色），副标题不再掉到头像下面
- [x] blocking：MessageList/Timeline/DecisionCard：引用和重试尾轮走 MessageList 的 `.tail`，不被拉成通栏；「补充意见」输入框和卡片同宽；「待确认」「已处理」区分着色；悬浮滚动条不再压进卡片；新会话显示开场语，不留整屏空白
- [x] blocking：附件预览改成面板内联预览，或用灯箱加 ZoomImage（媒体圆角），不再用带标题栏的 Dialog 包一张直角图片
- [x] blocking：队列用词按 `DESIGN.md`（排队中、待确认、已中断、出错）；正在运行的作品用主卡展示；等待中的作品提示可以拖动调序，去掉无关的「立即停止」
- [x] 侧栏制作组：`.heading` 不再无条件高亮；状态词改为「出错（红字）」和「已中断」
- [x] 制作台：章节缩略图改成 64×36 的 16:9 横格，章节行之间加 hairline 分隔；单作品的卷不显示多余的子按钮；「开始/继续制作」恢复为主按钮；ProducerDock 收成一体式单行条；ChapterChain 整步可点，1280 宽度下不出现孤项折行；预检改成单行报数加折叠明细；提案卡过滤内部同步标签，修掉单图上下的黑边
- [x] 报告里的 minor 项能顺手做的一起做，不做的逐条说明原因；player-chat 的舞台补拍留给 T3 播放器落地后

## Check

1. `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && pnpm exec stylelint "packages/ui/src/**/*.css"` → 退出 0
2. `NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/63/shots <headless> pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/studio.spec.ts tests/e2e-v8/sessions.spec.ts` → 全绿，三档亮暗截图写入
3. 换一个新的 `design-advisor`，用 63 的截图对照 `33/independent-review.md` 逐条复查，所有 blocking 和 major 都关闭（结论写到 `.workflow/evidence/v8-rebuild/63/recheck.md`）

## Progress

- 实现：本机 senior（Rework63），worktree `v8-63`。超出卡上 Files 的部分：kit 的 `data/`（VolumeList、ChapterNav、NeedGrid）、`media/`（Tile 的 thumb 变体、ZoomImage 抽出 ImageLightbox）、`feedback/`（Details 明细文字配色）。都是改这几处问题必须动的 kit 原语，已同步 `DESIGN.md`。rebase 到 62 之上时，`DESIGN.md` 的 Tile 说明有冲突，两边都保留。
- 复查：新开的 design-advisor 复查结论见 `recheck.md`。R1–R8、R10、R11 已关闭；R9 当时只关闭了一部分，返工引出一个 major（灯箱遮住了亮色标题栏），另有 1 个 minor（明细文字对比度不够）。这两项由 Rework63 补修。主会话打开 `sessions-preview-1440-light`、`-1920-dark` 两张截图，确认标题栏已让开，附件图按原尺寸显示。studio-crew、project-chat 由 shell.spec 补拍。
- E2E 改动：排队行去掉了「立即停止」，studio.spec 里原本点这个按钮的地方改为直接调用 `crew.stop`，停机和队列的断言不变；运行中作品的主卡仍保留停止入口。
- Check after: 本机无头 Xvfb 上运行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && stylelint`，退出 0（vitest 1789）；完整 v8 Playwright 31/31；截图在 `shots/`，共 126 张。
- player-chat 在真实 T3 舞台上补拍，留给播放器任务。
- Review: waived - 视觉复核由独立 design-advisor 复查 + 主会话截图核对代替; user, 2026-12-14
