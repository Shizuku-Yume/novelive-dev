# 09: 知情时间与听者反应

**Effort:** two-books
**Blocked by:** None
**Covers:** W6
**Files:** packages/player/src/stage/, tests/unit/v8/screening.test.ts
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md，04-read 的冻结问题
**Check:** `pnpm test tests/unit/v8/screening.test.ts` → 专项通过 (on base: passes)
**Base commit:** 3b7f43a36f1b1162a453f82d89d3b7f57970b934

- [x] 在真实转折处展示听者或叙述者反应；揭示前后区分可辨认度，不能抢先暴露身份，不破坏手动舞台。
- [x] 保留实际入口与复核回执；成片效果未经盲评净胜不默认，不改原工程，不加隐性出图请求。

## Progress

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
- Check after: `pnpm test tests/unit/v8/screening.test.ts` 通过。r1–r3 与 l1–l2 试验均胜，j3–j4 选巡警短暂垂眼。实际演出保留遮光开关、切换角色不泄底，旧包可读，使用新语法才要求阅读器 2。正式工作流识别明确指令，不请求自动重绘。
- Review: pass (base 3b7f43a36f1b1162a453f82d89d3b7f57970b934, reviewer oracle)
