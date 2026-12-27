# 17: 只在事件中出现的造型

**Effort:** two-books
**Blocked by:** None
**Covers:** W6
**Files:** packages/creator/src/domain/gates/visual.ts, tests/unit/v8/assets-formal.test.ts
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md，04-read 的冻结问题
**Check:** `pnpm test tests/unit/v8/assets-formal.test.ts` → 专项通过 (on base: passes)
**Base commit:** 3b7f43a36f1b1162a453f82d89d3b7f57970b934

- [x] 资料阶段标明只用于事件的形态，站姿门禁只取能站立的造型，保留服装本身及正常换装。
- [x] 保留实际入口与复核回执；成片效果未经盲评净胜不默认，不改原工程，不加隐性出图请求。

## Progress

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
- Check after: `pnpm test tests/unit/v8/assets-formal.test.ts` 通过。设定集区分“还没画”与“仅用于事件”。原造型副本两套降到一套站姿。二审确认 CG 取指定衣着而非身份图常服、旧事件立绘不混入合并。bible-event-costume 亮暗和首章、样片回归通过。
- Review: pass (base 3b7f43a36f1b1162a453f82d89d3b7f57970b934, reviewer oracle)
