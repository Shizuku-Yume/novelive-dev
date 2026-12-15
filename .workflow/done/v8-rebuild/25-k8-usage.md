# 25: 用量按请求计数、编剧两轮与预设、通知闭环与深链（K8 用量、K7 编剧、K8 通知）

**Effort:** v8-rebuild
**Blocked by:** 22
**Covers:** W2
**Delivers:** 通知深链载荷与落点约定
**Files:** `packages/creator/src/domain/usage/**`, `packages/creator/src/usage/**`（迁入）, `packages/creator/src/infra/models/accounting*`（文本与图片请求记账点）, `packages/creator/src/contract/usage.ts`, `packages/creator/src/app/handlers/usage.ts`, `tests/unit/v8/k8-usage.test.ts`, `packages/creator/src/crew/writer/**`, `packages/creator/src/crew/workflow/steps/write/**`, `packages/creator/src/agent-runtime/hooks*`（落笔校验、去掉固定修正次数）, `packages/creator/src/infra/models/text/sampling*`, `packages/creator/src/contract/writer.ts`, `packages/creator/src/app/handlers/writer.ts`, `tests/e2e/support/agent-crew-w4-mock-server.ts`（识别无工具落笔）, `tests/unit/v8/k7-writer.test.ts`, `packages/creator/src/domain/alerts/**`, `packages/creator/src/contract/alerts.ts`, `packages/creator/src/app/handlers/alerts.ts`, `apps/desktop/src/main/notifications/**`, `tests/unit/v8/k8-alerts.test.ts`
**Read first:** `.workflow/research/ux-direction-v7.md` §12.1、K8「用量」；`.workflow/research/v8-plan-review.md` 重要问题（图片请求记账）；`.workflow/research/ux-direction-v7.md` §10.3、K7「编剧两轮」「编剧预设文件和试写」；`.workflow/specs/v8-rebuild.md`「9」「11」；`.workflow/research/v8-plan-review.md` 阻断 4（离线模型服务）；`.workflow/research/ux-direction-v7.md` §12.3、K8「通知闭环」
**Base commit:** 96b67aefcbadec21ebdd2c6799e0280e39a6ff79

- [x] 本任务由原 25、26、29 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [x] 以真实发送的请求身份计一次（文本与图片都算）；补 `request_key`、`chapter_id`、`task_id` 与时间索引；重试真正重发另计，回放已交付不重计；跨章不摊分；缓存只计读取
- [x] `usage.list` 与汇总按 `since/until/workId/groupBy/interval` 返回作品、章、模型、职务的时间桶、明细与合计，只有调用次数、输入与输出词元、缓存读取、图片张数；本地日界左闭右开
- [x] 删除契约、聚合、写入和表中的金额与计价标志；`rg -n -i "price|cost|billing|计价|金额" packages/creator/src/{contract/usage.ts,domain/usage}` 无结果
- [x] 同一章会话、同一写作步骤分备料与落笔两次调用同一运行时：备料给只读工具交集、产出笔记；落笔传空工具集（请求不带工具定义）才挂剧本校验；仅备料完成不算整步完成
- [x] 测试：录下实际请求，断言落笔请求不含工具、系统首段是创作者预设、提示块按位置与深度注入、采样参数按供应商字段映射（以 openai-completions 为例）
- [x] 正则：同一条启用规则链，每份原始落笔输出只跑一次，作用范围默认正文；校验通过才写正式稿并发复用凭据；返修与场次改写走同一无工具落笔路径
- [x] `writer.presets.list/save/import/export/test`；往返保留启用、顺序、作用域与注入参数；保留独立正则导入；试写走真实装配与请求，返回前后对照与校验问题，计入用量，不写正式稿
- [x] 离线模型服务支持无工具落笔与备料笔记，供 48、47 使用
- [x] `crew.alert` 扩展为带事项与 `Route`；门禁和下游通知按 13 的实际来源生产，不固定指向制片
- [x] `crew.alerts`、`crew.alert.resolve`、`crew.alert.read`；`crew_alert` 只记送达与已读，待办仍查事项；按作品聚合，已处理折叠到组尾；已处理、取消或过期的链接只显示该次结果与有效去向
- [x] 「全部标为已读」只覆盖操作时已送达的通知；测试：之后送达的不受影响
- [x] Desktop 发送前按种类读取四个开关，按 `sound` 决定静音；深链携带作品、通知、事项与目标
- [x] Delivers：深链载荷与站内落点约定，供 45 使用
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C38、C33、C34、C35、C36、C37、C25、C26；0.2.0 恢复 R:621、R:607、R:626；验收场景（实现） S44、S21、S22、S23、S45

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 25）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k8-usage.test.ts` → 全绿；`tests/unit/v8/k8-usage.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k8-usage.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
2. （原 26）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-writer.test.ts` → 全绿；`tests/unit/v8/k7-writer.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k7-writer.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
3. （原 29）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k8-alerts.test.ts` → 全绿；`tests/unit/v8/k8-alerts.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k8-alerts.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

## Progress

- 实现：起初派给 dot2，但平台把它的 Astra 子任务判成 Codex 会话，拒绝写入，改派给 Slack `#shizuku-dots` 上的 dot4，用 Astra Persistent 子任务完成。补丁基于 `697f94c9`，共 71 个文件，rebase 到 33 之上时没有冲突。白名单外的路径（Desktop 通知、偏好读取等）列在 `acceptance-map.md` 里。
- Check after: 本机无头 Xvfb 上运行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries`，退出 0（vitest 1789，包含 k8-usage、k7-writer、k8-alerts）；完整 v8 Playwright 31/31。
- 证据：`.workflow/evidence/v8-rebuild/25/{check,suite}.log`、`acceptance-map.md`
- Review: waived - 逐任务代码审查改为验收对账（acceptance-map），运行时语义留给 G3 关口; user, 2026-12-14
