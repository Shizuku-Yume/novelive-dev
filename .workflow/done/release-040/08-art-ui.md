# 08: 逐图确认与成图对照

**Effort:** release-040
**Blocked by:** None
**Covers:** W8
**Files:** packages/ui/src/features/script/
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 定向检查通过 (on base: passes)
**Base commit:** 8bd48e773872c3d0c4c0e1dbd86c380d25d4cd8b

- [x] 按图选择，复用 ConfirmDialog 告知张数，展示逐张进度及错误、确认重画与候选大图；取消联动、跨选段恢复，Esc 优先退出看图。
- [x] 真实入口与异常路径均保留收据。

## Progress

- 12-28：按已确定的 03 接口分工作树并行，09 在六项全部合并后统一验收。

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
- Review: pass (base 8bd48e7738, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/direction.test.ts` 随 18 份 276 项通过，类型、边界和 lint 通过。实际 Electron 在确认前取消无出图，确认后离开再打开可继续查看，保留当前演出则取消关联改动，采用只更新草稿。两项桌面通过。 证据 `.workflow/evidence/continuity-next/log/art24.log`，`.workflow/evidence/v040/surface/stage.json`。
- 补测：提案提供两张图只勾选一张，绘制时离开再返回，不误报过期；一张完成即可采用，不会重勾未付费的一张。见 `log/art25.log`。
