## 现状地图

**[INFERENCE] `ac-integration` 的包级架构和 pi 执行内核值得保留，但不适合直接并行实施 K1–K8。建议先做一次有明确边界的结构重构，再按领域能力落地契约；不需要推倒重写全部后端。** 最大问题不是文件长度，而是同一业务已有两套写入路径、事务与恢复机制，且大量代码不在分层门禁覆盖范围内。

以下代码路径均相对 `/home/shizuku/Project/Novelive-worktrees/ac-integration/`。C、U、F、P、D 分别表示 `packages/{creator,ui,format,player}/src/`、`apps/desktop/src/`。统计实际物理行数，含注释、空行和 CSS，不含测试、翻译 JSON、提示词 Markdown。共 **585 文件，159,624 LOC**。

| 包 | LOC | 顶层模块及 LOC |
|---|---:|---|
| Creator | 71,354 | crew 20,077（tools 12,081 / workflow 6,063 / roles 1,876）；domain 6,625（project 3,854 / assets 1,337 / bible 935 / script 495）；agent-runtime 5,362；contract 5,243；app 5,223 |
| Creator 其余 | 已计入 | style-library 4,167；models 4,067；editor 3,099；import 2,759；infra 2,624（仅解析器）；project 1,858；config 1,729；bible 1,656；usage 1,450；share 999；replay 646；source-index 592；host-runtime 219；events 97；根文件 2,862 |
| Format | 3,792 | script 1,717；package 1,024；model 867；playback 171；根文件 13 |
| Player | 2,423 | stage 1,483；text 471；progress 256；contract 104；minimal 47；根文件 62。另有测试 646 |
| Desktop | 3,382 | main 2,444；save-data 442；preload 384；progress-ipc.ts 112 |
| UI | 78,673 | pages 50,683；features 13,911；components 7,206；shell 3,675；format 1,317；styles 1,220；hooks 246；locales 151；main.tsx 129；routes 74；i18n 61 |

另计 UI 翻译 JSON 9,618 行、Creator 提示词 Markdown 285 行。

### 最大 25 文件

按实际 LOC 降序；职责由 TS AST 声明、方法范围和 CSS 分区核对。

