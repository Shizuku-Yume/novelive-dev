# 02: 多图候选和补发边界

**Effort:** agent-efficiency
**Blocked by:** None
**Covers:** W2
**Read first:** .workflow/specs/agent-efficiency.md
**Check:** `pnpm test tests/unit/v8/f22-paint.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/agent-efficiency/base.log)
**Base commit:** f9994b293a8c23b61d78317de7f25db88149d1c3

- [x] 同次多图只使用第一项。保留每份可用结果，核对用量、拒绝、未知与已返图恢复。

## Progress

Review: blocked (base f9994b293a) — 绘制中放弃首张不能触发超额补图，首章造型备选不能沿用首图监修结论，持久化失败要能续交。

Check after: f22-paint.test.ts 通过，33 个相关测试文件共 530 项通过，见 .workflow/evidence/agent-efficiency/final-units.log。Electron 单次返两张造型图，切换到第二张显示待确认并可实际采用；无效图与可恢复失败分开，处理中放弃不多生图。 8 条 Electron 路径使用本地模型端点，见 .workflow/evidence/agent-efficiency/final-electron.log。

Review: pass (base f9994b293a, reviewer oracle)；design-advisor 亮暗两主题三尺寸实拍通过，见 .workflow/evidence/agent-efficiency/final-shots/。
