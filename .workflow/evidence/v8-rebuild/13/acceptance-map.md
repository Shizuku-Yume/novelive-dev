# 13 · 门禁与决定、目录、单槽和接续：行为对账

- 基线：`9e634fa00ce424fc3ebbcd8e7610bff5c62369b5`。本补丁不含 58；未变基、未推送。
- `13.patch`：`git diff --binary 9e634fa00ce424fc3ebbcd8e7610bff5c62369b5`。75 个文件，+9582 / −1711。SHA-256：`3c8a093aa20c2b7a00c40d60bb899f7e37315820502c3d8558d665d813d6115e`。
- 下表行号相对上述补丁应用后的工作树；同一文件后以逗号列出多处行号。行为 17 组、追溯 30 条。跨屏项只核对本卡的 Creator 部分，不代替后续 UI、K4、K6 和端到端签收。
- 运行路径：`tests/fixtures/crew-decisions.ts:268,300,306,321,327,388,403` 用真正的 Creator 运行时和命令注册表，临时工程的 SQLite、文件意图、图像采用、调度均走业务代码。模型传输只在本地录制离线 SSE / 错误响应，随后在另一工程严格回放；严格模式意外触网就抛错。目录还经 `tests/unit/v8/k1-outline.test.ts:115,122,136,145,159,191` 的真实 TXT / EPUB 导入，并经 `production.playerStatus` 读玩家目录。数据和图片为本地夹具，没有调用真实供应方或解密用户资料。
- 注入故障：在真实 SQLite 事务边界上让下一次状态变更失败，重开运行时验证持久结果。不是物理断电实验。制作崩溃和未知凭据场景先写入 09 执行存储再冷启动；对比的是实际请求、任务、会话、提案和回执。没有把开槽、结束一轮或返回一段文字当成实际选图。

## 任务卡逐项

