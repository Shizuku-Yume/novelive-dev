# 01: 在真正下发前共享图片通道状态

**Effort:** image-quota
**Blocked by:** None
**Covers:** W1, W3
**Files:** packages/creator/src/models/image/, packages/creator/src/app/host/, tests/unit/
**Read first:** .workflow/specs/image-quota.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/image-error-retry.test.ts` → 专项通过 (on base: passes)
**Base commit:** dac08bddd39699d365977030ae870a922fbaad88

- [x] 无需 Retry-After 也能在第一次额度类拒绝后阻止同通道新请求；并发的已发请求不算未发。换接入、换模型和短时限速有对照。
- [x] 覆盖无头、短头、长头、绝对日期与过期、切换接入和恢复，按发送而非任务数核对用量，不记录密钥。
- [x] 结构化 usage_limit_reached、insufficient_quota、账单类错误及 resets_at、resets_in_seconds；普通无头 429 连续三次后按限流暂停。502 不自动重发。
- [x] 同一通道跨工作流默认最多同时发送四张。明确的 concurrency_queue_timeout 即使没有等待时间也应降低并发、稍候重试，不触发额度暂停。用同一批任务回放对比峰值、总时长、拒绝数，覆盖排队中止。

## Progress

- Check before: 7161ac96c，`.workflow/evidence/unattended/quota-base.log`。
- Check after: `pnpm test tests/unit/image-error-retry.test.ts` 53 项通过。真实 HTTP、队列和恢复回放见 `.workflow/evidence/unattended/{quota-final,qflow-join}.log`，全失败顺序与混合成功均保留正确计量。八张图同批虚拟时钟重放峰值 8→4、拒绝 12→2、时长 1518→516 毫秒；只说明本地模拟排队压力下的差异。
- 二审要求对同次回复的多项拒绝统一分类：已有图片就交付，否则额度优先，只有全部为排队拒绝才重试。补两种次序的实测。
- Review: waived — 已二审，混合拒绝修复后仅补专项回归，不另开第三轮；用户授权的维护会话，2026-12-27。
