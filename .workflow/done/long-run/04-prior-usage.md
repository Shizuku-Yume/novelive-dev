# 04: 让重复术语有前文可查

**Effort:** long-run
**Blocked by:** 02
**Covers:** W4
**Files:** packages/creator/src/crew/workflow/steps/, tests/unit/v8/
**Read first:** .workflow/specs/long-run.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/context-craft.test.ts` → 专项通过 (on base: passes)
**Base commit:** 8e422404fee16efb8157188e1f33bbd465a356a4

- [x] 只带与本章有关的前文、称呼和写法，写作和审校都不因重复检索而扩张历史。
- [x] 前文摘录不能反复出现；在原始副本验证译名、改口、语气与后章隔离，不重跑整书。

## Progress

- Check before: 8e422404f，`.workflow/evidence/next/user12-base.log`。
- Check after: `pnpm test tests/unit/v8/context-craft.test.ts` 通过。离线核对全部 92 场和 40 种前情布局，编写和审稿各只附一次摘句，不自动替换。第八章碰洒酒直接取到第七章举杯处，去掉同场点心仍命中，换成水不再命中。原工程不改稿；十章新增 9 段共 2,496 字，落笔正文 +1.95%，审稿材料 +1.36%。证明拿到了证据，不证明新译稿已统一。
- Review: pass (base 8e422404fee16efb8157188e1f33bbd465a356a4, reviewer oracle)
