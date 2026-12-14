# 05: 按卷综合及候选冲突处理

**Effort:** m1a-project
**Blocked by:** 04
**Covers:** W3, W4
**Files:** packages/creator/src/synthesis/, tests/fixtures/cassettes/m1a-synthesis/, tests/unit/m1a-synthesis.test.ts
**Read first:** `.workflow/specs/m1a-project.md`、`.workflow/archive/research/handoff-defaults.md` 对应阶段、`docs/product.md`。
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/m1a-synthesis.test.ts` → 整卷和分块的严格回放均可生成文件，断点续跑、不覆盖冲突。

**付费调用：** 只由协调者在交接中明确指定的串行主线会话按[用量计划](../../archive/delivery-plan.md#测试模型与额度)调用付费模型，且每次调用须记入私有 `usage.csv`；其余会话只用 `NL_REPLAY=strict` 回放已提交的 cassette，缺档就在任务 `Progress` 记明所需用例并向主线会话请求录制。此规则不放宽本任务的离线限制，私有录制不提交。
**Base commit:** f1a0090eba860b4f86937b57b09c7ab9f246b4ac

- [x] 维护结构化骨架与 BiblePatch；采用已有资料的逐事件提取策略与硬停止，预留选书对照，不用合成样例替代对照。

## Progress

- Check after: `NL_REPLAY=strict pnpm exec vitest run tests/unit/m1a-synthesis.test.ts` — 48 passed; full strict `pnpm check` — 260 passed.
- Real path: whole-volume replay saved the skeleton and candidate/conflict records. In separate processes, event synthesis stopped after one event, resumed with one replay request and reopened with zero. Confirmed content remained in use.
- Receipt: [05-volume-synthesis.txt](../../archive/evidence/m1a/05-volume-synthesis.txt).
- W4 real-book comparison remains unaccepted pending M1a/07 and book approval. Paid usage: 0 calls, 0 tokens, 0 images.
- Review: skipped — no fresh local reviewer tool available at archive.
- [PR #20 Devin Review](https://app.devin.ai/review/yume2333/novelive-dev/pull/20): addressed findings through `1b3d791`, including dated first values, stored first-chapter changes, same-chapter event order, and an independent test oracle. Final independent review not yet recorded.
- Follow-up at `89273d8`: restored emission order and first-occurrence deduplication. The repeated-opening-fact flag is unchanged.
- Follow-up at `34bf8fb`: restore emission order; defer only updates whose entry does not yet exist, replay them after its addition, and send unresolved updates to conflict review.
- Follow-up at `813e6bb`: a deletion sends queued updates to conflict review so they cannot affect a later re-add.
