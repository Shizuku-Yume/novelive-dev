# Agent Crew：以 pi SDK 为底座的制作组重构与全仓模块化整理

**Status:** done
**Accepted:** 2026-12-10 by user
**Priority:** high
**Integration branch:** agent-crew/integration
**Superseded by:** v8-rebuild（2026-12-14 所有者批准）。任务 01–15、17–19、21 已完成；剩余任务 16、20、22、23、24 及 W3–W7 由 `v8-rebuild` 取代，本 effort 的所有者签收并入 v8-rebuild W7。

## What this is for

Novelive 0.2.0 按「全自动、尽量隐形」设计，导致创作端裂成两套割裂的系统：`agent/kernel.ts` 跑一次性、阅后即焚的 `agent_run` 流水线，`chat/` 另起一套只服务总制片的持久对话系统。创作者在制作过程中看不见各环节细节、插不上手，问题只能事后整批返工；工程上也积累了大量硬编码状态机、重复投影层与跨模块耦合。

本次重构把产品转向**「AI Agent 全程在场、以角色与会话为中心」**，同时在底层彻底以 pi SDK（`@earendil-works/pi-ai`、`@earendil-works/pi-agent-core`、`@earendil-works/pi-schema`）为唯一 Agent 引擎，重写 Agent 核心、领域工具箱、数据化工作流引擎与制作界面，并按高内聚低耦合原则整理全仓库模块边界。

背景调研与交互参考见 [agent-crew.md](../research/agent-crew.md) 与 [agent-crew-prototype.html](../research/agent-crew-prototype.html)（v3）。**v3 原型只约束信息架构与排布；视觉以 0.2.0（`main` c1ef193a）实装界面 + `DESIGN.md` 为准**（2026-12-11 返工决定，基准截图在本地 `.workflow/evidence/agent-crew/baseline-0.2.0/`）。

## What it does

### 1. 制作组与角色会话体验
- **7 个固定角色**（全应用一套，重构阶段先用职务 + 字徽占位）：**制片**（主控与统筹，唯一主动向创作者发言）、**资料员**（原文/分卷/插图/设定集与术语表）、**编剧**（剧本编写与场次修改）、**审稿**（忠实度与连贯性审查）、**导演**（演出指令与素材清单）、**画师**（生图、重画与派生）、**美术监修**（视觉审核与画面把关）。
- **全员带工具多轮 Agent**：7 个角色全部运行在同一套 `AgentRuntime` 上，均具备工具调用与多轮对话能力（不再保留「编剧无工具单次生成」特例）。
- **界面骨架（v3 原型定稿信息架构，视觉沿用 0.2.0）**：
  - 保留左侧边栏结构（全局：书库 / 画风库 / 用量 / 设置；当前作品：游玩 / 编辑 / 设定集 / **制作**）。「制作」位于作品导航最末，可展开/收起显示 7 个角色实时状态，点击任意角色直接进入该角色的会话工作区。
  - 无常驻顶部 7 人名单栏；顶部仅留一条工作台细栏（高度与 0.2.0 工作台页头一致）：左上角「会话」开关（带进行中/待决定计数）、当前角色与会话名、作品总进度、规则与模型入口、不经模型的硬「停止 / 继续」按钮；每屏只有一个主操作，其余收进更多菜单。
  - 左上角「会话」按钮展开/收起可折叠的 **Session 列表侧栏**，按各角色的自然领域对象分组展示进行中工作（状态、当前动作、进度条）与历史记录；不再提供无范围盲聊的空白新建，改为「**就地直达 + 输入框定位焦点（Focus）**」，仅对跨对象/规则级话题提供带显式范围标签的「+ 发起专项讨论」。
  - 同一章的制作链路通过顶部 **会话链路条**（`编剧(第N章) → 审稿(第N章) → 导演(第N章) → 本章素材（按角色/地点/CG 芯片直跳对应画师与监修 Session）`）互相直跳；画布（分卷、插图、设定集、画风与角色定稿）和成员规则/模型从右侧按需滑出。
- **实时介入、锚定范围与直聊边界**：
  - **两层定位模型（`Session.anchor` + `Message.focus`）**：每个角色的 Session 锚定在其自然领域对象上（制片按作品、资料员按导入/卷/设定集、编剧/审稿/导演按章、画师与美术监修按资产域 `画风 / 角色 / 地点 / 章节 CG` 且监修 1:1 关联画师对象）；从章节卡、编辑器、播放器、设定集或某张图点「找某某改」直接进入该对象既有 Session 并自动挂上精准的 `Message.focus` 芯片（某场/某句/某张图/某条设定），输入框内也可随时勾选或 `@` 切换定位范围，改完历史自然沉淀在同一对象脉络下。
  - 运行中的会话支持直接插话（借助 pi 原生 `steer()` 在当前轮结束后立即生效；单次图片生成或用户要求立即推翻时支持打断重做）；已完成的会话可直接在原记录下续聊。
  - 直接找专业角色聊时，角色只改自身职责内产物和自身规则，改完把简短摘要同步给制片；涉及跨角色下游连锁（如改剧本后是否重跑导演演出与画师出图）回主线由制片征询创作者。
  - 同一类意见重复指出时，制片提议沉淀为对应角色的长期规则。
