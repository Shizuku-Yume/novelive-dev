# 07: 连续处理检查结果

**Effort:** release-040
**Blocked by:** None
**Covers:** W7
**Files:** packages/ui/src/features/script/Screening.tsx
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts` → 定向检查通过 (on base: passes)
**Base commit:** 8bd48e773872c3d0c4c0e1dbd86c380d25d4cd8b

- [x] 按严重程度查看、勾选多项并依序请导演改；保留进度，每处独立预览采用并本地复查，可跳过和返回。
- [x] 真实入口与异常路径均保留收据。

## Progress

- 12-28：按已确定的 03 接口分工作树并行，09 在六项全部合并后统一验收。

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
- Review: pass (base 8bd48e7738, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/screening.test.ts` 随 18 份 276 项通过，类型、边界和 lint 通过。实际 Electron 的 5 项成片检查操作通过，含勾选多处、改后复核、换场、只送勾选帧及断线后继续编辑。 证据 `.workflow/evidence/continuity-next/log/screening24.log`，`.workflow/evidence/v040/surface/stage.json`。
- 补测：保留队列原句的顺序，插入行后不得扩大范围；撤销采用同时取消对应标记，不重复派单。见 `log/{joined25-cases,screen25}.log`。
