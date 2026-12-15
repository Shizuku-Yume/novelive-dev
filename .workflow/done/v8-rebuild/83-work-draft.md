# 83: 跨页修订

**Effort:** v8-rebuild
**Blocked by:** 79
**Covers:** W4
**Files:** `packages/ui/src/features/settings/Creation.tsx`, `packages/ui/src/features/settings/drafts.ts`, `tests/e2e-v8/g4-settings.spec.ts`
**Read first:** `.workflow/evidence/v8-rebuild/gates/G4-recheck.md`
**Check:** `pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/g4-settings.spec.ts` → 真实写入与回读一致 (on base: 未覆盖 G4 复检场景)
**Base commit:** b72af4ddcd374fb5d359c1cbbf863a72dd931e53

- [x] 同作两页依次保存各自修改，不覆盖外部变更，不丢草稿。

## Progress

- Check after: 类型、构建、K7 7/7、Electron 5/5，双向跨页保存与外部冲突保留均通过（83/check.log）。
- Review: waived - 按指定关口集中进行 G4 修复复核; user, 2026-12-15
