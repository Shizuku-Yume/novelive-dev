# 11: 不为说话归属单独翻页

**Effort:** two-books
**Blocked by:** None
**Covers:** W6
**Files:** packages/creator/src/crew/roles/, tests/unit/v8/k7-writer.test.ts
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md，04-read 的冻结问题
**Check:** `pnpm test tests/unit/v8/k7-writer.test.ts` → 专项通过 (on base: passes)
**Base commit:** 3b7f43a36f1b1162a453f82d89d3b7f57970b934

- [x] 19 句分三类，3 处省略、11 处逐项试并拍保信息、5 处保留独立；旧作和两处后置归属回归。不能按词自动删改。
- [x] 保留实际入口与复核回执；成片效果未经盲评净胜不默认，不改原工程，不加隐性出图请求。

## Progress

- 修订：11 处全做续接并非全部获胜。按 W6 以实测阅读和保意为准，长动作或对照句读不完要保留独立点击。

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
- Check after: `pnpm test tests/unit/v8/k7-writer.test.ts` 通过。对照 19 句：省 3、试并 11、独立 5。11 处中 6 处短动作紧接对白、5 处长动作和今昔反差仍独立；不为少点一次吞掉阅读时间。另去两处心声引子、移两处后置归属，合计少 13 次点击。cadence/measurements.json 有瞬显、默认速度和中途点击 66 项；七部旧作 78 处保留原文和点击。
- Review: pass (base 3b7f43a36f1b1162a453f82d89d3b7f57970b934, reviewer oracle)
