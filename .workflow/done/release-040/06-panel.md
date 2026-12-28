# 06: 直接选段与问题入口

**Effort:** release-040
**Blocked by:** None
**Covers:** W6
**Files:** packages/ui/src/features/script/Direction.tsx
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 定向检查通过 (on base: passes)
**Base commit:** 8bd48e773872c3d0c4c0e1dbd86c380d25d4cd8b

- [x] 点选、Shift、键盘都可选段，整段高亮；六项问题和可选说明，手动在次层。沿用预览编辑、重播、对照与已有控件。
- [x] 真实入口与异常路径均保留收据。

## Progress

- 12-28：按已确定的 03 接口分工作树并行，09 在六项全部合并后统一验收。

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
- Review: pass (base 8bd48e7738, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/direction.test.ts` 随 18 份 276 项通过，类型、边界和 lint 通过。实际 Electron 正反向多选、键盘扩选、取消、手调、换版、移动或删除停顿后原位对照通过。四语、三档、两主题共 24 张，横向溢出为零。 证据 `.workflow/evidence/continuity-next/log/{interaction24,art24,surface-stage}.log`，`.workflow/evidence/v040/surface/stage.json`。
- 补测：选中行之间插入停顿不扩大导演请求，移动或移除停顿后保留正确选段。见 `log/{art25,interaction25}.log`。
