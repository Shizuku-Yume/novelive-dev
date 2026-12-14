# 23: 两层设置与职务配置（K7 设置）

**Effort:** v8-rebuild
**Blocked by:** 13, 16
**Covers:** W2
**Files:** `packages/creator/src/infra/config/**`, `packages/creator/src/domain/settings/**`, `packages/creator/src/crew/roles/**`, `packages/creator/src/crew/tools/rules/**`, `packages/creator/src/contract/settings.ts`, `packages/creator/src/app/handlers/settings.ts`, `tests/unit/v8/k7-settings.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §10.1、§10.4、K7「两层设置」「故障」；`.workflow/specs/v8-rebuild.md`「9」「七」；`/home/shizuku/Project/Novelive/.workflow/research/v8-plan-review.md` 重要问题「17 不能只编辑计划」
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-settings.test.ts` → 全绿；`tests/unit/v8/k7-settings.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k7-settings.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] 全局 `config` 增用途、创作默认、每职务配置、`playerDefaults`、`notifications.{confirm,attention,chapterReady,workDone,sound}`、关闭窗口行为；作品存稀疏覆盖与修订
- [ ] `crew.roleSettings.get/save`：模型绑定、快速模型（七职务各自独立）、逐工具许可、追加提示、职责；返回有效值、来源、能力与回退原因；画师 `painterVariant` 独立
- [ ] 测试：交给模型的工具集合与执行器实际执行的一致（法定领域 ∩ 许可 ∩ 本轮允许）；模型按「步骤 → 本作 → 全局 → 能力」解析，预检、调度、直聊、恢复走同一解析
- [ ] 规则与编剧配置按作品解析，作品内工具只写本作覆盖，不再改全局编剧配置
- [ ] `workSettings.save` 同事务更新计划；`config.preflight` 按七职务和图片能力返回问题、设置路由与可执行动作
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:602、R:603、R:604、R:605、R:606、R:624；C 项 C06、C07、C27、C31、C32；行为规则 B03；验收场景（实现） S10、S16、S23
