# 02: 画风试画、预设与桌面交互

**Effort:** crew-feedback
**Blocked by:** None
**Covers:** W2
**Read first:** .workflow/specs/crew-feedback.md、DESIGN.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-styles.test.ts tests/unit/v8/k7-writer.test.ts tests/unit/v8/k7-settings.test.ts` → 对应回归无失败（on base: passes，八文件合跑 80 项）

- [ ] 表单与选框不裁切，字号略收；试画根据有无参考图切换提示词来源；移除采样；选中文本可用自绘右键菜单。
- [ ] 四语一致，亮暗、常规及宽屏实测，玩家自选字号不变。
