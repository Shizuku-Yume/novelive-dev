# 05: 登退场、待机与换脸连续性

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W1, W2
**Files:** packages/player/src/stage/motion.ts, packages/player/src/stage/motion.test.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test packages/player/src/stage/snapshot.test.ts` → 专项通过 (on base: passes，4 项)
**Base commit:** 2c672398d2e8db0293e7b4f031adc4fd8a4351b0

- [x] 先消除表情交叉淡化时身体短暂透底，再分别比较进退场和低幅待机。沿用现有时序，不能移动正文、妨碍点击或叠加手工动作。
- [x] 拍摄动作前、中、后；验快进、后台、暂停、回看、跳章、同帧镜头与立绘切换。减少动态时禁自动位移及待机，恢复状态不重放一次性动作。

本地对照：`tracks.motion`。按每场的正文拍号（从 1 起，含首尾）取窗，预先恢复继承状态：

- `923ed1c7` · 7–11
- `b2d902d6` · 10–14
- `0de011ef` · 8–12
- `604b300c` · 4–10
- `08ab5fa5` · 4–8
- `5bc7d3b8` · 1–4
- `ff658058` · 2–8
- `1e7e9fe3` · 1–5

独立树可临时接入播放器做原版/候选对照；正式渲染器只由 06 统一接入。未胜保留原版，提交判因而不是未使用的代码。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test packages/player/src/stage/snapshot.test.ts` 通过。换脸复测 1 窗两次均胜，7 窗无变化。Canvas 12 帧、WebGL2 6 帧躯干偏移为零。入场 3 负、退场各 1 胜负、待机 8 平，均不引入。
- Review: pass (base 2c672398d2e8db0293e7b4f031adc4fd8a4351b0, reviewer oracle)
