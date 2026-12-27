# 03: 成片检查核对状态变化

**Effort:** visible-changes
**Blocked by:** None
**Covers:** W3
**Files:** packages/creator/src/crew/tools/art/screening.ts, packages/creator/src/contract/screening.ts, packages/ui/src/features/script/, packages/ui/src/locales/, tests/unit/v8/, tests/e2e-v8/
**Read first:** .workflow/specs/visible-changes.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts` → 专项通过 (on base: passes)
**Base commit:** 102536b8d943eb58fc660e84fc0bc1856be105bf
**Status:** active

- [ ] 沿用成片检查，从草稿的真实前后拍核对改变；未变且没有有效留白理由才列出，点击定位到对应句。
- [ ] 不能用被遮住的图、无关的推镜或同图重设充数。覆盖草稿回改、跨场重号、已有留白理由与安静场，实机截图。
- [ ] 接入 05 的在场判定，区分一般缺席线索和需要处理的错认风险。用实际可见角色而非登记表，提示这一句谁在说、谁在画面里，保留一键定位。明确画外和空景不升级为问题。

## Progress

- Check before: 102536b8d9，`.workflow/evidence/unattended/state-base.log`。
