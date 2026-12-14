# 21: 返工范围、提案与执行消费者（K4 返工）

**Effort:** v8-rebuild
**Blocked by:** 17, 20
**Covers:** W2
**Files:** `packages/creator/src/domain/rework/**`, `packages/creator/src/crew/workflow/rework/**`, `packages/creator/src/crew/tools/crew-sync/**`, `packages/creator/src/contract/rework.ts`, `packages/creator/src/app/handlers/rework.ts`, `tests/unit/v8/k4-rework.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §9.2、K4「重画范围」；`.workflow/specs/v8-rebuild.md`「6」重画
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k4-rework.test.ts` → 全绿；`tests/unit/v8/k4-rework.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k4-rework.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] `crew.rework.scope`（按章、角色、地点、单图与过期 / 失败筛选，选择跨筛选保留）、`preview`（去重图集、原因、参考附件、冻结目标与用量参考）、`propose`、`get`、`retryFailed`、`crew.reworkChanged`；`rework_target`
- [ ] 执行消费者：`redo_chapter`、`resynthesize_volume`、`restage_chapter`、`re_review_chapter`、`batch_redraw`、`redraw_chapter_assets`、`redraw_character_sprites`、`art.desensitize`（改画面批准后执行）；以实际交付回写完成，共享图一份目标多处引用，只重试失败项
- [ ] 重画候选：可指定候选来源与数量，可停止重画；未批准的下游连锁另列影响，不隐式启动
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:608、R:610、R:613；C 项 C21、C22、C23；验收场景（实现） S39、S42
