# 71: 首章主要造型逐项决定

**Effort:** v8-rebuild
**Blocked by:** 48
**Covers:** W2
**Files:** `packages/creator/src/domain/gates/**`, `packages/creator/src/crew/workflow/steps/**`, `tests/unit/v8/w2-*.test.ts`, `tests/fixtures/v8-w2/**`
**Read first:** `.workflow/evidence/v8-rebuild/gates/G3.md`
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/w2-loop.test.ts tests/unit/v8/w2-real-contract.test.ts` → 相关回归全绿并复核原问题 (on base: 原检查未覆盖上述复核缺陷，见复核报告)
**Base commit:** b09a8b9d35d27efd1451d420b780dce758e2ecb2
**Status:** active

- [ ] 画风后逐项生产首章主要造型；手动逐项批准、自动不停但不跳过，重启不重画。
- [ ] 按 48 Check 2 重跑真实短篇，核对造型决定与可玩发布。
- [ ] G3 复检：未登记的必需造型也参与生图预检；优先恢复某章时检查实际仍会执行的其他章。`NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/g3-73.test.ts`。
