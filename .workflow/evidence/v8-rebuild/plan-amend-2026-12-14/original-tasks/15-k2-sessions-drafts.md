# 15: 会话、上下文与插话（K2）

**Effort:** v8-rebuild
**Blocked by:** 09, 11
**Covers:** W2
**Files:** `packages/creator/src/domain/sessions/**`, `packages/creator/src/agent-runtime/session/**`, `packages/creator/src/domain/drafts/**`（通用草稿存储）, `packages/creator/src/contract/drafts.ts`, `packages/creator/src/contract/sessions.ts`, `packages/creator/src/app/handlers/sessions.ts`, `tests/unit/v8/k2-sessions.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §6、K2；`.workflow/specs/v8-rebuild.md`「4」
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k2-sessions.test.ts` → 全绿；`tests/unit/v8/k2-sessions.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k2-sessions.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] `session.open` 按「作品 + 职务 + 锚点」解析（制片每作一条主线；规则专项只给支持该范围的专业成员），统一三处资产锚点实现，不截字符串猜资产；`scopeRefs`；对象拆合记 `anchor_redirect`
- [ ] `session.send`：正文、附件、引用至少一项；`auto/steer/follow_up`；`replyToEntryId`、`decisionRef`；附件和引用不能被解析为批准
- [ ] `session.retry` 按尾轮重试；`session.delta`、`session.list`、`crew.summary` 带来源、执行职务、焦点、任务与执行身份
- [ ] 通用草稿存储 `crew_draft` 与 `crew.draft.get/put/discard`（四类草稿共用，本任务先接会话草稿：文字、附件、引用、定位、回复对象），起草时固定对象；跨作品上传归属起草作品；会话锚点解析由 `domain/sessions` 提供，素材池只调用它（素材池代码仍归 10、17）
- [ ] 展示与发给模型的上下文分别装配；常规进度卡只渲染不进模型历史，制片被唤醒时注入紧凑状态快照
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:620；C 项 C01；行为规则 B02、B07；验收场景（实现） S26、S33、S35
