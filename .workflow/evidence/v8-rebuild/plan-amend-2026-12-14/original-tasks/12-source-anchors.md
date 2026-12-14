# 12: 原文锚点与出处（K3 原文）

**Effort:** v8-rebuild
**Blocked by:** 09
**Covers:** W2
**Delivers:** `domain/source` 锚点、`remap`、`source.resolveCitation`
**Files:** `packages/creator/src/domain/source/**`, `packages/creator/src/source-index/**`（迁入 `domain/source`）, `packages/creator/src/import/bootstrap/layout.ts`, `packages/creator/src/crew/tools/source/**`（出处读取部分）, `packages/creator/src/contract/source.ts`, `packages/creator/src/app/handlers/source.ts`, `tests/unit/v8/k3-source.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` K3「原文与引用」、§8.3；`.workflow/specs/v8-rebuild.md`「7. 设定集」原文
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k3-source.test.ts` → 全绿；`tests/unit/v8/k3-source.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k3-source.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] 导入时先建原段锚点（来源作品、导入、原章、原段），记录当前卷章段、顺序和原图相对位置；跨章选区存有序段范围与首尾字符偏移
- [ ] 领域操作 `remap`：在调用方事务内重建当前位置映射与全文索引；测试：拆分、合并、调序后旧出处仍高亮同一原段
- [ ] `sourcePage` 按锚点读前后文与原位图；`source.resolveCitation` 返回目标路由、当前章段标签、高亮范围与定位游标
- [ ] 设定证据、术语、译名、场次、审阅卡、成员回复、会话引用共用一种结构化出处，不解析显示文字
- [ ] Delivers：`domain/source` 锚点、`remap`、`source.resolveCitation`，供 14、20、37–40 使用
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：C 项 C16；验收场景（实现） S14、S15
