# 55: G1 返工：contract 回到叶子，公共枚举只定义一处

**Effort:** v8-rebuild
**Blocked by:** 08
**Covers:** W1
**Delivers:** 修完 G1 关口的 B1、B2，放行 09（与 56 一起）
**Files:** `packages/creator/src/contract/**`、`packages/creator/src/app/**`（错误转换的新位置与调用方）、`packages/creator/src/entry.ts`、`packages/creator/src/domain/project/types.ts`、`packages/creator/src/domain/project/schema/**`、`packages/creator/src/infra/config/**` 或 `packages/creator/src/crew/**` 中编剧输出替换所在的模块（只放正则链执行）、引用上述被移动符号的 creator 源文件（只改导入）、`tests/unit/agent-crew-contract.test.ts`、引用被移动符号的单测（只改导入或改测新位置）
**Read first:** `.workflow/evidence/v8-rebuild/gates/G1.md` 的 B1、B2（位置、依据、修正方向）；`.workflow/specs/v8-rebuild.md`「一、总体分层」226–237 行与「二」253 行；`.workflow/done/v8-rebuild/03-handlers-contract-assembly.md` 验收第 11、13 条
**Base commit:** 354de85fb8648587b382fd29edd6cdb0c92d63a2
**Status:** active

验收项编号对应 G1 报告的条目。只修这两条，不做 09 的新身份、事务接缝和历史删除。

- [ ] B1：运行时错误识别与命令错误 DTO 的转换移到 `app`（`contract/errors.ts:444-547` 的 `toCrewCommandError`、`contract/transport.ts:100-119` 的 `creatorCommandError`），`app/runtime.ts` 与 `entry.ts` 的异常出口改用新位置；contract 只保留错误码、DTO、schema 与校验器。编剧输出正则替换的执行（`contract/config-replacements.ts:52-73`）移回配置或编剧能力，contract 只留规则结构与校验。`rg -n "instanceof|AgentRuntimeError|DomainProjectError|DomainScriptError" packages/creator/src/contract` 无结果
- [ ] B2：七个职务、锚点、作品状态、会话来源与状态、提案分级与状态，各只在 contract 定义一份，`domain/project/types.ts` 与数据库约束（如 `domain/project/schema/work.ts` 的 `WORK_STATUSES`）直接引用 contract 的字面量数组与派生类型，不再各自维护
- [ ] 原有行为不变：错误码、展示文案、替换结果与数据库约束和改动前一致；已有断言迁到新位置继续生效，不删除、不放宽

## Check

`NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries` → 退出 0，边界违规计数不上升；`rg -n "instanceof|AgentRuntimeError|DomainProjectError|DomainScriptError" packages/creator/src/contract` 无输出；B2 的每组枚举在对账表里写出 contract 的定义处和 domain、schema 的引用处（on base: fails：上面的 `rg` 有命中）
