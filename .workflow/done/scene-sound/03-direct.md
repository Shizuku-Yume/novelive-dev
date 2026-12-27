# 03: 导演按场选声

**Effort:** scene-sound
**Blocked by:** 01, 02
**Covers:** W3
**Files:** packages/creator/src/crew/
**Read first:** .workflow/specs/scene-sound.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 专项通过 (on base: passes)
**Base commit:** b78e829a2272fcef45696626b3c525163956e78d

- [x] 导演可按场选择有效声音或不选，保留未修改的视觉调度；同一场重复提交幂等，无音频调用或付费副作用。
- [x] 检查只改声音、不改声音、无可用音乐和重复调用。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
- Check after: `pnpm test tests/unit/v8/direction.test.ts` 通过。只更新声音不丢台词、样式或原演出；没有音乐时不推荐音乐。仅音频不作为画面覆盖。正文既有的自定义标记回归通过。
- Review: pass (base b78e829a2272fcef45696626b3c525163956e78d, reviewer oracle)
