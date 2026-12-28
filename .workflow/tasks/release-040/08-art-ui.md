# 08: 逐图确认与成图对照

**Effort:** release-040
**Blocked by:** None
**Covers:** W8
**Files:** packages/ui/src/features/script/
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 定向检查通过 (on base: passes)

- [ ] 按图选择，复用 ConfirmDialog 告知张数，展示逐张进度及错误、确认重画与候选大图；取消联动、跨选段恢复，Esc 优先退出看图。
- [ ] 真实入口与异常路径均保留收据。

## Progress

- 12-28：按已确定的 03 接口分工作树并行，09 在六项全部合并后统一验收。

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