| 编号 / 验收项 | 核对内容 | 实现文件:行 | 断言文件:行 |
|---|---|---|---|
| 共同身份、09 事务和候选组 | gate_part 对应独立提案；采用走已有正式候选 onRecord，选择、内容、进度、写入意图同事务。 | `packages/creator/src/domain/gates/index.ts:144`；`packages/creator/src/domain/decisions/write.ts:299,307,319`；`packages/creator/src/domain/assets/store.ts:606` | `tests/unit/v8/k1-decisions.test.ts:219,225,246,250,645` |
| 四表与提案扩展 | 新增四个核心表，共 23 表；已装配数据库、原表与禁用旧表均逐项核对。 | `packages/creator/src/domain/project/schema/decisions.ts:8,16,24,47`；`packages/creator/src/domain/project/schema/proposals.ts:21` | `tests/unit/agent-crew-domain.test.ts:182`；`tests/unit/v8/project-recovery.test.ts:867,925` |
| 事项、决定与事件 | 按来源唯一索引；pending_action 纳入同一待办数；注册列表、详情、回执和两类增量。 | `packages/creator/src/app/handlers/items.ts:13,18,23`；`packages/creator/src/app/handlers/decisions.ts:43,263`；`packages/creator/src/domain/project/schema/decisions.ts:75` | `tests/unit/v8/k1-decisions.test.ts:157,282,288,522,546`；`tests/unit/v8/assembly.test.ts:346` |
| 唯一提交入口与合法动作 | 仅 session.proposal.resolve；审批核对动作、对象、提案及修订，画面方案、重做、图号分型。旧画布命令不存在。 | `packages/creator/src/app/handlers/decisions.ts:258`；`packages/creator/src/domain/decisions/validate.ts:35,48,124`；`packages/creator/src/domain/decisions/oral.ts:25` | `tests/unit/v8/k1-decisions.test.ts:100,118,132,428,437,450,457` |
| 三组决定、五个开关 | 目录→有图再筛图；画风→角色造型；首篇参与改编的已发布章节→试玩。变更开关重算，旧修订与同内容不能放行。 | `packages/creator/src/crew/workflow/plan/policy.ts:6`；`packages/creator/src/crew/workflow/plan/review.ts:137,271,298,358,406,429` | `tests/unit/v8/k1-decisions.test.ts:44,253,269,673,692,704`；`tests/unit/v8/k1-outline.test.ts:759,769` |
| 造型子项、口头等价与幂等 | 只解析当前本人正文与固定 DecisionRef；提案唯一认领，重复只返原选择和执行。 | `packages/creator/src/app/handlers/sessions.ts:539`；`packages/creator/src/app/handlers/decisions.ts:67,201`；`packages/creator/src/domain/decisions/oral.ts:25`；`packages/creator/src/domain/decisions/index.ts:81,104` | `tests/unit/v8/k1-decisions.test.ts:143,185,214,219,227,246,248` |
| 认领、写入两处故障 | 真实 SQLite 触发器中断下一步；关闭、重开运行时后按原状态恢复，校验草稿、文件、版本及执行去重。 | `packages/creator/src/app/handlers/decisions.ts:139,143,152,183`；`packages/creator/src/domain/decisions/index.ts:141` | `tests/unit/v8/k1-decisions.test.ts:598,605,615,632,642,649,653` |
| 目录改写、映射与旧章 | 拆合或调序在同一写入回调 remap，拆、合、删旧身份写入 recordAnchorRedirect。 | `packages/creator/src/domain/outline/write.ts:30,48,362,369`；`packages/creator/src/crew/tools/source/edit-volumes.ts:512,520,714,723` | `tests/unit/v8/k1-outline.test.ts:412,418,451,459,510,568,572` |
| 稀疏、完整范围与基版 | 支持卷、作品、章节改名和移动，整卷与批量按完整目录展开；共享卷缺版或陈旧均拒绝整批，保留草稿。 | `packages/creator/src/domain/outline/read.ts:20,201,256`；`packages/creator/src/domain/outline/write.ts:120,209`；`packages/creator/src/domain/outline/changes.ts:12` | `tests/unit/v8/k1-outline.test.ts:207,229,234,239,276,284,289,611,617,628,643` |
| 只作参考、首章与玩家目录 | 原书仍可读；分母、适用首章、玩家和制作路径仅看参与范围。重新纳入按原位，未重复派单。 | `packages/creator/src/domain/outline/read.ts:137,150`；`packages/creator/src/domain/outline/write.ts:255`；`packages/creator/src/app/handlers/crew.ts:94`；`packages/creator/src/crew/workflow/queue/selection.ts:6`；`packages/creator/src/crew/workflow/plan/review.ts:137` | `tests/unit/v8/k1-outline.test.ts:289,290,293,299,314,350,351,872,879,881,888,894` |
| 原段拆章、相邻合章、卷和原始划分 | 拆分基于精确原文锚点，跨段误配、非相邻合并拒绝；原始划分可复核，已完成门禁不重置。 | `packages/creator/src/domain/outline/changes.ts:65,117,135,155,191`；`packages/creator/src/domain/outline/read.ts:166`；`packages/creator/src/domain/decisions/write.ts:31` | `tests/unit/v8/k1-outline.test.ts:287,355,358,408,451,465,506,518,519,561` |
| 流程轨回看 | 阶段顺序、适用性、实际交付、可改项和当前版本；不在本卡实现 K4 回看应用。 | `packages/creator/src/app/handlers/outline.ts:20`；`packages/creator/src/crew/workflow/plan/review.ts:358` | `tests/unit/v8/k1-outline.test.ts:317,326,327,331,332,876`；`tests/unit/v8/k1-decisions.test.ts:695,704` |
| 持久队列、优先与事件 | 作品和章节状态入库；插队、拖动、设取消章优先、按章继续；查询和事件复用快照。 | `packages/creator/src/domain/project/schema/work.ts:18,33`；`packages/creator/src/app/handlers/queue.ts:98,121,136,151,159`；`packages/creator/src/app/runtime.ts:303`；`packages/creator/src/crew/workflow/queue.ts:270` | `tests/unit/v8/k5-queue.test.ts:121,151,157,158,172,176,186,387,394` |
| 任务级资格 | 先查依赖与阻断范围。主线等待不影响独立修复；没有可执行任务才让槽。门禁真正解除后回队首、不中止当前工作。 | `packages/creator/src/domain/execution/production.ts:131`；`packages/creator/src/crew/workflow/queue.ts:141,319,337` | `tests/unit/v8/k5-queue.test.ts:152,156,200,202,205,210,673,680,687` |
| 停止和迟到 | 持久手停意图，未开工改 held，已开工才记中断；传播取消，迟到图像和模型解析均不能推进。 工程释放等已发出的缓存写入完成。 | `packages/creator/src/domain/execution/production.ts:82`；`packages/creator/src/app/handlers/queue.ts:50,88`；`packages/creator/src/crew/workflow/queue.ts:209,363`；`packages/creator/src/app/services/scheduler-events.ts:218,232,105,119`；`packages/creator/src/app/runtime.ts:436,479` | `tests/unit/v8/k5-queue.test.ts:60,69,728,731,740,746,851,852`；`tests/unit/agent-crew-w2-e2e.test.ts:883,884` |
| 抢占、排队和接续故障 | 立即切换须等旧执行退出；排队后断电复用同一执行；冷启动不把异常停机当作手停。 | `packages/creator/src/crew/workflow/queue.ts:180`；`packages/creator/src/app/runtime.ts:159`；`packages/creator/src/crew/workflow/recovery/requests.ts:167`；`packages/creator/src/domain/execution/executions.ts:178,190`；`packages/creator/src/domain/execution/production.ts:241` | `tests/unit/v8/k5-queue.test.ts:256,262,271,273,371,401,634,645,646,647` |
| 未知请求和明确重试 | 核实本地交付或可注入的供应方凭据；旧工具轮不能误判后续已交付；只有绑定原请求和执行且重查仍未知才可显式重发。 | `packages/creator/src/crew/workflow/recovery/requests.ts:19,54,167,205`；`packages/creator/src/domain/execution/production.ts:131`；`packages/creator/src/app/handlers/queue.ts:171`；`packages/creator/src/domain/project/schema/execution.ts:27` | `tests/unit/v8/k5-queue.test.ts:434,446,473,489,494,501,505,507,512,549,556,780,788,798,805` |

