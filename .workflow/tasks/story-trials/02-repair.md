# 02: 按已定位的问题修复并复走

**Effort:** story-trials
**Blocked by:** 01
**Covers:** W2
**Files:** packages/creator/src/domain/story/, packages/ui/src/features/story/
**Read first:** .workflow/specs/story-trials.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/story-continuity.test.ts` → 专项通过 (on base: passes)
**Base commit:** 7a3750812a287e01ed69528828051a74053ebf8d
**Status:** active

- [ ] 仅修复有可定位依据的共性问题。相同初始条件复测受影响线路和另一路对照，检查读档、回退、知情边界和旧线隔离；未胜不默认。
- [ ] 先列证据，再决定改法。没有问题不引入新机制。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
