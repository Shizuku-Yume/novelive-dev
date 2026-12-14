# agent-crew 任务 01/02/04/05/06/07/08 完成度审计

审计对象：`/home/shizuku/Project/Novelive-worktrees/ac-integration`（HEAD `0253476f`）。本报告把**代码阅读**和**实际运行**分开；门禁/历史 gate 声明不作为单独证据。

## 结论摘要

- **没有发现生产路径中的空壳 Agent、假数据库写入、未接入的调度器、或未实现的 proposal/undo 执行器。** `runtime.ts` 的真实宿主注入了 pi Agent、真实文本模型解析、真实图片 renderer、图片后处理、`sourceIndex` 和 writer 配置存储。
- 任务 01、02、04、05、06、07、08 的实现总体可判为 **done**；但 W2/相关测试是**离线回放 + 脚本化模型响应 + 合成图片引擎**，证明的是持久化/调度/边界行为，不是真实供应商模型或真实图片服务。该限制是测试设计事实，不应写成“真实模型已验收”。
- 本次实际 `pnpm lint` **退出 0，但有 25 warnings**（含 `AgentTool<any>`、`CrewTool<any, any>` 与 CSS specificity 等）；因此“零诊断/全绿”不成立，虽然任务命令按退出码通过。
- 另发现生产 UI 中仍有示例性用户可见文案（`凛`、`灯塔`），属于 minor 设计/内容污染，不影响这 7 个后端任务的核心执行正确性。

## 实际运行证据

### 已运行且通过

```text
cd /home/shizuku/Project/Novelive-worktrees/ac-integration
pnpm check:boundaries        exit 0
pnpm typecheck               exit 0
pnpm vitest run ...           18 files / 414 tests passed, exit 0
xvfb-run -a pnpm exec playwright test tests/e2e/agent-crew-ui.spec.ts --reporter=line
                              1 passed (8.3s)
xvfb-run -a pnpm exec playwright test tests/e2e/agent-crew-w4-journey.spec.ts --reporter=line
                              1 passed (14.9s)
```

所跑 Vitest 包含任务清单中的 boundary/config/import/domain/runtime/roles/W2/contract 及相关回归文件。`tests/unit/notifications-preparation.test.ts` 在当前 checkout **不存在**；通知深链实际由 `tests/unit/agent-crew-contract.test.ts` 的导入与断言覆盖。

### 单独实际运行的 lint

`pnpm lint` exit 0，但 Biome/Stylelint 输出 25 warnings；已观察到的代表性诊断：

- `packages/creator/src/agent-runtime/core-runner.ts:142` `AgentTool<any>[]`
- `packages/creator/src/agent-runtime/runtime.ts:73,451` `CrewTool<any, any>`
- `packages/creator/src/agent-runtime/structured.ts:29` `AgentTool<any>[]`
- `packages/ui/src/components/GradientCover.module.css:123` `noDescendingSpecificity`

### 运行测试的真实性边界

- `tests/unit/agent-crew-w2-e2e.test.ts:908-1464` 通过 `createReplayFetch` 录制/严格回放；上游响应由 `scriptedUpstream` 根据工具名返回固定 SSE，图片由 `createSyntheticImageEngine()` 提供。严格回放还用 throwing fetch 证明没有网络请求（约 `:1467-1471`）。
- `tests/unit/agent-crew-runtime.test.ts:348-433` 同样以脚本化 fetch 证明 `runCoreAgent`/`runStructuredOutput` 和 replay；多个 stall/steer 用例传入测试 `streamFn`。
- `tests/e2e/agent-crew-w4-journey.spec.ts:320` 的 Electron W4 流程启动 `startW4OfflineModelServer`（`:24`），不是实际供应商；它证明真实 Electron IPC/页面/文件流程在离线 mock server 下工作。
- 因此上述测试不是“只断言 true”的 tautology：W2 检查了 `project.db` 的角色 session、chapter.json、`.nvs`/scene 文件、asset version、proposal、strict replay；但它们**不能证明真实 provider 的响应质量、额度、审核或真实图片接口**。W5 未在本审计重跑（样书/真实凭据不应伪造）。

## Per-task acceptance matrix

### Task 01 — 边界与 format contract

