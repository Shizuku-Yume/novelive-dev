# 15: 会话、上下文与插话（K2）

**Effort:** v8-rebuild
**Blocked by:** 09
**Covers:** W2
**Files:** `packages/creator/src/domain/sessions/**`, `packages/creator/src/agent-runtime/session/**`, `packages/creator/src/domain/drafts/**`（通用草稿存储）, `packages/creator/src/contract/drafts.ts`, `packages/creator/src/contract/sessions.ts`, `packages/creator/src/app/handlers/sessions.ts`, `tests/unit/v8/k2-sessions.test.ts`；2026-12-15 补：基线上现有的会话表、运行时、摘要事件与资产锚点入口所在的 creator 文件及对应测试（只做 15 所需的接线和迁移，不碰 12 的 `domain/source`、`source-index`、`contract/source.ts`、`app/handlers/source.ts`、`crew/tools/source`、`import/bootstrap/layout.ts`）；`contract/index.ts` 只加 15 自己的导出
**Read first:** `.workflow/research/ux-direction-v7.md` §6、K2；`.workflow/specs/v8-rebuild.md`「4」
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k2-sessions.test.ts` → 全绿；`tests/unit/v8/k2-sessions.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k2-sessions.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
**Base commit:** f144c704894e24a054dd6050c20f5da7f9b409f6

- [x] `session.open` 按「作品 + 职务 + 锚点」解析（制片每作一条主线；规则专项只给支持该范围的专业成员），统一三处资产锚点实现，不截字符串猜资产；`scopeRefs`；对象拆合记 `anchor_redirect`
- [x] `session.send`：正文、附件、引用至少一项；`auto/steer/follow_up`；`replyToEntryId`、`decisionRef`；附件和引用不能被解析为批准
- [x] `session.retry` 按尾轮重试；`session.delta`、`session.list`、`crew.summary` 带来源、执行职务、焦点、任务与执行身份
- [x] 通用草稿存储 `crew_draft` 与 `crew.draft.get/put/discard`（四类草稿共用，本任务先接会话草稿：文字、附件、引用、定位、回复对象），起草时固定对象；跨作品上传归属起草作品；会话锚点解析由 `domain/sessions` 提供，素材池只调用它（素材池代码仍归 09、17）
- [x] 展示与发给模型的上下文分别装配；常规进度卡只渲染不进模型历史，制片被唤醒时注入紧凑状态快照
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C01；行为规则 B02、B07；0.2.0 恢复 R:620；验收场景（实现） S26、S33、S35

## Progress

- 实现：Slack `#shizuku-dots` 的 dot2，用 Astra Ultra 子任务完成，补丁基于 `7a73cdf1`。开工后补授权了基线上现有的会话表、运行时、摘要事件和资产锚点入口所在的文件，清单见对账表。`recordAnchorRedirect` 提供同一事务内的写入入口；它和 12 的拆合流程打通，以及会话引用统一用 `SourceCitation`，都移交给 58。
- 本机合并：叠在 12（`ec4eea71`）之上应用。`app/handlers/bible-assets.ts` 和 `contract/crew.ts` 两处导入冲突，按 dot2 的预检说明解决。`agent-crew-domain.test.ts` 的核心表计数改为 19：12 和 15 各新增两张表，各自都把计数从 15 改成 17，合并后应为 19。用例标题里写死的「15」一并去掉。
- Check after: 在本机无头 Xvfb 上运行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries`、`k2-sessions` 与 `k3-source` 定向测试，以及完整的 `playwright.v8.config.ts`：
  - `.workflow/evidence/v8-rebuild/15/check.log`：`exit=0`，vitest 共 1649 项通过，两份定向测试共 12 项通过
  - `.workflow/evidence/v8-rebuild/15/suite.log`：`exit=0`，v8 E2E 19 项通过
  - `.workflow/evidence/v8-rebuild/15/acceptance-map.md`：各项和 restore-map 编号都有对应；跨单接线的缺项已移交 58
- Review: waived - 逐任务代码审查改为验收对账（acceptance-map.md），跨能力语义留给 G2 审; user, 2026-12-14
