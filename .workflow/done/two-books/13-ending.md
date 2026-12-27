# 13: 区分完本与已读到最新

**Effort:** two-books
**Blocked by:** None
**Covers:** W6
**Files:** packages/ui/src/features/player/, tests/unit/player-reload.test.ts
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md，04-read 的冻结问题
**Check:** `pnpm test tests/unit/player-reload.test.ts` → 专项通过 (on base: passes)
**Base commit:** 3b7f43a36f1b1162a453f82d89d3b7f57970b934

- [x] 完本结束保留末页，可重看、回书库；未完、重读、草稿和审批照旧。独立于工程绑定；「进入故事」由 22 交付。
- [x] 保留实际入口与复核回执；成片效果未经盲评净胜不默认，不改原工程，不加隐性出图请求。

## Progress

- 修订：打开工程目录可能只成功登记部分作品，不能据此判断目标作品已绑定。结尾画面与跨页入口分开验收。

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
- Check after: `pnpm test tests/unit/player-reload.test.ts` 通过。只承担末页、重看、回书库。尾随等待与动作后恢复末页，正常完结与草稿、重看、后续章分离。ending3 两项桌面通过，标题、末句、Tab 焦点与两按钮已核对。另由 22 判断入口。
- Review: pass (base 3b7f43a36f1b1162a453f82d89d3b7f57970b934, reviewer oracle)
