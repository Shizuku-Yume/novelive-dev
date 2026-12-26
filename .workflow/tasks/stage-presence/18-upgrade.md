# 18: 旧工程升级与中断恢复

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W5
**Files:** packages/creator/src/domain/project/database.ts, packages/creator/src/domain/project/schema/, packages/format/src/package/migrations/
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m5-package-contract.test.ts` → 专项通过 (on base: passes，26 项)

- [ ] 用旧工程只读快照制作一次性副本，记录版本、素材、发布、存档和待处理任务；升级、关闭再开，再做一次中断恢复。
- [ ] 验证升级可重复、失败不损坏原件、没有重复出图或丢失存档。只修可复现的兼容故障。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
