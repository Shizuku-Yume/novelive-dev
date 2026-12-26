# 01: 对话权限与受限执行

**Effort:** task-control
**Blocked by:** None
**Covers:** W1
**Read first:** .workflow/specs/task-control.md
**Check:** `pnpm test tests/unit/v8/k2-sessions.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/task-control/base.log)

- [ ] 真实工具只执行当前授权动作，恢复与口头决定不能扩权。
