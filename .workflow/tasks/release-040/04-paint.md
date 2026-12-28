# 04: 共用调度绘制勾选的图并留存结果

**Effort:** release-040
**Blocked by:** None
**Covers:** W4
**Files:** packages/creator/src/domain/sample/
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/sample.test.ts` → 定向检查通过 (on base: passes)

- [ ] 复用样片配图与现有单图请求；按确认的去重项绘制，校验修订、失败、停止、额度与未明结果。离开及重开后可恢复已付费候选。
- [ ] 真实入口与异常路径均保留收据。

## Progress

- 12-28：按已确定的 03 接口分工作树并行，09 在六项全部合并后统一验收。

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
