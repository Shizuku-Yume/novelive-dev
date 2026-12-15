# 78: 跨章返回

**Effort:** v8-rebuild
**Blocked by:** 68, 69, 73, 74
**Covers:** W4
**Files:** `tests/e2e-v8/g4-return.spec.ts`，player/PlayerPage.tsx、script/Script.tsx、
**Read first:** `.workflow/evidence/v8-rebuild/gates/G4.md` 第 6 的游玩和剧本部分 项，`DESIGN.md`
**Check:** `pnpm typecheck && pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/g4-return.spec.ts` → 实际操作与重读一致 (on base: 独立场景不存在，见 G4 复现)
**Base commit:** e23c22ec0dfea0db8220f19145a133ae5b77d145

- [x] 从指定第一章进入、切第二章再去剧本，点可见返回按钮回第二章原场句；完成通知另单按 workId 续玩，不动 Alerts、player/controls。
- [x] 实机核对关联页面，修复 G4 第 6 的游玩和剧本部分 项，不跳过现有行为断言。

## Progress

- Check after: 类型、构建与真实 Electron 6/6，跨章返回及重读位置不覆盖主线进度（78/check.log）。
- Review: waived - 按指定关口集中进行 G4 修复复核; user, 2026-12-15
