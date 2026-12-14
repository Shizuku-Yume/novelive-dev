# 59: G2 返工：制作请求归属、首章门禁资格与接续、单图处理与画风身份

**Effort:** v8-rebuild
**Blocked by:** 17
**Covers:** W2
**Delivers:** 修完 G2 关口的 B1–B7 与 M4、M5，与 60 一起放行 20、22、27
**Files:** `packages/creator/src/crew/workflow/**`（steps、asset-pool、queue、scheduler、recovery、plan、projection）、`packages/creator/src/domain/{execution,assets,items,decisions,publication,outline}/**`（`domain/decisions/oral.ts` 与 `domain/outline/write.ts` 除外，归 60）、`packages/creator/src/crew/tools/art/**`、`packages/creator/src/app/handlers/{assets,bible-assets,decisions}.ts`、`packages/creator/src/app/services/**`、`packages/creator/src/contract/assets.ts`、`tests/unit/v8/{k1-decisions,k5-queue,k6-attempts,k6-publication,k3-board}.test.ts`、`tests/fixtures/{v8-k6,crew-decisions}.ts`
**Read first:** `.workflow/evidence/v8-rebuild/gates/G2.md` 的 B1–B7、M4、M5（每条都写了依据、位置、仓库内的复现步骤和修正方向）；`.workflow/specs/v8-rebuild.md` 74–96、124–125、256–261、371–372、455–464 行；`.workflow/research/ux-direction-v7.md` K1、K5、K6
**Base commit:** d4be7abcbfe6b470ad95f250f261c7d65481b245

验收项编号对应 G2 报告的条目。每条都要用报告里给出的复现步骤写成断言：修复前失败，修复后通过。

- [x] B1 请求归属：制作请求按实际执行及关联生产任务的来源和归属判断，不看会话的首次创建来源；用户先打开专业会话、制作中断后重启继续，未知请求仍只发出 1 次
- [x] B2 首章门禁资格：先按当前有效门禁确定可执行章节集合，再在集合内应用优先级；章节优先、首章缺图都不能越过人工首章试玩
- [x] B3 接续：区分缺件等待和真实中断；正式发布后的门禁求值与队列资格重算统一处理；补图或占位、确认首章之后，非手停的作品回到队列，真正的手停不被清除；单图重试成功后照常产生 `ch1_playtest` 门禁
- [x] B4 单图接续：在请求发出前停止的重试，继续时按原任务、冻结输入和已核实的请求状态接续，同步更新尝试与执行；没执行的不能记成已交付
- [x] B5 新方案取代旧方案：同一失败提交新方案时，在同一事务内取代旧方案；返回的决定引用严格对应这次展示的方案
- [x] B6 通用入口与失败认领：通用上传和采用绑定 `itemId + failedAttemptId + expectedRevision`，并在正式写入事务内检查已有认领；后到的操作返回胜出的结果，不再写图
- [x] B7 画风身份：区分派发时的正式画风 `styleRef` 与实际冻结的 `styleSnapshotRef`；生产端、门禁、过期计算统一用前者；正式采用时核对画风与基准，依据已经变化的候选只保留、不能采用；用真实绘图链路覆盖 S41
- [x] M4 修订 0 的失败：失败产生端保留目标的完整身份和绘制依据；对还没有正式资产的拒绘，批准、重试和占位都能处理
- [x] M5 迟到批准：原图重试胜出后，迟到的改画面批准按失败身份查出已有认领，回显实际选择和进度；败方提案失效，不产生重复决定

## Check

`NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k1-decisions.test.ts tests/unit/v8/k5-queue.test.ts tests/unit/v8/k6-attempts.test.ts tests/unit/v8/k6-publication.test.ts tests/unit/v8/k3-board.test.ts` → 全绿（on base: fails：B1–B7、M4、M5 的复现断言尚不存在，或者按报告的复现步骤会失败）

## Progress

- 实现：Slack `#shizuku-dots` 的 dot2 用 Astra Persistent 子任务完成，补丁基于 `4957a55b`。九项都先在基线上复现，修复后通过。白名单外有两份测试（`agent-crew-contract`、`assets-formal`），经批准只加了返回类型判断。
- 本机合并：叠在 60（`e8ea5244`）之上，三方应用没有文本冲突。有一处语义冲突：59 的 B1 用例用作品 ID 打开导入会话，而 60 的 M2 修复后只认真实的 `importId`。已把用例改为先读 `bibleAssets.sourcePage`，用其中的 `anchor.importId` 打开会话；调度器仍会复用这条会话，B1 原本的场景不变。
- Check after: 在本机无头 Xvfb 上运行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries`、七组定向测试（k1-decisions、k5-queue、k6-attempts、k6-publication、k3-board、k2-sessions、k1-outline），以及完整的 `playwright.v8.config.ts`：
  - `.workflow/evidence/v8-rebuild/59/check.log`：`exit=0`，vitest 共 1720 项，定向测试共 79 项，全部通过
  - `.workflow/evidence/v8-rebuild/59/suite.log`：`exit=0`，v8 E2E 19 项全部通过
  - `.workflow/evidence/v8-rebuild/59/acceptance-map.md`：九项都写明了实现与断言所在的行
- Review: waived - 关口返工由 G2 第 2 轮核对修复差异; user, 2026-12-15
