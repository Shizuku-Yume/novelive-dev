# 03: 核对新页面的四语排版

**Effort:** author-finish
**Blocked by:** None
**Covers:** W3
**Files:** packages/ui/src/features/, packages/ui/src/locales/, tests/e2e-v8/
**Read first:** .workflow/specs/author-finish.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m5-locales.test.ts` → 专项通过 (on base: passes)
**Base commit:** 8e422404fee16efb8157188e1f33bbd465a356a4
**Status:** active

- [ ] 在简中、繁中、英文、日文下分别检查新入口，重点长句、按钮、滚动和小窗口。
- [ ] 分清有意折行、可访问的省略、真实遮挡。记录尺寸和主题，在同一环境复查。

## Progress

- Check before: 8e422404f，`.workflow/evidence/next/user12-base.log`。
