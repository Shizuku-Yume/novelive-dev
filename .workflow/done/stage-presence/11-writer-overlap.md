# 11: 修复长篇跨场重复的产生环节

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W4
**Files:** packages/creator/src/crew/roles/writer-flow.ts, packages/creator/src/crew/workflow/steps/write.ts, tests/unit/v8/draft-sources.test.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/draft-sources.test.ts` → 专项通过 (on base: passes，5 项)
**Base commit:** 2c672398d2e8db0293e7b4f031adc4fd8a4351b0

- [x] 追溯留存章节第 7、9 场 42/43 拍重演、说话人变化和 27 段出处偏移。区分模型首稿、局部重交、合并和恢复；没有证据不归因。用原创小样复现后在最早可证明的环节修。
- [x] 同一章重复交付、修后返回和断线重开都不重复；保留有意回忆、不同视角、引用、手改。不能按相似度删句，不能根据出处缺口盲目补写。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test tests/unit/v8/draft-sources.test.ts` 通过。7 个关联文件共 82 项。核对 14 章，拦住两处已知重演，另外 12 章未报。换出处不放行，带理由的引用可保留。
- Review: pass (base 2c672398d2e8db0293e7b4f031adc4fd8a4351b0, reviewer oracle)
