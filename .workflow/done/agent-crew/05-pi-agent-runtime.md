# 05: pi-first `agent-runtime/` 双层内核与 `style-library` 迁移

**Effort:** agent-crew
**Blocked by:** 04
**Delivers:** `packages/creator/src/agent-runtime/`（无库执行内核 + 绑工程 `RoleSessionRuntime` + `stall-guard` + `CrewTool` 强类型展示契约 + `stream-bus`）；迁至无库内核的 `style-library`
**Files:** `packages/creator/src/agent-runtime/**`, `packages/creator/src/style-library/**`, `tests/unit/agent-crew-runtime.test.ts`
**Read first:** `.workflow/specs/agent-crew.md`（How it is built 一、四）, `node_modules/@earendil-works/pi-agent-core/dist/agent.d.ts`, `node_modules/@earendil-works/pi-agent-core/dist/types.d.ts`
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm vitest run tests/unit/agent-crew-runtime.test.ts` → 无库内核、`steer()`、卡死检测、崩溃恢复、确认卡原子批准与画风库迁移测试全绿 (on base: fails — `tests/unit/agent-crew-runtime.test.ts` not yet created)

- [x] wire `packages/creator/src/domain/` 全新单版 `project.db` 数据库、系列继承解析、`asset_version` 版本账本与版本感知撤销通道 from 04
- [x] 实现无库执行内核（`core-runner.ts` + `structured.ts` + `stall-guard.ts`）：薄封装 `@earendil-works/pi-agent-core` `Agent` 与 `pi-schema`，原生接入 `infra/replay` 的 `fetch` 注入；全项目零硬性轮次/工具次数/自动预算停线限制，实现「工具调用循环卡死检测（重复等价调用或连错先经 `steer()` 提醒一次，仍卡死才中止）」与「模型输出卡死检测（流空闲超时或机械复读中止）」
- [x] 实现绑工程 `RoleSessionRuntime`（`runtime.ts`、`session-store.ts`、`hooks.ts`、`proposals.ts`、`presentation.ts`、`stream-bus.ts`）：`LiveSessionRegistry` 暴露原生 `steer()`/`followUp()`/`abort()`/`continue()` 与 `prepareNextTurn` 热换模型；无损线性落盘 `AgentMessage` 及 `toolCall`/`toolResult` 配对（重启恢复对未闭合 `toolCall` 补中断 `toolResult`）；`transformContext` 实现角色规则注入、UI 时间线与 LLM 上下文分离（常规 `card`/`sync` 不入 LLM 历史）与分级上下文清理/压缩；持久化 `proposal` 确认卡工具正常结束本轮不挂起 hook；步骤级 `input_hash` 复用仅限已完成且未插话步骤；编译期强制 `CrewTool<TArgs, TResult>.present() => UiCard`；按订阅隔离 200ms 全局摘要 / 50ms 当前会话 delta 节流推送
- [x] 将应用级 `style-library/`（画风分析、原图立绘化样本、试画提示词润色）迁到 `agent-runtime/` 无库执行内核与 `infra/models/`，解耦对旧 `agent/` 与 `pipeline/art/models` 的依赖，在 `tests/unit/agent-crew-runtime.test.ts` 覆盖全部路径

## Progress

- Base commit: `8f277a5fe535b63559b8ef557285de83dfa08e0e`（已合并 `agent-crew/integration` `8f277a5fe535b63559b8ef557285de83dfa08e0e`）
- Check after: `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/agent-crew-runtime.test.ts tests/unit/style-library.test.ts tests/unit/agent-crew-domain.test.ts tests/unit/repo-boundaries.test.ts tests/unit/m0-image.test.ts tests/unit/image-error-retry.test.ts tests/unit/vision-image.test.ts` 全部通过（222/222 用例通过，证据：`.workflow/evidence/agent-crew/task05/check-task05.txt`）
- Review: pass (base `8f277a5fe535b63559b8ef557285de83dfa08e0e`, reviewer reviewer-05-r2)
