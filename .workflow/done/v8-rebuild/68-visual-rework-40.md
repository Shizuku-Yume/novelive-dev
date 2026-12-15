# 68: 设定集首屏层级、播放器对比度与存档布局

**Effort:** v8-rebuild
**Blocked by:** 40, 65
**Covers:** W3
**Files:** `packages/ui/src/features/{bible,player}/**`, `packages/player/src/**`, `packages/ui/src/kit/{media,layout}/**`, `tests/e2e-v8/{bible,player}.spec.ts`
**Read first:** `.workflow/evidence/v8-rebuild/40/independent-review.md`, `DESIGN.md`
**Check:** `NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/68/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/bible.spec.ts tests/e2e-v8/player.spec.ts` → 真实 Electron 行为全绿，三档双主题独立复检 R1–R7 (on base: 行为通过，40 截图复核 R1–R6 未过)
**Base commit:** 2205639faf81313a77a0e3da4c42619c7b8a21fe

- [x] R1、R2、R6：会话不挤舞台、图层操作与快捷栏可读可用；无背景、纸笺与悬停对比度合格；分页不盖存档。
- [x] R3–R5：窄屏主视觉优先，辅助信息置后；图片比例、头像、导航、画风来源和参考图布局正确。
- [x] R7：核对次要问题，三档亮暗独立复检无阻断或主要回归。

## Progress

- Check after: a0c1443f — 类型、样式和构建通过，真实 Electron 播放器、热更、设定集与素材联合 11/11；画风来源与插图补齐后设定集 2/2。原图透明区域之外等比显示。地点缺首次出现记录时无章节可显示。
- Review: waived - 按指定关口集中审查，独立设计复查播放器和设定集均无阻断或主要问题，次要项见 68/player-review.md 和 68/bible-review.md; user, 2026-12-15