- **诚实来源与零原始 JSON**：
  - 常规流水线步骤由代码调度器推进，界面如实标流程来源（不伪装成“由制片派发”），仅制片或创作者主动介入、调整工作流或发起返工时标明来源。
  - **界面绝不展示原始 JSON、内部字段名或未翻译错误码**：工具调用、执行结果、审稿意见、生图候选、工作流改动和所有异常全部封装成清晰易懂的中文（四语言）卡片与可操作提示。

### 2. 端到端创作流程与页面收口
- **新建项目直进制作界面**：保留现有「新建项目 / 选原文」入口；发起新建前检查必要模型是否已配（若用户曾在 `/welcome` 跳过配置，给清晰引导卡直达「设置 → 模型」），通过后选完本地原文（TXT / EPUB / Markdown / DOCX / PDF）直接建工程并进入该作品的「制作」界面。
- **前段全部对话化**：章节目录核对、插图筛选确认、改编方向、全书读取汇报、画风选择与第一章主要角色定稿，全部在制片主线中以互动卡片与右侧滑出画布完成；口头指令（如「第 3 张对了」）与点击按钮等效。
- **权限三级与硬控制**：
  - 可撤销改动（改设定、改分卷、改规则、改外形、定稿、调队列顺序）直接执行并支持一键撤销；
  - 高花费或覆盖成果动作（重做整章、重综合整卷、批量重画、改画面内容的审核降敏方案）先出确认卡，创作者同意后再执行；
  - 顶栏「停止 / 继续」及单章重试、挑候选图等硬操作直接调代码，不经模型（模型故障时仍可随时停下）。
- **作品内四页清晰分工与纯玩家退化**：
  - 删除原制作面板、独立视觉工作台页、第一章确认页与独立运行记录页；
  - **游玩**：视觉小说体验中心（工程作品可唤出侧边制片边玩边改当前句/重画当前图——改句广播 `chapter.changed` 按稳定 `sentenceId` 原地重编译刷新、换图广播 `asset.changed` 带 `?v=<revision>` 原地替换舞台不回跳；导入 `.novelive` 作品包纯净游玩，侧边栏隐藏「制作 / 编辑 / 设定集」）；
  - **编辑**：章节剧本与演出精修中心（支持手改台词/指令，手动保存同步递增 `chapter.revision` 并带入侧边制片/就地直达编剧与导演）；
  - **设定集（全作品知识与资产维护中心）**：除剧本演出外的一切作品知识与视觉资产的统一浏览、检查与双模维护中心——在一个页面内按领域整合**角色**（文字档案、锚点/变化时间线 + 全部造型基准图、表情差分与候选/历史版本）、**地点**（描述 + 基准背景、昼夜/天气变体与历史版本）、**CG 与原书插图**、**画风与视觉基准**（主视觉、补充参考图、画风说明）、**世界观/关系/时间线/伏笔/剧情骨架/术语表/参考资料**，支持按「过期 / 占位 / 待确认 / 冲突」筛选；支持**直接手工维护**（编辑/新增字段、本地上传替换任意立绘/背景/CG、挑候选图或恢复旧版）以及**任意条目一键带 `Anchor + Focus` 直达对应 Agent**（文字设定直达资料员、立绘/背景/CG 直达画师或美术监修、跨项调整唤出侧边制片），并与制作界面右侧滑出画布复用同一套详情组件；
  - **制作**：Agent 制作组与角色会话中心（每条 Role Session 为干净的**线性时间线**，不设对话分支树，保留失败尾轮重试；对话拖入的参考图存工程内 `<project>/attachments/`、导出 `.novelive` 时自动排除）；
  - **作品设置与导出**：左侧边栏当前作品标题旁与「制作」顶栏提供统一入口（抽屉/弹窗），管理 `work.json` 中的改编强度、演出密度、跨语言目标语言、输出分辨率、作品主色、自定义文本标记、步骤表预设及**导出 `.novelive` 作品包**（书库卡片菜单保留导出与删除）；其中改编强度、演出密度、目标语言与步骤表预设亦可直接让制片在主线里修改，读写同一份真相源；
  - **桌面通知深链**：原跳转 `/confirm`、`/production`、`/visual` 的系统通知全部重映射到新入口——需确认项直达制片主线对应卡片、需处理素材/章节直达对应角色锚定 Session、新章就绪/制作完成直达「游玩」；
  - **书库与设置对齐**：书库卡片状态统一为 `制作中 / 待确认 / 排队中 / 已暂停 / 需要处理 / 已完成`（点击：有已发布章进游玩，无则直进制作，快捷按钮直达制作/设定集/导出）；全局「设置页」角色模型绑定从旧 10 个内部槽收敛为同名 **7 个制作组角色**（画师下留可选「差分快速模型」子项），与作品内成员抽屉读写同一套概念（全局默认 + 作品覆盖）；旧全局写手预设收口为「全局编剧默认配置」。书库、跨作品队列、设置、画风库本轮保留独立页面形态，不迁入对话。
