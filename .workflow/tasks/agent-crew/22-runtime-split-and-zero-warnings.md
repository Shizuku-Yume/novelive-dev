# 22: 拆分过胖的运行时与调度文件，lint 零警告

**Effort:** agent-crew
**Task type:** refactor
**Blocked by:** 20, 21
**Covers:** W1
**Files:** `packages/creator/src/app/**`, `packages/creator/src/runtime.ts`, `packages/creator/src/crew/workflow/scheduler.ts`, `packages/creator/src/crew/tools/art.ts`, `packages/creator/src/agent-runtime/**`（类型）, `scripts/check-boundaries.mjs`（文件行数上限）
**Read first:** `.workflow/specs/agent-crew.md`（一、全仓库高内聚低耦合模块架构）；`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-oracle.md`（lint 25 warnings 位置）
**Check:** `pnpm check && pnpm build && xvfb-run -a pnpm exec playwright test tests/e2e/agent-crew-w4-journey.spec.ts tests/e2e/agent-crew-front-real.spec.ts` → 全绿，`pnpm lint` 输出 0 warning，`packages/creator/src` 与 `packages/ui/src` 无超过 1500 行的源文件（白名单为空） (on base: lint 25 warnings；`app/runtime.ts` 4892 行、`tools/art.ts` 2928 行、`workflow/scheduler.ts` 2823 行)

- [ ] `app/runtime.ts` 按命令组拆成 `app/handlers/*.ts`（crew、session、canvas、bible-assets、editor、workflow、notification 等），`app/runtime.ts` 只做装配与路由；与 `src/runtime.ts`（宿主装配）职责在文件头一句话说清，命名不再撞
- [ ] `scheduler.ts`、`tools/art.ts` 等超过 1500 行的文件按职责拆分，行为不变
- [ ] 消除 `AgentTool<any>` / `CrewTool<any, any>` 等全部 lint warning（真实类型，不用 `any`、不加忽略注释）
- [ ] 门禁加入源文件 1500 行上限；本任务结束时没有例外
