# 17: 大工程性能与资源释放

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W5
**Files:** packages/creator/src/domain/board/, packages/creator/src/domain/series/, packages/ui/src/features/sessions/
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k3-board.test.ts` → 专项通过 (on base: passes，6 项)

- [ ] 量启动首个可用画面、书库到制作台、章节翻页、会话长列表与反复进出后的占用。相同档案和硬件分开冷、暖路径，定位主要开销后再改。
- [ ] 用缩小样本复现并量前后；整档只做一次最终验收。没有可靠差异就保留测量结论，不引入缓存层或后台服务。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
