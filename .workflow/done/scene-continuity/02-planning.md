# 02: 把明确的瞬时状态交给下一张图

**Effort:** scene-continuity
**Blocked by:** 01
**Covers:** W2
**Files:** packages/creator/src/crew/
**Read first:** .workflow/specs/scene-continuity.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/stage-performance.test.ts` → 专项通过 (on base: passes)
**Base commit:** dc3546b85b525a824e7abd60f18a0e8d8a9e3993

- [x] 在计划、绘制和监修中核对同一动作前后的持物、衣着、情绪。允许有意变化，不为传递状态新增出图或记录无关历史；不靠替作者改台词实现。
- [x] 固定底图和相邻状态，离线重放三类委托和监修，看图之前就能发现遗漏。

## Progress

- Check before: 7a3750812，`.workflow/evidence/next/continuity-base.log`。
- Check after: `pnpm test tests/unit/v8/stage-performance.test.ts` 通过。实包离线重放确认，叼烟、握手后留笑与三处衣着均进入绘图请求和监修；未额外触发任何出图。c0e1 同图重排为右手夹烟，队列仍为一张，旧状态从两处输入移除。600f 对照无新增要求。171 项通过，验收限于真实委托，不推断新画面质量。
- Review: pass (base dc3546b85b525a824e7abd60f18a0e8d8a9e3993, reviewer oracle)