## 追溯表逐项

| 编号 / 验收项 | 核对内容 | 实现文件:行 | 断言文件:行 |
|---|---|---|---|
| C08 | 看板阶段和真实首章，不从待制作排序猜。 | `packages/creator/src/app/handlers/outline.ts:20`；`packages/creator/src/domain/outline/read.ts:137`；`packages/creator/src/app/handlers/crew.ts:94` | `tests/unit/v8/k1-outline.test.ts:317,327,872,876`；`tests/unit/v8/k5-queue.test.ts:349,360` |
| C15 | 同一角色不同造型及不同角色的同名造型分开，监修与候选按子项绑定。 | `packages/creator/src/crew/workflow/plan/review.ts:46`；`packages/creator/src/domain/gates/index.ts:61,213` | `tests/unit/v8/k1-decisions.test.ts:143,144,148,150,151,194` |
| C21 | 事项身份含作品；候选组与失败尝试保留，旧计划与跨作请求不能代认。 | `packages/creator/src/domain/project/schema/decisions.ts:55`；`packages/creator/src/domain/items/index.ts:57,106`；`packages/creator/src/domain/decisions/validate.ts:48` | `tests/unit/v8/k1-decisions.test.ts:406,407,408,450,466,529` |
| C10 | 筛图保存 category、note、用途和取舍，重开后回读；不越界代做 K4 影响应用。 | `packages/creator/src/domain/gates/illustrations.ts:5,85,147,171,184`；`packages/creator/src/domain/decisions/write.ts:156`；`packages/creator/src/crew/workflow/steps/check.ts:84,194` | `tests/unit/v8/k1-outline.test.ts:691,702,706,709,933,937,939,947,960,972,977` |
| C19 | 插图从真实原图读取类别与出处，引用场次来自素材信息；没有引用则为空。 | `packages/creator/src/domain/gates/illustrations.ts:5,25,52,54` | `tests/unit/v8/k1-outline.test.ts:673,675,681,682,706` |
| C02 | 队列回真实 resumeRefs，未开始的停止不生成虚假恢复点；最近阅读投影不归本卡。 | `packages/creator/src/domain/execution/production.ts:264,286` | `tests/unit/v8/k5-queue.test.ts:60,69,371,394` |
| B04 | 三组决定、五个开关，关闭人工后仍采用、制作、发布。 | `packages/creator/src/crew/workflow/plan/policy.ts:6`；`packages/creator/src/crew/workflow/plan/review.ts:137`；`packages/creator/src/crew/workflow/steps/check.ts:263` | `tests/unit/v8/k1-decisions.test.ts:44,269,673,693`；`tests/unit/v8/k1-outline.test.ts:724,759,771` |
| B06 | 停止中批准只写本地并持有执行，不撤销停止。 | `packages/creator/src/domain/execution/production.ts:42`；`packages/creator/src/domain/decisions/index.ts:166,193` | `tests/unit/v8/k5-queue.test.ts:79,86,88,93,101,105` |
| B07 | 起草身份锁定，切换页面后仍提交原造型及成果修订。 | `packages/creator/src/app/handlers/decisions.ts:201`；`packages/creator/src/domain/decisions/oral.ts:35`；`packages/creator/src/domain/decisions/validate.ts:35` | `tests/unit/v8/k1-decisions.test.ts:185,214,225,226` |
| B05 | 手动筛图是目录子项。资料员原工具下达保留与淘汰，按原图身份读回类别与说明。全自动继续制作，人工反选不被原工具文件覆盖。 | `packages/creator/src/crew/workflow/plan/review.ts:271,291`；`packages/creator/src/domain/gates/illustrations.ts:85,147,171,184`；`packages/creator/src/crew/workflow/steps/check.ts:84,194` | `tests/unit/v8/k1-outline.test.ts:668,670,724,759,762,769,933,937,939,947,960,972,977` |
| B01 | 展示首位不等于可执行，仍有同作可执行任务时不让槽。 | `packages/creator/src/domain/execution/production.ts:131`；`packages/creator/src/crew/workflow/queue.ts:153,319,337` | `tests/unit/v8/k5-queue.test.ts:151,152,156,200,202,210` |
| R:601 | 未完成目录可重开；初始核对可明确拒绝，撤销草稿与未开工需求，保留源工程。 | `packages/creator/src/domain/outline/read.ts:193,201`；`packages/creator/src/domain/decisions/write.ts:189` | `tests/unit/v8/k1-outline.test.ts:233,234,798,805,811,820,821,824` |
| R:619 | K1 范围：改写、待选图和标记来自真实 pending_action，保持原场、群组、选择入口与处理状态；逐差异应用属 K4。 | `packages/creator/src/domain/project/schema/decisions.ts:75,84`；`packages/creator/src/domain/items/index.ts:57` | `tests/unit/v8/k1-decisions.test.ts:522,523,529,530,531,540,546,547` |
| R:620 | K1 范围：提案卡身份、原版意见、选择、幂等与单会话尾轮接续，未改会话附件和引用实现。 | `packages/creator/src/app/handlers/decisions.ts:201,258`；`packages/creator/src/domain/decisions/write.ts:156`；`packages/creator/src/app/handlers/sessions.ts:682` | `tests/unit/v8/k1-decisions.test.ts:219,227,318,353`；`tests/unit/v8/k5-queue.test.ts:592,599,603,604` |
| R:599 | 初始核对允许批量移除、恢复原划分。卷名、卷界、拆并与章后继可回查。 | `packages/creator/src/domain/outline/changes.ts:30,65,117,135,155`；`packages/creator/src/domain/outline/write.ts:30` | `tests/unit/v8/k1-outline.test.ts:284,465,506,518,561,562,568,572` |
| R:600 | 本卡核对全部原书插图的逐项取舍；未交齐拒绝。上传额外参考图的正式通道隔离沿用 09。 | `packages/creator/src/domain/gates/illustrations.ts:5,85,147,171,184`；`packages/creator/src/domain/decisions/validate.ts:48`；`packages/creator/src/crew/workflow/steps/check.ts:84,194` | `tests/unit/v8/k1-outline.test.ts:673,691,702,706,762,933,937,939,947,960,972,977` |
| R:608 | 本卡负责单章重试、实际任务和章优先；可设置、取消、拒绝过期修订。 | `packages/creator/src/app/handlers/workflow.ts:174`；`packages/creator/src/app/handlers/queue.ts:159`；`packages/creator/src/domain/execution/production.ts:345`；`packages/creator/src/crew/workflow/queue/selection.ts:6` | `tests/unit/v8/k5-queue.test.ts:172,176,186,198,200,202` |
| R:609 | 按作品给出等待、手停、异常、继续及核实原因。 | `packages/creator/src/domain/execution/production.ts:286`；`packages/creator/src/app/handlers/queue.ts:50,98` | `tests/unit/v8/k5-queue.test.ts:33,60,104,371,473,780` |
| S20 | 章末检查点在实际发布后暂停，不冒充首章试玩。 | `packages/creator/src/crew/workflow/steps/publish.ts:120`；`packages/creator/src/crew/workflow/plan/review.ts:137` | `tests/unit/v8/k5-queue.test.ts:343,347,348,349,352,359,360` |
| S26 | 先起草选择，再切造型发送，仍采用原子项；另一项保持待定。 | `packages/creator/src/app/handlers/sessions.ts:539`；`packages/creator/src/app/handlers/decisions.ts:201`；`packages/creator/src/domain/decisions/oral.ts:25`；`packages/creator/src/domain/decisions/validate.ts:35` | `tests/unit/v8/k1-decisions.test.ts:185,214,219,225,226` |
| S27 | 图号、否定、假设、引文、以前的批准均不能同意整批返工；显式批次选择另验。 | `packages/creator/src/domain/decisions/oral.ts:25`；`packages/creator/src/domain/decisions/validate.ts:48` | `tests/unit/v8/k1-decisions.test.ts:428,430,437,457,465` |
| S28 | 退回意见留在原提案。新稿沿用事项和造型，不复用提案，旧修订失效；跨页批准当前选择。 | `packages/creator/src/domain/gates/index.ts:213`；`packages/creator/src/domain/decisions/write.ts:210`；`packages/creator/src/domain/decisions/oral.ts:35` | `tests/unit/v8/k1-decisions.test.ts:317,318,327,329,330,333,353,355` |
| S29 | 分别在认领、写入、排队后截断下一事务，检查重开前后精确执行及队位。 | `packages/creator/src/domain/decisions/index.ts:104,141`；`packages/creator/src/app/handlers/decisions.ts:183`；`packages/creator/src/domain/decisions/write.ts:319` | `tests/unit/v8/k1-decisions.test.ts:605,606,615,632,645`；`tests/unit/v8/k5-queue.test.ts:634,645,646,647` |
| S32 | 手停中批准的回执为 held 和“继续制作后执行”，重启不自发执行。 | `packages/creator/src/domain/decisions/index.ts:166,193`；`packages/creator/src/domain/execution/production.ts:42` | `tests/unit/v8/k5-queue.test.ts:79,88,93,101,105,108` |
| S13 | 目录调序后重开保持顺序、标题、参与范围。 | `packages/creator/src/domain/outline/write.ts:120,255,362` | `tests/unit/v8/k1-outline.test.ts:276,284,286,289,293` |
| S15 | 六卷检索和跨卷复用保留原段高亮及返回路由。 | `packages/creator/src/domain/outline/write.ts:369`；`packages/creator/src/domain/outline/changes.ts:155`；`packages/creator/src/domain/outline/read.ts:84` | `tests/unit/v8/k1-outline.test.ts:465,473,487,488,506` |
| S30 | 双作等待让槽、排下一位、真实抢占后先 B 后 A，门禁放行只提序。 | `packages/creator/src/crew/workflow/queue.ts:180,319,337` | `tests/unit/v8/k5-queue.test.ts:240,251,256,264,271,272,273,673,674` |
| S31 | 未开始立即停止没有中断；已开始停止后丢弃迟到结果，无新提案。 工程释放等已发出的缓存写入完成。 | `packages/creator/src/domain/execution/production.ts:82`；`packages/creator/src/crew/workflow/queue.ts:209,363`；`packages/creator/src/app/services/scheduler-events.ts:105,119`；`packages/creator/src/app/runtime.ts:436,479` | `tests/unit/v8/k5-queue.test.ts:60,69,728,730,740,746,851,852` |
| S33 | 只接续指定会话尾轮，作品仍暂停；未知与错误尾轮拒绝。 | `packages/creator/src/app/handlers/sessions.ts:682`；`packages/creator/src/domain/execution/production.ts:97`；`packages/creator/src/crew/workflow/recovery/requests.ts:205` | `tests/unit/v8/k5-queue.test.ts:592,599,602,603,604,605,610` |
| S34 | 崩溃只要求恢复；接续真正开始才生成唯一后继。再次重启无重复派发。 | `packages/creator/src/crew/workflow/recovery/requests.ts:100`；`packages/creator/src/domain/execution/production.ts:241`；`packages/creator/src/domain/execution/executions.ts:178,190` | `tests/unit/v8/k5-queue.test.ts:371,386,387,394,400,401,404` |

