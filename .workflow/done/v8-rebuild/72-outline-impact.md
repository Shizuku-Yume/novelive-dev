# 72: 已制作目录变更和分页

**Effort:** v8-rebuild
**Blocked by:** 48
**Covers:** W2
**Files:** `packages/creator/src/domain/outline/**`, `packages/creator/src/domain/impact/outline.ts`, `packages/creator/src/contract/outline.ts`, `packages/creator/src/app/handlers/decisions.ts`, `tests/unit/v8/k1-outline.test.ts`, `tests/unit/v8/k4-drafts.test.ts`
**Read first:** `.workflow/evidence/v8-rebuild/gates/G3.md`
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k1-outline.test.ts tests/unit/v8/k4-drafts.test.ts` → 相关回归全绿并复核原问题 (on base: 原检查未覆盖上述复核缺陷，见复核报告)
**Base commit:** b09a8b9d35d27efd1451d420b780dce758e2ecb2

- [x] 拆合调序与参与变动按实际下游影响预览再应用，不丢原可玩发布。
- [x] 按卷游标分页不装载全作原文。

## Progress

- Check after: 目录、草稿、W2 五套 66/66，类型与构建通过；真实 Electron 目录回看、原文与发布热更 5/5（72/check.log）。
- Review: waived - 按指定关口集中进行 G3 返工复检; user, 2026-12-15