### 3. 数据化工作流与规则体系
- **数据化步骤表与门禁统一**：作品拥有默认步骤表，支持按**作品 / 卷 / 章**覆盖——制片可通过工具跳步（如某章跳过审稿）、插停顿检查点、调审稿或重画上限、切节奏（如整卷先写完剧本再统一出图）。原「自动定稿」「第一章做完后停下」不再作为独立布尔开关并存，统一收归步骤表的门禁字段（`gate: 'manual' | 'auto'`），默认档「目录/首章视觉/第 1 章试玩 = `manual`，第 2 章起 = `auto`」，一键切换「全自动挂机预设」或由制片按需调整。
- **规则收口**：保留全局「改编要求」作为整部作品总纲；原作品/章节规则升级为按角色归属的长期规则（可挂 7 角色各自名下或「全组」）；原写手预设的采样参数与输出替换规则收归编剧成员配置。

## How it is built

### 设计系统来源
所有可见界面必须严格遵守 `DESIGN.md`（Tokens、排版、同心圆角、玻璃面板、控件规格）与 `.workflow/standards.md`「Code conventions」（全项目禁止系统默认滚动条，统一 `<ScrollArea>` / `<OverlayScrollbar>`；禁止细长 `radius-full` 文字胶囊、圆点状态指示、卡片底线滑条与输入框实线聚焦描边），视觉语汇（玻璃柔边卡、字号阶梯、留白、按钮层级、无框编辑版式）以 0.2.0 实装界面为准；原型 `.workflow/research/agent-crew-prototype.html`（v3）只作信息架构与排布参考，不照搬其线框视觉。

### 一、全仓库高内聚低耦合模块架构与边界门禁

保留无耦合底层基建与外围页面主体，但为全仓建立统一的单向依赖分层与显式出口，避免再次演变成网状互引：

```mermaid
flowchart LR
  FMT["@novelive/format\n作品/剧本格式、文件布局、.novelive 打包契约"]
  PLY["@novelive/player\n视觉小说播放器（绝不依赖 creator）"]
  CRT["@novelive/creator\n创作端后台：仅通过 /contract 对外暴露"]
  UI["@novelive/ui\n桌面与开发壳界面：仅依赖 format / player / creator/contract"]
  DSK["@novelive/desktop\nElectron 主进程、IPC 桥、托盘、通知、加密密钥"]

  FMT --> PLY
  FMT --> CRT
  FMT --> UI
  PLY --> UI
  CRT -.仅 /contract 类型与命令.-> UI
  CRT --> DSK
  UI --> DSK
```

#### `packages/creator/src` 内部五层单向依赖（严禁反向依赖或跨层私下导入内部文件）
1. **`infra/`（纯无状态底层基建，仅依赖 `@novelive/format` 与第三方库）**：`config/`（收敛为 7 角色全局默认绑定 + 全局编剧默认配置）、`models/`（文本传输与图片生成/放大/后处理）、`usage/`、`replay/`、`import/parsers/`（5 种原文纯解析器，剥离对 `project` 与 `agent` 的依赖）、`source-index/`（长书全文检索与按章按段分页读取）。各子域只通过 `index.ts` 暴露最小接口，拆分过胖文件，不重写已稳定业务逻辑。
2. **`domain/`（领域存储与产物，仅依赖 `infra/` 与 `@novelive/format`）**：`project/`（全新干净单版 `project.db` schema 与工程文件访问）、`bible/`（设定集与术语表读写、变化与过期传播）、`script/`（剧本场景读写、解析校验与编辑器原子操作）、`assets/`（素材登记表、候选图、基准/派生与占位管理）、`share/`（`.novelive` 导出导入，清理现有 `share/installed.ts` 与 `contract/player-progress.ts` 跨包偷引 `player/src`、`format/src` 与 `synthesis/` 的历史耦合，共享播放节拍与存档快照契约统一沉入 `@novelive/format`）。
3. **`agent-runtime/`（全新，薄封装 pi SDK，仅依赖 `infra/`、`domain/` 与 pi SDK）**：
   - **两层切分**：① **无库执行内核**（`core-runner.ts` + `structured.ts` + `stall-guard.ts`，不依赖 `project.db`，原生支持 `infra/replay` 的 `fetch` 注入，供应用级画风库与作品内共用）；② **绑工程的 `RoleSessionRuntime`**（`runtime.ts` + `session-store.ts` + `hooks.ts` + `proposals.ts` + `presentation.ts` + `stream-bus.ts`）；
   - `runtime.ts`：封装 `@earendil-works/pi-agent-core` `Agent`，管理 `LiveSessionRegistry`（运行中实例池、事件广播、原生 `steer()`/`followUp()`/`abort()`/`continue()`）；
   - `session-store.ts`：统一 SQLite `session` / `session_entry` / `proposal` 持久化（线性 `seq` 时间线无损落盘每条 pi `AgentMessage` 及 `toolCall`/`toolResult` 配对，大原文、素材与 `<project>/attachments/` 聊天附件图只存引用 ID 并在恢复时水合回 `AgentMessage`）；
   - `hooks.ts`：通过 pi 原生 `transformContext` / `prepareNextTurn` / `finishTurn` / `afterToolCall` 实现角色规则自动注入、分级上下文清理/摘要压缩、**UI 时间线与 LLM 上下文分离**（常规 `card`/`sync` 进度条目仅渲染不入 LLM 历史，制片被唤醒时动态注入紧凑当前状态快照）以及编剧整章纯文本 `.nvs` 落盘校验；
   - `stall-guard.ts`：**无硬性轮次/工具次数/预算停线限制**，改为精准异常卡死检测：① **工具调用循环卡死检测**（连续多次重复等价工具调用无进展或重复触发相同错误时，先经 pi `steer()` 提醒一次换思路，仍卡死则中止并清晰提示）；② **模型输出卡死检测**（流式长时间无新输出或陷入机械重复复读时中止本次请求并给出重试/换模型提示）；
   - `proposals.ts`：高花费或覆盖成果动作建模为**持久化 `proposal` 工具**（落库确认卡并正常结束本轮 `Agent` run，绝不在 `beforeToolCall` 中阻塞挂起 Promise）；用户同意时经单条原子条件更新（`WHERE status = 'pending'`）防重入执行并把结果注回会话，跨进程重启仍可安全确认；
   - `structured.ts`：用 `submit_*` 工具 + `pi-schema` 校验实现结构化输出；**步骤级 `input_hash` 复用**仅适用于已完成且未被人工插话的整步流水线任务（与崩溃后的 session 恢复严格区分）；
   - `presentation.ts`：强制要求每个工具定义为 `CrewTool<TArgs, TResult>` 并在编译期实现 `present(args, result) => UiCard`，将工具入参/出参/事件/错误映射为强类型本地化卡片 DTO，从类型系统根绝原始 JSON 漏网；
   - `stream-bus.ts`：IPC 推送按订阅隔离——全局仅 200ms 节流推送 7 角色轻量忙闲摘要，细粒度流式 delta 仅按 50ms 帧合并推送当前打开的 1 条 Session，切走退订、切回从库加载快照。
