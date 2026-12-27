# 22: 只在目标作品可用时从完本页进入故事

**Effort:** two-books
**Blocked by:** 13
**Covers:** W7
**Files:** packages/ui/src/features/player/, packages/ui/src/features/story/, tests/e2e-v8/player.spec.ts
**Read first:** .workflow/specs/two-books.md，13 的修订
**Check:** `pnpm test tests/unit/player-reload.test.ts` → 专项通过 (on base: passes)

- [ ] 已确认绑定的工程和可用安装包能进入故事，从第一章播放到结尾再返回仍续在原作品末句。
- [ ] 临时未绑定工程不显示入口，不探写、不自动记住，不把目录打开成功当成目标作品已绑定。保留重看、回书库。

## Progress

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
