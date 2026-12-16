# 88: 返修保留本轮意见，校正只修最新候选稿

**Effort:** v8-rebuild
**Task type:** bugfix
**Blocked by:** 87
**Covers:** W2, W5
**Files:** `packages/creator/src/crew/workflow/steps/{write,review}.ts`, `packages/creator/src/crew/roles/writer-flow.ts`, `packages/creator/src/agent-runtime/hooks.ts`, `tests/unit/v8/review-rewrite.test.ts`
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/review-rewrite.test.ts tests/unit/v8/w2-loop.test.ts` 并用真实 Creator 验证退回顺序与连续返修校正 (on base: fails at 12 项独立诊断中已观察到的退回意见缺失、校正前旧稿覆盖提示，见 88/probe.log)
**Base commit:** a792ec337d6d4244e16be41b57fb536d3862262a

- [x] 本轮两种审稿工具先后顺序及同包、分包不改变返修意见集合，复用时不串轮次，保留真实判定和出处。
- [x] 当前稿在本轮返修任务之前；校正只针对最新候选的错误，保留已改对的内容；不扩大初稿上下文，不修改无变化停机。

## Progress

- Check before: 9778ba33 真实离线 Creator 探针 12 项确认：两种回执交换顺序丢失不同总评，校正消息前重新插入旧稿。未推断样书实际稿件差异。
- Check after: 7728b48f — 类型、严格 lint、六文件 112 项；含真实 Creator 两种交付顺序、跨轮复用、连续校正和等价停机，见 88/check.log。
- Review: skipped — 按所有者要求仅在指定关口做集中评审。
