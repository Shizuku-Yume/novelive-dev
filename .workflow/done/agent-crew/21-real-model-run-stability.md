# 21: 真实模型实跑稳定性（建工程、资料员收敛、硬停止、零外泄）

**Effort:** agent-crew
**Task type:** bugfix
**Blocked by:** 14
**Covers:** W4, W6
**Delivers:** 时间线流程派发条目的创作者摘要字段（合约里与发给模型的原文分开），供 16 渲染
**Files:** `packages/creator/src/import/**`（默认工程目录）, `packages/creator/src/crew/tools/**`, `packages/creator/src/crew/roles/**`, `packages/creator/src/crew/workflow/**`, `packages/creator/src/agent-runtime/**`, `packages/creator/src/app/runtime.ts`（`crew.stop` / 会话事件）, `packages/creator/src/contract/crew.ts`, `apps/desktop/src/main/index.ts`（creator 日志落盘）, `tests/unit/agent-crew-*.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-RealPathSmoke.md`（逐项阻断 1–4）及截图 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/real-path-shots/`；`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-oracle.md`（Task 05/07 实现位置）；`.workflow/specs/agent-crew.md`（权限三级与硬控制、四、关键失败路径、W4、W6）
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/agent-crew-runtime.test.ts tests/unit/agent-crew-roles.test.ts tests/unit/agent-crew-w2-e2e.test.ts` 全绿；然后 `NL_REAL_STOP_PROBE=1 set -a && . /home/shizuku/Project/Novelive/.env.local && set +a && pnpm build && NL_REAL=1 NL_REAL_UNTIL=outline NL_REAL_EVIDENCE=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task21/real xvfb-run -a pnpm exec playwright test -c playwright.real.config.ts` → 真实模型从干净 HOME 新建工程（默认目录不存在）到目录确认卡出现，报告零泄漏条目；停止探针显示停止后 30 秒内会话与 `project.db` 无新增写入 (on base: 建工程报 ENOENT；修目录后资料员请求不存在的 ch0004、重复写设定、到不了目录卡；停止后仍有写入；见 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-RealPathSmoke.md`)

- [x] 默认工程目录不存在时自动创建（含父目录），新用户第一次新建直接成功
- [x] 资料员收敛：原文工具返回本卷/全书的章节清单与「已到末章」明确信号，请求越界章节返回本地化的可执行提示而不是未知错误；设定写入校验失败时把缺哪个字段、怎么改告诉模型；同一条目重复写入不产生重复记录；按真实实跑调提示词直到稳定走到目录确认卡（连续两次实跑）
- [x] 硬停止：`crew.stop` 的中止信号传进 pi Agent 的模型流与每个工具执行；工具在落库前检查信号，停止后的迟到结果一律不写库、不推进下游；会话标记中断，可恢复；单测覆盖「停止时工具正在写设定」
- [x] 零外泄：调度器派发给角色的指令在合约里另带一段创作者可读的中文摘要，时间线只显示摘要（不含工具名、内部 ID）；工具卡、错误卡的文案不出现工具名与内部资产键（`traveler/coat/calm` 一类映射成显示名）；会话 DTO 不再下发模型原始推理文本，只给用时
- [x] creator 子进程日志写到 `userData/logs/creator.log`（轮转），实跑报告能附上
- [x] 证据（单测输出、两次实跑报告与截图）放 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task21/`

## Progress

**Base commit:** `d515bc15`（落地 HEAD `9726b794`；落库前 `agent-crew/integration` 已并入本分支，回执在合并后的最终树上重跑）

**Check after:** 以下回执均在最终树上实跑，均以 `exit=0` 结束：

- `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task21/check.log`：`pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/agent-crew-*.test.ts`（12 个测试文件、211 个测试全部通过；biome 25 warnings + 2 infos 为既有项）
- `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task21/real-run1/`（报告 + 截图）与 `real-run1.log`：干净 HOME、默认工程目录不存在，真实模型实跑到目录确认卡，`exit=0`；报告「到达阶段：outline」，可见文本泄漏「无」，渲染端错误「无」，无未扫描会话、无 stall-guard 中止
- `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task21/real-run2/`（报告 + 截图）与 `real-run2.log`：与 run1 连续第二次，同样 `exit=0`、到达 outline、零泄漏、零未扫描会话
- `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task21/stop-probe/`（报告 + 截图）与 `stop-probe.log`：`NL_REAL_STOP_PROBE=1`，`exit=0`；报告记录 Stop acknowledgement 后 30 秒内 `PRAGMA data_version` 不变、各表行数不变、无新时间线条目，资料员会话状态 `interrupted` 且时间线显示恢复入口
- `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task21/suite.log`：`export NL_REPLAY=strict` 后 `pnpm check`（126 个测试文件、1599 个测试）+ `pnpm build` + headless `playwright test tests/e2e/agent-crew-*.spec.ts`（14 个 spec 通过），`exit=0`

**Review:**

复审均为 oracle 只读审查，base `d515bc15`：

- ReviewStopLeak：发现 Stop 不是写入栅栏（pending start 竞态、source/bible/workflow undo/asset-pool 多条工具路径取消后仍可写、迟到素材写入未设防）、压缩摘要与会话 DTO 携带工具名/原始 ID、英文段落未在 DTO 边界拦截。修复：中止信号贯通 pi Agent 流与每个工具执行并等 `waitForIdle()` 结算、工具落库前检查信号、多文件改动作 `withFileRollback` 原子提交、`session.get` 移除 `toolName/toolCallId`、推理块投影只给用时、压缩摘要工具名映射为展示名、派发 DTO 增加 `displaySummary`。
- ReviewFinal（审查 `219bcc9e`）：发现合并/移动/拆章与 `art_inspect`、`registerPainterCandidate` 的迟到写入路径、卡死错误与实时 delta 泄漏工具名、实跑泄漏扫描跳过会话仍判过。修复：章节与素材改动整组进文件回滚事务并在最后同步边界提交 SQLite、卡死错误改用工具展示名、实时与持久 DTO 统一展示边界、编剧修复提示只 `steer` 不落会话条目、未扫描会话判本次失败、停止探针自 Stop acknowledgement 起约束 `data_version`。
- ReviewFix（审查 `918b618c`）：确认前一轮大部分已修，仍发现 `art_inspect` 驳回分支半提交、流式文本尾部合并可放出未拼完工具名片段、退订后 `sessionDeltaTail` 残留污染、大纲检查后缺中止检查。修复：驳回分支进同一可回滚事务、消息帧边界显式化、退订清尾部、调度器在状态提交前再核信号。
- ReviewClose（审查落库前最后版本）：发现中止 `bible_write` 可留半份大纲骗过开卡校验（阻断）、同步汇报过滤误杀正常「建议」句且 `focusLabel`/提案标题未过滤（major）、`evictWork` 未清 `sessionDeltaTail`（minor）。已在 `9726b794` 修复：骨架与摘要写入改 `withFileRollback` 原子提交、开卡前要求骨架+摘要均落盘、小句过滤改为只剥离真实流程指令并对 `focusLabel`/标题同样过滤、释放作品时清会话尾部。该轮其余专项核对（`art_inspect` 驳回事务、调度器中止检查、无 stall-guard 阈值改动、无新增 `as any`/lint 禁用）无 finding。

**未决事项（如实记录）：**

1. 合约 DTO 里的机器句柄字段（focus/anchor/proposal/卡片动作 payload/asset id）按设计保留原值，用于导航定位与动作回传；`tests/unit/leak-scan.ts` 以白名单豁免这些字段，未改成 opaque handle。此为本轮对「DTO 不含内部 ID」口径的取舍，复审已多次提出。
2. 模型英文自由文本不经启发式过滤：展示边界只替换工具名、内部 ID 与资产键为显示名；提示词要求中文输出，但英文推理句等仍按原文下发（仅时长，不含 thinking 原文）。
3. 因 DTO 相邻标签触发泄漏扫描，`packages/ui` 的会话来源文案「常规流程调度」改为「按预设制作」（4 个 locale 同步）。ReviewClose 指出英文「Made by preset」、日文「プリセット作成」措辞可再润色，未改。
4. 实跑 harness（`tests/e2e-real/**`）的改动：角色会话列表点击不稳定时回退 `location.hash` 直达导航、点击与直达都打不开的会话记入 unscanned 并判本次实跑失败、停止探针自 Stop acknowledgement 起比对 `data_version` 与各表行数、失败收尾也做一次有界泄漏扫描。
5. 停止探针语义：探针在资料员运行中点击停止，故该实跑不到达目录确认卡，以「会话中断 + 30 秒无写入」为判据；window-21 已授权此口径。
6. 创作者会话来源标签中的「按预设制作」与任务 15/16 的 UI 文案键复用同一翻译条目。