| # | 文件 | LOC | 当前混合职责 |
|---:|---|---:|---|
| 1 | C/app/runtime.ts | 5,215 | DTO、工程池、调度、事件、批准、撤销、命令、手改同步 |
| 2 | C/crew/workflow/scheduler.ts | 2,990 | 锚点、门禁、章推进、写审、绘制、发布、模型调用、复用 |
| 3 | C/crew/tools/art.ts | 2,810 | 提示编译、像素检查、导演演出、绘制、验收、提案、展示 |
| 4 | C/crew/tools/source.ts | 2,350 | 原文检索、文件读写、拆合调序、筛图、撤销、卡片 |
| 5 | U/pages/editor/editor.css | 2,298 | 工作台、舞台、人物、标记、编辑行、原文、历史与差异 |
| 6 | C/domain/project/store.ts | 2,062 | 事务、作品、章、图、版本、会话、提案、规则、计划、用量 |
| 7 | U/pages/bible/BiblePage.module.css | 2,059 | 三栏、索引、档案、冲突、图片网格、灯箱、原文 |
| 8 | U/pages/bible/useBibleProjection.ts | 1,903 | 双源读取合并、搜索筛选、冲突、写入、候选、导航 |
| 9 | C/crew/tools/bible.ts | 1,789 | 可见性、检索、写入、冲突解决、展示 |
| 10 | C/crew/tools/workflow.ts | 1,777 | 预设、计划、设置、控制、派工、撤销 |
| 11 | C/crew/workflow/asset-pool.ts | 1,708 | 并发依赖、会话、占位、重试、提案、正式采用 |
| 12 | C/runtime.ts | 1,667 | 宿主装配、模型引擎、编辑器、书库、设定、播放、导入 |
| 13 | U/pages/library/LibraryPage.tsx | 1,662 | 聚合、状态推断、工程与安装卡、队列、删除、导包 |
| 14 | U/pages/bible/BibleProjectionView.tsx | 1,554 | 分类导航、交互状态、档案、冲突、审阅、会话 |
| 15 | U/features/crew/SessionTimeline.tsx | 1,402 | 卡片、错误动作、撤销、缩略图、时间线 |
| 16 | U/shell/AppShell.tsx | 1,385 | 导航、成员摘要、作品状态、主题配置、订阅、路由上下文 |
| 17 | U/pages/player/PlayerPage.tsx | 1,295 | 双来源装载、进度、舞台、热换、恢复、创作联动 |
| 18 | U/pages/player/controls/controls.css | 1,288 | 舞台对白、快捷栏、章节、回看、存档、设置 |
| 19 | U/features/crew/drawers/WorkSettingsDrawer.tsx | 1,255 | 本作设置、标记、流程编辑、导出 |
| 20 | U/pages/editor/useEditorPage.ts | 1,233 | 编辑状态、待选、选区、撤销、重写、会话上下文 |
| 21 | C/contract/crew.ts | 1,232 | 枚举、DTO、消息、计划、队列、素材、事件、命令 |
| 22 | C/editor/history/index.ts | 1,198 | 编辑器生命周期、编译提交、逆操作、历史重建 |
| 23 | U/features/crew/CrewPage.tsx | 1,171 | URL 解析、会话加载订阅、发送、控制、批准、选图 |
| 24 | C/agent-runtime/runtime.ts | 1,170 | 实例池、pi 生命周期、落盘、用量、插话、提案 |
| 25 | U/pages/bible/CharacterDetail.tsx | 1,114 | 人物档案、造型、证据、冲突、侧栏 |

## 门禁与违规

**事实：已运行 `node scripts/check-boundaries.mjs`，退出码 0。** 未运行其他检查、构建或测试。

`package.json:24-27` 将其置于 `pnpm check` 首项；样式另由 lint 调用 `scripts/check-ui-components.mjs:350-399`。

| 门禁 | 实际约束与缺口 |
|---|---|
| 包 DAG | `scripts/check-boundaries.mjs:22-58,444-455,533-565` 检查包依赖、跨包相对路径、UI 只能引用 creator/contract、禁止 Creator 自引用 |
| Creator 分层 | `:51-69,457-510` 只对 infra/domain/agent-runtime/crew/contract/app 六个目录执行层级判断；额外六个顶层子域只检查被导入时的出口 |
| UI 隔离 | `:163-174,513-529` 只保护 `features/*`，不保护 `pages/*`、shell、components |
| DTO | `:368-395` 禁四种 rawJson/rawPayload 字段名；不是完整数据泄漏检查 |
| 环与覆盖 | 未检查强连通分量；排除测试和多数声明文件（`:237-262`），未禁止新增未归层目录 |

**实际缺口：Creator 有 140 文件、26,200 行（36.7%）作为导入方不受层级排序约束。** 这不是说它们全都违规，而是绿色门禁证明不了规格要求的五层架构。

独立扫描五个 src 的 TS AST 相对导入图，排除测试，解析失败 0：

- **静态运行时环两组**：11 文件的 `config → models → config`，见 C/config/resolve.ts:1、models/index.ts:1-3、models/text/index.ts:7-13、models/text/model.ts:7-11；以及 `models/image/index.ts:31 ↔ render.ts:18`，后者反向取 `imageError`。
- **动态环**：C/source-index/index.ts:1-6 → backfill.ts:54 → import/wizard/omitted-source.ts:4 → source-index。
- **跨层及深导入**：C/project/index.ts:26 从编辑器内部取恢复逻辑；bible/editing/patch-entry.ts:2-9、patch.ts:13-20 跨入 editor/history/storage；share/project.ts:18-26 穿透 project 四个内部模块；project/series/crew-seed.ts:1-3 反向依赖 crew；config/schema.ts:1-33 反向重导出 contract。
- **UI 类型环**：U/shell/AppShell.tsx:63 → features/crew/index.ts:1 → CrewPage.tsx:30 → AppShell；设定集另有 9 文件包含类型边的环。它们不是运行时环。
- **跨页面私引**：U/pages/import/ImportPage.tsx:26 取欢迎页的模型判断；欢迎页再从设置页取三个内部实现（WelcomeModels.tsx:16-26）。

