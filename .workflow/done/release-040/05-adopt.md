# 05: 从同一句对照并将新图与演出一起采用

**Effort:** release-040
**Blocked by:** None
**Covers:** W5
**Files:** packages/creator/src/domain/direction/
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 定向检查通过 (on base: passes)
**Base commit:** 8bd48e773872c3d0c4c0e1dbd86c380d25d4cd8b

- [x] 候选不替换原素材；预览先于采用，图文绑定并保持选区外的演出，重排不用重画，撤销只退草稿。
- [x] 真实入口与异常路径均保留收据。

## Progress

- 12-28：按已确定的 03 接口分工作树并行，09 在六项全部合并后统一验收。

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
- Review: pass (base 8bd48e7738, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/direction.test.ts` 随 18 份 276 项通过；桌面 `direction-art.spec.ts`、`direction-selection.spec.ts` 2 项通过。真实桌面取消确认未出图，离开后继续对照，只把所选图与演出写入草稿，正式章不变。无匹配预览、旧修订和第二张图失败均拒绝；已提交但磁盘写入未完成时阻止继续编辑。见 `.workflow/evidence/continuity-next/log/{workbench24-units,art24}.log` 与 `.workflow/evidence/v040/ui/art24/`。
