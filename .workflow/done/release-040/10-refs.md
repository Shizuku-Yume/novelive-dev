# 10: 改名和改台词保留实际用图引用

**Effort:** release-040
**Blocked by:** None
**Task type:** bugfix
**Covers:** W10
**Files:** packages/creator/src/domain/script/store.ts
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k6-publication.test.ts` → 定向检查通过 (on base: passes)
**Base commit:** e4ba3d8671309952c3a5355f59a2425f92e9b1b1

- [x] 统一名牌与改台词时保留编译后的完整引用。当前剧本的简写按实际造型解析，不为旧版数据另设分支。
- [x] 真实入口与异常路径均保留收据。

## Progress

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/final23-check.log`。
- Review: pass (base e4ba3d8671, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/k6-publication.test.ts` 等 15 文件 215 项通过。改台词后若重新发布延期，原先会把完整引用写成简写。文字修改现在只更新引用修订。名牌修改及导出核对见 continuity-next/02；12-28 决定取消对旧数据的补救。
