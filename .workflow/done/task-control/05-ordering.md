# 05: 调度顺序与联合验收

**Effort:** task-control
**Blocked by:** None
**Covers:** W5
**Read first:** .workflow/specs/task-control.md
**Check:** `pnpm test tests/unit/agent-crew-runtime.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/task-control/base.log)
**Base commit:** a79071507b3b6c3a3a9f723bb874426ed4009a51

- [x] 读批并发有序，依赖写入先完成，插话、停止及恢复通过真实入口。

## Progress

Review: blocked (base a79071507b) — 暂停不能因待处理插话而被误拦。

Check after: agent-crew-runtime.test.ts 通过，25 个相关文件 501 项通过。Pi 只读批次并行，按发起顺序回传；混合读写等到前项提交，独立图片继续共用并发池。等待中的图片可被纠正撤下，已受理的同批图片保留。 Electron 实际运行 11 条路径，使用本地模型端点。证据见 .workflow/evidence/task-control/ 的 final-units.log、final-electron.log、verified-shots/、typecheck.log、lint.log、boundaries.log。

Review: pass (base a79071507b, reviewer oracle)
