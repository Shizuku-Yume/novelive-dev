# 07: 连续处理检查结果

**Effort:** release-040
**Blocked by:** None
**Covers:** W7
**Files:** packages/ui/src/features/script/Screening.tsx
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts` → 定向检查通过 (on base: passes)

- [ ] 按严重程度查看、勾选多项并依序请导演改；保留进度，每处独立预览采用并本地复查，可跳过和返回。
- [ ] 真实入口与异常路径均保留收据。

## Progress

- 12-28：按已确定的 03 接口分工作树并行，09 在六项全部合并后统一验收。

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
