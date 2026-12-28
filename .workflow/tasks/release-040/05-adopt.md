# 05: 从同一句对照并将新图与演出一起采用

**Effort:** release-040
**Blocked by:** None
**Covers:** W5
**Files:** packages/creator/src/domain/direction/
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 定向检查通过 (on base: passes)

- [ ] 候选不替换原素材；预览先于采用，图文绑定并保持选区外的演出，重排不用重画，撤销只退草稿。
- [ ] 真实入口与异常路径均保留收据。

## Progress

- 12-28：按已确定的 03 接口分工作树并行，09 在六项全部合并后统一验收。

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
