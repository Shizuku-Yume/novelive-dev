# 61: G2 第 2 轮遗留：未知图片请求阻断贯通、单图成功不误报完成、接续使用冻结画风

**Effort:** v8-rebuild
**Blocked by:** 59, 60
**Covers:** W2
**Delivers:** 修完 G2 第 2 轮的新 blocking N1、N2、N3；20 等 61 合入并经主会话本机复查后再放行
**Files:** `packages/creator/src/crew/workflow/**`（`plan/**`、`steps/{review,check}/**` 除外，归 22）、`packages/creator/src/domain/{execution,assets}/**`、`packages/creator/src/crew/tools/art/**`、`packages/creator/src/app/services/scheduler-events.ts`、`packages/creator/src/app/handlers/{assets,decisions}.ts`、`tests/unit/v8/{k5-queue,k6-attempts,k6-publication}.test.ts`、`tests/fixtures/v8-k6.ts`
**Read first:** `.workflow/evidence/v8-rebuild/gates/G2-round2.md` 第 3 节 N1–N3（含依据、位置、仓库内的复现步骤和修正方向）；`.workflow/specs/v8-rebuild.md` 74–87、125、256–261、371–372 行；`.workflow/research/ux-direction-v7.md` K5、K6
**Base commit:** 5dd024deb1ced18ae971610059b917418179c1fb
**Status:** active

每条都先按报告里的复现步骤写断言：修复前失败，修复后通过。

- [ ] N1 未知请求：所有制作入口都按实际绘制目标检查有没有未核实的请求，常规制作收集的图片也要查。改画面的单图停止时，即使同时有一条 held 的常规制作，重启后 `crew.resume` 也不会重发同一张图。明确重试（`crew.request.retry`）只解除对应请求及其尝试的阻断，原任务能接着做，不影响其他图片。
- [ ] N2 不误报完成：单图交付只结清这一张图。作品状态和通知由剩余必需成果、门禁和制作需求决定。首章试玩没确认、或者还有别的失败图时，不进入 `done`，也不发「全部章节制作完成」。
- [ ] N3 冻结画风：原任务接续时使用持久化冻结的实际绘制输入，不从当前设定重建，也不覆盖历史快照；执行记录与实际请求的输入一致。正式依据变更导致尝试失效时，同步结束对应的执行，保留旧认领的回执，并把仍缺件的目标交回可处理的事项；失效的执行不再提供恢复入口。

## Check

`NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k5-queue.test.ts tests/unit/v8/k6-attempts.test.ts tests/unit/v8/k6-publication.test.ts` → 全绿（on base: fails：N1–N3 的复现断言按报告步骤失败）
