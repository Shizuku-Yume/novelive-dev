# 15: 画风库与作品应用审查

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W5
**Files:** packages/ui/src/features/styles/, tests/e2e-v8/styles.spec.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-styles.test.ts` → 专项通过 (on base: passes，4 项)

- [ ] 走空库、已有画风、查看大图、切换与应用。检查哪些操作会触发模型、哪些只影响本作。审看截图后直接修改有证据的问题。
- [ ] 验证取消和重开，确认来源和实际使用的参考图一致，键盘切换与长名称无遮挡。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