## 超出任务卡 Files 字面路径的 43 个文件

原线程批准的必要接线、旧入口删除及匹配测试；以下为逐文件用途。

| 路径 | 用途 |
|---|---|
| `packages/creator/src/app/handlers/canvas.ts` | 删除旧提交入口、保留按事项和子项读取 |
| `packages/creator/src/app/handlers/crew.ts` | 队列命令归队列处理器、看板仅列参与章 |
| `packages/creator/src/app/handlers/dto.ts` | 计划、队列、提案机读投影 |
| `packages/creator/src/app/handlers/index.ts` | 登记本单四个能力，导出所需的三组运行时接缝 |
| `packages/creator/src/app/handlers/proposals.ts` | 保留状态卡、下游中止和结果同步；不保留第二个批准实现 |
| `packages/creator/src/app/handlers/sessions.ts` | 仅导入并在 session.send 校验后、进入模型前接入口头决定 |
| `packages/creator/src/app/handlers/types.ts` | 绑定作品、恢复与凭据核实依赖 |
| `packages/creator/src/app/handlers/workflow.ts` | 五开关、停顿、计划变更与按章重试 |
| `packages/creator/src/app/host/runtime.ts` | 从本地书库读取工程绑定 |
| `packages/creator/src/app/runtime.ts` | 组装、冷启动恢复、调度器事件与关停 |
| `packages/creator/src/app/services/scheduler-events.ts` | 工程释放和晚到绘图的快照、缓存事件边界 |
| `packages/creator/src/contract/assets.ts` | 移除旧画布确认及补充子项、筛图读取 |
| `packages/creator/src/contract/crew.ts` | 队列命令、按章恢复和公开能力 |
| `packages/creator/src/contract/events.ts` | 只登记本单新增事件 |
| `packages/creator/src/contract/index.ts` | 只登记本单契约分片 |
| `packages/creator/src/contract/sessions.ts` | 仅现有 session.proposal.resolve 的输入和回执 |
| `packages/creator/src/crew/tools/workflow/dispatch.ts` | finalize_canvas 只记画布阶段操作，不宣布全作完成 |
| `packages/creator/src/crew/workflow/index.ts` | 导出计划核对、队列恢复与凭据操作 |
| `packages/creator/src/crew/workflow/plan.ts` | 计划分层、来源版本及只读完成投影 |
| `packages/creator/src/crew/workflow/queue.ts` | 单槽、持久展示顺序、抢占、停止、接续 |
| `packages/creator/src/crew/workflow/scheduler.ts` | 制作、返工、单章修复及按任务调度 |
| `packages/creator/src/crew/workflow/steps/check.ts` | 以持久成果而非回复文字发起确认；自动采用 |
| `packages/creator/src/crew/workflow/steps/helpers.ts` | 步骤共用新的门禁求值 |
| `packages/creator/src/crew/workflow/steps/index.ts` | 移除旧门禁路径的导出 |
| `packages/creator/src/crew/workflow/steps/publish.ts` | 章后暂停与首章判定 |
| `packages/creator/src/domain/assets/index.ts` | 只增加候选组文件清理、目标弃用两个已有方法的具名导出 |
| `packages/creator/src/domain/assets/store.ts` | 只补已有采用回调的公开输入签名 onRecord?: () => void |
| `packages/creator/src/domain/project/schema/decisions.ts` | 四表、索引、提案及 pending_action 联动 |
| `packages/creator/src/domain/project/schema/execution.ts` | 任务归属、依赖、未知重试凭据 |
| `packages/creator/src/domain/project/schema/index.ts` | 登记数据表分片 |
| `packages/creator/src/domain/project/schema/proposals.ts` | 提案的决定身份、动作与候选字段 |
| `packages/creator/src/domain/project/schema/work.ts` | 队列、目录、改编、优先及恢复状态 |
| `tests/fixtures/agent-crew-onboarding-w3/fixture.ts` | 旧夹具补完整队列与分层计划 |
| `tests/fixtures/agent-crew-ui/fixture.ts` | 旧夹具补完整队列与分层计划 |
| `tests/fixtures/crew-decisions.ts` | 真实 Creator、临时工程、命令注册表、离线录制和严格重放 |
| `tests/unit/agent-crew-contract.test.ts` | 唯一入口、旧命令移除、幂等与合法选择 |
| `tests/unit/agent-crew-domain.test.ts` | 核心表总数精确从 19 改 23，核对新四表顺序 |
| `tests/unit/agent-crew-editor-sync.test.ts` | 恢复后建立运行状态，真实提案与决定身份 |
| `tests/unit/agent-crew-no-leak-copy.test.ts` | 用当前合法提案驱动原文案检查 |
| `tests/unit/agent-crew-w2-e2e.test.ts` | 真门禁求值与真实画风候选，保留停止与晚到断言 |
| `tests/unit/leak-scan.ts` | 只补四个严格 UUID 机读键 |
| `tests/unit/v8/assembly.test.ts` | 事件全集精确加入三个本单事件 |
| `tests/unit/v8/project-recovery.test.ts` | 四表装配、数据结构与恢复核对 |