4. **`crew/` 与应用服务（依赖 `agent-runtime/`、`domain/`、`infra/`）**：
   - `crew/tools/`：按领域分组的原子 `CrewTool`（`source` / `bible` / `script` / `review` / `art` / `workflow` / `rules` / `crew-sync`），机械参数、路径、尺寸、参考图组装、后处理放大与确定性技术检查全封在工具内；`source.*` 统一经 `infra/source-index` 按章按段分页读取（绝不把整卷原文塞进 tool result，并与设定集原文参考及编辑器原文浮层共用接口）；完整保留**跨语言制作**（目标语言、术语表原文/译名/注音）与**章附注剥离**（`.notes.txt` 独立不进正文与剧本）；
   - `crew/roles/`：7 个角色的纯声明式装配（系统提示词独立存于 `crew/roles/prompts/` 纯文本/Markdown 模板文件，便于迭代调优；声明自然 `SessionAnchor` 类型、工具子集、默认模型槽位、权限边界与摘要同步规则），无角色特例状态机；编剧写整章初稿预注入本章原文/已揭示设定/上章衔接并以纯文本流式产出 `.nvs`（避免 5000 字剧本塞进 JSON 参数转义损坏与逐场轮次爆炸），由 `finishTurn` 校验落盘并用 `steer()` 局部修复，定向改场则用 `edit_scene` 工具；
   - `crew/workflow/`：数据化 `WorkflowPlan` 存储与求值器、诚实来源追踪（`pipeline` / `producer` / `user`）、轻量代码调度器与单制作槽队列（驱动各角色按 `SessionAnchor` 创建或复用 Role Session 执行步骤；**对话规划与出图并发解耦**——角色 Session 内 `pi Agent` 保持单线程，批量生图/放大/技术检查由共享**素材并发执行池**按「同时出图数」默认 8 并发执行并保证基准图通过后再派发其派生图，每张完成回写所属资产域 Session 进度卡并触发 `art_supervisor` 监修）；
   - `import/bootstrap/`（新建工程入口）与 `style-library/`（画风分析与样本生成迁到 `agent-runtime/` 无库执行内核与 `infra/models/`，解耦旧 `agent/` 与 `pipeline/art/models`）。
5. **`contract/` & `app/`（对外收口）**：`contract/` 定义新 IPC 命令/事件/DTO（面向 Session、Anchor/Focus、制作组、步骤表、画布与封装卡片，零原始 JSON 字段）；`app/runtime.ts` 负责依赖注入与命令路由。
#### `packages/ui/src` 模块分层与设计系统原语收口
- `styles/` & `components/`（P0 提前收口并加门禁）：按 `DESIGN.md` 与 `standards.md` 盘点统一 Tokens、同心圆角阶梯（20/16/12/10/6）、玻璃面板、`<ScrollArea>` / `<OverlayScrollbar>`、抽屉/弹层、表单控件、状态标签与封装卡片原语；将各页面零散重复样式抽回公共原语层，确保阶段 2 与后续所有界面只复用原语、无法偏离规范；
- `shell/`：保留原侧边栏骨架，接入「制作」可展开 7 角色状态项与纯玩家隐藏逻辑；
- `features/crew/`（全新，开写前经 `design-advisor` 对照 `DESIGN.md` 与 0.2.0 实装界面核对）：工作台细栏、可折叠 Session 列表侧栏、通用 Role Session 对话视图（流式消息、封装卡片、插话/直聊输入框、链路条）、右侧滑出画布（分卷/插图/设定集/视觉定稿）与成员规则/模型抽屉，全部只由公共原语组成；
- `features/{library,styles,usage,settings,editor,bible,player}/`：保留已有页面主体，迁到新 `contract`，编辑器/设定集/播放器接入侧边唤出制片抽屉；彻底删除旧制作面板、独立视觉工作台、第一章确认页、旧运行记录页与旧对话面板。

