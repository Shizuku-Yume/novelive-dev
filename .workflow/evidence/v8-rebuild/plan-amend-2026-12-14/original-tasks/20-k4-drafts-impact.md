# 20: 草稿、影响预览与正式应用（K4）

**Effort:** v8-rebuild
**Blocked by:** 14, 18
**Covers:** W2
**Files:** `packages/creator/src/domain/{impact,script}/**`, `packages/creator/src/domain/drafts/**`（只加剧本、审阅、设置三类）, `packages/creator/src/editor/**`（应用通道）, `packages/creator/src/contract/{drafts,editor}.ts`, `packages/creator/src/app/handlers/{drafts,editor,stages}.ts`, `tests/unit/v8/k4-drafts.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §4.1、§7、K4「暂存、应用和影响」；`.workflow/specs/v8-rebuild.md`「5」
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k4-drafts.test.ts` → 全绿；`tests/unit/v8/k4-drafts.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k4-drafts.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] wire `remap` 与出处 from 12（新增、移动场次时同时提交稳定场身份与原段边界）
- [ ] 复用 15 的通用草稿存储，接入剧本、审阅、设置三类草稿；`editor.previewImpact` 与 `workflow.stage.preview/apply` 共用同一影响服务；无差异不写、不派工
- [ ] `editor.applyDraft` 与回看提交只消费影响清单与所选处置，按章原子提交行、场、出处；回看画风与造型的「只采用新依据 / 重画列出范围」走同一通道
- [ ] 在途下游：`restart_new` 只终止所列执行并按新输入另建链；`finish_old` 用原章快照、基准与画风完成；都不清当前可玩发布；测试覆盖
- [ ] 首章实际差异按来源提炼规则一次；独立字段按字段合并，基版改变时对照新版重新应用
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:617、R:618、R:619；C 项 C09、C16；行为规则 B09、B10、B11；验收场景（实现） S36、S37
