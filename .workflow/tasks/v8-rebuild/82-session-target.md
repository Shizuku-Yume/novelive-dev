# 82: 引用当前会话

**Effort:** v8-rebuild
**Blocked by:** 76
**Covers:** W4
**Files:** `packages/ui/src/features/script/Script.tsx`, `tests/e2e-v8/g4-citations.spec.ts`
**Read first:** `.workflow/evidence/v8-rebuild/gates/G4-recheck.md`
**Check:** `pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/g4-citations.spec.ts` → 真实写入与回读一致 (on base: 未覆盖 G4 复检场景)
**Base commit:** b72af4ddcd374fb5d359c1cbbf863a72dd931e53
**Status:** active

- [ ] 已有同作制片草稿时引用追加至当前对象；无会话仍使用编剧，不混用其他作品。
