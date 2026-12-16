# 03: 会话追踪、协作与并行

**Effort:** crew-feedback
**Blocked by:** 01, 02
**Covers:** W3, W4, W5, W6
**Read first:** .workflow/specs/crew-feedback.md、DESIGN.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k2-sessions.test.ts tests/unit/v8/k6-attempts.test.ts` → 对应回归无失败（on base: passes，八文件合跑 80 项）
**Base commit:** 713f469c70fc0728d3ac0e4b6efbc2ff3fb07a94

- [x] 会话侧窗左缘可拖、Markdown 气泡与轻量折叠活动；逐工具可读、交接能追到真实会话；分角色授权的 Pi 子助手并行调查，独立画面并发。
- [x] 取消、请求归属、失败、关停权限和并发上限有实测；Electron 回归前两项并核对参考图。
- [x] 待办直达对应会话中的有效卡片；解决、失效或替代后消失。模型可主动展示重要结果和重显原卡，不能伪造审批。
- [x] 历史卡展示当时的决定、意见与所选对象。两次退回后重开，仍能分别查看各自意见。

## Progress

- Check after: 2026-12-17 定向 Vitest 合跑 96 项全部通过；在独立工程副本里冷启查看两份不同的历史退回意见；电子书插图按段关联、结果卡、51 条以前的原卡定位、操作后清理和子助手权限实跑。见 `.workflow/evidence/crew-feedback/checks.log`。
- Review: pass (base 713f469c70fc0728d3ac0e4b6efbc2ff3fb07a94, reviewer oracle)
