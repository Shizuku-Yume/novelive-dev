# 01: 用量和请求来源

**Effort:** agent-efficiency
**Blocked by:** None
**Covers:** W1
**Read first:** .workflow/specs/agent-efficiency.md
**Check:** `pnpm test tests/unit/v8/k8-usage.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/agent-efficiency/base.log)

- [ ] 实测缓存写入未入库，Pi 普通输入已扣除缓存。贯通回执、旧库、独立请求、汇总与界面。
