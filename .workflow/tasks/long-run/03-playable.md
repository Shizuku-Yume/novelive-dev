# 03: 缺少画面时也能试玩完整台词

**Effort:** long-run
**Blocked by:** None
**Covers:** W3
**Task type:** bugfix
**Files:** packages/creator/src/domain/publication/, packages/creator/src/crew/workflow/
**Read first:** .workflow/specs/long-run.md
**Check:** `pnpm test tests/unit/v8/k6-publication.test.ts` → 专项通过 (on base: passes)
**Base commit:** 5cfa00bc0d4198052652f3fa9bba03d9dce5369d
**Status:** active

- [ ] 关闭绘制与部分缺图都可以形成注明占位的正式章节；现有审批、无效剧本和不可用文件仍有明确处理。
- [ ] 已写完原工程重试不重新生成剧本；核对缺图清单、逐章可玩和补图后的可更新性。

## Progress

- Check before: 5cfa00bc0，`.workflow/evidence/next/continuation-base.log`。
