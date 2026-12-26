# 10: 作品阅读样式与可跳过的开场

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W1, W4
**Files:** packages/ui/src/features/player/PlayerPage.tsx, packages/ui/src/features/player/player.css, packages/ui/src/features/player/PlayActions.tsx
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/player-reload.test.ts` → 专项通过 (on base: passes，1 项)
**Base commit:** 2c672398d2e8db0293e7b4f031adc4fd8a4351b0

- [x] 分别为《铸剑》《波西米亚》《Re:0》做对话框、字体、色彩及开场对照，从作品提供的视觉素材或配置提取，不把书名写进逻辑。标题呈现只在主动选择时预览，不能在续读前强插一页。
- [x] 遮住书名仍能辨认不同阅读基调；读者字号、对比、速度、纸笺等显式偏好优先，四语无缺字。与原版对比，菜单沿用全局主题。

本地对照：`tracks.themes`。按每场的正文拍号（从 1 起，含首尾）取窗，预先恢复继承状态：

- `630de498` · 2–5
- `6a0e683c` · 1–5
- `0e746705` · 16–20

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test tests/unit/player-reload.test.ts` 通过。三套样式各在本作盲评胜出，仍保持主动选择。真实桌面验证标题预览、纸笺优先、安装版独立和续读，见 player-e2e.log 与 player-shots。
- Review: pass (base 2c672398d2e8db0293e7b4f031adc4fd8a4351b0, reviewer oracle)
