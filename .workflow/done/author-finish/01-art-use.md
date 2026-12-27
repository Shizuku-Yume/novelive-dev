# 01: 核对每章新增画面与复用

**Effort:** author-finish
**Blocked by:** None
**Task type:** spike
**Covers:** W1
**Files:** packages/format/src/playback/, packages/creator/src/crew/tools/art/
**Read first:** .workflow/specs/author-finish.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/stage-performance.test.ts` → 专项通过 (on base: passes)
**Base commit:** 8e422404fee16efb8157188e1f33bbd465a356a4

- [x] 按章区分唯一绘图、引用和真正可见的拍数，列出短用图，回放有潜力节省的图和不能省的反例。
- [x] 按现成图离线回放，不能只按拍数删图。区分按章平均、只用一两拍、可少画和真实账单。

## Progress

- Check before: 8e422404f，`.workflow/evidence/next/user12-base.log`。
- Check after: `pnpm test tests/unit/v8/stage-performance.test.ts` 通过。
- Review: pass (base 8e422404fee16efb8157188e1f33bbd465a356a4, reviewer oracle)

## Findings

六包实查，三部终版 19、19、16 张（平均 18，主视觉另计）；6 张只见一拍，5 张两拍。盲判支持减去全遮挡旧图、过桥改空镜、复用伙计常态。54→51，新增 20→18；311 个推进点不变，302/307 稳态像素相同。揭晓、动作、重要神情不能按时长删。无实际费用推断。
