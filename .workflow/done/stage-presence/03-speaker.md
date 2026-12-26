# 03: 说话人与听者主次

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W1, W2
**Files:** packages/player/src/stage/speaker.ts, packages/player/src/stage/speaker.test.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test packages/player/src/stage/state.test.ts` → 专项通过 (on base: passes，11 项)
**Base commit:** 2c672398d2e8db0293e7b4f031adc4fd8a4351b0

- [x] 只用已解析的说话人身份与可见图层。轻压暗听者和说话人视觉前移分开比较，不影响站位数据、指针命中和手动焦点。
- [x] 对照快速交替、旁白、内心、画外音、单人及第三者反应。不能辨认说话者就不动；频繁闪烁或抢走听者反应即否决。

本地对照：`tracks.speaker`。按每场的正文拍号（从 1 起，含首尾）取窗，预先恢复继承状态：

- `80820017` · 2–8
- `6a0e683c` · 1–6
- `630de498` · 18–24
- `785602c6` · 4–9
- `08ab5fa5` · 4–9
- `1e7e9fe3` · 1–5
- `51d51504` · 2–7
- `5bc7d3b8` · 1–4

独立树可临时接入播放器做原版/候选对照；正式渲染器只由 06 统一接入。未胜保留原版，提交判因而不是未使用的代码。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test packages/player/src/stage/state.test.ts` 通过。听者明暗 5 胜 0 负 3 平，前移 8 平。另测快速切换，既有旁白、单人、CG 和手动镜头不强调说话人。
- Review: pass (base 2c672398d2e8db0293e7b4f031adc4fd8a4351b0, reviewer oracle)
