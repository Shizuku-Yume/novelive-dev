# 15｜K2 会话、上下文与插话：实现和断言对账

- 仓库：`Shizuku-Yume/novelive-dev`；独立基线：`7a73cdf1e314911e59a01b284286de1eb102f9cd`。
- 行号对应本补丁应用后的工作树。下文 `C/` 指 `packages/creator/src/`，`T` 指 `tests/unit/v8/k2-sessions.test.ts`。本说明与命令日志在补丁外。
- 实际入口：`T:86–114` 在两个独立目录建真实工程与 SQLite 库；`T:115–201` 装配 `createCrewAppRuntime` 和命令注册表，调用 `registry.run`；`T:203–216` 对同一业务断言依次做离线录制和严格回放。仅传输边界使用本地 SSE/HTTP 夹具。严格回放若落入外部请求分支立即报错。停止用例先录完整响应，再在严格回放时暂扣该响应。没有真实供应商调用、解密或推仓。
- 单项运行：`NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k2-sessions.test.ts`，退出码 0，1 文件、9 项，0 失败。其余命令、末尾输出和退出码见同批原始日志。所有者负责签收。

## 任务卡逐项对账

| 行为 | 实现位置（均相对 C/） | 断言位置及观察 |
|---|---|---|
| 同作品、同职务、同锚点复用；切焦点不另开；制片唯一主线 | `domain/sessions/anchors.ts:80–155`；`app/handlers/sessions.ts:431–515`；`crew/roles/registry.ts:79` | `T:219–271` 角色、地点、章、专项归一；另一作品不同主线；同章换场不换编剧，不同职务分开；不存在的章不建。 |
| 规则专项仅给支持范围的专业成员，保存并复核 scopeRefs | `contract/sessions.ts:219`；`app/handlers/sessions.ts:278–280,310–327,485–505`；`domain/project/schema/sessions.ts:21`；`domain/project/stores/sessions.ts:71,176` | `T:272–298` 缺范围、编剧选画风、同专项换修订均报错；相同范围复用。 |
| 素材池、正式写入和章节链使用同一结构化资产锚点，不取素材键前缀 | `domain/sessions/anchors.ts:32–78`；`crew/workflow/asset-pool/sessions.ts:51`；`domain/assets/store.ts:120–176,414–470,487–495`；`app/handlers/workflow.ts:210–233`；`app/handlers/dto.ts:524` | `T:331–473` 刻意使用与所属角色不一致的素材键；命令替换实际图片后检查原会话的图像差异卡、画师／监修关联、章节链及持久化角色；`T:399–436` 读文件和数据库，验证缺失归属时补入角色、已有多人登记不覆盖；另核对地点变体、章节 CG、画风；无归属、无对象拒绝。 |
| 拆合／删除记录 anchor_redirect；旧会话不迁移，不按同名新建 | `domain/project/schema/sessions.ts:51`；`domain/sessions/anchors.ts:159–198`；`app/handlers/sessions.ts:473–484`；`app/services/session-activity.ts:62–88` | `T:299–329` 事务外拒绝；回滚后无后继；提交后仍为原 sessionId，保留原名及两个后继；不得从旧章新建另一职务。实际拆合入口归 12，接线见末节。 |
| 三选一、回复对象及决定引用；附件或引用不能直接决定批准 | `contract/drafts.ts:19–56`；`contract/sessions.ts:104–129,231–245`；`domain/sessions/turn.ts:21–55`；`app/handlers/sessions.ts:329–354,517–537,601–615`；`agent-runtime/session/index.ts:24–42` | `T:475–612,700–791` 核对回复条目、事项、提案、子项、目标和修订；空白及失效回复拒绝；仅图和带“同意，批准执行”的纯引用都无合成正文，真实提案保持 pending。 |
| 空闲发送与运行中 auto、steer、follow_up；生效时间与停止 | `app/handlers/sessions.ts:537–661,708–733`；`app/handlers/dto.ts:219–243`；`contract/sessions.ts:54–68,104–110` | `T:851–940,1005–1039` 暂扣首个请求，核实运行中无完成结果；auto 与显式 steer 记录不同 requestedMode，均按 pi 的 steering 队列到下一轮，follow_up 在内层循环结束后取；核对真实后续请求体及逐条事件、无重复显示。停止后迟到响应不记完成。 |
| 仅重试当前失败／中断尾轮；冻结输入与回执 | `domain/sessions/turn.ts:57–121`；`app/handlers/sessions.ts:665–706`；`agent-runtime/runtime.ts:464–473,494–495,564–565`；`domain/execution/requests.ts:79–84,134` | `T:1041–1117` 三条会话，拒绝旧尾、错执行、未知回执和已完成轮；只接续指定原任务，换新执行且章节修订仍为 7，其余中断项原样保留。`tests/unit/v8/seams.test.ts:147–185,219–246,298–360` 核对真实请求键及交付结果，503 保持 unknown 不重发；401 明确拒绝后才允许显式接续。 |
| session.delta、session.list、crew.summary、章节链保留发起者、实际职务、焦点、任务和执行身份 | `domain/project/stores/sessions.ts:348–413,526–537`；`app/services/session-activity.ts:31–95`；`app/services/event-projector.ts:135–145,205–220`；`app/handlers/crew.ts:72`；`app/handlers/dto.ts:390–425`；`app/handlers/workflow.ts:210–247` | `T:792–849,872–914,942–1003` 同一身份比对事件、列表、概览和章节链；真实导演工具汇报同步主线，卡片与同步条目发起人仍为创作者、执行者仍为导演；同形 UUID 在显示文案或夹杂文本中能检出。 |
| 四种共用草稿存储与 get、put、discard；会话内容、固定对象、跨作归属、成功清稿 | `domain/project/schema/sessions.ts:59`；`contract/drafts.ts:58–99`；`contract/crew.ts:204`；`domain/drafts/index.ts:23–102,110–172`；`app/handlers/sessions.ts:412–429,517–537,601,783–811` | `T:475–635,637–698` 分库比对上传落点、回复与决定；明确改绑换 draftId，旧引用拒绝；按类型、子项、修订隔离；无效附件发送失败保留稿，移除后成功只清该稿。 |
| 原文与模型上下文分开；常规进度卡只展示；唤醒制片注入紧凑快照 | `app/handlers/sessions.ts:329–354,618–634`；`agent-runtime/session-store.ts:414–425`；`agent-runtime/session/index.ts:7–58`；`app/handlers/dto.ts:204–245,280–317`；复用 `agent-runtime/hooks.ts:221–271,517–528` | `T:582–609,752–791,916–937` 时间线不拼模型前缀，严格回放请求含原定位、引用、图片和 current-state；进度唯一标记在时间线存在，在首次及再次请求体均缺席。 |

