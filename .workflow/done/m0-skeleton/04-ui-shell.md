# 04: 移植共用控件与书库外壳

**Effort:** m0-skeleton
**Blocked by:** 01
**Covers:** W5, W6
**Files:** packages/ui/src/components/, packages/ui/src/styles/, packages/ui/src/shell/, packages/ui/src/pages/library/, packages/ui/src/pages/usage/, tests/e2e/m0-ui-shell.spec.ts
**Read first:** `.workflow/specs/m0-skeleton.md`、`.workflow/archive/research/handoff-defaults.md` M0、`docs/architecture.md`。
**Check:** `pnpm check && pnpm test:e2e --grep 'M0 library and usage'` → Electron 可打开空书库和用量并切换主题，无原生滚动条。
**Base commit:** a156b754a33242e59b00c194898964c99419cec0

- [x] 从原型移植设计 Tokens/控件，样式转换为 CSS Modules；不移植假数据。
- [x] 侧栏全局导航、主题、空书库/用量；由 09 提供模型设置页面。

## Progress

- Check before: 基线 a156b75 仅有空书库占位。
- Check after: 指定命令通过。[检查日志](../../archive/evidence/m0-skeleton/04-ui-check.txt)
- Real path: Electron 开发入口打开空书库、切换用量和暗色主题。[实际运行输出](../../archive/evidence/m0-skeleton/04-ui-real-path.txt) · [亮色书库](../../archive/evidence/m0-skeleton/04-library-light.png) · [暗色用量](../../archive/evidence/m0-skeleton/04-usage-dark.png)
- Review: pass (base a156b754a33242e59b00c194898964c99419cec0, reviewer Devin Review) — [PR #5](https://github.com/Yume2333/Novelive-dev/pull/5) 独立审查通过。
- PR #5 审查修复: 溢出时显示自定义滚动条，点击轨道与拖动滑块均可滚动；减少动态效果时停用淡入与平滑滚动。[复查日志](../../archive/evidence/m0-skeleton/04-scrollbar-review-check.txt) · [开发入口复验](../../archive/evidence/m0-skeleton/04-scrollbar-review-real-path.txt)
