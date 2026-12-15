# 79: 设置草稿和学习来源

**Effort:** v8-rebuild
**Blocked by:** 68, 69, 73, 74
**Covers:** W4
**Files:** `tests/e2e-v8/g4-settings.spec.ts`，settings、writer、studio/StudioDialog.tsx、四语 settings/writer、creator 规则来源与契约、
**Read first:** `.workflow/evidence/v8-rebuild/gates/G4.md` 第 8、9 项，`DESIGN.md`
**Check:** `pnpm typecheck && pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/g4-settings.spec.ts` → 实际操作与重读一致 (on base: 独立场景不存在，见 G4 复现)
**Base commit:** e23c22ec0dfea0db8220f19145a133ae5b77d145
**Status:** active

- [ ] 按作用域切换保留未保存设置，不强制保存；快捷作品设置复用继承语义。真实首章编辑来源及引用，普通成员规则不冒充学习。
- [ ] 实机核对关联页面，修复 G4 第 8、9 项，不跳过现有行为断言。
