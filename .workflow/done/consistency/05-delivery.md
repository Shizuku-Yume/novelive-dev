# 05: 统一逐场交付与恢复

**Effort:** consistency
**Blocked by:** 01, 02, 03
**Covers:** W5
**Files:** packages/creator/src/crew/tools/art/direct.ts
**Read first:** .workflow/specs/consistency.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-workflow.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** 84d2a3308d5fe3937e4fa89c118d52ab19e82a66

- [x] 部分成功、重开、补交和插话后，恢复与现场剩余场次、警告和待复查相同。
- [x] 核对真实入口与失效边界，保留可复现的对照。

## Progress

- Check before: `1221a2205`，七份专项 87 项通过；`.workflow/evidence/consistency/log/premerge.log`。
- Check after: 正常提交、失效后续交、仅失败的中断快照、部分成功、复查和插话恢复均核对。其余六份专项通过；更新制片工具的离线录制后，`pnpm test tests/unit/v8/w2-loop.test.ts` 严格模式 36 项、运行时恢复专项 6 项通过；类型与边界通过。见 `.workflow/evidence/integrity/log/delivery-{strict,partial}.log`。
- Review: pass (base 84d2a3308, reviewer oracle)