## 基线外衔接与限制

1. **凭据合作边界。** 已落盘的交付结果直接复用。可注入的 `verifyModelRequest` 只用于凭据核实；测试使用独立本地适配器，覆盖查到、查不到、核实时出错和明确重试前刚查到。基线默认宿主没有接入外部供应方查单接口；无可用凭据或适配器时，结果仍为“不明”，不会由重启、继续或插队重发。测试未访问任何真实模型供应方。保留 15 对未知会话尾轮的重试限制。
2. **K6 交接。** 既有 `packages/creator/src/crew/workflow/asset-pool/adoption.ts:82` 和 `packages/creator/src/crew/tools/art/inspect.ts:384` 产生的旧改画面提案没有完整的 `failedAttemptId + planRevision`。本卡只接受同时具备原失败身份、计划修订和有效新方案的明确选择；缺字段会拒绝，不按标题、素材名或当前别的尝试补猜。测试用具备完整字段的真实提案记录验证消费端；新方案生成及失败认领联动是 K6 的工作，未声称既有产生端已经补齐。视觉／整批排队沿用首章视觉与现有素材池；非首章独立素材的逐图派发和逐图结果另需 K4/K6 的目标清单，未把选择合法或队列落盘当成逐图交付。
3. **目录和筛图。** 整卷 / 批量在服务端按完整索引展开。已有制作记录需要影响预览时不直接丢成果。初次或恢复核对时，按作品、卷和原图 ID 读回资料员 `source_screen_illustrations` 的真实取舍、类别和说明，不覆盖创作者已提交的改选。没有资料员标注的原图默认保留为未分类参考；这不是模型实际下达的筛图结论，不生成虚构人物组或使用场次。明确放弃初次核对不物理删除工程；书库移除另属 22。
4. **源码边界。** 仅 Creator 与匹配测试。会话契约只扩展原决定命令，发送只加校验后、模型前的显式决定分派；没有改会话引用、成员回复出处、导入布局、来源 / 草稿契约或实现。没有修改 UI、apps、player、.workflow、检查脚本或计数基线。使用已有 handlers 和 assets 总出口；跨域直引实测仍为 32，不以配置上限 37 替代实测。检查脚本未调整。
5. **文案扫描。** `tests/unit/leak-scan.ts:204,213` 只把 gateId、partId、blockingItemIds、activeTaskIds 作为 K1/K5 机读定位键；沿用 15 对整个值恰为规范 UUID 的原判断，数组按元素检查。相同 UUID 出现在标题、摘要、混合字符串时仍要报出，见 `tests/unit/v8/k1-decisions.test.ts:555,563`。没有放宽 UUID 规则或跳过整段对象。
6. **全量首次差异及修正。** 旧枚举仍期望 19 个核心表和原事件集合，首轮为 1676 / 1678。改为严格核对 23 表及新增 4 表的尾部次序，保留事件全集精确匹配并加入 3 个事件。针对 domain / assembly / W2 的复核为 51 / 51。
7. **合演发现的关停竞态。** 原先异步复制可以在工作完成、关库和临时目录清理之后才落下 82 字节 WebP。仅给修正前代码加入“收到完成快照立即关闭”的真实回归，重新出现 `ENOTEMPTY: directory not empty, rmdir`，残留同一摘要的缓存文件。现按作品追踪投影，退场和关停时等待缓存写入，失败汇总抛出；未加等待时长、删除重试或忽略错误。该轮修正后 K5 和目录 22 / 22；回归直接比较正式图和已保存 WebP 字节，并检查关闭后不再发出新事件。
8. **B05 真实工具衔接。** 用带两张原图的 EPUB 走真实导入、`crew.start` 和工具执行：第一张 `assign`，第二张 `reject`。补接之前两例都失败，门禁错误地保留两张未分类图。修正后两例都读回“一留一弃”、类别与说明；另核对人工反选两张、推进至画风选择、重启读回。三组加 W2 共 45 / 45，未跳过用例。

## 本版定向复核

- 在锁定基线的独立索引执行 git apply --cached --check 和应用后 git diff --cached --check 均为 0。再导出补丁所得摘要与文件相同；Creator 源码和测试对工作树差异为 0。
- 三个定向命令均设 NL_REPLAY=strict：k1-decisions 8 / 8、k1-outline 10 / 10、k5-queue 14 / 14，合计 32 / 32，分别退出 0。查旧画布提交命令的 rg 为空，退出 1 表示无匹配。
- 另用 58 的 d654f7b45574293bb32f3ca64f076ed9fdea28bc 作隔离合演。直接套用因相邻的 sessions.ts 上下文变化退出 1；三方应用退出 0、未解决冲突 0。13 三组、K2 会话、K3 原文、核心表、事件装配共 7 文件 84 / 84。这不是将补丁变基，也不是合入主干。
- 完整命令及末尾输出、全量检查、打包与宿主验证另见随附执行记录。