Desktop 直接使用 Creator 的 share 与 cache 子路径是 **显式公开入口**（`packages/creator/package.json:5-9`），不是包越界。不要把 UI 的 contract-only 约束误套到宿主。

**UI 是混合结构，而非已完成的 feature 架构。** pages 占 64.4%，其中 bible 15,016、editor 12,201、settings 6,165、player 5,386；features 只有 crew 10,402 和 shared-dossier 3,509。已有公共原语（U/components/index.ts:7-103），但 ModelPreflightNotice.tsx:85-101、SourceParagraphPopover.tsx:140-192 已在组件层发业务 IPC。

扫描到 88 个 UI 文件引用 Creator，全部经 `@novelive/creator/contract`；66 个文件直接使用 `window.novelive`。调用经 D/preload/index.ts:132-189 → C/entry.ts:237-247 → registry.ts:25-45 校验分派；分享另走 host IPC。**包边界正确，业务访问与状态管理仍分散。**

## 遗留物

旧 Creator `agent/、chat/、pipeline/、synthesis/、scheduler/` 目录均不存在。`crew/workflow/scheduler.ts` 是新调度器；F/model/pipeline.ts:23-55 是数据格式；`pipeline` 也是合法来源。C/runtime.ts:541-557 仍有旧 `chat/` 缓存排除逻辑。

**K4 所删机制仍完整存在，而且部分是 agent-crew 新增实现，不是遗漏删除的旧目录。** 旧规格 `.workflow/specs/agent-crew.md:39,129,132,140,162` 需要同步替换。

| 删除范围 | 证据 |
|---|---|
| 版本账本、历史表、旧指针、快照及枚举 | C/domain/project/database.ts:25-36,109-148,206-219；store.ts:1026-1173,1657-1764 |
| 提案撤销、恢复旧图、跨会话编辑撤销 | C/agent-runtime/proposals.ts:324-437；app/runtime.ts:1929-2576,3778-3836,4462-4502；editor/history/index.ts:396-573,775-932 |
| 命令、事件、归档及所有消费 | C/contract/crew.ts:154-199,998-1006,1165-1187；editor.ts:192-257；events.ts:41-56；runtime.ts:978-1011；editor/revisions/index.ts:407-420 |
| UI、工具及旧断言 | U/features/crew/CrewPage.tsx:837-853；pages/editor/EditorPanels.tsx:520-539；`tests/unit/agent-crew-contract.test.ts:1217-1303`、`tests/e2e/agent-crew-w4-journey.spec.ts:725` |

还要同时收掉两条手改设定通路：C/runtime.ts:1304-1325 与 app/runtime.ts:4655-4698；U/pages/bible/useBibleProjection.ts:486-528,571-641,1766-1788 正在合并两种读模型并手写。

**不能整删 history 目录了事。** 先提取 editor/history/storage.ts:12-104,179-235,333-355 的锁、文件意图与恢复，以及 history/index.ts:309-393 的编辑算法。保留 `pending_action`、线性会话、播放器回看、草稿内存撤销及必要内容引用；删的是可恢复的历史库。

## K→模块映射与热点

以下为 **[INFERENCE]** 目标归属，依据主目录 `.workflow/research/ux-direction-v7.md:423-618`。