| acceptance item | status | 代码与测试证据 |
|---|---|---|
| `check-boundaries` 接入 package scripts，检查包 DAG、跨包相对路径、creator 分层、UI feature、raw DTO 字段 | **done** | `scripts/check-boundaries.mjs:400-577`；`package.json:26-27`；`tests/unit/repo-boundaries.test.ts:263-816` 覆盖拒绝/允许两类。实际 `pnpm check:boundaries` exit 0。 |
| 播放节拍/存档快照下沉至 `@novelive/format` 并清理 creator 越界依赖 | **done** | `packages/format/src/playback/`、`packages/format/src/contract/` 的 exports；`packages/creator/src/share/installed.ts` 与 `contract/player-progress.ts` 从 format 导入。实际 typecheck 通过。 |
| boundary 单测证明非法导入/反向分层/raw 字段 | **done** | `tests/unit/repo-boundaries.test.ts` 对临时 fixture 调门禁脚本并断言非零/规则；不是只读源文本的 tautology。 |

任务原文依据：`.workflow/done/agent-crew/01-boundaries-and-format-contracts.md:10-14`；spec 要求包间/creator 五层单向依赖见 `.workflow/specs/agent-crew.md` 的“自动化边界与样式门禁”。

### Task 02 — infra/parser 与 7 角色 config

| acceptance item | status | 代码与测试证据 |
|---|---|---|
| `infra/import/parsers` 纯解析出口，TXT/EPUB/Markdown/DOCX/PDF/插图；bootstrap 负责装配 | **done** | `packages/creator/src/import/bootstrap/sources.ts:1-18` 从 `../../infra/import` 导入五类 parser；`packages/creator/src/infra/import/parsers/index.ts` 只导出 parser/types；未发现 parser 导入 project/agent。`tests/unit/m1b-import-wizard.test.ts`、`tests/unit/m4-import-wizard.test.ts` 实际通过。 |
| 旧 10 槽收敛为 7 角色 + painterVariant，fallback/视觉能力校验 | **done** | `packages/creator/src/contract/config-schema.ts` 的 role bindings；`packages/creator/src/config/resolve.ts`；`tests/unit/m0-config.test.ts:298-568`（含 fallback、视觉模型拒绝）。 |
| writer defaults 收口（规则/采样/替换） | **done** | `packages/creator/src/config/store.ts:1-183` 与 `runtime.ts:~337-350` 的 `writerConfigStore`；`tests/unit/m0-config.test.ts` 与 contract config round-trip。 |

任务原文依据：`.workflow/done/agent-crew/02-infra-cleanup-and-config-roles.md:9-14`。

### Task 04 — clean `project.db` 与 domain

| acceptance item | status | 代码与测试证据 |
|---|---|---|
| 新单版 schema、无旧 0.2.0 迁移/兼容 | **done** | `packages/creator/src/domain/project/database.ts:15-249,258-337`：10 core tables、auxiliary source/history/pending/file intent，`user_version=1`，拒绝未知版本；`tests/unit/agent-crew-domain.test.ts:165-232` 断言无旧表/无 parent_id。 |
| assets/bible 统一写、系列继承、本地上传 WebP、版本恢复、派生 stale、attachments 隔离 | **done** | `packages/creator/src/domain/assets/**`, `domain/bible/**`, `domain/project/attachments.ts`；`tests/unit/agent-crew-domain.test.ts:794-1275` 实际做文件/WebP/版本/继承断言。 |
| script 锁、revision、下游检测、proposal 原子批准与冲突撤销 | **done** | `domain/script/**`、ProjectStore proposal methods；`tests/unit/agent-crew-domain.test.ts:566-780,1278-1415` 并发批准只执行一次、重启后批准、revision conflict、锁串行。 |

任务原文依据：`.workflow/done/agent-crew/04-clean-db-and-domain-layer.md:8-13`。

### Task 05 — pi-first runtime / stall guard / style library

| acceptance item | status | 代码与测试证据 |
|---|---|---|
| 无库 core runner/structured/stall guard，使用 pi SDK、replay fetch、无硬性轮次/工具/预算限制 | **done** | `packages/creator/src/agent-runtime/core-runner.ts:1-20,197-239` 构造 pi `Agent`，调用 `streamSimple`；`structured.ts` 使用 `pi-schema`；`stall-guard.ts:100-225,300-424` 实现重复调用/同错先 steer 后 abort、idle/repetition。`tests/unit/agent-crew-runtime.test.ts:632-1059` 覆盖 12+ productive turns、nudge、abort、idle、repetition。测试 provider 是 scripted stream，见“真实性边界”。 |
| RoleSessionRuntime、原生 steer/followUp/abort/continue、恢复/上下文/提案/模型热切换/stream bus | **done** | `packages/creator/src/agent-runtime/runtime.ts:120-180,400-550`；`session-store.ts:405-518`；`hooks.ts:459-600`；`proposals.ts:100-300`。runtime tests 覆盖 `:1064-1663,1722-2240,2281-2745`。 |
| style-library 迁到无库内核 | **done** | `packages/creator/src/style-library/analysis/runner.ts` 等只通过 runtime/infra model seam；`tests/unit/agent-crew-runtime.test.ts:2776-2838` 无 project.db 运行分析/describe。 |