## 恢复映射

| 编号 | 本单实现（相对 C/） | 对应断言 |
|---|---|---|
| C01 | `app/handlers/sessions.ts:431,517,665`、`app/services/session-activity.ts:57–95`、`agent-runtime/runtime.ts:1009–1051` | `T:219–271,331–473,867–871,927–937,942–1003,1005–1039` 核对 sessionId、锚点、焦点，运行中不冒充交付；真实回复后才有完成成果，停止后无完成结果。 |
| B02 | `domain/sessions/anchors.ts:89–113`、`app/handlers/sessions.ts:310–327,431–515` | `T:219–298` 制片唯一，专业专项需要合法范围。 |
| B07 | `domain/drafts/index.ts:59–102`、`domain/sessions/turn.ts:21–47` | `T:475–554,582–612` 同时核对事项、提案、子项、对象和成果修订。 |
| R:620 | `app/handlers/sessions.ts:360,517,665,708,783`、`app/handlers/dto.ts:204–317`、`domain/assets/store.ts:511–558` | `T:331–390,475–612,637–698,700–791,851–940,942–1003,1005–1117` 会话切换、图像和文字差异、回复意见、图片上传／预览 URL／移除、进度／工具／提案卡、停止与重试。剪贴板、面板交互和 K1 的最终选择回执不在本单。 |
| S26 | `domain/drafts/index.ts:65–87`、`app/handlers/sessions.ts:522–536` | `T:475–612` 换装后仍发送雨衣意见，核对请求体不包含新裙装。 |
| S33 | `domain/sessions/turn.ts:69–121`、`app/handlers/sessions.ts:665–706` | `T:1041–1117` 只接续指定尾轮，另两条中断不变。 |
| S35 | `domain/drafts/index.ts:110–172`、`app/handlers/sessions.ts:783–811` | `T:551–582,597–635` 页面为 B、草稿为 A，图片仅写入 A；原稿已清或已换对象时旧上传句柄拒绝。 |

## 改动范围及理由

基线之上共 53 个路径。原卡目录、合约聚合及本单测试共 10 个：`C/domain/sessions/anchors.ts`、`C/domain/sessions/index.ts`、`C/domain/sessions/turn.ts`、`C/domain/drafts/index.ts`、`C/agent-runtime/session/index.ts`、`C/contract/drafts.ts`、`C/contract/sessions.ts`、`C/contract/index.ts`、`C/app/handlers/sessions.ts`、`tests/unit/v8/k2-sessions.test.ts`。其余按原线程补充授权，限以下实际接入点和配套测试。

**Creator 实际接入点（均相对 C/）**

