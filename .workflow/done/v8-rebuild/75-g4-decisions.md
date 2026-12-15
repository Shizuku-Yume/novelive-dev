# 75: 决定与通知

**Effort:** v8-rebuild
**Blocked by:** 68, 69, 73, 74
**Covers:** W4
**Files:** `tests/e2e-v8/g4-decisions.spec.ts`，sessions/Timeline.tsx、alerts、review、四语 sessions/alerts/review、
**Read first:** `.workflow/evidence/v8-rebuild/gates/G4.md` 第 1 及 6 的完成通知部分 项，`DESIGN.md`
**Check:** `pnpm typecheck && pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/g4-decisions.spec.ts` → 实际操作与重读一致 (on base: 独立场景不存在，见 G4 复现)
**Base commit:** e23c22ec0dfea0db8220f19145a133ae5b77d145

- [x] 真实选择提交与回执，通知直达具体对象；完成走续玩只传 workId，章节就绪才指定 chapterId
- [x] 实机核对关联页面，修复 G4 第 1 及 6 的完成通知部分 项，不跳过现有行为断言。

## Progress

- Check after: 类型、构建、四语 7/7；真实 Electron 审阅、决定、通知及会话 8/8（75/check.log）。
- Review: waived - 按指定关口集中进行 G4 修复复核; user, 2026-12-15
