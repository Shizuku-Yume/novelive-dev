# 20: 草稿、影响预览与正式应用，返工范围与执行（K4）

**Effort:** v8-rebuild
**Blocked by:** 17, 59, 60, 61
**Covers:** W2
**Files:** `packages/creator/src/domain/{impact,script}/**`, `packages/creator/src/domain/drafts/**`（只加剧本、审阅、设置三类）, `packages/creator/src/editor/**`（应用通道）, `packages/creator/src/contract/{drafts,editor}.ts`, `packages/creator/src/app/handlers/{drafts,editor,stages}.ts`, `tests/unit/v8/k4-drafts.test.ts`, `packages/creator/src/domain/rework/**`, `packages/creator/src/crew/workflow/rework/**`, `packages/creator/src/crew/tools/crew-sync/**`, `packages/creator/src/contract/rework.ts`, `packages/creator/src/app/handlers/rework.ts`, `tests/unit/v8/k4-rework.test.ts`
**Read first:** `.workflow/research/ux-direction-v7.md` §4.1、§7、K4「暂存、应用和影响」；`.workflow/specs/v8-rebuild.md`「5」；`.workflow/research/ux-direction-v7.md` §9.2、K4「重画范围」；`.workflow/specs/v8-rebuild.md`「6」重画
**Base commit:** 84fd8b9554f852bc567055504aa0461bcbeefcf3

- [x] 本任务由原 20、21 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [x] wire `remap` 与出处 from 12（新增、移动场次时同时提交稳定场身份与原段边界）
- [x] 复用 15 的通用草稿存储，接入剧本、审阅、设置三类草稿；`editor.previewImpact` 与 `workflow.stage.preview/apply` 共用同一影响服务；无差异不写、不派工
- [x] `editor.applyDraft` 与回看提交只消费影响清单与所选处置，按章原子提交行、场、出处；回看画风与造型的「只采用新依据 / 重画列出范围」走同一通道
- [x] 在途下游：`restart_new` 只终止所列执行并按新输入另建链；`finish_old` 用原章快照、基准与画风完成；都不清当前可玩发布；测试覆盖
- [x] 首章实际差异按来源提炼规则一次；独立字段按字段合并，基版改变时对照新版重新应用
- [x] `crew.rework.scope`（按章、角色、地点、单图与过期 / 失败筛选，选择跨筛选保留）、`preview`（去重图集、原因、参考附件、冻结目标与用量参考）、`propose`、`get`、`retryFailed`、`crew.reworkChanged`；`rework_target`
- [x] 执行消费者：`redo_chapter`、`resynthesize_volume`、`restage_chapter`、`re_review_chapter`、`batch_redraw`、`redraw_chapter_assets`、`redraw_character_sprites`、`art.desensitize`（改画面批准后执行）；以实际交付回写完成，共享图一份目标多处引用，只重试失败项
- [x] 重画候选：可指定候选来源与数量，可停止重画；未批准的下游连锁另列影响，不隐式启动
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C09、C16、C21、C22、C23；行为规则 B09、B10、B11；0.2.0 恢复 R:617、R:618、R:619、R:608、R:610、R:613；验收场景（实现） S36、S37、S39、S42

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 20）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k4-drafts.test.ts` → 全绿；`tests/unit/v8/k4-drafts.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k4-drafts.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
2. （原 21）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k4-rework.test.ts` → 全绿；`tests/unit/v8/k4-rework.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k4-rework.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

## Progress

- 实现：Slack `#shizuku-dots` 上的 dot4，用 Astra Ultra 子任务完成，补丁基于 `fcdd63b4`，41 个文件。之后 rebase 到 22 之上，三处冲突都是两边各自新增的导入或事件名，两边都保留。
- Check after: 本机无头 Xvfb 上运行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries`，退出 0（vitest 1773 项，含 k4-drafts 和 k4-rework；rebase 前在原基线上单独跑过，两组定向测试 19 项）；完整 v8 Playwright 20/20。
- 对账表里标「缺」的跨屏操作和部分目录组合已记进 runbook/followups.md，留给 33、35、47、48 和 G3。
- 证据：`.workflow/evidence/v8-rebuild/20/{check,check-base,suite}.log`、`acceptance-map.md`
- Review: waived - 逐任务代码审查改为验收对账（acceptance-map），运行时语义留给 G3 关口; user, 2026-12-14
