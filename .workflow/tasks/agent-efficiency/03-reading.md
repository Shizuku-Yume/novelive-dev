# 03: 核读首轮可直接取得原文

**Effort:** agent-efficiency
**Blocked by:** None
**Covers:** W3
**Read first:** .workflow/specs/agent-efficiency.md
**Check:** `pnpm test tests/unit/v8/f15-delegate.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/agent-efficiency/base.log)

- [ ] 确定的核读范围直接预载；不越过排除、分页与权限边界。
