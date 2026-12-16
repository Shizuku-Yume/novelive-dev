# 03: 会话追踪、协作与并行

**Effort:** crew-feedback
**Blocked by:** 01, 02
**Covers:** W3, W4, W5
**Read first:** .workflow/specs/crew-feedback.md、DESIGN.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k2-sessions.test.ts tests/unit/v8/k6-attempts.test.ts` → 对应回归无失败（on base: passes，八文件合跑 80 项）

- [ ] 会话侧窗左缘可拖、Markdown 气泡与轻量折叠活动；逐工具可读、交接能追到真实会话；分角色授权的 Pi 子助手并行调查，独立画面并发。
- [ ] 取消、请求归属、失败、关停权限和并发上限有实测；Electron 回归前两项并核对参考图。
- [ ] 待办直达对应会话中的有效卡片；解决、失效或替代后消失。模型可主动展示重要结果和重显原卡，不能伪造审批。
