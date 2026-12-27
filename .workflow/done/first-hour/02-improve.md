# 02: 首屏三处等待与三处说明改进

**Effort:** first-hour
**Blocked by:** 01
**Covers:** W2
**Files:** packages/ui/src/features/create/, packages/ui/src/features/settings/
**Read first:** .workflow/specs/first-hour.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-settings.test.ts` → 专项通过 (on base: passes)
**Base commit:** 820abe04b250cb2f276f36021ed7536cb1c8af50

- [x] 用新配置和同一份书复走，逐项对比首画时间、等待、点击和必读字数。检查断网、返回、已有配置、主题和键盘；不能把多一道点击或提前付费算作优化。
- [x] 改动按实测排序，独立视觉核对和同入口复测。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
- Check after: `pnpm test tests/unit/v8/k7-settings.test.ts` 通过。同机同段实跑、同样两次文字请求，未画图。扣除取证空档，启动至首屏 18.015→9.718 秒、至首句全部可见 20.442→9.747 秒；其中逐字等待约 2.427 秒降为 29 毫秒。两次模型回包都更快，但只有一组，不能全归因于产品。仍为 19 次点击、4 栏输入。说明 490→483 字，含标签总字数 763→766；无网、返回、已有配置和键盘操作已核对。证据 next/N/W2、finale10-sample-desktop.log。
- Review: pass (base 820abe04b250cb2f276f36021ed7536cb1c8af50, reviewer oracle)
