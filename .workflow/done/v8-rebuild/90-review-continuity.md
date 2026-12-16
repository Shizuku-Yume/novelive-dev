# 90: 自定义检查与导演前置时保持复审稿

**Effort:** v8-rebuild
**Task type:** bugfix
**Blocked by:** 89
**Covers:** W2, W4
**Files:** `packages/creator/src/crew/workflow/`, `tests/e2e-v8/review-resume.spec.ts`, `tests/e2e-v8/support/review-resume-models.ts`, `tests/unit/v8/review-resume-fix.test.ts`
**Check:** `pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/review-resume.spec.ts`，覆盖复审后同会话自定义检查与导演前置人工确认，保留改稿、无新增编剧生成 (on base: fails at 缺少这两条路径；原 11 项均已实跑)
**Base commit:** 23fb4285a559f76a4607a66bdbc3bbd6b6051e33

- [x] 同章审稿员执行自定义检查不能覆盖已完成复审凭据；显式重做、规则与预设变更仍生效。
- [x] 支持的导演前置流程中，交接恢复任务与实际审稿步骤一致，不按写作或视觉阶段猜测。

## Progress

- Check before: 5c805eab 集成复核定位 `canReuseSessionStep` 受最后一次自定义检查影响，`phaseSteps` 按导演步骤分段而复审状态仅在写作段可见。
- Check after: e5f74045 — 类型、严格 lint、构建及真实 Electron 13/13，复审后同会话检查和导演前置人工确认均保留用户台词，无新增编剧调用。RC7 解包后单改标题复审、首章发布、试玩进度回读均成立。见 90/check.log、51/offline-rc7-title.log。
- Review: pass (base 23fb4285, reviewer oracle) — 两条已复现的跨步骤覆盖问题均已关闭。
