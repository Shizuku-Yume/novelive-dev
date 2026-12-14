# 13: 门禁、子项、事项与决定（K1）

**Effort:** v8-rebuild
**Blocked by:** 09, 10, 11
**Covers:** W2
**Files:** `packages/creator/src/domain/{gates,items,decisions}/**`, `packages/creator/src/contract/{items,decisions,workflow}.ts`, `packages/creator/src/app/handlers/{items,decisions}.ts`, `packages/creator/src/crew/workflow/plan/**`（门禁求值）, `tests/unit/v8/k1-decisions.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §4.2–4.3、K1（目录与回看除外）；`.workflow/specs/v8-rebuild.md`「3」门禁与事项
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k1-decisions.test.ts` → 全绿；`tests/unit/v8/k1-decisions.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k1-decisions.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] wire 共同身份、执行身份与事务接缝 from 09；选图决定走 10 的候选组采用
- [ ] 新增 `workflow_gate`、`gate_part`、`crew_item`、`decision` 与 `proposal` 扩展字段；`crew.items`、`crew.item`、`crew.itemsChanged`、`crew.decision`、`crew.decisionChanged`
- [ ] `session.proposal.resolve` 成为唯一提交入口，删除 `canvas.confirm`；只接受提案当前合法的动作和选择；选图序号只对 `choose_style/choose_outfit/choose_asset` 有效；整批返工不能用图号批准
- [ ] 五个人工开关与三组决定按规格「3」求值；关掉人工门禁照常生产；不以字符串跨修订放行；视觉门禁按「角色＋造型」划分子项
- [ ] 测试：每个子项独立提案提交；口头与按钮等价且只执行一次；认领与写入两点断电后能恢复、不重复（排队点恢复与停止中批准在 16 验证）
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:601、R:619、R:620；C 项 C08、C15、C21；行为规则 B04、B06、B07；验收场景（实现） S20、S26、S27、S28、S29、S32
