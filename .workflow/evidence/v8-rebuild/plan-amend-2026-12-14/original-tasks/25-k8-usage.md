# 25: 用量按请求计数（K8 用量）

**Effort:** v8-rebuild
**Blocked by:** 16
**Covers:** W2
**Files:** `packages/creator/src/domain/usage/**`, `packages/creator/src/usage/**`（迁入）, `packages/creator/src/infra/models/accounting*`（文本与图片请求记账点）, `packages/creator/src/contract/usage.ts`, `packages/creator/src/app/handlers/usage.ts`, `tests/unit/v8/k8-usage.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §12.1、K8「用量」；`/home/shizuku/Project/Novelive/.workflow/research/v8-plan-review.md` 重要问题（图片请求记账）
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k8-usage.test.ts` → 全绿；`tests/unit/v8/k8-usage.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k8-usage.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] 以真实发送的请求身份计一次（文本与图片都算）；补 `request_key`、`chapter_id`、`task_id` 与时间索引；重试真正重发另计，回放已交付不重计；跨章不摊分；缓存只计读取
- [ ] `usage.list` 与汇总按 `since/until/workId/groupBy/interval` 返回作品、章、模型、职务的时间桶、明细与合计，只有调用次数、输入与输出词元、缓存读取、图片张数；本地日界左闭右开
- [ ] 删除契约、聚合、写入和表中的金额与计价标志；`rg -n -i "price|cost|billing|计价|金额" packages/creator/src/{contract/usage.ts,domain/usage}` 无结果
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:621；C 项 C38；验收场景（实现） S44
