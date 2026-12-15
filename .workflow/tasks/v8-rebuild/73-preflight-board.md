# 73: 开工预检、错误动作与检查步骤投影

**Effort:** v8-rebuild
**Blocked by:** 48
**Covers:** W2
**Files:** queue、scheduler、board、workflow、错误分类与直接消费者、相关回归测试
**Read first:** `.workflow/evidence/v8-rebuild/gates/G3.md`
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-settings.test.ts tests/unit/v8/k7-workflow.test.ts tests/unit/v8/w2-loop.test.ts` → 相关回归全绿并复核原问题 (on base: 原检查未覆盖上述复核缺陷，见复核报告)
**Base commit:** b09a8b9d35d27efd1451d420b780dce758e2ecb2
**Status:** active

- [ ] 开工与恢复用真实有效计划预检，缺模型或必需权限不入队；限流、服务不可用与连接失败提供各自定位和动作。
- [ ] 自定义检查按有效计划顺序出现在章节看板与链路。
