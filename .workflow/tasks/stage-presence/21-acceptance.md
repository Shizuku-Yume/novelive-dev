# 21: 集成和成片复核

**Effort:** stage-presence
**Blocked by:** 06, 09, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 26
**Covers:** W1, W2, W3, W4, W5, W6
**Files:** packages/ui/src/locales/, packages/creator/src/infra/config/prompts-embedded.ts, CHANGELOG.md
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m5-locales.test.ts` → 专项通过 (on base: passes，7 项)

- [ ] 集成者统一更新四语、共享配置和用户可见说明，检查自动行为有独立净胜证据。复验成片组合、草稿与正式版本、模型授权和费用、安装包离线及路线路径。
- [ ] W1–W6 逐条写明通过、保留原状或阻塞原因；执行工程门禁及实际桌面路径，清理临时工作树、服务和样本副本。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
