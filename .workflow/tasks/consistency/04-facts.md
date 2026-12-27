# 04: 统一舞台可见事实

**Effort:** consistency
**Blocked by:** 01, 02, 03
**Covers:** W4
**Files:** packages/creator/src/domain/screening/presence.ts
**Read first:** .workflow/specs/consistency.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening-presence.test.ts` → 定向测试通过 (on base: passes)

- [ ] 实际图层、同槽、前景与裁切共用，保留计划和实图、在场和露脸的不同标准。
- [ ] 核对真实入口与失效边界，保留可复现的对照。

## Progress

