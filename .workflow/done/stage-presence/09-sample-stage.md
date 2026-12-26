# 09: 放大试玩舞台并提供配图入口

**Effort:** stage-presence
**Blocked by:** 08
**Covers:** W3
**Files:** packages/ui/src/features/create/, tests/e2e-v8/sample.spec.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m4-import-wizard.test.ts` → 专项通过 (on base: passes，21 项)
**Base commit:** ccba2418e7570829e4442a566241f151a3244869

- [x] 选段后保留文字版和可选配图入口，清楚列出新增张数、用量、确认和取消。放大 1440 桌面上的预览，兼顾 1280 操作区；有背景或立绘时按正式播放器展示，缺图仍能读。
- [x] TXT 和 Markdown 或 EPUB 各跑一次导入、重选、试写、配图、采用、正式制作。一次用授权的真实测试服务，核对两阶段素材内容身份与新增请求；其余状态用本地受控服务。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline-entry.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test tests/unit/m4-import-wizard.test.ts` 通过。导入 21 项。TXT、Markdown、文字版、逐张确认、部分采用、重开继续采用与正式制作入口通过，见 registered-e2e.log；一次真实图片交付 19.71 秒，正式制作复用另以受控服务验证。
- Review: pass (base ccba2418e7570829e4442a566241f151a3244869, reviewer oracle)
