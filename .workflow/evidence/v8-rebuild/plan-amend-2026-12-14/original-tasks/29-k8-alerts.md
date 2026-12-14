# 29: 通知闭环与深链（K8 通知）

**Effort:** v8-rebuild
**Blocked by:** 13, 23
**Covers:** W2
**Delivers:** 通知深链载荷与落点约定
**Files:** `packages/creator/src/domain/alerts/**`, `packages/creator/src/contract/alerts.ts`, `packages/creator/src/app/handlers/alerts.ts`, `apps/desktop/src/main/notifications/**`, `tests/unit/v8/k8-alerts.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §12.3、K8「通知闭环」
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k8-alerts.test.ts` → 全绿；`tests/unit/v8/k8-alerts.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k8-alerts.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] `crew.alert` 扩展为带事项与 `Route`；门禁和下游通知按 13 的实际来源生产，不固定指向制片
- [ ] `crew.alerts`、`crew.alert.resolve`、`crew.alert.read`；`crew_alert` 只记送达与已读，待办仍查事项；按作品聚合，已处理折叠到组尾；已处理、取消或过期的链接只显示该次结果与有效去向
- [ ] 「全部标为已读」只覆盖操作时已送达的通知；测试：之后送达的不受影响
- [ ] Desktop 发送前按种类读取四个开关，按 `sound` 决定静音；深链携带作品、通知、事项与目标
- [ ] Delivers：深链载荷与站内落点约定，供 45 使用
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:626；C 项 C25、C26；验收场景（实现） S45
