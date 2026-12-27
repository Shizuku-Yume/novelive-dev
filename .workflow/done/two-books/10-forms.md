# 10: 纸条、内心、报幕的不同呈现

**Effort:** two-books
**Blocked by:** None
**Covers:** W6
**Files:** packages/player/src/text/, tests/unit/player-stage.test.ts
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md，04-read 的冻结问题
**Check:** `pnpm test tests/unit/player-stage.test.ts` → 专项通过 (on base: passes)
**Base commit:** 3b7f43a36f1b1162a453f82d89d3b7f57970b934

- [x] 文字语义通过明确的已有或新增标记表达，不靠猜测。兼容纸笺、四语、翻页、大字号、读档和主题。
- [x] 保留实际入口与复核回执；成片效果未经盲评净胜不默认，不改原工程，不加隐性出图请求。

## Progress

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
- Check after: `pnpm test tests/unit/player-stage.test.ts` 通过。e1 选独立书信与右对齐署名，e2 心声原灰斜体胜，未采用新心声。整句旁白形式桌面入口通过，含空草稿重开、大字分页。四种语言、旧文本和自定义样式兼容。
- Review: pass (base 3b7f43a36f1b1162a453f82d89d3b7f57970b934, reviewer oracle)
