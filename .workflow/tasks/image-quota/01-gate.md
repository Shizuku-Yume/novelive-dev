# 01: 在真正下发前共享图片通道状态

**Effort:** image-quota
**Blocked by:** None
**Covers:** W1, W3
**Files:** packages/creator/src/models/image/, packages/creator/src/app/host/, tests/unit/
**Read first:** .workflow/specs/image-quota.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/image-error-retry.test.ts` → 专项通过 (on base: passes)
**Base commit:** dac08bddd39699d365977030ae870a922fbaad88
**Status:** active

- [ ] 无需 Retry-After 也能在第一次额度类拒绝后阻止同通道新请求；并发的已发请求不算未发。换接入、换模型和短时限速有对照。
- [ ] 覆盖无头、短头、长头、绝对日期与过期、切换接入和恢复，按发送而非任务数核对用量，不记录密钥。
- [ ] 结构化 usage_limit_reached、insufficient_quota、账单类错误及 resets_at、resets_in_seconds；普通无头 429 连续三次后按限流暂停。502 不自动重发。
- [ ] 同一通道跨工作流默认最多同时发送四张。明确的 concurrency_queue_timeout 即使没有等待时间也应降低并发、稍候重试，不触发额度暂停。用同一批任务回放对比峰值、总时长、拒绝数，覆盖排队中止。

## Progress

- Check before: 7161ac96c，`.workflow/evidence/unattended/quota-base.log`。
