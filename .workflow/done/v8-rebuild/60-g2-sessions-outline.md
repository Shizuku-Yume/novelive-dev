# 60: G2 返工：连续合章的会话后继、导入锚点、插话提交后派发、口头批准回显

**Effort:** v8-rebuild
**Blocked by:** 17
**Covers:** W2
**Delivers:** 修完 G2 关口的 B8 与 M1、M2、M3；与 59 一起放行 20、22、27
**Files:** `packages/creator/src/import/bootstrap/**`、`packages/creator/src/domain/sessions/**`、`packages/creator/src/domain/source/**`、`packages/creator/src/project/series/crew-seed.ts`、`packages/creator/src/app/handlers/sessions.ts`、`packages/creator/src/agent-runtime/**`、`packages/creator/src/domain/decisions/oral.ts`、`packages/creator/src/domain/outline/write.ts`、`tests/unit/v8/{k2-sessions,k3-source,k1-outline,seams}.test.ts`
**Read first:** `.workflow/evidence/v8-rebuild/gates/G2.md` 的 B8、M1、M2、M3；`.workflow/specs/v8-rebuild.md` 77–78、91–96、256 行；`.workflow/research/ux-direction-v7.md` K2、K1 目录
**Base commit:** d4be7abcbfe6b470ad95f250f261c7d65481b245

验收项编号对应 G2 报告的条目。每条都用报告里的复现步骤写成断言：修复前失败，修复后通过。

- [x] B8 连续合章：导入重排时，复用 `domain/outline/write.ts` 已有的后继归并逻辑，在同一重排事务里更新历史链接。依次合并第二、三章，再合并第一章与这个合并章之后，旧会话仍打开到正确的后继章，原会话和原名保留。
- [x] M1 插话提交后再派发：运行中插话和追问时，事务只保存消息、草稿消费和待派发身份；`steer`/`followUp` 等提交后才执行。
- [x] M2 导入锚点：建档、资料整理和手动打开会话时，统一用原段表记录的真实 `importId` 作为锚点，不能用作品 ID 代替；同一导入只对应一条资料员会话。
- [x] M3 口头批准重复提交：提案已认领时，先读取已持久化的决定及其选择，回显原结果；不再从已经清空的目录草稿重建批准内容。

## Check

`NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k2-sessions.test.ts tests/unit/v8/k3-source.test.ts tests/unit/v8/k1-outline.test.ts tests/unit/v8/seams.test.ts` → 全绿（on base: fails：B8、M1、M2、M3 的复现断言尚不存在，或按报告的复现步骤会失败）

## Progress

- 实现：Slack `#shizuku-dots` 的 dot4，用 Astra Ultra 子任务完成，补丁基于 `4957a55b`。四项都先在基线上复现失败，修复后通过。白名单外经批准扩展了 7 处，都只是接线或测试数据：`crew/workflow/steps/{check,helpers}.ts` 中资料员查会话的几行、`crew/workflow/scheduler.ts` 的一处调用、`project/series/join.ts` 与 `import/bootstrap/crew-bootstrap.ts` 的建档顺序、`tests/unit/{agent-crew-w2-e2e,m4-import-wizard}.test.ts` 的断言、`tests/fixtures/crew-decisions.ts` 的原段索引。
- Check after: 在本机无头 Xvfb 上运行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries`、k2、k3、k1-outline、seams 四组定向测试，以及完整的 `playwright.v8.config.ts`：
  - `.workflow/evidence/v8-rebuild/60/check.log`：`exit=0`，vitest 共 1702 项，四组定向测试共 32 项全部通过
  - `.workflow/evidence/v8-rebuild/60/suite.log`：`exit=0`，v8 E2E 19 项全部通过
  - `.workflow/evidence/v8-rebuild/60/acceptance-map.md`：四项都写明了实现与断言所在的行
- Review: waived - 关口返工由 G2 第 2 轮核对修复差异; user, 2026-12-15
