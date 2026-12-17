# 03: 局部工具错误与委派失败不拖垮整轮

**Effort:** agent-unblock
**Task type:** bugfix
**Blocked by:** None
**Files:** packages/creator/src/agent-runtime/children.ts, packages/creator/src/agent-runtime/stall-guard.ts, packages/creator/src/crew/tools/delegate.ts
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/{agent-crew-runtime,v8/f15-delegate}.test.ts` → 原有和新增故障回归通过 (on base: passes, 75 项，未覆盖本次缺口)
**Base commit:** b48ed2445c527136d842b113ebc9ec59ab3e4e29

- [x] 隔离可定位的子项失败，保留可用结论与真实失败原因；取消与权限检查保持有效。
- [x] 文字或工具已在修正时不误判卡死，真正无进展仍可退出，已完成操作不重放。

## Progress

- Check before: 委派准备错误经 allSettled 后重新抛出，导致同批成功结果对父会话不可见；工具循环判定未区分反馈变化与真正停滞。
- Check after: 75 项通过。缺读取权限的单项失败不丢其他项、工具新反馈不误停。审校口头完成会原地补交；未交付不复用；按分钟限流与余额不足分流。 见 `.workflow/evidence/agent-unblock/checks.txt`。
- Review: blocked (base b48ed2445c527136d842b113ebc9ec59ab3e4e29) — 按子项核读覆盖写入复用信息；429 由明确余额码区分限流，真实 Retry-After 由传输层处理。
- Check after: 受影响的 14 文件 203 项、Electron 及原请求复核见 `.workflow/evidence/agent-unblock/recheck.txt`。
- Review: pass (base b48ed2445c527136d842b113ebc9ec59ab3e4e29, reviewer oracle)
