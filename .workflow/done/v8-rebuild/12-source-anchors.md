# 12: 原文锚点与出处（K3 原文）

**Effort:** v8-rebuild
**Blocked by:** 09
**Covers:** W2
**Delivers:** `domain/source` 锚点、`remap`、`source.resolveCitation`
**Files:** `packages/creator/src/domain/source/**`, `packages/creator/src/source-index/**`（迁入 `domain/source`）, `packages/creator/src/import/bootstrap/layout.ts`, `packages/creator/src/crew/tools/source/**`（出处读取部分）, `packages/creator/src/contract/source.ts`, `packages/creator/src/app/handlers/source.ts`, `tests/unit/v8/k3-source.test.ts`；2026-12-15 补：原文表、导入入口、出处持有方（含 `app/handlers/bible-assets.ts` 的 `sourcePage`）、`source-index` 调用方的导入替换及对应测试（只做 12 所需接线；会话表与会话运行时归 15，会话一侧的出处接线由主会话在 12、15 合入后补）；`contract/index.ts` 只加 12 自己的导出
**Read first:** `.workflow/research/ux-direction-v7.md` K3「原文与引用」、§8.3；`.workflow/specs/v8-rebuild.md`「7. 设定集」原文
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k3-source.test.ts` → 全绿；`tests/unit/v8/k3-source.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k3-source.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
**Base commit:** f144c704894e24a054dd6050c20f5da7f9b409f6

- [x] 导入时先建原段锚点（来源作品、导入、原章、原段），记录当前卷章段、顺序和原图相对位置；跨章选区存有序段范围与首尾字符偏移
- [x] 领域操作 `remap`：在调用方事务内重建当前位置映射与全文索引；测试：拆分、合并、调序后旧出处仍高亮同一原段
- [x] `sourcePage` 按锚点读前后文与原位图；`source.resolveCitation` 返回目标路由、当前章段标签、高亮范围与定位游标
- [x] 设定证据、术语、译名、场次、审阅卡共用一种结构化出处（`contract/source.ts` 的 `SourceCitation`），不解析显示文字；成员回复、会话引用一侧的接线移交 58（2026-12-15，会话文件归 15）
- [x] Delivers：`domain/source` 锚点、`remap`、`source.resolveCitation`，供 13、20、37–40 使用
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C16；验收场景（实现） S14、S15

## Progress

- 实现：Slack `#shizuku-dots` 的 dot2，用 Astra Ultra 子任务完成，补丁基于 `7a73cdf1`。原先派给 dot4，它两次回复开不了，改派给 dot2。开工后补授权了原文表、导入入口、出处持有方（含 `app/handlers/bible-assets.ts` 的 `sourcePage`）和 `source-index` 调用方，只做接线，清单见对账表。成员回复和会话引用那一侧的接线移交给 58。
- Check after: 在本机无头 Xvfb 上运行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries`、`k3-source` 定向测试和完整的 `playwright.v8.config.ts`：
  - `.workflow/evidence/v8-rebuild/12/check.log`：`exit=0`，vitest 共 1639 项通过，`k3-source` 3 项通过
  - `.workflow/evidence/v8-rebuild/12/suite.log`：`exit=0`，v8 E2E 19 项通过
  - 与 15 合并后又整体跑了一遍：`.workflow/evidence/v8-rebuild/15/check.log` 中 vitest 1649 项、`k2-sessions` 与 `k3-source` 共 12 项全部通过，v8 E2E 19 项通过
  - `.workflow/evidence/v8-rebuild/12/acceptance-map.md`：除移交给 58 的会话一侧接线外，其余各项和 C16、S14、S15 都有对应
- Review: waived - 逐任务代码审查改为验收对账（acceptance-map.md），跨能力语义留给 G2 审; user, 2026-12-14