#### 自动化边界与样式门禁
- 在 `pnpm check` 中加入仓库级模块边界检查脚本（基于 TypeScript AST/import 图扫描，零重型新依赖）并补强 `stylelint` 规则，强制校验：
  - 包间单向依赖（`player` 不碰 `creator`，`ui` 只认 `@novelive/creator/contract`）；
  - `creator` 五层单向依赖且跨子域仅允许导入对方 `index.ts`；
  - `ui` 各 feature 间禁止私下跨目录深层导入；
  - `ui` 样式红线守卫：禁止在页面样式里硬编码颜色/圆角/原生滚动条、禁止细长 `radius-full` 文字胶囊、圆点状态指示、卡片底线滑条与输入框实线聚焦描边；
  - 合约 DTO 禁止暴露原始 `rawJson` / `rawPayload` 调试字段给前端。
### 二、7 角色装配与工具边界

| 角色 ID | 职务 | Session 锚点（Anchor） | 默认模型槽 | 专属工具域 | 职责写边界 |
| --- | --- | --- | --- | --- | --- |
| `producer` | 制片 | `work`（作品主线）/ `rule_topic` | 主模型 | 全局只读工具 + `workflow.*` + `crew.dispatch` + `rules.*` + 画布定稿与撤销 | 不直接写剧本或生图；统筹跨角色下游连锁与高花费确认卡 |
| `archivist` | 资料员 | `import` / `volume` / `rule_topic` | 快速模型（综合可用主模型） | `source.*`（读原文/分卷/筛插图）+ `bible.*`（读写设定集/术语表/冲突）+ 自身 `rules` | 仅改分卷、插图与设定集/术语表；改完同步摘要给制片 |
| `writer` | 编剧 | `chapter` / `rule_topic` | 写作模型 | `source.read` + `bible.read` + `script.*`（含 `edit_scene`）+ 自身 `rules` 与编剧配置（采样/替换） | 整章初稿纯文本流式输出经 `finishTurn` 校验落盘，定向改场用 `edit_scene`；仅改剧本与自身规则 |
| `reviewer` | 审稿 | `chapter`（关联对应编剧章） | 主模型 | `source.read` + `bible.read` + `script.read` + `review.submit` + 自身 `rules` | 只产审稿结论与退回单，不直接改剧本 |
| `director` | 导演 | `chapter` / `rule_topic` | 主模型 | `script.read` + `bible.read` + `assets.read` + `art.direct`（演出指令/图清单/同义表情合并）+ 自身 `rules` | 仅写演出指令与图清单 |
| `painter` | 画师 | `style` / `character` / `location` / `chapter`(CG) / `rule_topic` | 主模型 / 快速模型（差分）+ 图片模型 | `assets.*` + `art.paint`（参考图/颜色锁定句/画风固定句 → 生图 → 后处理放大 → 确定性技术检查）+ 自身 `rules` | 仅生成与替换素材候选，按资产域长期延续角色/地点一致性 |
| `art_supervisor` | 美术监修 | 同画师资产域（1:1 关联画师 Session） | 视觉模型 | `assets.view` + `bible.read` + `art.inspect`（对照参考图与锚点裁决通过/退回）+ 自身 `rules` | 只做审图裁决与退回反馈（重试上限耗尽落占位图并标「需要处理」）；降敏改画面交制片出确认卡 |

### 三、干净 `project.db` Schema（全新单版，不做任何旧版兼容）
- 彻底删除旧表：`agent_run`、`agent_event`、`trace_image`、`run`、`run_step`、`task`、`task_dep`、`visual_card`、`visual_candidate`、`visual_note`、`visual_current`、`preparation_state`、`resynthesis_job`。
- 新核心表（最小正交集）：
  - `work` / `chapter` / `asset`（保留与 `@novelive/format` 对齐的轻量元数据、状态索引与单调递增 `revision`）；
  - `asset_version`（统一候选图与历史版本账本：`version_id`, `asset_id`, `origin: 'painter' | 'user'`, `session_id`, `entry_id`, `file_path`, `status: 'candidate' | 'adopted' | 'rejected'`, `prompt_summary`, `inspection_summary`, `created_at`；画风候选、角色定稿、单图重画、用户本地替换与恢复旧版全部统一走此表）；
  - `session`（`session_id`, `work_id`, `role`, `anchor_kind`, `anchor_id`, `linked_session_id`, `title`, `status`, `origin: 'pipeline' | 'producer' | 'user'`, `progress_json`, `input_hash`, `steered`, `created_at`, `updated_at`）；
  - `session_entry`（`entry_id`, `session_id`, `seq`, `kind: 'message' | 'tool' | 'card' | 'compaction' | 'sync'`, `actor`, `focus_json` 可选消息级精准定位, `content_json` 存 pi 消息或封装卡片数据，大文本/素材/附件图仅存引用 ID, `created_at`；干净线性时间线，无分支树）；
  - `proposal`（确认卡与可撤销操作账本：`proposal_id`, `work_id`, `session_id`, `entry_id`, `action_kind`, `tier: 'undoable' | 'confirm'`, `status`, `target_revision`, `summary_json`, `undo_snapshot_json`, `resolved_at`）；
  - `workflow_plan`（`plan_id`, `work_id`, `scope_kind: 'work' | 'volume' | 'chapter'`, `scope_id`, `steps_json` 含 `gate: 'manual' | 'auto'`, `updated_by`, `updated_at`）；
  - `role_rule`（`rule_id`, `work_id`, `role: RoleId | 'all'`, `scope_chapter_id`, `text`, `enabled`, `source_session_id`, `created_at`）；
  - `usage`（轻量用量汇总账本，供用量统计页按天/按模型聚合）。

