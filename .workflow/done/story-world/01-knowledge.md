# 01: 按知情人记录事件与目标

**Effort:** story-world
**Blocked by:** None
**Covers:** W2, W3
**Read first:** .workflow/specs/story-world.md
**Check:** `pnpm test tests/unit/v8/story.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/stage-five/base.log)
**Base commit:** 75982b74d7a242ccfd00de06cc1ae6106bfaf8bd

- [x] 从视角与时点筛选提示，保留传闻、目标、交接和约定的出处，后续事实可改口，走向承认已改变的结局。

## Progress

- 私谈后新到场人物另按知情范围作答，空行动和开章不继承耳语；退场在物品与关系结算之后。专项对照实际请求。

- Check before: b99f890a，8 个专项文件 71 项通过，见 `.workflow/evidence/stage-five/base.log`。
- Check after: story.test.ts、story-knowledge 与 story-continuity 专项通过。比较私下告知、公开谎话与沉默的出站资料及回复，核对反证、跨章赴约、爽约和物品归属。原创选段实际文字模型核验，见 `.workflow/evidence/stage-five/{units.log,creative.jsonl}`。
- 对新来者单独筛选证据、私聊断线重连、公开开章、承诺与物品交接的回归通过。 见 `.workflow/evidence/stage-five/` 下的 `final-units.log`、`integrated.log`、`*-release.log` 和 `shots/`。
- Review: pass (base 75982b74d7a242ccfd00de06cc1ae6106bfaf8bd, reviewer oracle)
