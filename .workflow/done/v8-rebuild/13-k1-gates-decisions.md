# 13: 门禁与决定、目录稀疏提交与不参与改编、单槽调度与执行接续（K1、K5）

**Effort:** v8-rebuild
**Blocked by:** 12, 15
**Covers:** W2
**Files:** `packages/creator/src/domain/{gates,items,decisions}/**`, `packages/creator/src/contract/{items,decisions,workflow}.ts`, `packages/creator/src/app/handlers/{items,decisions}.ts`, `packages/creator/src/crew/workflow/plan/**`（门禁求值）, `tests/unit/v8/k1-decisions.test.ts`, `packages/creator/src/domain/outline/**`, `packages/creator/src/crew/tools/source/**`（目录操作部分）, `packages/creator/src/contract/outline.ts`, `packages/creator/src/app/handlers/outline.ts`, `tests/unit/v8/k1-outline.test.ts`, `packages/creator/src/crew/workflow/{queue,recovery}/**`, `packages/creator/src/domain/execution/**`（队列与接续部分）, `packages/creator/src/contract/queue.ts`, `packages/creator/src/app/handlers/queue.ts`, `tests/unit/v8/k5-queue.test.ts`；2026-12-15 补：基线中的单文件 `crew/workflow/{plan,queue,recovery}.ts`，调度器、恢复入口、四张表的装配，命令与事件注册，删除 `canvas.confirm` 时需同步修改的文件，以及对应的测试，只做 13 必需的接线；`contract/sessions.ts` 中只把 `session.proposal.resolve` 的输入与回执接到 K1；`app/handlers/sessions.ts` 中只在 `session.send` 校验之后、调用模型之前，把带 `decisionRef` 的口头决定交给提案处理器（这两个文件与 58 共用，各改各段，由主会话合并）
**Read first:** `.workflow/research/ux-direction-v7.md` §4.2–4.3、K1（目录与回看除外）；`.workflow/specs/v8-rebuild.md`「3」门禁与事项；`.workflow/research/ux-direction-v7.md` K1 目录与「目录范围」、§4.1 目录回看；`.workflow/decisions.md` 2026-12-14「v8 落地一致性」；`.workflow/research/ux-direction-v7.md` §5、§5.1、K5；`.workflow/specs/v8-rebuild.md`「3」单槽
**Base commit:** 650bb04d7c34e4e00aa3b5ca27acc133be544c9d

- [x] 本任务由原 13、14、16 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [x] wire 共同身份、执行身份与事务接缝 from 09；选图决定走 09 的候选组采用
- [x] 新增 `workflow_gate`、`gate_part`、`crew_item`、`decision` 与 `proposal` 扩展字段；`crew.items`、`crew.item`、`crew.itemsChanged`、`crew.decision`、`crew.decisionChanged`
- [x] `session.proposal.resolve` 成为唯一提交入口，删除 `canvas.confirm`；只接受提案当前合法的动作和选择；选图序号只对 `choose_style/choose_outfit/choose_asset` 有效；整批返工不能用图号批准
- [x] 五个人工开关与三组决定按规格「3」求值；关掉人工门禁照常生产；不以字符串跨修订放行；视觉门禁按「角色＋造型」划分子项
- [x] 测试：每个子项独立提案提交；口头与按钮等价且只执行一次；认领与写入两点断电后能恢复、不重复（排队点恢复与停止中批准在 13 验证）
- [x] wire `remap` from 12（拆合调序与出处映射同事务）
- [x] 稀疏目录提交：改名、移动、`participatesInAdaptation` 都带基版；冲突时整批不写、保留稀疏草稿；整卷与批量按完整目录（含未加载部分）展开
- [x] 只作参考的章不生成改编任务、不计入分母和首章候选；原书目录仍完整，玩家目录只列改编范围内的章
- [x] 目录补按原段拆章、相邻章合并，卷级拆合与原始划分可见；不重置门禁
- [x] `workflow.stage.get` 返回轨道顺序、适用性、实际结果与可改项（应用部分在 20）
- [x] `work`、`chapter` 的队列与恢复字段；`crew.prioritize({preemptActive})`、`crew.queue.reorder`、`workflow.chapter.setPriority`、`crew.resume({chapterId})`；`crew.queue` 与 `crew.queueChanged` 共用快照
- [x] 资格：按任务判断依赖与阻断范围，作品取「至少一个可执行任务」；等人本身不让槽，只有没有可执行任务才让槽；拖到首位的等待作品不占槽；门禁解除且有后续工作的作品回队首但不抢占
- [x] 停止：持久化停止意图、撤出队列、传播取消、迟到的不可取消结果丢弃；停止中通过门禁不自动回队
- [x] 测试：双作品让槽与抢占、排队中停止、停止中批准、仅恢复会话、接续后再次重启；`queued → held` 不记中断；崩溃只置 `resume_required`；认领后在排队点断电能恢复；停止中批准只保存、标为「继续制作后执行」
- [x] 模型请求状态不明时按凭据核实，无法核实就标为结果不明并提供明确重试，不自动重发
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C08、C15、C21、C10、C19、C02；行为规则 B04、B06、B07、B05、B01；0.2.0 恢复 R:601、R:619、R:620、R:599、R:600、R:608、R:609；验收场景（实现） S20、S26、S27、S28、S29、S32、S13、S15、S30、S31、S33、S34

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 13）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k1-decisions.test.ts` → 全绿；`tests/unit/v8/k1-decisions.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k1-decisions.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
2. （原 14）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k1-outline.test.ts` → 全绿；`tests/unit/v8/k1-outline.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k1-outline.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
3. （原 16）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k5-queue.test.ts` → 全绿；`tests/unit/v8/k5-queue.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k5-queue.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

## Progress

- 实现：Slack `#shizuku-dots` 上的 dot2，用 Astra Persistent 子任务完成，补丁基于 `9e634fa0`；叠在 58 之上三方合并，没有冲突。开工后补授权了基线里的单文件 `plan`、`queue`、`recovery`，以及装配与注册，还有会话文件里的两段受限改动，清单见对账表。
- Check after: 在本机无头 Xvfb 上运行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries`，k1-decisions、k1-outline、k5-queue 与 k2、k3 定向测试，`canvas.confirm` 的 `rg`，以及完整的 `playwright.v8.config.ts`：
  - `.workflow/evidence/v8-rebuild/13/check.log`：`exit=0`，vitest 共 1683 项，五组定向测试共 46 项通过；`rg` 无命中（`rg-exit=1`）
  - `.workflow/evidence/v8-rebuild/13/suite.log`：`exit=0`，v8 E2E 19 项通过
  - `.workflow/evidence/v8-rebuild/13/acceptance-map.md`：17 组行为、30 条追溯都有对应；「基线外衔接与限制」一节写明了凭据核实与 K6 交接的边界
- Review: waived - 逐任务代码审查改为验收对账（acceptance-map.md），运行时语义留给 G2 审; user, 2026-12-14
