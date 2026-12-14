# 17: 单图尝试与占位、可玩发布与舞台事件、看板投影（K6、K3 看板）

**Effort:** v8-rebuild
**Blocked by:** 13
**Covers:** W2
**Files:** `packages/creator/src/domain/assets/attempts/**`, `packages/creator/src/crew/workflow/steps/{paint,inspect}/**`, `packages/creator/src/crew/tools/art/**`（候选事件部分）, `packages/creator/src/contract/assets.ts`（尝试与处理部分）, `packages/creator/src/app/handlers/assets.ts`, `tests/unit/v8/k6-attempts.test.ts`, `packages/creator/src/domain/publication/**`, `packages/creator/src/crew/workflow/steps/publish/**`, `packages/creator/src/contract/{publication,events}.ts`（发布与章事件）, `packages/creator/src/app/handlers/publication.ts`, `tests/unit/v8/k6-publication.test.ts`, `packages/creator/src/domain/board/**`, `packages/creator/src/crew/workflow/projection/**`, `packages/creator/src/contract/board.ts`, `packages/creator/src/app/handlers/board.ts`, `packages/creator/src/domain/sessions/**`（仅分页读取）, `packages/creator/src/domain/bible/**`（仅列表分页读取）, `tests/unit/v8/k3-board.test.ts`, `tests/unit/agent-crew-w2-e2e.test.ts`（同步 overview 断言）
**Read first:** `.workflow/research/ux-direction-v7.md` §9.1、K6 前半；`.workflow/specs/v8-rebuild.md`「6」素材出错；`.workflow/research/ux-direction-v7.md` §9.3、§11、K6 后半；`.workflow/specs/v8-rebuild.md`「8」；`.workflow/research/ux-direction-v7.md` K3；`.workflow/specs/v8-rebuild.md`「3」

- [ ] 本任务由原 17、18、19 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [ ] 新增 `asset_attempt`、`asset_resolution`、`asset.placeholder_ref`；`workflow.asset.retry({mode: same | rephrase})`、`usePlaceholder`、`skip`、`workflow.assetChanged`
- [ ] 改画面：按失败图、原方案与意见生成新方案并保存，交创作者比较（批准走 13 的决定，返工执行在 20）
- [ ] 测试：同一次失败只有一个处理认领生效（原图重试与改画面竞合）；重试再失败以新失败身份延续原事项；另一张失败图不挡这张重试
- [ ] 单图插话：`session.send` 的 `imageTiming: interrupt_one | next_image` 只取消或推迟所选尝试，批内其他图保留
- [ ] 未采用候选只发 `asset.candidateCreated`
- [ ] 新增 `chapter_publication`、`chapter.publication_id`；`Publication{publicationId,chapterRevision,published,playable,placeholderIds,missingRefs}` 由编译、资源解析与正式提交产生且不可变
- [ ] 只有正式采用才发 `asset.changed`；`chapter.changed` 带 `publicationId`；仅文字变化能沿用现有演出时重编译，否则待本稿交付齐备再原子切换；旧链交付不能覆盖更新的发布
- [ ] 首章门禁：有真实可玩发布（含可用占位）才开试玩；「确认本章」绑定当前发布
- [ ] 已发布未变更的章只检查门禁，不重跑素材池；「需要处理」与未发布正交
- [ ] 每次步骤状态变化写 `workflow_step_state`；演出提交写 `chapter_asset_ref`；`work.projection_seq` 递增
- [ ] `crew.overview` 轻量化；新增 `crew.chapters`（分页、筛选、搜索）与 `crew.boardChanged`；行含步骤、出图与监修计数、发布与可玩、占位数、事项、缩略图
- [ ] `session.list/get`、`bibleAssets.list/get/candidates` 按索引与游标读取，不先全读再切片
- [ ] 测试：500 章夹具分页与筛选；重启后从计划、步骤记录、门禁、事项与会话重建，不从章序合成
- [ ] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C21、C24、C08、C17、C18、C20；行为规则 B15、B11；0.2.0 恢复 R:610、R:613、R:596、R:608、R:611、R:612；验收场景（实现） S36、S38、S39、S40、S41、S43

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 17）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k6-attempts.test.ts` → 全绿；`tests/unit/v8/k6-attempts.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k6-attempts.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
2. （原 18）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k6-publication.test.ts` → 全绿；`tests/unit/v8/k6-publication.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k6-publication.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
3. （原 19）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k3-board.test.ts` → 全绿；`tests/unit/v8/k3-board.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k3-board.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
