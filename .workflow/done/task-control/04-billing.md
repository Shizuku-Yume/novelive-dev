# 04: 在途的付费请求与恢复

**Effort:** task-control
**Blocked by:** None
**Covers:** W4
**Read first:** .workflow/specs/task-control.md
**Check:** `pnpm test tests/unit/image-error-retry.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/task-control/base.log)
**Base commit:** a79071507b3b6c3a3a9f723bb874426ed4009a51

- [x] 拒绝、未知与本地交付分别处理，已发不盲重试，未发按新要求执行。

## Progress

Review: blocked (base a79071507b) — 手动出图应恢复已存回执；流水线主视觉等槽期间要接收纠正；带受理号的明确拒绝不能误入等待确认。

Check after: image-error-retry.test.ts 通过，25 个相关文件 501 项通过。同目标手动生成、排队的主视觉、明确拒绝、已受理、回执后下载和本地交付分别验证。停止后从队列按请求同意，未继续制作前未新派图。 Electron 实际运行 11 条路径，使用本地模型端点。证据见 .workflow/evidence/task-control/ 的 final-units.log、final-electron.log、verified-shots/、typecheck.log、lint.log、boundaries.log。

Review: pass (base a79071507b, reviewer oracle)；design-advisor 实拍复核通过。
