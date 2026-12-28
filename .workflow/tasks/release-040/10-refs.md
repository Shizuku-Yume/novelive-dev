# 10: 改名和改台词保留实际用图引用

**Effort:** release-040
**Blocked by:** None
**Task type:** bugfix
**Covers:** W10
**Files:** packages/creator/src/domain/script/store.ts
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k6-publication.test.ts` → 定向检查通过 (on base: passes)

- [ ] 在 0.3.8 创建的副本上查明是否已有简写引用。统一名牌后改表情图仍能更新用它的章节；若旧版也有问题，一并识别旧工程简写，不串人和造型。
- [ ] 真实入口与异常路径均保留收据。

## Progress

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/final23-check.log`。
