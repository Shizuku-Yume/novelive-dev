# 03: 局部工具错误与委派失败不拖垮整轮

**Effort:** agent-unblock
**Task type:** bugfix
**Blocked by:** None
**Files:** packages/creator/src/agent-runtime/children.ts, packages/creator/src/agent-runtime/stall-guard.ts, packages/creator/src/crew/tools/delegate.ts
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/{agent-crew-runtime,v8/f15-delegate}.test.ts` → 原有和新增故障回归通过 (on base: passes, 75 项，未覆盖本次缺口)

- [ ] 隔离可定位的子项失败，保留可用结论与真实失败原因；取消与权限检查保持有效。
- [ ] 文字或工具已在修正时不误判卡死，真正无进展仍可退出，已完成操作不重放。

## Progress

- Check before: 委派准备错误经 allSettled 后重新抛出，导致同批成功结果对父会话不可见；工具循环判定未区分反馈变化与真正停滞。
