# 21: 真实模型实跑稳定性（建工程、资料员收敛、硬停止、零外泄）

**Effort:** agent-crew
**Task type:** bugfix
**Blocked by:** 14
**Covers:** W4, W6
**Delivers:** 时间线流程派发条目的创作者摘要字段（合约里与发给模型的原文分开），供 16 渲染
**Files:** `packages/creator/src/import/**`（默认工程目录）, `packages/creator/src/crew/tools/**`, `packages/creator/src/crew/roles/**`, `packages/creator/src/crew/workflow/**`, `packages/creator/src/agent-runtime/**`, `packages/creator/src/app/runtime.ts`（`crew.stop` / 会话事件）, `packages/creator/src/contract/crew.ts`, `apps/desktop/src/main/index.ts`（creator 日志落盘）, `tests/unit/agent-crew-*.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-RealPathSmoke.md`（逐项阻断 1–4）及截图 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/real-path-shots/`；`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-oracle.md`（Task 05/07 实现位置）；`.workflow/specs/agent-crew.md`（权限三级与硬控制、四、关键失败路径、W4、W6）
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/agent-crew-runtime.test.ts tests/unit/agent-crew-roles.test.ts tests/unit/agent-crew-w2-e2e.test.ts` 全绿；然后 `NL_REAL_STOP_PROBE=1 set -a && . /home/shizuku/Project/Novelive/.env.local && set +a && pnpm build && NL_REAL=1 NL_REAL_UNTIL=outline NL_REAL_EVIDENCE=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task21/real xvfb-run -a pnpm exec playwright test -c playwright.real.config.ts` → 真实模型从干净 HOME 新建工程（默认目录不存在）到目录确认卡出现，报告零泄漏条目；停止探针显示停止后 30 秒内会话与 `project.db` 无新增写入 (on base: 建工程报 ENOENT；修目录后资料员请求不存在的 ch0004、重复写设定、到不了目录卡；停止后仍有写入；见 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-RealPathSmoke.md`)

- [ ] 默认工程目录不存在时自动创建（含父目录），新用户第一次新建直接成功
- [ ] 资料员收敛：原文工具返回本卷/全书的章节清单与「已到末章」明确信号，请求越界章节返回本地化的可执行提示而不是未知错误；设定写入校验失败时把缺哪个字段、怎么改告诉模型；同一条目重复写入不产生重复记录；按真实实跑调提示词直到稳定走到目录确认卡（连续两次实跑）
- [ ] 硬停止：`crew.stop` 的中止信号传进 pi Agent 的模型流与每个工具执行；工具在落库前检查信号，停止后的迟到结果一律不写库、不推进下游；会话标记中断，可恢复；单测覆盖「停止时工具正在写设定」
- [ ] 零外泄：调度器派发给角色的指令在合约里另带一段创作者可读的中文摘要，时间线只显示摘要（不含工具名、内部 ID）；工具卡、错误卡的文案不出现工具名与内部资产键（`traveler/coat/calm` 一类映射成显示名）；会话 DTO 不再下发模型原始推理文本，只给用时
- [ ] creator 子进程日志写到 `userData/logs/creator.log`（轮转），实跑报告能附上
- [ ] 证据（单测输出、两次实跑报告与截图）放 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task21/`