### 四、关键失败处理与安全不变量
- **硬停止与多作品槽作用域**：顶栏「停止 / 继续」仅控制**当前作品**，立即停止该作品调度派发并对活跃 `Agent` 与支持取消的工具传播 `AbortSignal`（迟到的不可中断图片响应直接丢弃、不推进下游）；侧边栏底部保留全局制作槽状态条（`空闲 / 制作中 / 已停止 / 待确认`），点击直达占槽或待处理作品；其他作品发起制作时清晰展示排队状态并支持优先切换。
- **崩溃恢复与步骤复用边界**：应用重启时将未完成的 `running` session 标为 `interrupted` 并在会话内给出清晰恢复提示；若中断发生在工具调用中途（存在未配对的 `toolCall`），恢复时补写一条明确的中断 `toolResult` 以满足 pi `Agent.continue()` 对尾消息的要求，写工具按目标 ID 幂等避免重复副作用。**步骤级 `input_hash` 复用**仅对 `status = 'done'` 且未被人工插话（`steered = 0`）的完整步骤生效，用于重跑工作流时跳过未变更步骤，不充当中断 session 的续跑机制。
- **确认卡重启一致性与版本感知撤销**：待确认的 `proposal` 持久落在 SQLite，当前轮正常结束不挂起进程内存状态；重启后创作者点「同意」通过单条原子条件更新（`WHERE status = 'pending'`）保证只执行一次。可撤销操作记录执行后的 `target_revision`，点撤销时若目标之后未被新修改则一键回滚，若已有新修改则给出清晰冲突提示，绝不静默覆盖后续改动。
- **设定集手工维护与同系列继承一致**：在设定集手动修改文字或上传替换本地图片（立绘/背景/CG）走同一套 `domain/` 写通道——图片自动转标准 WebP、写入 `asset_version`（`origin: 'user'`，旧版可一键恢复）、清除占位/过期并递增 `revision`（替换造型基准图时将关联差分标「过期」并提示是否重绘，绝不静默重烧钱），同步写一条轻量 `sync` 给对应角色会话与制片；同系列续卷经系列解析器读取，自动复用已有角色立绘与设定、写操作仅落本作品覆盖层。
- **模型槽回退与热切换**：`快速` / `写作` 未单独配置时默认继承 `主模型`；`美术监修` 优先取 `视觉` 槽否则检测 `主模型` 图像能力，都不支持看图时在开跑前清晰提示去配视觉模型或本作品跳过监修；在成员抽屉更换模型通过 pi `prepareNextTurn` 在当前 Session 下一轮无缝生效，不丢上下文。
- **无硬性轮次/预算上限，精准检测卡死**：全项目不设硬性的轮次上限、工具调用次数上限或自动停线预算限制，避免误杀正常长任务；由 `stall-guard.ts` 统一检测「工具调用循环卡死（重复等价调用无进展/连续同错，先 `steer()` 提醒一次换思路，再卡死则中止提示）」与「模型输出卡死（流式长时间空闲或机械重复复读，中止请求并提示重试/换模型）」。
- **错误全封装与附件隔离**：传输错误、余额不足、审核拒绝、图片接口能力不支持、上下文超限与卡死中止全部转成结构化错误码与四语言友好提示（含下一步动作按钮：重试 / 降敏确认 / 换模型 / 去设置），绝不泄露原始 JSON 或堆栈；对话附件图片独立存 `<project>/attachments/`，经 Electron 自定义资源协议读取且导出 `.novelive` 时自动排除。
- **直聊、设定集与编辑器并发防冲突**：同一角色对同一章节/素材的写操作串行加锁，章节剧本、素材与设定条目维护单调递增 `revision`（编辑器与设定集每次手动保存同步递增并写轻量 `sync`，保证侧边制片绝不读到旧版）。某章下游（导演/画师）正在运行时若新版剧本落盘，立刻检测并回主线由创作者决定「中止旧出图按新版重来」或「先让当前批次跑完」；用户在任务 session 运行中发消息默认走 `agent.steer()`，若正在执行不可中断的单次生图则提供「打断重画」或「下一张生效」。
### 五、分阶段集成路线（全部在 `agent-crew/integration` 上推进）
1. **阶段 0（边界门禁、基建整理与前端设计系统收口）**：
   - 切出 `agent-crew/integration` 分支，落地仓库级模块边界检查门禁（含彻底禁止 `../../../` 跨包相对导入）+ `stylelint` UI 规范红线守卫；
   - 整理后端保留模块边界（拆分 `import/parsers` 与 `import/bootstrap`、清理 `share/installed.ts` 与 `contract/player-progress.ts` 越界导入并将共享播放节拍/存档快照契约沉入 `@novelive/format`、解耦 `style-library` 对旧 `pipeline/art/models` 的依赖、拆分过胖文件）；
   - 收口 `packages/ui/src/styles/` 与 `packages/ui/src/components/` 公共样式和控件原语（收拢页面重复样式、补齐抽屉/封装卡片/状态条/会话列表所需基础原语，锁死 `DESIGN.md` 与 `standards.md` 规范，保持现有测试绿色）。
