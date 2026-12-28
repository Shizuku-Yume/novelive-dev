# 05: 按真实样本重新校准预估

**Effort:** continuity-next
**Blocked by:** None
**Covers:** W5
**Files:** packages/creator/src/domain/
**Read first:** .workflow/specs/continuity-next.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-import.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** a7cdd6bfb99bf6317f4b58d3fde9e099d9859183

- [x] 首估加入《敞开的窗户》，对照《大铁椎传》等所有冻结样本，比较覆盖、宽度与偏差。不能按书名特判、用未来信息反推首估或改写旧账。
- [x] 保留真实入口收据，区分实测与未验证的部分。

## Progress

- Check before: `070ab969f`，七份专项 110 项通过；`.workflow/evidence/continuity-next/log/baseline.log`。
- Review: pass (base a7cdd6bfb9, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/k7-import.test.ts` 20 项通过。7 个可比原稿按最新算法首估覆盖 6→7，平均宽度 13.29→13.57，中点绝对误差仍为 3.79。真实 Electron 重新选择原文并查看导入预估，《大铁椎传》为 13–26（上轮算法已覆盖），《敞开的窗户》由 10–20 调为 11–22；旧工程仍各为 4–12、10–20。四语、阶段历史与超量重启通过。详见 `.workflow/evidence/continuity-next/estimate/{studio,comparison}.json`、`log/forecast-flow.log`。
