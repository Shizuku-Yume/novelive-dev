# 03: 人名只管名牌，不改台词

**Effort:** story-trials
**Blocked by:** None
**Covers:** W3
**Files:** packages/creator/src/domain/story/, packages/ui/src/features/story/, tests/unit/v8/
**Read first:** .workflow/specs/story-trials.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/story-continuity.test.ts` → 专项通过 (on base: passes)
**Base commit:** cf5bf4483634c6ab35fa69f9abef624203f1946f
**Status:** active

- [ ] 台词、旁白、目标、建议、关系和回顾不改写，玩家原话跨轮逐字保留。
- [ ] 正常无额外请求，泄露只重写新句，验证公开否认、私下自报与目击。

## Progress

- Check before: 8e422404f，`.workflow/evidence/next/M12-units.log`。
