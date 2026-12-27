# 05: 统一逐场交付与恢复

**Effort:** consistency
**Blocked by:** 01, 02, 03
**Covers:** W5
**Files:** packages/creator/src/crew/tools/art/direct.ts
**Read first:** .workflow/specs/consistency.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-workflow.test.ts` → 定向测试通过 (on base: passes)

- [ ] 部分成功、重开、补交和插话后，恢复与现场剩余场次、警告和待复查相同。
- [ ] 核对真实入口与失效边界，保留可复现的对照。

## Progress

