# 77: 队列与真实动作

**Effort:** v8-rebuild
**Blocked by:** 68, 69, 73, 74
**Covers:** W4
**Files:** `tests/e2e-v8/g4-queue.spec.ts`，queue、studio/{Studio,Crew,ChapterChain}、library/BookCard、对应 creator 执行与看板投影、四语 studio/queue、
**Read first:** `.workflow/evidence/v8-rebuild/gates/G4.md` 第 4、5、11 项，`DESIGN.md`
**Check:** `pnpm typecheck && pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/g4-queue.spec.ts` → 实际操作与重读一致 (on base: 独立场景不存在，见 G4 复现)
**Base commit:** e23c22ec0dfea0db8220f19145a133ae5b77d145

- [x] 真实排队停止、优先与恢复、结果不明确认后显式重试只在队列、真实动作投影
- [x] 实机核对关联页面，修复 G4 第 4、5、11 项，不跳过现有行为断言。

## Progress

- Check after: 类型、边界、构建、队列及四语 30/30；真实 Electron 9/9，确认后只恢复指定请求（77/check.log）。
- Review: waived - 按指定关口集中进行 G4 修复复核; user, 2026-12-15