| K | 主责模块 | 共享依赖 |
|---|---|---|
| K1 | gates、items、decisions、outline | 修订、文件意图、执行身份、K4 影响、K6 认领 |
| K2 | sessions、anchors、context、agent-runtime | 决定引用、出处、单图信号、执行接续 |
| K3 | board、source、分页查询 | 步骤投影、章图依赖、事项、发布 |
| K4 | drafts、impact、script、bible、rework | 冻结输入、候选、正式提交、执行 |
| K5 | queue、execution、recovery | 门禁资格、任务依赖、持久状态 |
| K6 | attempts、assets、publication | 正式文件、失败认领、Format 编译、Player 热换 |
| K7 | import、series、settings、models、plan、writer、style-library | 原段身份、目录事务、角色权限、运行时 |
| K8 | usage、share、installed、alerts | 请求身份、发布清单、事项路由、Desktop 与 Player |

**三个优先拆解热点：**

1. **工程写入与恢复。** C/project/database.ts:10-15 复用同一个数据库，但 `Project.open`（project/index.ts:215-230）执行文件补写，`DomainProject.open`（domain/project/project.ts:110-134）不执行；编辑器锁与领域锁也不同。K1/K3/K4/K5/K6/K7/K8 都会撞 store、types、database。
2. **命令与业务混装。** C/app/runtime.ts:3005-4701 集中约 40 个处理器；`:3717-3745` 与 `:4106-4146` 两条批准路径。store.ts:1558-1592 在回调返回即标 executed，而回调可能仅入队（app/runtime.ts:1730-1767）。无法表达 K1 的真实交付与断电恢复。
3. **执行与发布混装。** scheduler.ts:961-1418,1477-2050 同时推进流程、判断门禁和写发布；art.ts:2168-2179 明确 `adopt:false`，app/runtime.ts:2907-2930 却发 `asset.changed`，U/pages/player/PlayerPage.tsx:861-889 随即热换。K6 必须改生产端，不只是过滤界面。

另一个全局合并冲突点是 C/contract/crew.ts:402-459,617-729,782-1232 与 contract/index.ts:221-439，以及 UI 的 AppShell、CrewPage、WorkSettingsDrawer。

## 目标架构

**[INFERENCE] 保留包边界；Creator 按层约束依赖、层内按能力划分。** 以下箭头表示导入方向。

```mermaid
flowchart TD
  UI[UI shell / features] --> Kit[components / layouts / styles]
  UI --> API[creator/contract]
  UI --> P[Player]
  P --> F[Format]
  API --> F
  D[Desktop] --> API
  D --> Host[明确的 host / share 出口]
  Entry[entry / app/runtime] --> H[app/handlers 与 DTO 映射]
  H --> API
  H --> C[crew 用例与调度]
  H --> B[domain 领域能力]
  Host --> B
  C --> A[agent-runtime]
  C --> B
  A --> B
  B --> I[infra]
  I --> F
  B --> F
```

| 目标目录 | 唯一职责 |
|---|---|
| `infra/{config,models,replay,import/parsers,fs}` | 配置存储、供应商传输、回放、解析、IO；抽离纯模型目录与图片错误定义，消除环 |
| `domain/project/{schema,stores,files,locks}` | 单版 schema 分片、共享事务、目录级工程生命周期、文件意图和恢复，不承载业务用例 |
| `domain/{series,outline,source}` | 归属、改名调序、参与范围、原段映射、FTS |
| `domain/{gates,items,decisions}` | 门禁子项、事项索引、条件认领、幂等回执 |
| `domain/{sessions,execution,board}` | 线性记录、执行与请求凭据、当前步骤及分页投影 |
| `domain/{drafts,impact,script,bible,rework}` | 草稿、依赖计算、正式修改、冻结目标与逐项结果 |
| `domain/{assets,publication}` | 候选组、单图认领、正式采用、不可变可玩发布 |
| `domain/{settings,usage,alerts,share}` | 有效配置、请求计数、送达已读、清单及安装 |
| `agent-runtime/{core,session}` | 无库 pi 执行与会话水合、流、插话；不决定业务交付 |
| `crew/{roles,tools,workflow,writer}` | 能力授权、薄工具适配、计划求值、队列与步骤执行、两轮写作 |
| `app/{handlers,import,style-library,host}` | IPC 映射、跨能力装配、应用级服务；画风库沿用无库执行内核 |

