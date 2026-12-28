# 10: 改名和改台词保留实际用图引用

**Effort:** release-040
**Blocked by:** None
**Task type:** bugfix
**Covers:** W10
**Files:** packages/creator/src/domain/script/store.ts
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k6-publication.test.ts` → 定向检查通过 (on base: passes)
**Base commit:** e4ba3d8671309952c3a5355f59a2425f92e9b1b1

- [x] 在 0.3.8 创建的副本上查明是否已有简写引用。统一名牌后改表情图仍能更新用它的章节；若旧版也有问题，一并识别旧工程简写，不串人和造型。
- [x] 真实入口与异常路径均保留收据。

## Progress

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/final23-check.log`。
- Review: pass (base e4ba3d8671, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/k6-publication.test.ts` 等 15 文件 215 项通过。真实 0.3.8 创建的工程副本改台词后，发布成功时引用仍完整；故意缺少现用图导致重发延期时，保存版本 2 的引用变为 `ada/smile` 而游玩仍是版本 1。文字修改只更新引用修订；旧版替换时按跨场造型和别名解析实际引用，真实替换只更新第一章，不动另一套衣服的第二章。记录在 `.workflow/evidence/v040/refs/{normal,deferred,legacy-final,wardrobe}.log`。
