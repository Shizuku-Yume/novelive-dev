# 03: 导演按场选声

**Effort:** scene-sound
**Blocked by:** 01, 02
**Covers:** W3
**Files:** packages/creator/src/crew/
**Read first:** .workflow/specs/scene-sound.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 专项通过 (on base: passes)

- [ ] 导演可按场选择有效声音或不选，保留未修改的视觉调度；同一场重复提交幂等，无音频调用或付费副作用。
- [ ] 检查只改声音、不改声音、无可用音乐和重复调用。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
