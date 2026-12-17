# 01: 生图请求恢复与交付诊断

**Effort:** agent-unblock
**Task type:** bugfix
**Blocked by:** None
**Files:** packages/creator/src/models/image/, packages/creator/src/app/host/crew-bridge.ts, packages/creator/src/crew/tools/art/paint.ts, packages/creator/src/agent-runtime/runtime.ts, packages/creator/src/crew/workflow/steps/paint.ts, packages/creator/src/domain/execution/, packages/ui/src/features/queue/
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/{image-error-retry,v8/continue-image-local}.test.ts` → 原有和新增故障回归通过 (on base: passes, 12 项，未覆盖本次缺口)

- [ ] 生产绘图未收到成功响应、凭据或产物前的临时断线、超时和网关故障，在当前工具内按生图重试设置最多自动补发一次；可能额外计费。每次真实发送独立记账。0次、取消、已受理、本地有图或地址、永久失败不补发；旧不明请求不自动放行。
- [ ] 画师得到需人工核对的回执后不循环；保留具体阶段、原因、可得状态和下一步，不泄漏原始响应。真实队列能处理剩余单图。

## Progress

- Check before: 主视觉一次发送125秒后中断，后续两次被本地拦截。只给429重试，异常被改写成未核实，模型把没候选图当作未生成。
