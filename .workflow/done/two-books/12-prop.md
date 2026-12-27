# 12: 在原背景上局部更新道具

**Effort:** two-books
**Blocked by:** None
**Covers:** W6
**Files:** packages/creator/src/domain/assets/, tests/unit/v8/f22-paint.test.ts
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md，04-read 的冻结问题
**Check:** `pnpm test tests/unit/v8/f22-paint.test.ts` → 专项通过 (on base: passes)
**Base commit:** 3b7f43a36f1b1162a453f82d89d3b7f57970b934

- [x] 保留粉板之外的原图，局部状态有连续性。验证可读性、状态恢复和原始画面不变。
- [x] 保留实际入口与复核回执；成片效果未经盲评净胜不默认，不改原工程，不加隐性出图请求。

## Progress

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
- Check after: `pnpm test tests/unit/v8/f22-paint.test.ts` 通过。f1、f2 选局部取下及挂回，保留欠账。原图及框外像素不变；用真实背景的局部合成验证读感，用偏心标记、版本替换和已付下载回归验证工具，不以本地绘字冒充模型写字。
- Review: pass (base 3b7f43a36f1b1162a453f82d89d3b7f57970b934, reviewer oracle)
