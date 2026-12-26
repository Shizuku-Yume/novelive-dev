# 04: 在途的付费请求与恢复

**Effort:** task-control
**Blocked by:** None
**Covers:** W4
**Read first:** .workflow/specs/task-control.md
**Check:** `pnpm test tests/unit/image-error-retry.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/task-control/base.log)

- [ ] 拒绝、未知与本地交付分别处理，已发不盲重试，未发按新要求执行。
