# 87: 审稿返修按实际剧本变化复审

**Effort:** v8-rebuild
**Task type:** bugfix
**Blocked by:** 86
**Covers:** W2, W5
**Files:** `packages/creator/src/crew/workflow/steps/`, `packages/creator/src/crew/roles/`, `tests/unit/v8/`
**Read first:** `steps/helpers.ts` 的 `computeWorkflowStepHash`，`steps/review.ts`、`steps/write.ts`，`tests/unit/v8/w2-loop.test.ts`
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/w2-loop.test.ts` 和返修回归，经真实 Creator 验证退回→有效返修→重新审稿；等价重交仍停下 (on base: fails at 只改原文范围 p0001–p0002 为 p0001–p0003，旧审稿输入投影相同；样书 book5 返修后停在旧审稿回执，具体返修差异未保留)
**Base commit:** 925289a1ceea8efa4101753acdf6284970cebcda

- [x] 覆盖原文范围、场名、发言显示名、续接等审稿有意义的变化；同一稿不因随机 ID 或排版变化而重复审稿，导演动作不触发自循环。
- [x] 核对自动返修的编剧获得真实现稿、退回意见和无工具落笔约束；不绕过审稿或更改停机策略，不以增加重试代替修复。

## Progress

- Check before: `3fd8a52b`，真书已确认目录、插图和画风，126 个请求均交付，最后三笔为编剧返修，未再次请求审稿。用解析后的同文不同出处输入复现散列投影相同。
- Check after: c43de80d — 严格 lint、类型及 W2、角色、草稿、返修 5 文件 77 项。打包版 W4 只改场名写两次审两次并发布试玩；同稿写两次审一次，按预期中止。见 87/check.log、51/offline-rc3-title-single.log、51/offline-rc3-same.log。
- Review: skipped — 按所有者要求仅在指定关口做集中评审。