- `domain/project/schema/sessions.ts`、`domain/project/stores/sessions.ts`、`domain/project/types.ts`：会话和条目结构、草稿与后继表、来源和执行身份，接上真实工程读写。
- `agent-runtime/index.ts`、`agent-runtime/runtime.ts`、`agent-runtime/session-store.ts`：会话运行启动信号、恢复身份、失败尾消息与模型水合；同步卡片保留来源会话。
- `domain/execution/requests.ts`、`domain/project/schema/execution.ts`：以独立 rejected 状态记录明确的认证／授权拒绝，不把超时或网关故障判作未受理；较早的 requestKey、执行冻结输入与结果引用继续使用原链。
- `contract/crew.ts`、`contract/routes.ts`、`contract/assets.ts`：草稿命令集合及成员活动、语义定位／修订／决定、上传显式资产归属。
- `app/handlers/crew.ts`、`app/handlers/dto.ts`、`app/services/event-projector.ts`、`app/services/index.ts`、`app/services/session-activity.ts`：列表、概览、事件与会话活动共用身份和显示净化。剧本正文不能由新加的 lastResult 漏出。
- `crew/roles/registry.ts`：制片只接受真实作品主线锚点。
- `crew/tools/crew-sync.ts`、`crew/tools/review.ts`、`crew/tools/art/inspect.ts`：跨会话汇报、退修、监修提案传实际来源会话，避免借用接收人正在执行的任务。
- `crew/tools/art/direct.ts`、`crew/tools/art/types.ts`、`crew/tools/art/paint.ts`、`crew/workflow/steps/helpers.ts`：从规划和绘制源头传递角色／地点，多个出镜角色不得任取首位作归属。
- `crew/workflow/asset-pool/sessions.ts`、`crew/workflow/asset-pool/shared.ts`、`domain/assets/store.ts`、`app/handlers/bible-assets.ts`、`app/handlers/workflow.ts`：接入单一锚点解析器，删去素材池首段猜测，正式写入、上传和章节链按显式归属匹配。未改并发、排队、绘制重试策略或 12 的检索实现。

**配套测试（相对仓库根）**

- `tests/fixtures/cassettes/m2-revisions/fixture.ts:77–102`：M2 夹具初次全量运行时缺少角色身份，直接替换图像失败。补齐登记文件、数据库两处对 Ada 的显式归属；`tests/unit/editor-long-actions.test.ts:286–356` 原样核对单张立即应用、3 张待选和移除候选，不改数量断言。
- `tests/unit/agent-crew-contract.test.ts`、`tests/unit/agent-crew-editor-sync.test.ts`、`tests/unit/agent-crew-roles.test.ts`、`tests/unit/agent-crew-stop-tools.test.ts`、`tests/unit/agent-crew-w2-e2e.test.ts`、`tests/unit/v8/assets-formal.test.ts`、`tests/unit/v8/no-history.test.ts`、`tests/e2e/support/agent-crew-w4-mock-server.ts`：给真实资产链和离线响应补结构化归属；职务边界改为制片不单开专项。
- `tests/unit/agent-crew-domain.test.ts`、`tests/unit/v8/project-recovery.test.ts`：核心表清单纳入两张新增表。
- `tests/unit/agent-crew-runtime.test.ts`、`tests/unit/v8/seams.test.ts`：指定真实中断尾条目；同一套请求键／结果检查分辨 503 未知与 401 未受理。
- `tests/unit/leak-scan.ts:204–219`：仅新增的关联键且值恰为完整小写 UUID 时视为机器句柄；显示字段和混杂值仍扫描，见 `T:835–849` 正反例。

## 合并接线、缺项与未验证范围

1. **归所有者接入 12 的写事务。** 在对象拆合／删除的同一数据库事务调用 `C/domain/sessions/index.ts` 导出的 `recordAnchorRedirect(project, {workId, kind, oldId, oldLabel, successorIds})`。拆分写多个后继，合并逐个旧对象写同一后继，删除可写空数组。本单验证事务外拒绝、真实事务回滚、提交和旧会话查询；**缺**：12 的实际拆合命令至 15 的跨单贯通，未改 12 专属文件。
2. **归所有者统一引用类型。** `C/contract/drafts.ts:19–41` 的来源分支是 `{label, excerpt, citation:{anchors:[{sourceWorkId,importId,originalChapterId,originalParagraphId}],startOffset,endOffset}}`，首尾为 UTF-16 偏移，结束位置不含。合并 12 后用 `./source` 的 `sourceCitationSchema` 替代本地同形 range；保留外层标签、节选和另一种对象引用分支。**缺**：合并后用同一类型贯通选区、源段检索与会话。
3. **仅 K2 负责的应用命令与数据边界。** 未改 UI、player、工作流文档或依赖。**缺**：跨屏点击、剪贴板和面板视觉断言；最终决定选择与回执、单张图打断／下一张生效、真实模型效果不由本单单测证明。通用草稿本单先接会话，其他三类仅覆盖存取隔离，不声称接好对应编辑器。
4. **时序覆盖边界。** 验证了两个真实工程的附件落点、改绑或丢弃后的旧句柄、失败发言保稿、发送清稿。落盘后重核 draftId，失效删除该次新写附件；清稿同时匹配 draftId 和 updatedAt。**缺**：未在文件系统写入的中间指令点注入竞争，也未以物理断电模拟稿件写入竞态。
5. **计划外发现。** 旧回放的部分美术规划响应只有可读素材键，没有结构化所属角色／地点；已在所列录制源补齐，不为旧猜测加回退。后续正式规划方也需提供真实归属。其他独立任务未改写。

