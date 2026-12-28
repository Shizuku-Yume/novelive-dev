# 03: 统一有效用图需求

**Effort:** consistency
**Blocked by:** None
**Covers:** W3
**Files:** packages/creator/src/domain/usage/picture-forecast.ts
**Read first:** .workflow/specs/consistency.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-import.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** 170251f2bb36c5fd558dfbc3132425fbf0d5846b

- [x] 按实际造型、同义表情、跨场状态、事件限定、候选和依赖解析需求。预估不派单，历史估算不变。
- [x] 核对真实入口与失效边界，保留可复现的对照。

## Progress

- Check before: `1221a2205`，七份专项 87 项通过；`.workflow/evidence/consistency/log/premerge.log`。
- Check after: `pnpm test tests/unit/v8/k7-import.test.ts` 等 135 项、边界、类型、编译及桌面 `picture-forecast.spec.ts` 通过。切造型、简写、事件限定、旧稿索引、失效底图候选、仍需修复的占位图及重复刷新均对照实际需求；未改历史值。见 `.workflow/evidence/integrity/log/{tx-final,user-ui}.log`。
- Review: pass (base 170251f2b, reviewer oracle)

