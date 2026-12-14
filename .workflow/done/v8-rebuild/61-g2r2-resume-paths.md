# 61: G2 第 2 轮遗留：未知图片请求阻断贯通、单图成功不误报完成、接续使用冻结画风

**Effort:** v8-rebuild
**Blocked by:** 59, 60
**Covers:** W2
**Delivers:** 修完 G2 第 2 轮的新 blocking N1、N2、N3；20 等 61 合入并经主会话本机复查后再放行
**Files:** `packages/creator/src/crew/workflow/**`（`plan/**`、`steps/{review,check}/**` 除外，归 22）、`packages/creator/src/domain/{execution,assets}/**`、`packages/creator/src/crew/tools/art/**`、`packages/creator/src/app/services/scheduler-events.ts`、`packages/creator/src/app/handlers/{assets,decisions}.ts`、`tests/unit/v8/{k5-queue,k6-attempts,k6-publication}.test.ts`、`tests/fixtures/v8-k6.ts`
**Read first:** `.workflow/evidence/v8-rebuild/gates/G2-round2.md` 第 3 节 N1–N3（含依据、位置、仓库内的复现步骤和修正方向）；`.workflow/specs/v8-rebuild.md` 74–87、125、256–261、371–372 行；`.workflow/research/ux-direction-v7.md` K5、K6
**Base commit:** 5dd024deb1ced18ae971610059b917418179c1fb

每条都先按报告里的复现步骤写断言：修复前失败，修复后通过。

- [x] N1 未知请求：所有制作入口都按实际绘制目标检查有没有未核实的请求，常规制作收集的图片也要查。改画面的单图停止时，即使同时有一条 held 的常规制作，重启后 `crew.resume` 也不会重发同一张图。明确重试（`crew.request.retry`）只解除对应请求及其尝试的阻断，原任务能接着做，不影响其他图片。
- [x] N2 不误报完成：单图交付只结清这一张图。作品状态和通知由剩余必需成果、门禁和制作需求决定。首章试玩没确认、或者还有别的失败图时，不进入 `done`，也不发「全部章节制作完成」。
- [x] N3 冻结画风：原任务接续时使用持久化冻结的实际绘制输入，不从当前设定重建，也不覆盖历史快照；执行记录与实际请求的输入一致。正式依据变更导致尝试失效时，同步结束对应的执行，保留旧认领的回执，并把仍缺件的目标交回可处理的事项；失效的执行不再提供恢复入口。

## Check

`NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k5-queue.test.ts tests/unit/v8/k6-attempts.test.ts tests/unit/v8/k6-publication.test.ts` → 全绿（on base: fails：N1–N3 的复现断言按报告步骤失败）

## Progress

- 实现：Slack `#shizuku-dots` 上的 dot2，用 Astra Persistent 子任务完成，补丁基于 `0c033472`，改动 14 个文件，没有超出白名单。
- Check after: 本机无头 Xvfb 上运行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries`，以及 k5-queue、k6-attempts、k6-publication 三组定向测试，都退出 0（vitest 1726 项、定向 49 项）；完整 v8 E2E 19/19。
- 复查（代替第 3 轮评审）：把 61 的测试放到基线 `0c033472` 上，N1 的 3 条、N2 的 2 条、N3 的 2 条复现用例全部失败；打上补丁后全部通过。
- 证据：`.workflow/evidence/v8-rebuild/61/{check,suite}.log`、`acceptance-map.md`
- Review: waived - 主会话本机复跑 N1-N3 复现断言代替第 3 轮评审（decisions 2026-12-15）; user, 2026-12-15
