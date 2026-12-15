# 74: 画风画廊、试画草稿与通知底栏

**Effort:** v8-rebuild
**Blocked by:** 45
**Covers:** W3
**Files:** `packages/ui/src/features/{styles,alerts}/**`, `packages/ui/src/shell/V8Shell.tsx`, `tests/e2e-v8/{styles,usage-share-alerts}.spec.ts` 与封面调用方
**Read first:** `.workflow/evidence/v8-rebuild/45/independent-review.md`
**Check:** `pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/74/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/styles.spec.ts tests/e2e-v8/usage-share-alerts.spec.ts` → 相关回归全绿并复核原问题 (on base: 原检查未覆盖上述复核缺陷，见复核报告)
**Base commit:** b09a8b9d35d27efd1451d420b780dce758e2ecb2

- [x] 画廊、参考图与试画按素材比例可辨；试画切标签不丢、跨画风不串。
- [x] 默认封面一致、通知固定底栏居中；三档双主题独立复核。

## Progress

- Check after: 类型、样式与构建通过，真实 Electron 画风、通知、外壳 6/6，三档双主题见 74/shots、74/check.log。
- Review: waived - 按指定关口集中审查，Recheck74 独立复查五项均已关闭（74/recheck.md）; user, 2026-12-15