2. **阶段 1（pi-first 核心与工作流，全程保持构建绿）**：在独立新命名空间下实现 `agent-runtime/`（薄封装 pi SDK + 全新干净 `project.db` schema + 持久化 `proposal` + 无损 transcript 恢复 + `CrewTool.present` 强类型卡片 + 按订阅节流流式总线）、`crew/tools/`、`crew/roles/`（7 角色 + Anchor/Focus）与 `crew/workflow/`（数据化步骤表 + 调度器 + 并发出图/监修循环），不提前破坏现有 UI 编译，通过离线录制回放跑通 W2 闭环。
3. **阶段 2（制作组新界面与前段对话化，原子切换）**：冻结新 `contract/`，先由 `design-advisor` 对照 `DESIGN.md` 与 0.2.0 实装界面核对视觉细节，再基于 P0 收口好的 UI 原语一次性切到新 `features/crew/`（侧边栏展开「制作」、工作台细栏、按自然对象分组的可折叠 Session 列表、就地直达与 Focus 焦点芯片、流式卡片、链路条、右侧滑出画布与成员规则抽屉），新建项目选完原文直进制作界面，同步删除旧制作面板/视觉工作台/第一章确认/运行记录页。
4. **阶段 3（全应用联动、设定集升级、清旧与真书验收）**：将「设定集」升级为全作品知识与资产维护中心（整合角色立绘/表情、地点背景、CG/插图、画风参考、手工改字与本地换图、版本历史与一键 `Anchor + Focus` 直达对应 Agent，并与制作画布共享详情组件）；编辑器、播放器（工程作品）接入侧边制片与就地直达 Focus；补齐按角色规则与编剧配置、纯玩家退化、`.novelive` 导出导入回归，彻底删除废弃旧 `agent/`、`chat/`、`pipeline/`、`synthesis/`、`scheduler/` 与旧表并做真书端到端验收。

## What it must not do

- **不重写无耦合底层基建**：Electron 主进程/托盘/safeStorage、`@novelive/format`、`@novelive/player`、5 种原文解析器、图片压缩/2K 放大、画风库业务与 `DESIGN.md` 基础控件只整理导出边界与样式复用，不推倒重写。
- **不做任何旧版兼容或迁移代码**：`project.db` 彻底删掉 0.2.0 历史 schema、迁移分支与旧工程兼容判断，只保留一套全新干净表结构。
- **不做开放式自由 DAG 工作流画布**：工作流调整限定在数据化步骤表范围内，保证产物依赖与断点续跑稳定。
- **不在界面展示任何原始 JSON 或未封装底层错误**：不做“折叠查看原始数据”开关。
- **全项目不设硬性轮次上限、工具次数上限或自动停线预算限制**：仅保留工具调用循环卡死与模型输出卡死检测，避免误杀正常长任务。
- **不做对话分支树**：每条 Role Session 为干净的线性时间线，回退通过 `asset_version` 与 `proposal` 版本感知撤销实现。
- **不在本轮把书库、跨作品队列、设置、画风库迁入对话**：保持独立页面形态。
- **不在本轮设计 7 角色的四语言正式名字与立绘/头像**：先用职务 + 字徽占位，跑通真书后再专项设计。

## What was considered and rejected

- **从零重写全部 14.8 万行（含播放器、解析器与桌面壳）**：理由是最彻底；否决原因是底层基建与旧流水线耦合度近零，重写只重踩坑、零产品收益。
- **保留编剧「无工具单次生成」的混合模式**：理由是批量跑几百章略省 token；否决原因是全员工具化可彻底消除两套运行时和介入特例，统一为一套 pi-first `AgentRuntime`。
- **保留 `agent_run` / `agent_event` 双表或在 UI 留「查看原始数据」折叠 JSON**：理由是方便排错；否决原因是双写易漂移，且原始 JSON 泄露实现细节，应通过封装清晰的提示与卡片解决问题，开发者排错直接查 `project.db` 或日志。
- **界面把代码调度伪装成“由制片派发”**：理由是强化拟人感；否决原因是观感虚假，常规步骤应诚实标流程来源，制片与用户主动介入时再标明来源。
- **开放式自由节点图工作流**：理由是理论上自由度最高；否决原因是视觉小说产物有硬依赖，模型易拼出不可恢复的半成品。
- **给角色设置硬性轮次/工具调用上限或预算停线**：理由是防失控烧钱；否决原因是会误杀复杂长任务，改为检测真正的「工具循环卡死」与「模型输出卡死」才中止。
- **在 Role Session 中保留对话树分支（`parent_id` 分叉）**：理由是允许回溯聊天分支；否决原因是 Agent 操作会修改磁盘上的真实剧本与图片，分叉会导致对话历史与磁盘状态撕裂。
## How we will know it works

