# 02: 画风试画、预设与桌面交互

**Effort:** crew-feedback
**Blocked by:** None
**Covers:** W2
**Read first:** .workflow/specs/crew-feedback.md、DESIGN.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-styles.test.ts tests/unit/v8/k7-writer.test.ts tests/unit/v8/k7-settings.test.ts` → 对应回归无失败（on base: passes，八文件合跑 80 项）
**Base commit:** 9e095f943b40e1345a7ddd5ddca0ce212fd76d2b

- [x] 表单与选框不裁切，字号略收；试画根据有无参考图切换提示词来源；移除采样；选中文本可用自绘右键菜单。
- [x] 四语一致，亮暗、常规及宽屏实测，玩家自选字号不变。

## Progress

- Check after: 2026-12-17 定向 Vitest 合跑 96 项全部通过；画风参考图试画、清除、文字右键、宽窄窗口与编剧备料实跑；不再应用预设采样。见 `.workflow/evidence/crew-feedback/checks.log`。
- Review: pass (base 9e095f943b40e1345a7ddd5ddca0ce212fd76d2b, reviewer oracle)
