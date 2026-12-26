# 20: 互动分支树与剧情回顾

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W4
**Files:** packages/ui/src/features/story/, packages/creator/src/domain/story/, packages/creator/src/contract/story.ts, tests/e2e-v8/story.spec.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/story-continuity.test.ts` → 专项通过 (on base: passes，14 项)
**Base commit:** 2c672398d2e8db0293e7b4f031adc4fd8a4351b0

- [x] 在既有「回看与现状」展示分叉点、当前路线、公开选择、已知后果与结局。用已有分支关系，老存档无法推断父线时如实展示独立路线。
- [x] 重开、分支再分支、回到结局、回溯未履行约定、私语与视角切换。查看历史不调用模型，不泄露其他分支或人物秘密。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test tests/unit/v8/story-continuity.test.ts` 通过。故事与连续性单测和 Electron 三条线路、番外主流程均通过；含私语、分支再分支、工程和安装包重开。见 merged-e2e.log、merged-shots/story-*。
- Review: pass (base 2c672398d2e8db0293e7b4f031adc4fd8a4351b0, reviewer oracle)
