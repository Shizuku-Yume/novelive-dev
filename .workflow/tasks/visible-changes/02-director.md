# 02: 导演逐条回应并优先复用

**Effort:** visible-changes
**Blocked by:** None
**Covers:** W2
**Files:** packages/creator/src/crew/workflow/steps/direct.ts, packages/creator/src/crew/tools/art/direct.ts, packages/creator/src/crew/roles/prompts/director.md, tests/unit/v8/
**Read first:** .workflow/specs/visible-changes.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direct-facing.test.ts tests/unit/v8/expression-planning.test.ts` → 专项通过 (on base: passes)
**Base commit:** 102536b8d943eb58fc660e84fc0bc1856be105bf
**Status:** active

- [ ] 导演对每条选择变体、人物或姿势、事件插画、校色、进出场，或说明为何保留文字；缺项定点补交，不因一句变化总画一张图。
- [ ] 只动本次场，尊重手动编排和旧工程。优先复用、用可见变化验证交付，不按句子关键词或书名分支。

## Progress

- Check before: 102536b8d9，`.workflow/evidence/unattended/state-base.log`。
