# 76: 会话锚点与引用

**Effort:** v8-rebuild
**Blocked by:** 68, 69, 73, 74
**Covers:** W4
**Files:** `tests/e2e-v8/g4-citations.spec.ts`，sessions/{Draft,Sessions,host} 及直接引用组件、bible、player/controls、四语 bible/player，
**Read first:** `.workflow/evidence/v8-rebuild/gates/G4.md` 第 2、3 项，`DESIGN.md`
**Check:** `pnpm typecheck && pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/g4-citations.spec.ts` → 实际操作与重读一致 (on base: 独立场景不存在，见 G4 复现)
**Base commit:** e23c22ec0dfea0db8220f19145a133ae5b77d145

- [x] 按起草时具体对象路由专业成员，同对象追加引用即时落盘，保留原稿，设定文字和游戏台词选区入口
- [x] 实机核对关联页面，修复 G4 第 2、3 项，不跳过现有行为断言。

## Progress

- Check after: 会话遮挡修复后类型、构建及 Electron 6/6，同稿二次引用与重开附件缩略图及字节通过（76/fixed.log）。
- Review: waived - 按指定关口集中进行 G4 修复复核; user, 2026-12-15
