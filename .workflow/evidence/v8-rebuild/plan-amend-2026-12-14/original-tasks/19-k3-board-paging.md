# 19: 看板投影与分页读模型（K3 看板）

**Effort:** v8-rebuild
**Blocked by:** 15, 16, 18
**Covers:** W2
**Files:** `packages/creator/src/domain/board/**`, `packages/creator/src/crew/workflow/projection/**`, `packages/creator/src/contract/board.ts`, `packages/creator/src/app/handlers/board.ts`, `packages/creator/src/domain/sessions/**`（仅分页读取）, `packages/creator/src/domain/bible/**`（仅列表分页读取）, `tests/unit/v8/k3-board.test.ts`, `tests/unit/agent-crew-w2-e2e.test.ts`（同步 overview 断言）
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` K3；`.workflow/specs/v8-rebuild.md`「3」
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k3-board.test.ts` → 全绿；`tests/unit/v8/k3-board.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k3-board.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] 每次步骤状态变化写 `workflow_step_state`；演出提交写 `chapter_asset_ref`；`work.projection_seq` 递增
- [ ] `crew.overview` 轻量化；新增 `crew.chapters`（分页、筛选、搜索）与 `crew.boardChanged`；行含步骤、出图与监修计数、发布与可玩、占位数、事项、缩略图
- [ ] `session.list/get`、`bibleAssets.list/get/candidates` 按索引与游标读取，不先全读再切片
- [ ] 测试：500 章夹具分页与筛选；重启后从计划、步骤记录、门禁、事项与会话重建，不从章序合成
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:596、R:608、R:611、R:612；C 项 C08、C17、C18、C20
