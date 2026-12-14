# 09: 共同身份与事务接缝

**Effort:** v8-rebuild
**Blocked by:** 08
**Covers:** W2
**Delivers:** 共同身份类型、`task_execution`、`model_request`、事务与提交后派发接缝
**Files:** `packages/creator/src/contract/{refs,routes}.ts`, `packages/creator/src/domain/project/{tx,dispatch}*`, `packages/creator/src/domain/execution/**`（身份与表）, `packages/creator/src/agent-runtime/**`（请求身份透传）, `tests/unit/v8/seams.test.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「二」事务与恢复、三个身份；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` K1 恢复顺序、K4「暂存、应用和影响」InputRef、K5「任务与接续」；`/home/shizuku/Project/Novelive/.workflow/research/v8-plan-review.md` 阻断 2
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/seams.test.ts` → 全绿；`tests/unit/v8/seams.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/seams.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] 契约类型：`ObjectRef{kind,id,revision,…}`、`Route{workId,view,…}`（UI 与 Desktop 深链共用）、`InputRef`、`ContentRef`、`DecisionRef`、候选组与发布引用
- [ ] 新增 `task_execution`、`model_request` 表与领域 API（创建、受理、交付、中断、接续关联）；模型请求以 `request_key` 标识，由 agent-runtime 与图片请求透传
- [ ] 领域写入事务接缝：同一事务记录业务修订、事项或步骤投影、文件写入意图与执行需求，提交后再交付文件、派发、发事件；测试：提交后断电，重开只补未完成部分，不重复写入
- [ ] Delivers：上述类型与接缝，供 10–29 使用
