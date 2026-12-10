# 06: 领域原子工具箱 `crew/tools/` 与 7 角色装配 `crew/roles/`

**Effort:** agent-crew
**Blocked by:** 05
**Delivers:** `packages/creator/src/crew/tools/` 8 组领域 `CrewTool`；`packages/creator/src/crew/roles/` 7 角色声明式装配与 `crew/roles/prompts/` 独立提示词模板
**Files:** `packages/creator/src/crew/tools/**`, `packages/creator/src/crew/roles/**`, `tests/unit/agent-crew-roles.test.ts`
**Read first:** `.workflow/specs/agent-crew.md`（How it is built 一、二）, `.workflow/decisions.md`（2026-11-21 一步到位动作、2026-12-10 全员工具化与 Anchor+Focus）
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm vitest run tests/unit/agent-crew-roles.test.ts` → 8 组工具、编译期 `UiCard` 零原始 JSON、编剧纯文本落盘与 7 角色写边界测试全绿 (on base: fails — `tests/unit/agent-crew-roles.test.ts` not yet created)

- [x] wire `packages/creator/src/agent-runtime/`（无库执行内核 + 绑工程 `RoleSessionRuntime` + `stall-guard` + `CrewTool` 强类型展示契约 + `stream-bus`） from 05
- [x] wire 收敛后的 7 角色全局 `config` 模型绑定与全局编剧默认配置 from 02
- [x] 实现 8 组领域 `CrewTool`（每项编译期自带 `present() => UiCard`，零原始 JSON 字段）：`source`（经 `infra/source-index` 按章按段分页读取、改分卷、筛插图，保留跨语言与 `.notes.txt` 章附注剥离）、`bible`（设定集/术语表读写与冲突解决）、`script`（读前后章上下文与 `edit_scene` 定向改场）、`review`（忠实度/连贯性审稿与退回单）、`art`（导演演出与图清单/同义表情合并、画师一步到位 `art.paint` 含参考图/颜色锁定句/画风固定句/放大/技术检查、监修 `art.inspect` 视觉裁决）、`workflow`（读写步骤表、改作品设置、硬停续与队列操作）、`rules`（按角色规则与编剧配置读写）、`crew-sync`（专业角色写完同步简短摘要回制片，跨角色下游连锁生成持久化确认卡）
- [x] 编写 `crew/roles/prompts/` 7 份独立提示词模板文件与纯声明式 7 角色装配（制片、资料员、编剧、审稿、导演、画师、美术监修）：声明各自自然 `SessionAnchor`、`Message.focus` 注入、工具子集、模型槽回退与写边界；实现编剧初稿预注入本章原文/已揭示设定/上章衔接、纯文本流式输出 `.nvs` 经 `finishTurn` 校验落盘与 `steer()` 局部修复
- [x] 在 `tests/unit/agent-crew-roles.test.ts` 验证全部 7 角色工具装配、写权限边界、编剧 `.nvs` 校验修复与全部 `present()` 输出均无原始 JSON 或英文内部错误码

## Progress

- Base commit: `5773bbe28d072a256677deff8ed525b29617c6c1`（已合并 `agent-crew/integration` `5773bbe28d072a256677deff8ed525b29617c6c1`）
- Check after: `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/agent-crew-roles.test.ts tests/unit/agent-crew-domain.test.ts tests/unit/agent-crew-runtime.test.ts tests/unit/repo-boundaries.test.ts` 全部通过（120/120 用例通过，4/4 测试文件通过，证据：`.workflow/evidence/agent-crew/task06/check-task06.txt`）
- Review: pass (base `5773bbe28d072a256677deff8ed525b29617c6c1`, reviewer reviewer-06-r2)
