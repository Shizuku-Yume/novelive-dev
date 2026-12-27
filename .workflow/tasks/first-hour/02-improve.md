# 02: 首屏三处等待与三处说明改进

**Effort:** first-hour
**Blocked by:** 01
**Covers:** W2
**Files:** packages/ui/src/features/create/, packages/ui/src/features/settings/
**Read first:** .workflow/specs/first-hour.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-settings.test.ts` → 专项通过 (on base: passes)
**Base commit:** 820abe04b250cb2f276f36021ed7536cb1c8af50
**Status:** active

- [ ] 用新配置和同一份书复走，逐项对比首画时间、等待、点击和必读字数。检查断网、返回、已有配置、主题和键盘；不能把多一道点击或提前付费算作优化。
- [ ] 改动按实测排序，独立视觉核对和同入口复测。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
