# 04: 让菜单融在舞台里

**Effort:** edition-readiness
**Blocked by:** 01
**Covers:** W4
**Files:** packages/ui/src/features/player/, packages/ui/src/
**Read first:** .workflow/specs/edition-readiness.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/player-preferences.test.ts` → 专项通过 (on base: passes)
**Base commit:** cf5bf4483634c6ab35fa69f9abef624203f1946f
**Status:** active

- [ ] 从舞台打开菜单、存读档、目录和设置不闪白，仍可辨识焦点和禁用项；返回原位置，主题只作用于播放器覆盖层，保留作品样式覆盖。
- [ ] 复用暗色控件变量，覆盖层、焦点、通知及作品自定义皮肤分别核对。

## Progress

- Check before: cf5bf4483，`.workflow/evidence/next/Q12-base.log`。
