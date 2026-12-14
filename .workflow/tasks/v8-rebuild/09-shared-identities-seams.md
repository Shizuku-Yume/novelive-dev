# 09: 共同身份与事务接缝、候选组与正式素材写入、删除版本历史

**Effort:** v8-rebuild
**Blocked by:** 08, 55, 56
**Covers:** W2
**Delivers:** 共同身份类型、`task_execution`、`model_request`、事务与提交后派发接缝
**Files:** `packages/creator/src/contract/{refs,routes}.ts`, `packages/creator/src/domain/project/{tx,dispatch}*`, `packages/creator/src/domain/execution/**`（身份与表）, `packages/creator/src/agent-runtime/**`（请求身份透传）, `tests/unit/v8/seams.test.ts`, `packages/creator/src/domain/assets/**`, `packages/creator/src/crew/workflow/asset-pool/**`, `packages/creator/src/crew/tools/art/**`（采用与候选部分）, `packages/creator/src/contract/assets.ts`, `packages/creator/src/app/handlers/assets.ts`, `tests/unit/v8/assets-formal.test.ts`, `packages/creator/src/domain/project/{schema,stores}/**`（历史表）, `packages/creator/src/agent-runtime/proposals.ts`, `packages/creator/src/app/handlers/**`（撤销与恢复处理器）, `packages/creator/src/editor/{history,revisions}/**`, `packages/creator/src/domain/script/**`（接收编辑算法）, `packages/creator/src/contract/{sessions,editor,events,slow}.ts`, `packages/creator/src/crew/tools/**`（撤销）, 相关测试, `tests/unit/v8/no-history.test.ts`；2026-12-15 补：`packages/creator/src/app/host/editor.ts`、`crew/roles/registry.ts`、`domain/project/types.ts`、`bible/editing/patch-entry.ts`，以及删除 `asset_version` 与旧历史命令时必须同步修改的其他 creator 文件（只做删除和接线）；`contract/index.ts` 只加 09 自己的导出
**Read first:** `.workflow/specs/v8-rebuild.md`「二」事务与恢复、三个身份；`.workflow/research/ux-direction-v7.md` K1 恢复顺序、K4「暂存、应用和影响」InputRef、K5「任务与接续」；`.workflow/research/v8-plan-review.md` 阻断 2；`.workflow/research/ux-direction-v7.md` K4「资料和图」；`.workflow/specs/v8-rebuild.md`「二」正式素材与参考资料分开；`.workflow/research/v8-plan-review.md` 阻断 2、重要问题「正式图与参考资料不可混写」；`.workflow/specs/v8-rebuild.md`「二」删除的机制；`.workflow/research/ux-direction-v7.md` K4 首段；`.workflow/research/v8-architecture-audit.md`「遗留物」
**Base commit:** d5e10e0901343f2428e581ab23890ecc7a464b7a
**Status:** active

- [ ] 本任务由原 09、10、11 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [ ] 契约类型：`ObjectRef{kind,id,revision,…}`、`Route{workId,view,…}`（UI 与 Desktop 深链共用）、`InputRef`、`ContentRef`、`DecisionRef`、候选组与发布引用
- [ ] 新增 `task_execution`、`model_request` 表与领域 API（创建、受理、交付、中断、接续关联）；模型请求以 `request_key` 标识，由 agent-runtime 与图片请求透传
- [ ] 领域写入事务接缝：同一事务记录业务修订、事项或步骤投影、文件写入意图与执行需求，提交后再交付文件、派发、发事件；测试：提交后断电，重开只补未完成部分，不重复写入
- [ ] Delivers：上述类型与接缝，供 09–25 使用
- [ ] wire 共同身份与事务接缝 （组内接线：在本任务内接通，并有断言覆盖）
- [ ] 候选组：每个候选保存派发时的 `styleRef`、`baseRef`；采用逐图核对，所选目标均已采用或明确放弃后结束该组
- [ ] 正式写入通道：监修通过后的采用、占位补图、「换成我的图」统一提交文件意图、登记、当前内容引用与依赖过期；素材池与现有采用路径迁到该通道，不再读写 `asset_version`
- [ ] 参考资料上传只进入本作资料：不能被采用、不发布、不清除过期；测试覆盖两者的区别
- [ ] 换基准图后旧差分保持过期
- [ ] 先把编辑算法（`editor/history/index.ts` 的写入逻辑）提取到 `domain/script`；保留 `pending_action`、线性会话、播放器回看与编辑器内存 Ctrl+Z
- [ ] 删除 `asset_version`、`history` 表与索引、旧指针、撤销快照、`proposal` 可撤销分级，以及 `session.proposal.undo`、`bibleAssets.restoreVersion`、`editor.undo/history/resolveHistoryAsset` 和相关事件、工具、文件归档与旧测试断言；`rg -n "asset_version|restoreVersion|proposal\.undo|editor\.undo|editor\.history|resolveHistoryAsset|undo_snapshot" packages/` 无结果
- [ ] 正式动作在提交时把文字差异或两张前后缩略图写入消息卡，不从当前内容回算；测试覆盖
- [ ] 删除前端文字写入设定集的入口（03 已收成一处）
- [ ] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C23；行为规则 B08、B13；0.2.0 恢复 R:600、R:612；验收场景（实现） S35、S37

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 09）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/seams.test.ts` → 全绿；`tests/unit/v8/seams.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/seams.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
2. （原 10）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/assets-formal.test.ts` → 全绿；`tests/unit/v8/assets-formal.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/assets-formal.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
3. （原 11）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/no-history.test.ts` → 全绿；`tests/unit/v8/no-history.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/no-history.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
