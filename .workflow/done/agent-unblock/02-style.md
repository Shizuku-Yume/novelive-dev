# 02: 让选中的画风样本参与实际绘制

**Effort:** agent-unblock
**Task type:** bugfix
**Blocked by:** None
**Files:** packages/creator/src/import/, packages/creator/src/app/host/style-library.ts, packages/creator/src/crew/tools/art/style-input.ts, packages/creator/src/domain/assets/
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-import.test.ts` → 原有和新增故障回归通过 (on base: passes, 6 项，未覆盖本次缺口)
**Base commit:** b48ed2445c527136d842b113ebc9ec59ab3e4e29

- [x] 新建及已有只记录选择的作品能按选库取得已确认样本，实际发出参考字节；不选库不自动使用。
- [x] 尊重参考上限、必选图优先及重试冻结，不覆盖作者设置。

## Progress

- Check before: 用户已选库但仅保存 visualIdea.styleId；作品缺 styleReference，主视觉快照为零张。
- Check after: 6 项通过。选库创建、重排、加入系列，离线服务实收选定样本与冻结图。 见 `.workflow/evidence/agent-unblock/checks.txt`。
- Review: blocked (base b48ed2445c527136d842b113ebc9ec59ab3e4e29) — 旧作补拷贝后还需冻结新的样本；切换画风后继续沿用上次实际所选样本。
- Check after: 受影响的 14 文件 203 项、Electron 及原请求复核见 `.workflow/evidence/agent-unblock/recheck.txt`。
- Review: pass (base b48ed2445c527136d842b113ebc9ec59ab3e4e29, reviewer oracle)
