# 02: 看完以后改三处再看

**Effort:** author-finish
**Blocked by:** None
**Covers:** W2
**Files:** packages/ui/src/features/script/, packages/ui/src/features/assets/, tests/e2e-v8/
**Read first:** .workflow/specs/author-finish.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/script-edit.test.ts` → 专项通过 (on base: passes)
**Base commit:** 8e422404fee16efb8157188e1f33bbd465a356a4

- [x] 真实走完一章，分别改一句话、一张图、一段演出，再复看。按点击、输入、等待或中断选出最绕处简化。
- [x] 记录同口径前后操作、播放落点、等待及重新打开的结果，保留草稿与正式稿边界。

## Progress

- Check before: 8e422404f，`.workflow/evidence/next/user12-base.log`。
- Check after: `pnpm test tests/unit/v8/script-edit.test.ts` 通过。原包同源的《二十年后》完整 98 句后，修改第 15 句、表情和 1.15 倍镜头。确认应用到看见改句 31→1 击；入口出现 224ms，点击后 233ms 到句、2.534 秒文字完整，读者进度哈希未变。另验两秒前置停顿。S3 实机确认预览按出场、推近、台词前后、复原对齐，无指令漏出；应用后停在第 2 场第 6 行。
- Review: pass (base 8e422404fee16efb8157188e1f33bbd465a356a4, reviewer oracle)
