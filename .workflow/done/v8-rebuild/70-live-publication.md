# 70: 剧本交付后刷新当前游玩章节

**Effort:** v8-rebuild
**Blocked by:** 40, 48
**Covers:** W4
**Files:** `packages/creator/src/app/handlers/editor.ts`、`packages/creator/src/domain/{publication,impact}/**`、`tests/unit/v8/k4-*.test.ts`、`tests/e2e-v8/support/hot-playback.ts` 与独立热更 spec
**Read first:** `.workflow/specs/v8-rebuild.md` §8、八，`.workflow/evidence/v8-rebuild/runbook/followups.md` 40
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k4-drafts.test.ts tests/unit/v8/k4-contract-gaps.test.ts && pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/live-publication.spec.ts` → 舞台原地更新 (on base: 40 实测无变更事件，独立 spec 不存在)
**Base commit:** 655f6b92c89bf72c589f2ecd0c9d20070c8d9f51

- [x] 实际文字修改交付后广播新发布，播放器不离开当前章句即更新；重放同一提交不重复通知。
- [x] 已有可用素材的表情替换和删句在可编译、满足发布要求时刷新；有缺件或下游未完成保留旧发布，不提前通知。验证当前句被删除时的既有定位规则。

## Progress

- Check after: d436b69e — typecheck、K4 20/20、构建通过，live-publication、script 和 script-source 共 5/5；另测 player 3/4，快读后存档面板未打开，已交 68 联合核验。见 70/fixed.log。
- Review: waived - 指定关口集中复核，G4 验收跨屏行为; user, 2026-12-15
