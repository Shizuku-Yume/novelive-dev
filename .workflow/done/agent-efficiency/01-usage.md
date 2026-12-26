# 01: 用量和请求来源

**Effort:** agent-efficiency
**Blocked by:** None
**Covers:** W1
**Read first:** .workflow/specs/agent-efficiency.md
**Check:** `pnpm test tests/unit/v8/k8-usage.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/agent-efficiency/base.log)
**Base commit:** f9994b293a8c23b61d78317de7f25db88149d1c3

- [x] 实测缓存写入未入库，Pi 普通输入已扣除缓存。贯通回执、旧库、独立请求、汇总与界面。

## Progress

Review: blocked (base f9994b293a) — 来源归属、画风库无回执计量及九位数指标卡换行。

Check after: k8-usage.test.ts 通过，33 个相关测试文件共 530 项通过，见 .workflow/evidence/agent-efficiency/final-units.log。Electron 真实用量页与互动故事逐笔核对，选场改写归编辑，九位数亮暗截图通过界面复审。 8 条 Electron 路径使用本地模型端点，见 .workflow/evidence/agent-efficiency/final-electron.log。

Review: pass (base f9994b293a, reviewer oracle)；design-advisor 亮暗两主题三尺寸实拍通过，见 .workflow/evidence/agent-efficiency/final-shots/。
