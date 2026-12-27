# 02: 导演逐条回应并优先复用

**Effort:** visible-changes
**Blocked by:** None
**Covers:** W2
**Files:** packages/creator/src/crew/workflow/steps/direct.ts, packages/creator/src/crew/tools/art/direct.ts, packages/creator/src/crew/roles/prompts/director.md, tests/unit/v8/
**Read first:** .workflow/specs/visible-changes.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direct-facing.test.ts tests/unit/v8/expression-planning.test.ts` → 专项通过 (on base: passes)
**Base commit:** 102536b8d943eb58fc660e84fc0bc1856be105bf

- [x] 导演对每条选择变体、人物或姿势、事件插画、校色、进出场，或说明为何保留文字；缺项定点补交，不因一句变化总画一张图。
- [x] 只动本次场，尊重手动编排和旧工程。优先复用、用可见变化验证交付，不按句子关键词或书名分支。
- [x] 接入 05 的人物归属检查。具名说话人和新登场人物逐一安排上台、入插画或群像、明确画外；无立绘的配角用名字条加清场或压暗，避免观众认错人。多人换人时新来者先独占一拍。
- [x] 省图看是否交代关键信息，不按拍数删图。《封神》326 句 23c09921/d5b2 偷伞失手只占一拍，两位读者都评为最喜欢的画面。保留这一拍和情节上真正需要的变化。

## Progress

- Check before: 102536b8d9，`.workflow/evidence/unattended/state-base.log`。
- Check after: `pnpm test tests/unit/v8/direct-facing.test.ts tests/unit/v8/expression-planning.test.ts` 及跨场补交、重开、多人进场、手写滤镜保留专项通过。五书七章 1,038 句通过真实分镜工具；见 `.workflow/evidence/visible/{log/dir7.log,log/offline6.log,runs/paid/receipts}`。
- Review: pass (base 7e9bfcff4, reviewer oracle)