关键约束：

- `app/runtime.ts` 只创建服务、注入依赖、注册处理器、管理启动与关闭；根 `runtime.ts` 的宿主装配明确命名，消除两套业务入口。不要把 5,215 行搬进一个共享 context。
- 领域写入在同一事务记录业务修订、事项/步骤投影、文件意图与执行需求；提交后完成文件交付、派发及事件。跨作目录按同一工程事务处理；全局单槽独立于各工程。
- 工具、IPC、自动流程调用同一领域操作。调度只选择合格执行；写作、审稿、演出、素材、发布分别提供执行器。正式成果、冻结输入、可玩发布三个身份独立。
- **契约**：`contract/{refs,routes,items,decisions,sessions,board,source,drafts,rework,assets,publication,workflow,queue,settings,writer,alerts,...}.ts` 各自拥有 DTO、命令和事件；`index.ts` 只聚合公开面与类型，`events.ts` 组合校验器。当前 `contract/queue.ts:19-43` 实为旧计价用量，归还 usage。沿用 registry，不引入第二套 RPC。
- **UI**：`styles/` 唯一 Tokens 与材质；`components/` 纯原语；`layouts/` 统一 T1/T2/T3；`features/{library,create,series,studio,review,sessions,script,bible,source,assets,rework,player,settings,writer,styles,queue,usage,share,alerts}`。共享目录、引用、会话面板、候选比较、影响清单各一份；业务 IPC 收进领域 hooks，shell 只管路由、作品上下文、浮层。按 v8 brief:7-60,107-139,186-193，通知不是页面。迁完删除旧 pages 对应实现。

## 推荐顺序与第一步

**[INFERENCE] 先拆共享接缝，再随 K 重构内部实现。** 不推荐先做一次全仓机械搬家，也不推荐八组直接各改 runtime。

| 波次 | 工作及独占文件边界 | 规模 |
|---|---|---|
| 0 | 吸收既有任务 22；按命令组拆 handlers、契约分片、schema/stores 分片；提取锁与文件意图；抽出调度步骤接口。暂不改业务语义 | XL |
| 1 | 单一工程写入与恢复；共同身份、Route、InputRef、决定/执行/发布语义；UI 原语与三骨架独立并行 | XL |
| 2 | 并行：K1 门禁事项；K2 会话；K3 原文目录；K5 队列执行；K7 配置模型与画风；K8 请求计数。各自独占领域目录及契约分片 | XL |
| 3 | K4 删除历史并切换正式提交、影响和返工；K6 单图与发布；K7 有效计划、两轮编剧；K3 看板联接真实事实 | XL |
| 4 | K8 清单安装、通知与进度；各 UI feature 接真实契约；统一切换路由并删除旧入口 | XL |
| 5 | 门禁收严，真实 Electron 验收断电、竞合、跨作与三档亮暗视觉路径 | L–XL |

`.workflow/tasks/agent-crew/22-runtime-split-and-zero-warnings.md:7-14` 已要求拆运行时，但范围未完整覆盖 store、source、contract 和旧工程入口。应纳入新规格，不另起重叠任务。门禁补齐所有目录归层、跨域出口、运行时环及 UI pages/feature 隔离，不能只依赖行数指标。公共聚合文件、注册表、schema 总装和路由表分别指定单一集成人。

**第一步：先把 `editor/history/storage.ts` 中不属于历史的锁与文件意图抽入 `domain/project`，统一两条工程打开路径的恢复职责，同时拆分现有 handler 与契约。** 验收证据应是编辑器和成员写同一章能串行、提交后断电由任一入口打开均能恢复、旧命令行为保持一致。此后 K4 才能安全删除历史，K1/K5/K6 才有共同的恢复基础。