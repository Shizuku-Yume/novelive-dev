# 18: 可玩发布与舞台事件（K6 发布）

**Effort:** v8-rebuild
**Blocked by:** 17
**Covers:** W2
**Files:** `packages/creator/src/domain/publication/**`, `packages/creator/src/crew/workflow/steps/publish/**`, `packages/creator/src/contract/{publication,events}.ts`（发布与章事件）, `packages/creator/src/app/handlers/publication.ts`, `tests/unit/v8/k6-publication.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §9.3、§11、K6 后半；`.workflow/specs/v8-rebuild.md`「8」
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k6-publication.test.ts` → 全绿；`tests/unit/v8/k6-publication.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k6-publication.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] 新增 `chapter_publication`、`chapter.publication_id`；`Publication{publicationId,chapterRevision,published,playable,placeholderIds,missingRefs}` 由编译、资源解析与正式提交产生且不可变
- [ ] 只有正式采用才发 `asset.changed`；`chapter.changed` 带 `publicationId`；仅文字变化能沿用现有演出时重编译，否则待本稿交付齐备再原子切换；旧链交付不能覆盖更新的发布
- [ ] 首章门禁：有真实可玩发布（含可用占位）才开试玩；「确认本章」绑定当前发布
- [ ] 已发布未变更的章只检查门禁，不重跑素材池；「需要处理」与未发布正交
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：C 项 C24；行为规则 B11、B15；验收场景（实现） S40、S41、S43
