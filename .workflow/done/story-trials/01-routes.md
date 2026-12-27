# 01: 三条自主行动的真实回放

**Effort:** story-trials
**Blocked by:** None
**Task type:** spike
**Covers:** W1
**Files:** packages/creator/src/domain/story/
**Read first:** .workflow/specs/story-trials.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/story.test.ts` → 专项通过 (on base: passes)
**Base commit:** 2a3b3aaa20f19cd54e60c3404b1bcf166ddf8ddf

- [x] 从真实入口走完三线，核实能否拒绝、识别谎言、追究承诺，结局差异由事件而不是文案判定。保留没有分化的反例。
- [x] 记录完整分歧、后果、结局和证据，不替玩家预定结局。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
- Check after: `pnpm test tests/unit/v8/story.test.ts` 通过。
- Review: pass (base 2a3b3aaa20f19cd54e60c3404b1bcf166ddf8ddf, reviewer oracle)

## Findings

同一存档分三路，配合、欺骗、拒绝分别 6、7、6 次行动，前后两路实际完结，原欺骗线停于仍可行动的分局。原档清理后按同样开局另起复测，前三次输入相同，第六轮结束并读回，不能算作原档的第三个结局。可见数字署名与空人物栏反复出现，相认时越过玩家输入、未结约定与当前处境不一致。先处理明确可重现问题。见 next/M/findings.json、replay/findings.json。
