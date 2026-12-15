# 62: 30 视觉复核返工：系列选择弹窗、系列总览、书库卡、新建页尺寸、安装页、Checkbox 与 Stepper

**Effort:** v8-rebuild
**Blocked by:** 30
**Covers:** W3
**Files:** `packages/ui/src/features/{welcome,library,create,series,install}/**`、`packages/ui/src/kit/controls/{Checkbox,Stepper}*`、`packages/ui/src/styles/tokens.css`（只加弹窗语义宽度档）、`DESIGN.md`（同步）、对应 locales、`tests/e2e-v8/{library,create,install}.spec.ts`（只在 DOM 结构变化时更新定位，不放宽断言）
**Read first:** `.workflow/evidence/v8-rebuild/30/independent-review.md`；`DESIGN.md`；`.workflow/research/ux-v8-brief.md`
**Base commit:** b554d5aef132f29d4e942e914dba8e80cc09b2dd

- [x] blocking：「加入已有系列」选择弹窗按弹窗重新设计，加语义宽度档（如 `--modal-picker-w`），左侧列表单独滚动，右侧用紧凑预览，在 1280 宽度下不裁切、不出现一字一行
- [x] 系列总览：所有作品放进同一个 auto-fill 网格，每张卡配 ProgressMeter、全系列部序和状态词；共用角色放进一张全宽卡，加头像
- [x] 书库卡与详情：加 ProgressMeter 和当前动作行，状态词用 StatusWord 分级；展开后的章节用 ListRow 分隔，并放进限高的 ScrollArea
- [x] 新建页：编码候选不复用大卡片，1440×900 一屏放得下；1280×800 不过早折成单列，「开始制作」在首屏内
- [x] 安装页：折叠区加 Chevron；工程模式下不显示禁用的勾选框，改成状态词
- [x] kit：Checkbox 改成方角；Stepper 改成圆形编号加纯文字，去掉灰底外框；同步 `DESIGN.md`
- [x] 报告里的 minor 项能顺手做的一起做，不做的逐条说明原因

## Check

1. `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && pnpm exec stylelint "packages/ui/src/**/*.css"` → 退出 0
2. `NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/62/shots <headless> pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/library.spec.ts tests/e2e-v8/create.spec.ts tests/e2e-v8/install.spec.ts` → 全绿，三档亮暗截图写入
3. 新的 `design-advisor` 用 62 的截图对照 `30/independent-review.md` 逐条复查，所有 blocking 和 major 都关闭（结论写到 `.workflow/evidence/v8-rebuild/62/recheck.md`）

## Progress

- 实现：本机 senior（Rework62），在 worktree `v8-62` 完成。经主会话批准，额外改了 kit 的 `Modal`（只新增 `size="picker"`）和 `Tile.module.css`（只限 `style` 变体）。
- 复查：新开的 design-advisor 结论见 `recheck.md`：原 blocking 已全部关闭，major 关闭 8 项、部分关闭 1 项，另外返工引出 1 个 major 回归（已选系列名被压成单字竖排）。这两项由 Rework62 补修：卷序改用 `CompactSelect`，章节播放按钮改为 `IconButton`。主会话打开 `import-series-1920-light` 和 `library-details-1440-dark` 截图核对，确认都已关闭。
- 没有改的 minor：welcome-purpose 保留确认按钮（防止误触，复核也同意）。
- Check after: 本机无头 Xvfb 上运行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && stylelint`，退出 0（vitest 1789）；完整 v8 Playwright 31/31；截图在 `shots/`。
- Review: waived - 视觉复核由独立 design-advisor 复查 + 主会话截图核对代替; user, 2026-12-14
