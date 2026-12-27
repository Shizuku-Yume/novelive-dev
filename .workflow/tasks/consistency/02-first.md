# 02: 同一拍逐人核对首次登场

**Effort:** consistency
**Blocked by:** None
**Covers:** W2
**Files:** packages/creator/src/domain/screening/state.ts
**Read first:** .workflow/specs/consistency.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening-state.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** 170251f2bb36c5fd558dfbc3132425fbf0d5846b
**Status:** active

- [ ] 换景正确也查人物是否提前在场；区分同拍多人、合理画外和缺席，避免重复提醒。
- [ ] 核对真实入口与失效边界，保留可复现的对照。

## Progress

