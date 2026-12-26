# 02: 环境色与人物落地感

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W1, W2
**Files:** packages/player/src/stage/lighting.ts, packages/player/src/stage/lighting.test.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test packages/player/src/stage/renderer.test.ts` → 专项通过 (on base: passes，7 项)
**Base commit:** 2c672398d2e8db0293e7b4f031adc4fd8a4351b0

- [x] 背景实图只取一次可复用的亮度与主色依据；仅轻调人物，不改变原贴图或缓存中的原件。按可见身体与地面关系判断接触阴影，半身裁切不能在屏幕底部硬画一团。
- [x] 分开比校色和阴影，再看组合。月夜、黄昏田野、室内暖光、白昼、快速换景和 CG 分别检验；关闭恢复原色，衣服和脸部可读。

本地对照：`tracks.light`。按每场的正文拍号（从 1 起，含首尾）取窗，预先恢复继承状态：

- `31a63dc6` · 14–17
- `94538e11` · 1–5
- `508d1251` · 1–6
- `a6442455` · 1–4
- `c412696e` · 13–17
- `7fc5342b` · 6–10
- `5bc7d3b8` · 1–4
- `ff658058` · 3–8

独立树可临时接入播放器做原版/候选对照；正式渲染器只由 06 统一接入。未胜保留原版，提交判因而不是未使用的代码。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test packages/player/src/stage/renderer.test.ts` 通过。实景 8 窗，环境校色 4 胜 1 负 3 平；阴影无一窗改善，未加入。见 decisions.json。
- Review: pass (base 2c672398d2e8db0293e7b4f031adc4fd8a4351b0, reviewer oracle)
