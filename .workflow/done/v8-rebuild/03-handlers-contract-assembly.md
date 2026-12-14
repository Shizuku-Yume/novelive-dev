# 03: 命令层、契约分片与装配点

**Effort:** v8-rebuild
**Blocked by:** 01
**Covers:** W1
**Files:** `packages/creator/src/app/**`, `packages/creator/src/runtime.ts`, `packages/creator/src/{entry,registry}.ts`, `packages/creator/src/contract/**`, `packages/creator/package.json`（exports 同步）, `apps/desktop/src/**`（仅导入路径）, 受移动影响的测试与 ui 导入路径, `scripts/boundaries-baseline.json`（下调）
**Read first:** `.workflow/specs/v8-rebuild.md`「二」装配点、「三、契约」；`.workflow/research/v8-architecture-audit.md`「三个优先拆解热点」第 2 条；`.workflow/research/v8-plan-review.md` 重要问题「缺少装配责任人」；`/home/shizuku/Project/Novelive-worktrees/ac-integration/.workflow/tasks/agent-crew/22-runtime-split-and-zero-warnings.md`（吸收其运行时拆分）
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/assembly.test.ts && pnpm build && xvfb-run -a pnpm exec playwright test tests/e2e/agent-crew-w4-journey.spec.ts` → 全绿；`app/runtime.ts` 只剩创建服务、注册 handler、启动关闭；`app/`、`contract/` 下无超过 1500 行的文件；新增一个空能力只需在各装配文件各加一行（用 `tests/unit/v8/assembly.test.ts` 断言事件、handler、schema 登记的汇集结果） (on base: fails：vitest 找不到 `tests/unit/v8/assembly.test.ts`；其余部分 passes（见 `.workflow/evidence/v8-rebuild/base/`）)
**Base commit:** 8a19f326eb093453e5609a9bcd52270a1683ce20

- [x] `app/runtime.ts` 的命令处理器按能力移到 `app/handlers/<能力>.ts`，DTO 映射放在各自 handler 旁；根 `runtime.ts` 改为 `app/host/` 下的宿主装配，全仓只剩一个业务入口
- [x] 两条批准路径收成一个函数调用（语义不变，10 再改语义）；两条手改设定写入同样收成一个调用点（11 删除时只删一处）
- [x] `contract/crew.ts` 按能力拆成 `refs`、`routes`、`sessions`、`workflow`、`queue`、`assets`、`events` 等分片；`contract/queue.ts` 的计价用量归还 `usage.ts`；`contract/index.ts` 只聚合，ui 导入面不变；contract 只导入自身分片、format 与校验库
- [x] 装配点改为按能力登记：事件校验器组合（`contract/events.ts` 两份登记合一）、handler 注册、schema 分片；写清登记约定，后续能力任务只加登记行
- [x] desktop 继续只用 `package.json` `exports` 公开的出口，出口移动时同步
- [x] schema 分片装配文件归 02，本任务只负责事件、handler 与契约的登记

## Progress

- Check after: 在合并 `v8-rebuild/integration`（`5ea69bd0c106e833fcd61f18f1091e459ebc40df`）后以隔离环境与 headless 包装器完成全部命令：
  - `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/assembly.test.ts && pnpm build && headless pnpm exec playwright test tests/e2e/agent-crew-w4-journey.spec.ts`：Biome 检查 1051 个文件 0 报错；单测 128 个文件 / 1710 条用例全绿；`tests/unit/v8/assembly.test.ts` 1 个文件 / 23 条用例全绿；`pnpm build` 产出完整；W4 Playwright E2E 1 条用例全绿（14.9s）。证据：`.workflow/evidence/v8-rebuild/03/check.log`（`exit=0`）。
  - `suite.log`（`NL_REPLAY=strict pnpm check && pnpm build && headless pnpm exec playwright test tests/e2e/agent-crew-w4-journey.spec.ts`，仓内无 `playwright.v8.config.ts`）：Biome 检查 1051 个文件 0 报错；单测 128 个文件 / 1710 条用例全绿；`pnpm build` 完成；W4 E2E 1 条用例全绿（14.5s）。证据：`.workflow/evidence/v8-rebuild/03/suite.log`（`exit=0`）。
  - 文件行数：`packages/creator/src/app/runtime.ts` 419 行，`packages/creator/src/app/` 最大文件 805 行（`handlers/proposals-undo.ts`），`packages/creator/src/contract/` 最大文件 595 行（`errors.ts`），均低于 1500 行上限。
  - 边界基线（`scripts/boundaries-baseline.json` 合并棘轮下调，全部硬规则为 0）：`creator-layer-dag=10`、`creator-contract-isolation=0`、`creator-subdomain-index=37`、`creator-cycle-static-edges=0`、`creator-cycle-runtime-edges=0`、`creator-cycle-dynamic-edges=0`、`creator-cycle-all-edges=21`、`creator-cycle-all-edge-files=12`、`ui-layer-dag=3`、`ui-feature-isolation=0`、`ui-page-private-import=12`、`ui-cross-page-private-import=1`、`ui-shell-private-import=7`、`ui-components-private-import=227`、`ui-kit-private-import=0`、`ui-cycle-runtime-edges=0`、`ui-cycle-all-edges=0`、`max-file-lines=5`。
  - 配置去重与分层边界：删除 `packages/creator/src/config/{schema,preflight,replacements}.ts` 重复定义，全仓收敛为单一 `InvalidConfigError`，并允许 `packages/creator` 各分层直接导入 `contract` 层。
- Review: pass (base 8a19f326eb093453e5609a9bcd52270a1683ce20, reviewer oracle)（第 1 轮发现 3 条 blocking 与 4 条 S 级 minor 均已修复，第 2 轮复核 0 条 blocking 残留）
- 未决事项：无（数据库 schema 分片装配按任务约定归属任务 02）。
