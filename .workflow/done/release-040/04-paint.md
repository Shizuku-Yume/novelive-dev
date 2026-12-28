# 04: 共用调度绘制勾选的图并留存结果

**Effort:** release-040
**Blocked by:** None
**Covers:** W4
**Files:** packages/creator/src/domain/sample/
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/sample.test.ts` → 定向检查通过 (on base: passes)
**Base commit:** 8bd48e773872c3d0c4c0e1dbd86c380d25d4cd8b

- [x] 复用样片配图与现有单图请求；按确认的去重项绘制，校验修订、失败、停止、额度与未明结果。离开及重开后可恢复已付费候选。
- [x] 真实入口与异常路径均保留收据。

## Progress

- 12-28：按已确定的 03 接口分工作树并行，09 在六项全部合并后统一验收。

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
- Review: pass (base 8bd48e7738, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/sample.test.ts` 随 18 文件 276 项通过。真实工作台只有确认后才发图。首画成功后重画结果未知可重开采用原图且不重发。402 后逐项确认重试恢复，排队中变更草稿或模型不发送。取消、超额、改计数及过期确认路径均覆盖。证据 `.workflow/evidence/continuity-next/log/{workbench24-units,art24}.log`，`.workflow/evidence/v040/workbench/ZH/events.jsonl`。
