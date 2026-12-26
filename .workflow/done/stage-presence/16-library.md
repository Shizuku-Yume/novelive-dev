# 16: 书库与继续阅读审查

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W5
**Files:** packages/ui/src/features/library/, tests/e2e-v8/library.spec.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-import.test.ts` → 专项通过 (on base: passes，7 项)
**Base commit:** 2c672398d2e8db0293e7b4f031adc4fd8a4351b0

- [x] 按创作和只游玩两条入口走首次启动、系列、继续阅读、移除和重新定位；不改新建或样片页。修最明显的入口和返回问题。
- [x] 真实工程和安装版并存，确认同名作品、进度、键盘焦点与操作对象不混淆。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test tests/unit/v8/k7-import.test.ts` 通过。导入专项 7 项。原生四语、移除、同名工程和安装版分别通过，见 author-e2e.log 和 merged-shots/library-recent-*。
- Review: pass (base 2c672398d2e8db0293e7b4f031adc4fd8a4351b0, reviewer oracle)
