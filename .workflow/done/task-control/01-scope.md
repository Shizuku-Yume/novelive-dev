# 01: 对话权限与受限执行

**Effort:** task-control
**Blocked by:** None
**Covers:** W1
**Read first:** .workflow/specs/task-control.md
**Check:** `pnpm test tests/unit/v8/k2-sessions.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/task-control/base.log)
**Base commit:** a79071507b3b6c3a3a9f723bb874426ed4009a51

- [x] 真实工具只执行当前授权动作，恢复与口头决定不能扩权。

- [x] 恢复首个请求等待期间，摘要绑定新执行，历史条目仍指向原执行。插话不会被过期身份误拒。

## Progress

Review: blocked (base a79071507b) — 过期插话不得变为新委托；别名不能改动相邻行称谓，延后委托不能提前修改权限。

Review: blocked (base a79071507b) — 恢复时旧条目身份可能遮住当前执行。创作者授权直接修复，不增加步骤。

Check after: v8/k2-sessions.test.ts 通过，25 个相关文件 501 项通过。工具端核对同章、同场、版本和实际句号；校验别名、口头审批、付费转派、过期和恢复第一轮插话。 Electron 实际运行 11 条路径，使用本地模型端点。证据见 .workflow/evidence/task-control/ 的 final-units.log、final-electron.log、verified-shots/、typecheck.log、lint.log、boundaries.log。 绘图子任务执行中，插话仍归到发起对话的执行；重开后保持已收窄权限。

Review: pass (base a79071507b, reviewer oracle)