- **W1. 模块边界、UI 样式守卫与静态门禁全绿**：运行 `pnpm check`（含 `typecheck`、`lint` + 强化后的 `stylelint` 红线守卫、全套单元测试与新增的仓库模块边界检查脚本）全部通过，零跨层非法导入、`packages/player` 零依赖 `creator`、`packages/creator` 零跨包私下导入 `player/src`、`packages/ui` 仅依赖 `@novelive/creator/contract` 且零私写硬编码颜色/原生滚动条。
- **W2. pi-first 核心与全角色会话闭环（离线录制回放）**：运行核心集成测试，验证全新 `project.db` 下 7 个角色全部走统一 `AgentRuntime` 完成「选原文新建 → 资料员整理 → 画风/角色定稿 → 编剧/审稿/导演/画师/监修 → 发布章」，并覆盖：① 工具循环运行中 `steer()` 热插话生效；② 直接找编剧/画师按 `Anchor + Focus` 改局部并同步摘要回制片、跨角色下游连锁由制片出确认卡；③ 制片修改步骤表（跳审稿、加章末停顿检查点）后调度器按新表执行；④ 并发出图（基准图先于派生图）与美术监修退回重画循环、耗尽重试落占位图且终态一致；⑤ 进程重启后，中断的 `interrupted` session（含未闭合 `toolCall`）可无损恢复，待确认的 `proposal` 重启后批准仅执行一次无重复副作用，已完成的未插话步骤在重跑时命中 `input_hash` 复用；⑥ 工具循环卡死检测（重复调用先 `steer()` 提醒一次再中止）与模型输出卡死检测（流空闲/复读中止）准确触发且不限制正常多轮调用；⑦ 无 `project.db` 的应用级画风库可独立调用无库执行内核完成分析与试画。
- **W3. 界面保真度与零原始 JSON 对照**：在 Playwright Electron 实跑中，把新界面（亮/暗双主题，1400×900）与 0.2.0 对应界面截图并排，按 `DESIGN.md` 逐项核对（玻璃柔边卡与 24px 卡片留白、字号阶梯、一屏一个主操作、行内操作悬停显示、抽屉统一一套原语、无系统默认滚动条、对比度达 WCAG AA），并由 `design-advisor` 以 0.2.0 为准复核无未结 blocking/major；信息架构按原型 v3（侧边栏末尾可展开「制作」、无常驻顶部 7 人名单栏、左上角可折叠 Session 列表含进度状态、链路条横跳、右侧滑出画布与规则抽屉、作品设置与导出入口）。走完至少一轮正常与异常路径（含生图失败/模型卡死报错）确认全界面零原始 JSON、零英文内部错误码、零模型原始推理与内部工具名外露。
- **W4. 真入口端到端 Electron 验收**：启动真实 Electron 应用、真实 creator（不接管 IPC）走完完整主路径——未配模型新建引导 → 导入本地原文直进制作界面完成目录核对（改标题确认后落库）、插图筛选（EPUB 原图可见可选）、画风与第一章角色定稿 → 观测 7 角色会话推进至第一章发布 → 设定集浏览角色立绘/背景并手工替换一张本地图与恢复旧版 → 播放器试玩工程作品并在播放界面唤出制片修改当前句/重画当前图 → 硬按钮「停止 / 继续」立即停止新任务派发并中止活跃角色的模型流与工具（停止后不再出现新的写入）→ 桌面通知深链直达对应卡片 → 导出 `.novelive` 作品包（确认不含 `<project>/attachments/`）并导入验证纯玩家模式侧边栏隐藏制作/编辑/设定集。
- **W5. 真书实跑验收**：使用 `~/novelive-testbooks/` 中的样书在真实模型接口下完整跑通至少首卷首章（若样书目录不存在则标注阻塞，不伪称通过），检查作品可玩性与各角色会话记录可读性。
- **W6. 真实模型短篇实跑**：用仓库自带的原创三章短篇（TXT + 带一张插图的 EPUB）、所有者中转与 2026-12-11 决定的模型分配，在打包后的应用里从干净用户目录新建工程，真实模型跑到第一章发布并可试玩；全程截图、会话记录可读、无原始 JSON/英文推理/工具名外露，停止/继续实测生效。
- **W7. 所有者签收**：门禁任务只汇总 W1–W6 证据与亮/暗截图对照提交所有者；所有者签收前 effort 不算完成、不合回 `main`，任何 agent 不得自行给出通过结论。
