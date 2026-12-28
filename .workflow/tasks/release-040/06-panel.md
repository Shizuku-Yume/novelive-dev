# 06: 直接选段与问题入口

**Effort:** release-040
**Blocked by:** None
**Covers:** W6
**Files:** packages/ui/src/features/script/Direction.tsx
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 定向检查通过 (on base: passes)

- [ ] 点选、Shift、键盘都可选段，整段高亮；六项问题和可选说明，手动在次层。沿用预览编辑、重播、对照与已有控件。
- [ ] 真实入口与异常路径均保留收据。

## Progress

- 12-28：按已确定的 03 接口分工作树并行，09 在六项全部合并后统一验收。

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