注意：`CrewTool<any, any>` lint warnings 不改变运行时类型接口，但与 task 原文“编译期强制强类型”相比是**类型擦除警告**，不是生产 stub；建议作为 minor follow-up，不应称为全 lint clean。

任务原文依据：`.workflow/done/agent-crew/05-pi-agent-runtime.md:8-13`。

### Task 06 — 8 组工具与 7 角色

| acceptance item | status | 代码与测试证据 |
|---|---|---|
| 8 组原子 CrewTool、每项 present UiCard、无 raw JSON | **done** | `packages/creator/src/crew/tools/index.ts:31-55` 汇总 source/bible/script/review/art/workflow/rules/crew-sync；工具实现写 domain store 或真实 imageEngine；`presentation.ts` 的 `defineCrewTool` 要求 present；`tests/unit/agent-crew-roles.test.ts:542-2178,2396-2460` 验证工具集、写边界、present/error 封装。 |
| 7 角色声明式装配、Anchor/Focus、prompt 模板 fallback、写边界 | **done** | `packages/creator/src/crew/roles/registry.ts`, `boundaries.ts`, `prompts.ts`, `prompts/*.md`；`tests/unit/agent-crew-roles.test.ts:381-589`。Electron bundle 缺 md 时有 embedded fallback：`prompts-embedded.ts`/`prompts.ts`，不是 stub。 |
| writer 纯文本 NVS、finishTurn 校验/steer 修复 | **done** | `roles/writer-flow.ts`、`agent-runtime/hooks.ts:601-646`；`tests/unit/agent-crew-roles.test.ts:2194-2390` 断言非法首轮修复、合法 NVS 写盘。 |

任务原文依据：`.workflow/done/agent-crew/06-crew-tools-and-roles.md:8-14`。

### Task 07 — WorkflowPlan、scheduler、asset pool、W2 replay

| acceptance item | status | 代码与测试证据 |
|---|---|---|
| WorkflowPlan 作用域覆盖、gate、跳步/暂停点/重试/批处理/provenance | **done** | `packages/creator/src/crew/workflow/plan.ts`；`scheduler.ts:907-1303` 重新求值并按 outline → first visual → chapter pipeline；`tests/unit/agent-crew-w2-e2e.test.ts:2156-2408`。 |
| 单制作槽、多作品队列、硬停当前作品、8 并发、基准先于派生、监修/占位 | **done** | `workflow/queue.ts`, `asset-pool.ts`, `scheduler.ts:727-790,1880-2244`；W2 `:639-906,2412-2714` 断言 peak concurrency、ordering、retry/placeholder、late cancellation。 |
| 新建工程落新 project.db，7 role pipeline，steer/Anchor+Focus/proposal/restart/input_hash/stall/style-library 全部离线闭环 | **done（离线范围）** | `import/bootstrap/crew-bootstrap.ts:278-544` 创建 work/chapter/plan/producer+archivist sessions；`scheduler.runWork` 实际创建各 role session、调用 `runRoleTurn` 和工具；W2 `:908-1564,1566-1819,1913-2155,2715-3270` 检查 DB/文件/版本/网络禁用。**不是**真实模型验收：provider/image engine 是脚本/合成。 |

任务原文依据：`.workflow/done/agent-crew/07-workflow-scheduler-and-w2.md:9-14`；“真实模型”属于 spec W5，不属于 W2 离线回放本身。

### Task 08 — contract v2 / runtime / notification / settings

| acceptance item | status | 代码与测试证据 |
|---|---|---|
| v2 contract、commands/events、DTO 无 raw JSON、app runtime 路由与 attachments 资源读取 | **done** | `packages/creator/src/contract/{crew,index,events,errors}.ts`；`packages/creator/src/app/runtime.ts:149-187,2763-3505`；`tests/unit/agent-crew-contract.test.ts:168-610,785-1058`；实际 W4 走 Electron IPC。 |
| 通知深链重映射 | **done** | `apps/desktop/src/main/notifications/deep-links.ts`、`notifications/index.ts`；contract test `:2118-2360` 直接 import/install 并断言 producer/session/player 路由；W4 `:891-930` 在 Electron 发事件并点击。缺失的是历史记录中提到的独立 `notifications-preparation.test.ts` 文件，不是无覆盖。 |
| 7 角色 settings + painterVariant + writer defaults | **done** | `packages/ui/src/pages/settings/{SettingsPage.tsx,models/RolesTab.tsx,production/**}`；`packages/creator/src/config/store.ts` 更新/掩码/解析；contract tests `:2366-2518`。实际 W4 从未把真实供应商模型跑通，仍是配置/路由验证。 |
| 07 scheduler/W2/style-library/config wiring | **done** | `packages/creator/src/runtime.ts:316-535` 创建 `createCrewAppRuntime`，注入 `resolveModel`, `toolContextFactory`, `imageEngine`, `writerConfigStore`, `sourceIndex`, `fetch` replay seam；`app/runtime.ts:1124-1217` 创建 scheduler/runtime。 |

