# 13: 剧本工作台操作审查

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W5
**Files:** packages/ui/src/features/script/Rows.tsx, packages/ui/src/features/script/Script.tsx, packages/ui/src/features/script/Preview.tsx, tests/e2e-v8/script-source.spec.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k4-drafts.test.ts` → 专项通过 (on base: passes，15 项)
**Base commit:** 2c672398d2e8db0293e7b4f031adc4fd8a4351b0

- [x] 从一句话改稿、预览、撤销、暂存和回到原位；观察新用户能否找对当前场和选段。独立审看后修复，不改成片检查组件。
- [x] 长文本与输入法、标记编辑及键盘撤销、切换场次后草稿一致；用三档视口举证。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test tests/unit/v8/k4-drafts.test.ts` 通过。草稿专项 15 项。S14 原生编辑、预览和键盘撤销通过，三档亮暗截图见 author-shots/script-preview-undo。
- Review: pass (base 2c672398d2e8db0293e7b4f031adc4fd8a4351b0, reviewer oracle)
