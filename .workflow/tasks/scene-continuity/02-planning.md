# 02: 把明确的瞬时状态交给下一张图

**Effort:** scene-continuity
**Blocked by:** 01
**Covers:** W2
**Files:** packages/creator/src/crew/
**Read first:** .workflow/specs/scene-continuity.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/stage-performance.test.ts` → 专项通过 (on base: passes)
**Base commit:** dc3546b85b525a824e7abd60f18a0e8d8a9e3993
**Status:** active

- [ ] 在计划、绘制和监修中核对同一动作前后的持物、衣着、情绪。允许有意变化，不为传递状态新增出图或记录无关历史；不靠替作者改台词实现。
- [ ] 固定底图和相邻状态，离线重放三类委托和监修，看图之前就能发现遗漏。

## Progress

- Check before: 7a3750812，`.workflow/evidence/next/continuity-base.log`。
