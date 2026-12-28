# 04: 统一舞台可见事实

**Effort:** consistency
**Blocked by:** 01, 02, 03
**Covers:** W4
**Files:** packages/creator/src/domain/screening/presence.ts
**Read first:** .workflow/specs/consistency.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening-presence.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** 84d2a3308d5fe3937e4fa89c118d52ab19e82a66

- [x] 实际图层、同槽、前景与裁切共用，保留计划和实图、在场和露脸的不同标准。
- [x] 核对真实入口与失效边界，保留可复现的对照。

## Progress

- Check before: `1221a2205`，七份专项 87 项通过；`.workflow/evidence/consistency/log/premerge.log`。
- Check after: `pnpm test tests/unit/v8/screening-presence.test.ts` 等 145 项及 8 项桌面演出、成片、读档和重放通过；遮挡、裁切、遮脸和有效图层各自有检查。见 `.workflow/evidence/integrity/log/facts{,-ui}.log`。
- Review: pass (base 84d2a3308, reviewer oracle)

