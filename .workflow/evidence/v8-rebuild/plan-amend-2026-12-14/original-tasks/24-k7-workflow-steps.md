# 24: 流程编辑与步骤执行（K7 流程）

**Effort:** v8-rebuild
**Blocked by:** 17, 23
**Covers:** W2
**Files:** `packages/creator/src/crew/workflow/plan/**`, `packages/creator/src/crew/workflow/steps/{review,check}/**`, `packages/creator/src/contract/workflow.ts`, `packages/creator/src/app/handlers/workflow.ts`, `tests/unit/v8/k7-workflow.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §10.2、K7「流程编辑」「逐步失败策略」；`.workflow/specs/v8-rebuild.md`「9」制作流程
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-workflow.test.ts` → 全绿；`tests/unit/v8/k7-workflow.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k7-workflow.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] 步骤：稳定身份、种类、依赖与顺序、职务、模型覆盖、返修策略、`failurePolicy` 与只读 `allowedFailurePolicies`、自动接受、停顿；去掉协议里的固定 20 轮上限
- [ ] 每步声明 `requiredInputs`、`capabilities`、`outputs`、`completion`，按选定职务的实际能力与输入判断可执行性，按交付凭据判断完成；审稿缺结论不算通过
- [ ] `custom_check` 是实际执行的步骤：按实例保存要求、读入成果与检查结论，多项不互相覆盖
- [ ] `use_placeholder` 只对出图目标可用，且要按 17 正式写入后才继续；`keep_valid` 只在依赖仍满足时可用
- [ ] `workflow.presets.list/save` 与 `applyPreset`：默认、全自动、精修、自存，区分改过未另存；保存与制片调计划共用依赖检查与修订写入
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:604、R:605；C 项 C28、C29、C30；行为规则 B04、B05；验收场景（实现） S17、S18、S19、S20
