# 03: 缺少画面时也能试玩完整台词

**Effort:** long-run
**Blocked by:** None
**Covers:** W3
**Task type:** bugfix
**Files:** packages/creator/src/domain/publication/, packages/creator/src/crew/workflow/
**Read first:** .workflow/specs/long-run.md
**Check:** `pnpm test tests/unit/v8/k6-publication.test.ts` → 专项通过 (on base: passes)
**Base commit:** 5cfa00bc0d4198052652f3fa9bba03d9dce5369d

- [x] 关闭绘制与部分缺图都可以形成注明占位的正式章节；现有审批、无效剧本和不可用文件仍有明确处理。
- [x] 已写完原工程重试不重新生成剧本；核对缺图清单、逐章可玩和补图后的可更新性。

## Progress

- Check before: 5cfa00bc0，`.workflow/evidence/next/continuation-base.log`。
- Check after: `pnpm test tests/unit/v8/k6-publication.test.ts` 通过。未开绘制的待绘条目不在采用图登记表，原先故在编译前缺件。现只在发布副本中占位；后章补图可刷新同稿旧发布，不越过审批。单章、整卷续发均不重写、不播报付费消息。LM12 154 项与桌面 8 项、PubGate11 R2 通过。
- Review: pass (base 5cfa00bc0d4198052652f3fa9bba03d9dce5369d, reviewer oracle)
