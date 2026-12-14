# 16: 单槽调度与执行接续（K5）

**Effort:** v8-rebuild
**Blocked by:** 13, 15
**Covers:** W2
**Files:** `packages/creator/src/crew/workflow/{queue,recovery}/**`, `packages/creator/src/domain/execution/**`（队列与接续部分）, `packages/creator/src/contract/queue.ts`, `packages/creator/src/app/handlers/queue.ts`, `tests/unit/v8/k5-queue.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §5、§5.1、K5；`.workflow/specs/v8-rebuild.md`「3」单槽
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k5-queue.test.ts` → 全绿；`tests/unit/v8/k5-queue.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k5-queue.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] `work`、`chapter` 的队列与恢复字段；`crew.prioritize({preemptActive})`、`crew.queue.reorder`、`workflow.chapter.setPriority`、`crew.resume({chapterId})`；`crew.queue` 与 `crew.queueChanged` 共用快照
- [ ] 资格：按任务判断依赖与阻断范围，作品取「至少一个可执行任务」；等人本身不让槽，只有没有可执行任务才让槽；拖到首位的等待作品不占槽；门禁解除且有后续工作的作品回队首但不抢占
- [ ] 停止：持久化停止意图、撤出队列、传播取消、迟到的不可取消结果丢弃；停止中通过门禁不自动回队
- [ ] 测试：双作品让槽与抢占、排队中停止、停止中批准、仅恢复会话、接续后再次重启；`queued → held` 不记中断；崩溃只置 `resume_required`；认领后在排队点断电能恢复；停止中批准只保存、标为「继续制作后执行」
- [ ] 模型请求状态不明时按凭据核实，无法核实就标为结果不明并提供明确重试，不自动重发
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:608、R:609；C 项 C02、C08；行为规则 B01、B06；验收场景（实现） S15、S30、S31、S32、S33、S34
