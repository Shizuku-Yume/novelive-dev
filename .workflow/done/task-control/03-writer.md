# 03: 落笔与停止期间的插话

**Effort:** task-control
**Blocked by:** None
**Covers:** W3
**Read first:** .workflow/specs/task-control.md
**Check:** `pnpm test tests/unit/v8/k7-writer.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/task-control/base.log)
**Base commit:** a79071507b3b6c3a3a9f723bb874426ed4009a51

- [x] 连续插话、换模型与中断按有效输入取得结果。

- [x] 章节只补第二场，旧补稿被插话取代，最终补稿等锁时停止，重开仍为合格第一场加最新第二场；不重发。

## Progress

Review: blocked (base a79071507b) — 补稿重开应取回前面合格场次；仅排后续工作时，先保存已付费的有效稿。

Review: blocked (base a79071507b) — 补稿与纠正交错时旧回复可能清空合格场次。创作者选择保留已通过的场次，跳过被取代的旧回复，不增加确认步骤。

Check after: v8/k7-writer.test.ts 通过，25 个相关文件 501 项通过。恢复按实际输入顺序保留合格前场，丢弃被纠正取代的版本，最新合格稿在本地核对；等锁停止、切模型和外部修改均有回归。 Electron 实际运行 11 条路径，使用本地模型端点。证据见 .workflow/evidence/task-control/ 的 final-units.log、final-electron.log、verified-shots/、typecheck.log、lint.log、boundaries.log。 记录实际参与补场的回复编号，等待补场时收到纠正再停止，也能保留首场。

Review: pass (base a79071507b, reviewer oracle)
