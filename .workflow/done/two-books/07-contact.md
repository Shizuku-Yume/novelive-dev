# 07: 人物接触和分开

**Effort:** two-books
**Blocked by:** None
**Covers:** W6
**Files:** packages/creator/src/crew/tools/art/, tests/unit/v8/direction.test.ts
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md，04-read 的冻结问题
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 专项通过 (on base: passes)
**Base commit:** 3b7f43a36f1b1162a453f82d89d3b7f57970b934

- [x] 二十年后 67、78、83 对照走近、双人立绘、事件图，选最低成本且可辨版本，不强行凑齐动作。
- [x] 保留实际入口与复核回执；成片效果未经盲评净胜不默认，不改原工程，不加隐性出图请求。

## Progress

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
- Check after: `pnpm test tests/unit/v8/direction.test.ts` 通过。b1 握手 CG 胜过双人立绘、靠近和原版。b2 仅靠近仍读不出挽臂；t1、t2、t3 修订接触均胜（后两组同场）。实画四次，采用修订握手与一张联合姿势；同一挽臂图在不同场景、光线下本地合成三张 CG，不声称模型能一请求完成整段。导演只在接触对剧情必要时安排事件图。
- Review: pass (base 3b7f43a36f1b1162a453f82d89d3b7f57970b934, reviewer oracle)
