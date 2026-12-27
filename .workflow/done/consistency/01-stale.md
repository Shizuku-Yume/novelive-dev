# 01: 改写回场句后旧许可失效

**Effort:** consistency
**Blocked by:** None
**Covers:** W1
**Files:** packages/creator/src/domain/screening/return.ts
**Read first:** .workflow/specs/consistency.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direct-visible.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** 170251f2bb36c5fd558dfbc3132425fbf0d5846b

- [x] 同一编号改写或改人后，自动补交不能沿用旧许可。首次跨场绑定和明确重交仍成立。
- [x] 核对真实入口与失效边界，保留可复现的对照。

## Progress

- Check before: `1221a2205`，七份专项 87 项通过；`.workflow/evidence/consistency/log/premerge.log`。
- Check after: `pnpm test tests/unit/v8/direct-visible.test.ts` 等 109 项、类型和边界检查通过。真实导演提交、改写同号台词、空指令重交、关闭重开后成片检查仍拦住过期约定；明确重交和首次跨场有效。桌面定位通过，见 `.workflow/evidence/consistency/log/first-{units,ui}.log`。
- Review: pass (base 170251f2b, reviewer oracle)

