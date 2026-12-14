# 02: 工程写入、锁与恢复统一

**Effort:** v8-rebuild
**Blocked by:** 01
**Covers:** W1
**Files:** `packages/creator/src/domain/project/**`, `packages/creator/src/project/**`, `packages/creator/src/editor/history/storage.ts`（迁出锁与文件意图）, `packages/creator/src/editor/history/index.ts`（仅改调用）, `scripts/boundaries-baseline.json`（下调）, `tests/unit/v8/project-recovery.test.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「二、创作端目标模块」；`.workflow/research/v8-architecture-audit.md`「三个优先拆解热点」第 1 条
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/project-recovery.test.ts && pnpm build && xvfb-run -a pnpm exec playwright test tests/e2e/agent-crew-w4-journey.spec.ts` → 全绿；基线中 `project ↔ editor/history` 环消失 (on base: fails：vitest 找不到 `tests/unit/v8/project-recovery.test.ts`；其余部分 passes（`NL_REPLAY=strict pnpm check` 绿、W4 journey 1 passed，见 `.workflow/evidence/v8-rebuild/base/`）)
**Base commit:** 8a19f326eb093453e5609a9bcd52270a1683ce20

- [x] `Project.open` 与 `DomainProject.open` 收成一条打开路径，崩溃恢复（补完未完成的文件写入意图）只在 `domain/project/recovery` 做一次；测试：提交后、文件交付前断电，从任一入口打开都能补完
- [x] 写锁与文件写入意图从 `editor/history/storage.ts` 提取到 `domain/project/{locks,files}`，编辑器与成员工具写同一章时串行；测试覆盖
- [x] `domain/project/store.ts` 按能力拆成 `stores/*`，schema 按能力分片，由 `schema/index` 装配（装配方式与 03 的登记约定一致），单文件 ≤1500 行
- [x] 行为不变：不改表结构语义

## Progress

- Check after: `.workflow/evidence/v8-rebuild/02/check.log`（`exit=0`）与 `.workflow/evidence/v8-rebuild/02/suite.log`（`exit=0`）。
  - `check.log`：`NL_REPLAY=strict pnpm check`（边界基线：`creator-subdomain-index=49`、`creator-cycle-all-edges=23`、`creator-cycle-all-edge-files=14`、`max-file-lines=7`，基线中 `project/index.ts` 与 `editor/history/storage.ts` 环已消失，`domain/project/store.ts` 已移出超长文件清单；vitest 127 个文件 / 1688 条用例全部 `passed`）、`tests/unit/v8/project-recovery.test.ts`（1 个文件 / 15 条用例 `passed`）、`pnpm build`、headless `tests/e2e/agent-crew-w4-journey.spec.ts`（`1 passed (14.4s)`），总退出码 `exit=0`。
  - `suite.log`：`NL_REPLAY=strict pnpm check`（127 个文件 / 1688 条用例 `passed`）、`pnpm build`、headless `tests/e2e/agent-crew-w4-journey.spec.ts`（`1 passed (14.6s)`），总退出码 `exit=0`。
- Review: pass (base 8a19f326eb093453e5609a9bcd52270a1683ce20, reviewer oracle) — 第 1 轮发现 2 条 blocking 及 3 条 S 级范围内 minor，已于 `46a4e9fd` 修复；第 2 轮复核 `cb53e749..46a4e9fd` 报告 `blocking: 0`。
- 未解决事项：无。