任务原文依据：`.workflow/done/agent-crew/08-contract-v2-and-host-cutover.md:8-16`。

## Findings（只列有具体证据的偏差）

### [minor] lint 命令虽 exit 0 但不是“全绿”

- **要求**：任务 01/02/04/05/06/08 的 Check 文案要求 `lint` “全绿”（如 `.workflow/done/agent-crew/05-pi-agent-runtime.md:8`），standards 也把 `pnpm lint` 列为 Gate。
- **实际**：`pnpm lint` exit 0，但输出 25 warnings；具体见上方 `core-runner.ts:142`、`runtime.ts:73,451`、`structured.ts:29`、`GradientCover.module.css:123`。
- **证据**：本审计实际命令输出；不是 gate 文件转述。

### [minor] 生产 UI 仍含明显示例内容

- **要求**：spec 的 UI 要求所有可见界面遵守 DESIGN.md、作品内容由真实工程数据驱动；用户明确要求排查硬编码 demo data。
- **实际**：`packages/ui/src/pages/editor/EditorPanels.tsx:482` 的 placeholder 为“例：这一幕之后，凛不再主动提起灯塔”；`packages/ui/src/pages/bible/AddBibleEntryModal.tsx:406` 为“例如：旧灯塔二层”。`packages/ui/src/locales/{zh-CN,en}/editor.json:25`、`bible.json:29` 保留同一示例文本。`tokens.css:205` 还保留“雾港来信”主题注释（注释本身不可见）。
- **证据**：本审计对 `packages/creator/src apps/desktop/src packages/ui/src` 的 `rg` 扫描；这些命中不在 tests/fixtures。它们是 placeholder 示例而非数据库假写入，故定 minor，不上升为 production stub。

## 未发现的指定风险

- **生产路径 fake/mock**：未发现 `vi.mock`/脚本 provider 进入 `packages/creator/src`；mock 仅在 tests/e2e support。生产 `runtime.ts:359-522` 使用真实 `imageRenderer`、matting、postprocess、WebP 与 usage 写入。
- **工具注册但无真实写入**：`art_direct` 写 scene/NVS，`art_paint` 通过 `imageEngine` 后注册 `asset_version`，writer finishTurn 写 chapter/scene，bible/source/script/workflow 工具调用 domain store；scheduler 的 `defaultPaintAsset/defaultInspectAsset` 会从 session tool result/asset version 读取结果，不是直接标成功。
- **stall guard 未激活**：`core-runner.ts:226-280` 默认创建并挂入 Agent 的 `afterToolCall`；`createCoreStreamFn` 默认包 `wrapStreamWithStallGuard`；RoleSessionRuntime 传递 options，测试实际触发 nudge/abort。
- **proposal/undo 只有展示没有执行**：`proposals.ts:210+` 原子批准后调用传入 executor；`app/runtime.ts:1500-1665` 对重做、重整卷、批量重绘、降敏、gate、下游重做有执行分支；`:1738-2348` 覆盖 workflow/canvas/rules/edit_scene/bible/source/illustration/writer config undo。
- **WorkflowPlan 不驱动角色**：`scheduler.ts:931+` 根据 plan gate 运行 archivist/painter/supervisor；`:1380+` writer/reviewer/director；`:1652+` paint/publish；生产运行时 `app/runtime.ts:1124+` 确实构造 scheduler。

## 最终判定

按本次审计范围，01/02/04/05/06/07/08 的生产实现不是 stub，任务 acceptance 可判 **done**（Task 07 明确标注“离线范围”）。阻塞项为 **0**；minor 为 lint warnings 与生产示例 placeholder。真实供应商/真书质量仍不能由离线回放或 W4 mock Electron 流程推出；这部分必须单独按 W5 条件验收，不能把本报告的 414 unit 或 2 个 Electron mock E2E 当成真实模型通过证据。
