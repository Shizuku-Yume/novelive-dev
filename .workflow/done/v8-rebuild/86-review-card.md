# 86: 审稿结论只落一张可追溯的卡

**Effort:** v8-rebuild
**Task type:** bugfix
**Blocked by:** 47
**Covers:** W3, W4, W6
**Files:** `packages/creator/src/crew/tools/review.ts`, `packages/creator/src/agent-runtime/**`, `tests/e2e-v8/**`, `tests/unit/**`
**Read first:** `51-w6-appimage.md` 会话可读性，`tests/e2e/support/agent-crew-w4-mock-server.ts` 审稿回复
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/agent-crew-roles.test.ts tests/unit/agent-crew-no-leak-copy.test.ts tests/unit/v8/k3-source.test.ts`；构建后在 Electron 跑 `pnpm exec playwright test -c playwright.v8.config.ts journey-checkpoint.spec.ts sessions.spec.ts source.spec.ts` 及打包版 W4 审稿时间线复验 (on base: fails at 打包版 W4 首章审稿卡可读性，51/offline-ui3；工具和运行时均持久化结论)
**Base commit:** ced47c19a3ad63911b87f026a141d1c12e744c45

- [x] 一次审稿只有一张结论卡，实时与重开一致，保留章焦点、问题和出处。
- [x] 流程结论用审稿决定和问题信息，不把原始工具总结直接当流程状态；保留作品评语、正文和用户自然用语，不加全局删词，不改供应商数据规避断言。

## Progress

- Check before: 51/offline-ui3 报告审稿时间线命中内部流程措辞，`review_submit` 与运行时分别落卡。
- Check after: 54fe8bb0 — 类型、严格 lint、25 项单测、5 项 Electron 交互，打包 W4 保持原审稿回复，全部会话无命中，试玩前进三句并落盘。见 86/check.log、51/offline-review86.log。
- Review: skipped — 按所有者要求仅在指定关口做集中评审。
