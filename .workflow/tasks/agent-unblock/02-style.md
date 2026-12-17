# 02: 让选中的画风样本参与实际绘制

**Effort:** agent-unblock
**Task type:** bugfix
**Blocked by:** None
**Files:** packages/creator/src/import/, packages/creator/src/app/host/style-library.ts, packages/creator/src/crew/tools/art/style-input.ts, packages/creator/src/domain/assets/
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-import.test.ts` → 原有和新增故障回归通过 (on base: passes, 6 项，未覆盖本次缺口)

- [ ] 新建及已有只记录选择的作品能按选库取得已确认样本，实际发出参考字节；不选库不自动使用。
- [ ] 尊重参考上限、必选图优先及重试冻结，不覆盖作者设置。

## Progress

- Check before: 用户已选库但仅保存 visualIdea.styleId；作品缺 styleReference，主视觉快照为零张。
