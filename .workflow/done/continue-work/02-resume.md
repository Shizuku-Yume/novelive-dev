# 02: 续跑原步骤与子任务，不重派整步

**Effort:** continue-work
**Blocked by:** None
**Covers:** W2
**Files:** packages/creator/src/agent-runtime/children.ts, packages/creator/src/agent-runtime/session-store.ts, packages/creator/src/crew/tools/delegate.ts, packages/creator/src/crew/workflow/scheduler.ts, packages/creator/src/crew/workflow/queue.ts, packages/creator/src/crew/workflow/recovery*, packages/creator/src/crew/workflow/steps/{check,write,review,direct,helpers,types}.ts, packages/creator/src/crew/workflow/continue*.ts, packages/creator/src/app/handlers/{workflow,queue,sessions}.ts, packages/creator/src/domain/{execution（除 requests.ts）,items,sessions}/**, packages/creator/src/contract/queue.ts, tests/unit/v8/{k5-queue,k2-sessions,k7-writer,f15-delegate,continue-resume*}.test.ts
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md、DESIGN.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/f15-delegate.test.ts tests/unit/v8/k5-queue.test.ts tests/unit/v8/k7-writer.test.ts` → 既有相关用例与本项恢复行为通过（on base: passes，14 文件合跑 199 项；新增故障由 W2 在集成时另验）
**Base commit:** 59b21f4cecc210789385f4307c86b1a87158acb2

- [x] 按规格 W2 和并行接口：旧文本 unknown 和新失败、崩溃恢复都在原制作链续跑；每次真实工具结果留在历史中，不能按助手 tail 截掉结论。已交付的写入、未决写入核查、子助手结论按相同输入范围复用，子助手失败只补该项；撤权、改输入、停止不得复用错误结果。
- [x] 覆盖资料员、编剧备料/落稿/校验、审稿、导演验收与制片。普通继续或章节重试不作整章重置、不撤已发布内容；修复后仍走原工作流卡点。独立尾轮继续不启动整作。错误解决、旧卡替换、失效同步清理；相同动作不可重入。
- [x] 补最少真实委派+中断重开用例，通过工具结果/初始指令/执行计数证明。01 自动重试会在请求层完成；模拟旧中断或耗尽时不要依赖只失败一次就停，将与新策略冲突的已有断言按新行为调整，不削弱图片保护。

- [x] 与 01 共用真实输入消费边界，复用备料和已完成的工具结果，在原步骤交还未消费插话；核对恢复次数和上下文顺序。

## Progress

- 资料员完成委派后中断，重派的开头覆盖了旧结果。沿制作链保留工具和已完成的子任务，备料笔记跟随实际交付。
- Check after: 53 项通过；实机与定向检查见 `.workflow/evidence/continue-work/checks.txt`（unit、snapshot、queue）。
- Review: blocked (base ae489cfbed5176a666772436a4531adf90c28e7d) — 编剧笔记的跨执行归属、子助手复用和工具中断时的交付判定。
- Review: blocked (base ae489cfbed5176a666772436a4531adf90c28e7d) — 编剧备料期间插话，笔记返回后补答遇到认证拒绝，重开时移除失败尾句后仍以助手答复结尾，不能据此继续。
- 按用户指示重开。与 01 统一恢复入口，追踪编剧备料完成、插话补答被拒到重开继续的实际消息序列，不另起一套恢复逻辑。
- Check after: f15-delegate、k5-queue、k7-writer 共 54 项通过。备料中插话，补答 401 后重开，沿用首次笔记并完成落笔；工具回执与插话按实际输入顺序保留。见 `.workflow/evidence/continue-work/recheck.txt`。
- Review: blocked (base 59b21f4cecc210789385f4307c86b1a87158acb2) — 旧工程插话缺少新标记，误交剧本时不能立即继续。
- Check after: f15-delegate、k5-queue、k7-writer 共 56 项通过，含旧工程插话、备料误交剧本后重新备料；Electron 原地接续等四条路径通过。见 `.workflow/evidence/continue-work/release-checks.txt`。
- Review: pass (base 59b21f4cecc210789385f4307c86b1a87158acb2, reviewer oracle)
