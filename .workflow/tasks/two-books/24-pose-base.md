# 24: 跨章姿势只用可画的底图

**Effort:** two-books
**Blocked by:** 05
**Task type:** bugfix
**Covers:** W4
**Files:** packages/creator/src/crew/tools/art/direct.ts, tests/unit/v8/pose.test.ts
**Read first:** .workflow/specs/two-books.md，05 的姿势结论
**Check:** `pnpm test tests/unit/v8/expression-planning.test.ts` → 专项通过 (on base: passes)

- [ ] 已定稿或本批实际安排的常态立绘可以做动作；另一章仅登记未画的常态，不能凭该造型一张已画的表情推定会进队列。核对实际绘制计划，不额外派图。

## Progress

- Check before: `.workflow/evidence/acting/chapter-base.log` 三项通过。二审发现登记状态不能证明已安排绘制，按同一造型的实际依赖核对。
