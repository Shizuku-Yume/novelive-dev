# 13: 彻底清理废弃旧代码、全仓门禁总检与 W4/W5 真入口验收

**Effort:** agent-crew
**Blocked by:** 11, 12
**Covers:** W1, W4, W5
**Files:** `packages/creator/src/agent/**`, `packages/creator/src/chat/**`, `packages/creator/src/pipeline/**`, `packages/creator/src/synthesis/**`, `packages/creator/src/scheduler/**`, `packages/creator/src/project/**`, `tests/e2e/agent-crew-w4-journey.spec.ts`, `tests/unit/**`
**Read first:** `.workflow/specs/agent-crew.md`（How we will know it works W1–W5）, `.workflow/standards.md`
**Check:** `pnpm check && pnpm test:e2e -- tests/e2e/agent-crew-w4-journey.spec.ts` → 全仓静态门禁/边界检查/单测（W1）与真实 Electron 主路径 E2E（W4）全绿；真书实跑（W5）按 `~/novelive-testbooks/` 存在性完成实跑并将证据写入 `.workflow/evidence/agent-crew/`（无样书则如实标阻塞） (on base: fails — `pnpm check:boundaries` and `tests/e2e/agent-crew-w4-journey.spec.ts` not yet created)

- [x] wire 升级后的设定集资产维护中心 `packages/ui/src/pages/bible/`（双模手工维护 + `Anchor+Focus` 一键直达 Agent） from 11
- [x] wire 接入侧边制片与热重载的编辑器/播放器及纯玩家模式闭环 from 12
- [x] 彻底删除废弃的旧 `packages/creator/src/{agent,chat,pipeline,synthesis,scheduler,project-pipeline}`、旧 `project.db` schema/迁移分支及失效旧测试，把边界门禁切换到严格模式（零遗留白名单），运行 `pnpm check` 验证 W1 全绿
- [x] 编写并运行 `tests/e2e/agent-crew-w4-journey.spec.ts` 走完 W4 真实 Electron 主路径（未配模型引导 → 导入原文直进制作 → 目录/插图/画风/首章角色定稿 → 7 角色会话推进发布第一章 → 设定集换图与恢复旧版 → 播放器边玩边改原地热重载 → 硬停止/继续响应与取消传播 → 桌面通知深链 → 导出 `.novelive` 排除附件并导入验纯玩家模式）
- [x] 执行 W5 真书验收：检查 `~/novelive-testbooks/`，使用真实接口完整跑通至少首卷首章并记录可玩性与各角色会话可读性证据到 `.workflow/evidence/agent-crew/`（目录不存在或为空时如实标注阻塞、绝不伪称通过），准备 `flow-verify` 与 `flow-close`

## Progress

- Base commit: `6b34a800abd3ac37c80bf50892ef6e8ea6d400c2`
- Check after:
  - `NL_REPLAY=strict pnpm check` → `exit=0`（`check:boundaries` 0 violations、`typecheck` 0 errors、`lint` 0 errors、`vitest` 121/121 files、1497/1497 tests；receipt：`/home/shizuku/Project/Novelive-omp-artifacts/agent-crew-2026-12-10/gate/W1-check.log`）
  - `pnpm build && headless npx playwright test tests/e2e/agent-crew-*.spec.ts` → `exit=0`（13/13 passed across all 5 Agent Crew E2E specs including `agent-crew-w4-journey.spec.ts`；receipt：`/home/shizuku/Project/Novelive-omp-artifacts/agent-crew-2026-12-10/gate/W1-e2e.log`）
  - W5 真书验收：`Status: blocked / deferred`（`~/novelive-testbooks/` 不存在，未伪称通过；证据：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task13/w5-real-book.md`）
  - 总门禁终审报告与非阻塞后续项：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task13/gate-audit.md`、`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task13/screenshots/`、`/home/shizuku/Project/Novelive-omp-artifacts/agent-crew-2026-12-10/followups.md`
- Review: pass (base 6b34a800abd3ac37c80bf50892ef6e8ea6d400c2, reviewer final-code-reviewer + design-advisor-gate)
