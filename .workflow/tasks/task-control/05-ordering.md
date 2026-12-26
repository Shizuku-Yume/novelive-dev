# 05: 调度顺序与联合验收

**Effort:** task-control
**Blocked by:** None
**Covers:** W5
**Read first:** .workflow/specs/task-control.md
**Check:** `pnpm test tests/unit/agent-crew-runtime.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/task-control/base.log)

- [ ] 读批并发有序，依赖写入先完成，插话、停止及恢复通过真实入口。
