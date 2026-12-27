# 14: 首次拒绝的原因和下一步

**Effort:** two-books
**Blocked by:** None
**Covers:** W6
**Files:** packages/ui/src/format/errors.ts, tests/unit/v8/sample.test.ts
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md，04-read 的冻结问题
**Check:** `pnpm test tests/unit/v8/sample.test.ts` → 专项通过 (on base: passes)
**Base commit:** 3b7f43a36f1b1162a453f82d89d3b7f57970b934

- [x] 真实供应商错误在安全脱敏后可见，不泄露凭据，不猜未知原因。
- [x] 保留实际入口与复核回执；成片效果未经盲评净胜不默认，不改原工程，不加隐性出图请求。

## Progress

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
- Check after: `pnpm test tests/unit/v8/sample.test.ts` 通过。author2-test 及 author2-desktop：模型名、参数、未知路由分型；保留可见安全原话，地址、凭据和请求内容不出现在界面，选段跟随「前往模型设置」返回。二审通过。
- Review: pass (base 3b7f43a36f1b1162a453f82d89d3b7f57970b934, reviewer oracle)
