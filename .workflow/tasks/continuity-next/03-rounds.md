# 03: 减少同输入导演补交

**Effort:** continuity-next
**Blocked by:** None
**Task type:** spike
**Covers:** W3
**Files:** packages/creator/src/crew/workflow/steps/direct.ts
**Read first:** .workflow/specs/continuity-next.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k6-publication.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** a7cdd6bfb99bf6317f4b58d3fde9e099d9859183
**Status:** active

- [ ] 复核七组输入与耗时，区分查阅、失败、补交、正常分场；同输入同模型含失败复测，对照 754 秒、602155 输入。不能拿不完整交付、减场或换模型换速度。
- [ ] 保留真实入口收据，区分实测与未验证的部分。

## Progress

- Check before: `070ab969f`，七份专项 110 项通过；`.workflow/evidence/continuity-next/log/baseline.log`。
