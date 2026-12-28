# 04: 先交付可操作的搜索结果

**Effort:** continuity-next
**Blocked by:** None
**Task type:** bugfix
**Covers:** W4
**Files:** packages/ui/src/features/source/
**Read first:** .workflow/specs/continuity-next.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k3-source.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** a7cdd6bfb99bf6317f4b58d3fde9e099d9859183

- [x] 真实百章目录按原协议测试稳定、含动画与可点击时点；结果未被动画挡住，清空、连输和切书不误选旧结果。
- [x] 保留真实入口收据，区分实测与未验证的部分。

## Progress

- Check before: `070ab969f`，七份专项 110 项通过；`.workflow/evidence/continuity-next/log/baseline.log`。
- Review: pass (base a7cdd6bfb9, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/k3-source.test.ts` 4 项通过。粘贴长词仍等待逐键输入的合并窗口，输入变化也未同步取消旧跳转。按原协议在 136 项真实目录复测，连续输入、清空、切换作品和动画中点击通过。证据 `.workflow/evidence/continuity-next/search/{protocol,full,smoke}.json`、`log/local-4-7.log`。
