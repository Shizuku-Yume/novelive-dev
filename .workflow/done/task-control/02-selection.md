# 02: 可见的本轮限制和选段委托

**Effort:** task-control
**Blocked by:** None
**Covers:** W2
**Read first:** .workflow/specs/task-control.md
**Check:** `pnpm test tests/unit/v8/k4-contract-gaps.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/task-control/base.log)
**Base commit:** a79071507b3b6c3a3a9f723bb874426ed4009a51

- [x] Electron 选句委托可用，发送与恢复状态准确。

## Progress

Review: blocked (base a79071507b) — 发送插话时绑定执行号，延后任务沿用当前权限。

Check after: v8/k4-contract-gaps.test.ts 通过，25 个相关文件 501 项通过。Electron 在正文中选句、恢复草稿、提交后对照原句与邻句，再次选择新版本。延后委托沿用限制。 Electron 实际运行 11 条路径，使用本地模型端点。证据见 .workflow/evidence/task-control/ 的 final-units.log、final-electron.log、verified-shots/、typecheck.log、lint.log、boundaries.log。

Review: pass (base a79071507b, reviewer oracle)；design-advisor 实拍复核通过。
