# 81: 目录修改按确认清单派工

**Effort:** v8-rebuild
**Blocked by:** 72
**Covers:** W2
**Files:** `packages/creator/src/domain/impact/**`, `packages/creator/src/domain/outline/**`, `tests/unit/v8/k4-outline.test.ts`
**Read first:** `.workflow/research/ux-direction-v7.md` §4.1、G3 复检第 2 项
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k4-outline.test.ts tests/unit/v8/k4-drafts.test.ts tests/unit/v8/w2-loop.test.ts` → 清单与实际执行一致 (on base: 旧合章用例断言无派工)
**Base commit:** 9385872f67c95c1662132b0cd8633ef133e82eaa

- [x] 已交付的受影响步骤与真实消费的衔接按清单派工，不重复，不误派被合并章；保留原可玩发布。
- [x] 仅改名、无衔接消费和无关素材不派工。

## Progress

- Check after: 类型、边界、构建及 K4、W2、预检 62/62，真实 Electron 审阅与通知决定 5/5（81/check.log）。
- Review: waived - G3 二次审查遗留已按实测修正，未作第三轮放行; user, 2026-12-15
