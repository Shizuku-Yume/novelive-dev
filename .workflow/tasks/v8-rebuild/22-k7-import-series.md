# 22: 导入识别与系列、两层设置与职务配置、流程编辑（K7）

**Effort:** v8-rebuild
**Blocked by:** 17, 59, 60
**Covers:** W2
**Files:** `packages/creator/src/import/**`（识别与建档分离）, `packages/creator/src/app/import/**`, `packages/creator/src/domain/series/**`, `packages/creator/src/contract/{import,series}.ts`, `packages/creator/src/app/handlers/{import,series}.ts`, `tests/unit/v8/k7-import.test.ts`, `packages/creator/src/infra/config/**`, `packages/creator/src/domain/settings/**`, `packages/creator/src/crew/roles/**`, `packages/creator/src/crew/tools/rules/**`, `packages/creator/src/contract/settings.ts`, `packages/creator/src/app/handlers/settings.ts`, `tests/unit/v8/k7-settings.test.ts`, `packages/creator/src/crew/workflow/plan/**`, `packages/creator/src/crew/workflow/steps/{review,check}/**`, `packages/creator/src/contract/workflow.ts`, `packages/creator/src/app/handlers/workflow.ts`, `tests/unit/v8/k7-workflow.test.ts`
**Read first:** `.workflow/research/ux-direction-v7.md` §2、K7「导入」「识别与建档分离」「改名」；`.workflow/specs/v8-rebuild.md`「2」；`.workflow/research/ux-direction-v7.md` §10.1、§10.4、K7「两层设置」「故障」；`.workflow/specs/v8-rebuild.md`「9」「七」；`.workflow/research/v8-plan-review.md` 重要问题「17 不能只编辑计划」；`.workflow/research/ux-direction-v7.md` §10.2、K7「流程编辑」「逐步失败策略」；`.workflow/specs/v8-rebuild.md`「9」制作流程
**Base commit:** 5dd024deb1ced18ae971610059b917418179c1fb
**Status:** active

- [ ] 本任务由原 22、23、24 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [ ] `import.inspect`：五种格式返回格式、编码与置信度（含候选编码）、语言、书名、作者、章与图数量、预览和可复用解析引用；不可复制文字的 PDF 返回明确原因
- [ ] `import.file` 接收解析引用、系列与阅读顺位、创作选项（含 `participatesInAdaptation` 预填）和画风参考；可取消，取消后能续办；首卷归属统一
- [ ] `crew.series` 严格按系列 → 卷 → 作品 → 章，带封面、顺位、跨作角色与去重统计；导入的作品不参与工程调序
- [ ] `work.rename({expectedOutlineRevision})` 与目录共用写入，发 `library.changed` 与 `crew.boardChanged`
- [ ] 全局 `config` 增用途、创作默认、每职务配置、`playerDefaults`、`notifications.{confirm,attention,chapterReady,workDone,sound}`、关闭窗口行为；作品存稀疏覆盖与修订
- [ ] `crew.roleSettings.get/save`：模型绑定、快速模型（七职务各自独立）、逐工具许可、追加提示、职责；返回有效值、来源、能力与回退原因；画师 `painterVariant` 独立
- [ ] 测试：交给模型的工具集合与执行器实际执行的一致（法定领域 ∩ 许可 ∩ 本轮允许）；模型按「步骤 → 本作 → 全局 → 能力」解析，预检、调度、直聊、恢复走同一解析
- [ ] 规则与编剧配置按作品解析，作品内工具只写本作覆盖，不再改全局编剧配置
- [ ] `workSettings.save` 同事务更新计划；`config.preflight` 按七职务和图片能力返回问题、设置路由与可执行动作
- [ ] 步骤：稳定身份、种类、依赖与顺序、职务、模型覆盖、返修策略、`failurePolicy` 与只读 `allowedFailurePolicies`、自动接受、停顿；去掉协议里的固定 20 轮上限
- [ ] 每步声明 `requiredInputs`、`capabilities`、`outputs`、`completion`，按选定职务的实际能力与输入判断可执行性，按交付凭据判断完成；审稿缺结论不算通过
- [ ] `custom_check` 是实际执行的步骤：按实例保存要求、读入成果与检查结论，多项不互相覆盖
- [ ] `use_placeholder` 只对出图目标可用，且要按 17 正式写入后才继续；`keep_valid` 只在依赖仍满足时可用
- [ ] `workflow.presets.list/save` 与 `applyPreset`：默认、全自动、精修、自存，区分改过未另存；保存与制片调计划共用依赖检查与修订写入
- [ ] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C03、C04、C05、C06、C07、C27、C31、C32、C28、C29、C30；行为规则 B03、B04、B05；0.2.0 恢复 R:597、R:598、R:601、R:602、R:603、R:604、R:605、R:606、R:624；验收场景（实现） S11、S12、S10、S16、S23、S17、S18、S19、S20

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 22）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-import.test.ts` → 全绿；`tests/unit/v8/k7-import.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k7-import.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
2. （原 23）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-settings.test.ts` → 全绿；`tests/unit/v8/k7-settings.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k7-settings.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
3. （原 24）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-workflow.test.ts` → 全绿；`tests/unit/v8/k7-workflow.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k7-workflow.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
