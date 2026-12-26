# 07: 复核单拍推近是否值得保留

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W1, W2
**Files:** packages/creator/src/crew/tools/art/performances.ts, packages/creator/src/crew/workflow/steps/direct.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 专项通过 (on base: passes，13 项)
**Base commit:** 2c672398d2e8db0293e7b4f031adc4fd8a4351b0

- [x] 用新场复测已有单拍反应镜头。先以有无必要决定静止，前后画面保持一致；不另行改文字、站位、表情或灯光。
- [x] 按全部样本和实际触发子集分别计数，不把静止当胜。对照事后解释、物件转移、突然反应，若净胜不成立或安静戏误触则退回主动提案。

本地对照：`tracks.focus-recheck`。按每场的正文拍号（从 1 起，含首尾）取窗，预先恢复继承状态：

- `9912af87` · 2–8
- `fde7d106` · 8–14
- `26a173f7` · 3–8
- `55a77822` · 4–10
- `61b051eb` · 6–12
- `ce7a4530` · 1–5
- `313ca2cd` · 10–16
- `c7683609` · 2–8
- `c1e6fb9b` · 1–7
- `9e86570d` · 5–10
- `d0c04a0c` · 1–7
- `80b44ddc` · 7–13

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline-entry.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test tests/unit/v8/direction.test.ts` 通过。12 窗 2 胜 1 负 9 平，实际触发 3 窗，保持原门槛。见 focus-check.json、decisions.json。
- Review: pass (base 2c672398d2e8db0293e7b4f031adc4fd8a4351b0, reviewer oracle)
