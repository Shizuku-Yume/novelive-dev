# 01: 改写回场句后旧许可失效

**Effort:** consistency
**Blocked by:** None
**Covers:** W1
**Files:** packages/creator/src/domain/screening/return.ts
**Read first:** .workflow/specs/consistency.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direct-visible.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** 170251f2bb36c5fd558dfbc3132425fbf0d5846b
**Status:** active

- [ ] 同一编号改写或改人后，自动补交不能沿用旧许可。首次跨场绑定和明确重交仍成立。
- [ ] 核对真实入口与失效边界，保留可复现的对照。

## Progress

