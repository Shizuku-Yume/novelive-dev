# 01: 审稿交接与原句绑定

**Effort:** visible-changes
**Blocked by:** None
**Covers:** W1
**Files:** packages/creator/src/crew/tools/review.ts, packages/creator/src/crew/workflow/steps/review.ts, packages/creator/src/crew/roles/prompts/reviewer.md, packages/creator/src/domain/screening/, tests/unit/v8/
**Read first:** .workflow/specs/visible-changes.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/review-fixes.test.ts tests/unit/v8/review-routing.test.ts` → 专项通过 (on base: passes)
**Base commit:** 102536b8d943eb58fc660e84fc0bc1856be105bf
**Status:** active

- [ ] 审稿保留原作写明的改变及场号、行号；安静场可空。跨场同号互不串用，改稿后不沿用旧句事实。
- [ ] 声明只作交接，不改剧本，不把回忆、假设或语气当事实；补交、修订、重开复用原有记录。
- [ ] 从叙述中提取确实进场的人及首个可见行号，和剧本已有的具名台词按身份合并。把明确画外及延迟揭示的语境交给导演，不能仅凭出现名字认定人物在场。

## Progress

- Check before: 102536b8d9，`.workflow/evidence/unattended/state-base.log`。
