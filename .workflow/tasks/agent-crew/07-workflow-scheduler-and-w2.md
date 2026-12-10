# 07: 数据化 `WorkflowPlan` 调度器、并发出图池与离线 W2 全闭环

**Effort:** agent-crew
**Blocked by:** 06
**Covers:** W2
**Delivers:** `packages/creator/src/crew/workflow/` 数据化步骤表、诚实来源调度器、单制作槽队列与 8 并发素材执行池；W2 离线录制回放全闭环测试
**Files:** `packages/creator/src/crew/workflow/**`, `packages/creator/src/import/bootstrap/**`, `tests/unit/agent-crew-w2-e2e.test.ts`
**Read first:** `.workflow/specs/agent-crew.md`（What it does 3、How it is built 一/四、W2）, `.workflow/decisions.md`（2026-12-10 出图并发池与对话解耦）
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm vitest run tests/unit/agent-crew-w2-e2e.test.ts` → W2 离线录制回放闭环测试全部通过 (on base: fails — `tests/unit/agent-crew-w2-e2e.test.ts` not yet created)

- [ ] wire `packages/creator/src/crew/tools/` 8 组领域 `CrewTool`；`packages/creator/src/crew/roles/` 7 角色声明式装配与 `crew/roles/prompts/` 独立提示词模板 from 06
- [ ] 实现 `WorkflowPlan` 存储与求值器（作品默认 + 按卷/章覆盖、跳步、插停顿检查点、审稿/重试上限、切先整卷写完再出图节奏；统一 `gate: 'manual' | 'auto'`，提供默认档与全自动挂机预设）及诚实来源追踪（`pipeline` / `producer` / `user`，无假派活文案）
- [ ] 实现轻量代码调度器、单制作槽多作品排队（支持优先切换与硬停止仅停当前作品）及与单线程 `pi Agent` 解耦的**共享素材并发执行池**（默认 8 并发、基准图通过后再派发其派生图、单张完成回写资产域 Session 进度卡并触发 `art_supervisor` 监修、耗尽重试落占位图并标「需要处理」）
- [ ] 实现 `import/bootstrap/` 新建工程直进新 `project.db` 入口，并编写 `tests/unit/agent-crew-w2-e2e.test.ts` 完整覆盖 W2 全部 7 项场景（7 角色成章、热插话 `steer()`、`Anchor+Focus` 直聊与跨角色确认卡、改步骤表、8 并发出图与监修退回落占位、重启恢复含未闭合 `toolCall` + 确认卡防重入 + 未插话步骤 `input_hash` 复用、工具循环/输出卡死检测、画风库无库内核）
