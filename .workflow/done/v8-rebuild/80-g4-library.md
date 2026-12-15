# 80: 新建入口与安装预览

**Effort:** v8-rebuild
**Blocked by:** 68, 69, 73, 74
**Covers:** W4
**Files:** `tests/e2e-v8/g4-library.spec.ts`，library/Library.tsx、create、install、V8Shell、routes/registry、settings/SettingsPage.tsx 仅返回目标、四语 library/create/install、安装预览宿主契约、
**Read first:** `.workflow/evidence/v8-rebuild/gates/G4.md` 第 7、10 项，`DESIGN.md`
**Check:** `pnpm typecheck && pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/g4-library.spec.ts` → 实际操作与重读一致 (on base: 独立场景不存在，见 G4 复现)
**Base commit:** e23c22ec0dfea0db8220f19145a133ae5b77d145

- [x] 无模型直接去设置，按钮和 Esc 一致返回；有封面用真实包图。设置页表单另单，不改其草稿行为。
- [x] 实机核对关联页面，修复 G4 第 7、10 项，不跳过现有行为断言。

## Progress

- Check after: K8 分享 3/3，修复 Esc 捕获旧路由后 typecheck、构建及 Electron 10/10（80/fixed.log）。
- Review: waived - 按指定关口集中进行 G4 修复复核; user, 2026-12-15
