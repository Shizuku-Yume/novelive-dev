# 03: 导演补图提案与依赖校验

**Effort:** release-040
**Blocked by:** None
**Covers:** W3
**Files:** packages/creator/src/contract/direction.ts
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 定向检查通过 (on base: passes)

- [ ] 先检查现有图；只为缺图提出结构化任务与依赖，包含动作、用途、原因、受影响行、参考图。支持剧情插画和恢复，拒绝越界。
- [ ] 真实入口与异常路径均保留收据。

## Progress

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
