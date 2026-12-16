# 01: 退回再审、原图与请求恢复

**Effort:** crew-feedback
**Blocked by:** None
**Covers:** W1
**Read first:** .workflow/specs/crew-feedback.md、DESIGN.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k1-decisions.test.ts tests/unit/v8/k3-source.test.ts tests/unit/v8/k5-queue.test.ts` → 对应回归无失败（on base: passes，八文件合跑 80 项）
**Base commit:** 9e095f943b40e1345a7ddd5ddca0ce212fd76d2b

- [x] 退回两次各自携带最新意见，排除封面、简介和后记保全原文；重新审阅不跳阶段，确认卡直达对应对象；按实际图片筛选并绑定稳定身份。
- [x] 中断与结果不明给出原操作、原因和可执行的恢复入口；无重复发送、无过期启动提案；用实际工程隔离副本检查。

## Progress

- Check after: 2026-12-17 定向 Vitest 合跑 96 项全部通过；退回、排除、待核对请求正常；新目录和插图不沿用旧确认。现场工程只读快照，独立用户目录打开，取消 0 次请求、明确重试 1 张主视觉后重新等候确认。见 `.workflow/evidence/crew-feedback/checks.log`。
- Review: pass (base 9e095f943b40e1345a7ddd5ddca0ce212fd76d2b, reviewer oracle)
