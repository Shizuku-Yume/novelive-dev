# 12: 在原背景上局部更新道具

**Effort:** two-books
**Blocked by:** None
**Covers:** W6
**Files:** packages/creator/src/domain/assets/, tests/unit/v8/f22-paint.test.ts
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md，04-read 的冻结问题
**Check:** `pnpm test tests/unit/v8/f22-paint.test.ts` → 专项通过 (on base: passes)

- [ ] 保留粉板之外的原图，局部状态有连续性。验证可读性、状态恢复和原始画面不变。
- [ ] 保留实际入口与复核回执；成片效果未经盲评净胜不默认，不改原工程，不加隐性出图请求。

## Progress

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
