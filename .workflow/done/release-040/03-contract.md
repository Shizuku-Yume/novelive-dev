# 03: 导演补图提案与依赖校验

**Effort:** release-040
**Blocked by:** None
**Covers:** W3
**Files:** packages/creator/src/contract/direction.ts
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 定向检查通过 (on base: passes)
**Base commit:** e4ba3d8671309952c3a5355f59a2425f92e9b1b1

- [x] 先检查现有图；只为缺图提出结构化任务与依赖，包含动作、用途、原因、受影响行、参考图。支持剧情插画和恢复，拒绝越界。
- [x] 真实入口与异常路径均保留收据。

## Progress

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
- Review: pass (base e4ba3d8671, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/direction.test.ts` 随 18 份 276 项通过；桌面 `direction-art.spec.ts`、`direction-selection.spec.ts` 2 项通过。同一新图的两组依赖已去重，未画时不能单独预览相关组；替换插画后按原位置恢复。新增跨场遗留插画导致前句变化的回归，组内和合并后核对选段两侧。见 `.workflow/evidence/continuity-next/log/{workbench24-units,art24}.log` 与 `.workflow/evidence/v040/ui/art24/`。
