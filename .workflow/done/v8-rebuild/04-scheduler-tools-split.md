# 04: 调度器与工具按职责拆分，creator lint 零警告

**Effort:** v8-rebuild
**Task type:** refactor
**Blocked by:** 01
**Covers:** W1
**Files:** `packages/creator/src/crew/**`, `packages/creator/src/agent-runtime/**`（仅类型）, 受影响测试, `scripts/boundaries-baseline.json`（下调）
**Read first:** `.workflow/specs/v8-rebuild.md`「二」；`.workflow/research/v8-architecture-audit.md`「三个优先拆解热点」第 3 条；`.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`（lint 警告位置）
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && xvfb-run -a pnpm exec playwright test tests/e2e/agent-crew-w4-journey.spec.ts` → 全绿；`pnpm lint` 中 `packages/creator` 的警告为 0；`crew/` 下无超过 1500 行的文件；`tests/unit/agent-crew-w2-e2e.test.ts` 仍通过 (on base: passes：`NL_REPLAY=strict pnpm check` 绿（lint 25 warnings），W4 journey 1 passed，见 `.workflow/evidence/v8-rebuild/base/`；新增门禁与测试尚不存在)
**Base commit:** 8a19f326eb093453e5609a9bcd52270a1683ce20

- [x] `crew/workflow/scheduler.ts` 拆为 `plan`（计划求值）、`queue`、`recovery`、`steps/{write,review,direct,paint,inspect,publish,check}`，各步骤实现同一个 `StepExecutor` 接口；调度只挑选合格执行
- [x] `crew/tools/{art,source,bible,workflow}.ts` 与 `crew/workflow/asset-pool.ts` 按职责拆成目录，对外出口不变；这些子目录就是后续任务的文件归属单位
- [x] 清零 `packages/creator` 内的 lint 警告；ui 侧警告归 05
- [x] 行为不变

## Progress

- Check after: 见 `.workflow/evidence/v8-rebuild/04/check.log`（`exit=0`）与 `.workflow/evidence/v8-rebuild/04/suite.log`（`exit=0`）：
  - `NL_REPLAY=strict pnpm check && pnpm build`：`exit=0`，Vitest 126/126 文件、1673/1673 用例完成，全仓编译完成。
  - `headless pnpm exec playwright test tests/e2e/agent-crew-w4-journey.spec.ts`：`1 passed`（`check.log` 14.4s、`suite.log` 15.1s）。
  - `pnpm exec vitest run tests/unit/agent-crew-w2-e2e.test.ts`：1/1 文件、13/13 用例完成。
  - `pnpm exec biome check --max-diagnostics=100 packages/creator`：检查 301 个文件，0 errors、0 warnings。
  - `packages/creator/src/crew/` 行数上限检查：0 个文件超过 1500 行，最大文件为 `packages/creator/src/crew/tools/script.ts`（1011 行）。
  - `scripts/boundaries-baseline.json`：`metrics["max-file-lines"]` 由 `14` 下调至 `8`，其余指标均未上升，`pnpm check:boundaries` 退出码 `0`。
- Review: pass (base 8a19f326eb093453e5609a9bcd52270a1683ce20, reviewer oracle) — 第 1 轮 0 blocking；2 项范围内 S 级 minor（`AgentToolDefinition` 继承 `Omit<AgentTool<object, unknown>, 'execute'>`、`checkStepExecutor` 显式匹配三项检查步骤）已由修复 worker 改完并重跑刷新回执。
- 未解决事项：无。
