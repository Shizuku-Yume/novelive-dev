# 22: 按入库立绘登记朝向与非对称

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W1, W2
**Files:** packages/creator/src/crew/workflow/steps/inspect.ts, packages/creator/src/domain/bible/, packages/format/src/model/bible.ts, packages/ui/src/features/bible/
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/portrait-review.test.ts` → 专项通过 (on base: passes)
**Base commit:** ccba2418e7570829e4442a566241f151a3244869

- [x] 沿用现有视觉验收记录左右、正面或不确定，以及非对称与否；无视觉结果时如实留空，不加一次隐性付费。创作者可以手动核正，换图后按实际内容身份判断。
- [x] 验证入口、旧版兼容、重试和作用范围；不镜像、不新增未确认的付费请求。

## Progress

- Check before: 1046b68da，五个专项 67 项通过。见 `.workflow/evidence/stage-presence/new-base.log`。
- Check after: `pnpm test tests/unit/v8/portrait-review.test.ts` 通过。跨造型引用、表情排除、人工快速校正与内容身份通过，见 followup-unit.log、identity-e2e.log。沿用验收，不额外调用视觉模型。
- Review: pass (base ccba2418e7570829e4442a566241f151a3244869, reviewer oracle)
