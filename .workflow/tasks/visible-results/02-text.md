# 02: 文本成果保留与审稿/试玩/提案裁决

**Effort:** visible-results
**Task type:** feature
**Read first:** .workflow/specs/visible-results.md、.workflow/standards.md
**Blocked by:** None
**Files:** packages/creator/src/agent-runtime/runtime.ts, packages/creator/src/agent-runtime/session-store.ts, packages/creator/src/app/handlers/dto.ts, packages/creator/src/app/handlers/proposals.ts, packages/creator/src/crew/workflow/steps/review.ts, packages/creator/src/crew/workflow/review-recovery.ts, packages/creator/src/crew/workflow/steps/check.ts（仅试玩门禁退回处）, packages/creator/src/domain/gates/, packages/creator/src/crew/roles/writer-flow.ts, tests/unit/
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/{k7-workflow,k7-writer,review-rewrite,k2-sessions}.test.ts tests/unit/agent-crew-runtime.test.ts` 通过，另含本任务新增的 W3/W4 回放
**Base commit:** <commit-sha>

- [ ] 规格「文本」10–14：失败时保留已生成正文与思考（去掉未写完的工具调用、不进后续上下文）；`.nvs` 原文以 scriptDraft 下发；maxReviewRounds 真实收口并出审稿裁决卡，chapter_review 人工门禁时每次 revise 先出卡；checkpoint/playtest 门禁加 return（意见交编剧返修后重出门禁卡）；提案拒绝理由作为用户消息进会话。

## Progress
