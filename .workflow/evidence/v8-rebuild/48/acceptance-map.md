# Novelive v8-rebuild 48｜W2 检查记录与逐项对账

基线 `b8801f61ccefeda9c215aa9bf5c66c705518789e`。补丁 `48.patch`：14 文件，+3069 / −18，393,897 字节；SHA-256 `633d671f168d1eed84cadc13a53e988d4952ee819b67f97676cb36daa9e82f7c`。详见 `48-checks.log`（SHA-256 `cd45ea1f8fcda141270e3c8f6360e88c218acd8069c4d7346e9bc5f5a12a71ec`），含检查原输出、双次录制的摘要、修复前失败和重建核对。

**离线观测**：定向 W2 共 25/25；全量严格 Vitest 135 文件、1814/1814；check、build、边界检查均 exit 0。**缺：本机供应商实跑、Electron 桌面操作。** 前者按交办未在云端执行；后者在创建原生单例套接字时受环境限制，16 次启动均失败，另 15 项未运行。没有改已有测试、没有推仓。

## 变更说明

1. **补派缺失会话和补发占位结果。** 会话已提交但未派发时，启动恢复沿用原消息和执行，排除有模型请求的执行及已手停作品。正式占位落库时同事务记录待发布；重新打开或重复处理补齐原认领的发布回执。故障注入使用 SQLite 触发器 `RAISE(ABORT)`，随后重建真实运行时，不等同于物理断电。
2. **区分普通决定与已签名的目录影响。** 原实测在预览本身报“本章已有制作记录，请先预览改编范围变化的影响。”普通门禁仍拒绝；仅本作目录审阅走影响计算，应用时重验签名。列出已有步骤、场景、素材及在途任务，只有实际使用旧前章的已交付编剧结果列衔接影响。排除章重启不再错误派工。
3. **严格回放不混用场景。** 新录制包含 32 个唯一 POST 键：27 个文本、4 个出图、1 个编辑，均为本地离线响应。两次独立录制的文本请求在 UUID、行号和缓存键归一后相同 23/27；再绑定剧本场景 ID 后相同 27/27。仅在启用 ID 归一和重绑定时，按场景标题顺序处理明确的标题、sceneId 参数和调度回执。没有全局替换八位十六进制串。
4. **真实检查点只收集、不执行。** 复用已有实跑安全模块与临时目录，模型配置为主力 / 视觉 devin-swe-2-1，编剧 devin-swe-2，快速 deepseek-v4.1-flash，图像 gpt-image-2.6-sunburst。入口实际调用 Creator 注册表，观察 POST 副本后原样发送；用 25 的 usage 逐键核对模型、类型和次数。预定输出为 `NL_REAL_EVIDENCE/{requests,sessions,publication}.json`：逐请求记录和必要的请求字段、分页会话、首章发布回执。未读取真实密钥，未连接真实模型，未生成上述实跑证据。

## 检查命令与末尾输出

云端 Node 24.22.3、pnpm 12.21.0、Vitest 5.1.1。严格回放使用 `VITEST_MAX_WORKERS=3`、`LP_NUM_THREADS=4` 和本地软件 Vulkan 驱动。实际各命令独立保存退出码，完整输出见日志。

```text
NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/w2-loop.test.ts
Test Files  1 passed (1)
     Tests  25 passed (25)
  Duration  29.48s (tests 92%, import 5%, transform 3%)
exit=0

NL_REPLAY=strict pnpm check
Checked 1174 files in 469ms. No fixes applied.
Found 198 warnings.
Found 119 infos.
$ vitest run
Test Files  135 passed (135)
     Tests  1814 passed (1814)
  Duration  125.94s (tests 72%, import 25%, transform 2%)
exit=0

NL_REPLAY=strict pnpm build
✓ built in 3.87s
exit=0

pnpm check:boundaries
creator-subdomain-index                   37      36  DOWN (-1)
ui-cycle-all-edges                         0       0  OK
max-file-lines                             0       0  OK
exit=0

env -u NL_REAL NL_REPLAY=strict pnpm exec vitest list --filesOnly
exit=0
tests/unit/v8/w2-loop.test.ts
strict 只收集 W2 离线文件
env -u NL_REPLAY NL_REAL=1 pnpm exec vitest list tests/unit/v8/w2-real.test.ts
tests/unit/v8/w2-real.test.ts > W2 本机真实模型：原创三章 TXT 经命令注册表制作、发布首章并导出请求和会话
exit=0

xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts
Error: electron.launch: Process failed to launch!
[3336:1215/104121.287511:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
16 failed
15 did not run
exit=1
```

**Check 2，仅供所有者在本机运行。** 缺：未执行，无末尾输出或退出码。下列是任务卡原命令，非云端执行记录。

```sh
( set -a && . .env.local && set +a && env -u NL_REPLAY NL_REAL=1 NL_REAL_EVIDENCE=.workflow/evidence/v8-rebuild/48/real pnpm exec vitest run --testTimeout=0 tests/unit/v8/w2-real.test.ts )
```

## 对账说明

位置均为应用补丁后的仓库相对路径与行号。表内“缺”区分尚未实跑与尚未覆盖，不把写好测试当作真实供应商结果。主链使用 `createCreatorRuntime().registry.run()`；离线录制时仅在模型传输边界复用本地 W4 和两类场景化 SSE，严格主链禁止回落到外部网络。其他恢复、编辑、用量等用例使用实际 Creator 命令、项目文件和 SQLite，辅以既有离线夹具。Share 位于桌面主进程而非 Creator 注册表：发布由命令核对，导出、安装、迁移调用同一套生产函数，不模拟 IPC。


## 任务卡五项

| 编号 | 证据与范围 | 实现位置 | 断言位置 |
|---|---|---|---|
| 卡 1 · 建档到首章发布 | 原始 EPUB 真实解析为两章两图；第二章不参与，口头决定与按钮回执复用；插图一留一弃、画风 / 造型分别批准。核对归档、编剧、审稿、导演、画师、监修用量，并从播放器读回同一首章发布。 | `packages/creator/src/app/host/runtime.ts:55`；`packages/creator/src/app/host/import.ts:132`；`packages/creator/src/app/handlers/queue.ts:17`；`packages/creator/src/app/handlers/outline.ts:162`；`packages/creator/src/app/handlers/canvas.ts:179`；`packages/creator/src/domain/decisions/write.ts:190`；`packages/creator/src/domain/publication/index.ts:107`；`tests/fixtures/v8-w2/recording.ts:18`；`tests/fixtures/v8-w2/recording.ts:116`；`tests/fixtures/v8-w2/recording.ts:136`；`tests/fixtures/v8-w2/cassette.jsonl:1-32` | `tests/unit/v8/w2-loop.test.ts:132-266`；`tests/fixtures/v8-w2/recording.ts:142-162`；`tests/fixtures/v8-w2/recording.ts:165-183` |
| 卡 2 · 竞合与恢复 | 三处事务截断、两项持久化断点、失败图双提交、让槽与抢占、停止和单会话接续。各项见 S29–34、S38–40、G2。 | `packages/creator/src/app/handlers/decisions.ts:103`；`packages/creator/src/app/handlers/decisions.ts:200`；`packages/creator/src/app/handlers/queue.ts:50`；`packages/creator/src/app/handlers/sessions.ts:839`；`packages/creator/src/domain/assets/attempts/index.ts:602`；`packages/creator/src/app/runtime.ts:164` | `tests/unit/v8/w2-loop.test.ts:424-543`；`tests/unit/v8/w2-loop.test.ts:545-701`；`tests/unit/v8/w2-loop.test.ts:704-832`；`tests/unit/v8/w2-loop.test.ts:1599-1654` |
| 卡 3 · 剧本、请求、包与画风 | 按冻结输入结束旧链或按新稿重启；按请求键计数；真实包两次导出和选择性安装；无工程画风分析与试画。 | `packages/creator/src/domain/impact/index.ts:291`；`packages/creator/src/usage/query.ts:24`；`packages/creator/src/share/manifest.ts:417`；`packages/creator/src/share/installed.ts:264`；`packages/creator/src/style-library/commands.ts:258` | `tests/unit/v8/w2-loop.test.ts:1375-1597`；`tests/unit/v8/w2-loop.test.ts:1703-1802`；`tests/unit/v8/w2-loop.test.ts:840-970`；`tests/unit/v8/w2-loop.test.ts:972-1061` |
| 卡 4 · 中途真实模型检查点 | 缺：仅按交办实现并验证收集边界，真实请求、会话和发布证据待所有者本机运行。TXT 导入、首章发布、逐请求和导出断言已写。 | `vitest.config.ts:6-10`；`tests/unit/v8/w2-real.test.ts:20-45`；`tests/unit/v8/w2-real.test.ts:49-141`；`tests/fixtures/v8-w2/recording.ts:18-38`；`tests/fixtures/v8-w2/recording.ts:66-114`；`tests/fixtures/v8-w2/recording.ts:195-226`；`packages/creator/src/usage/query.ts:24` | `tests/unit/v8/w2-real.test.ts:95-114`；`tests/unit/v8/w2-real.test.ts:118-134`；`tests/fixtures/v8-w2/recording.ts:165-183`；`tests/fixtures/v8-w2/recording.ts:227-272` |
| 卡 5 · 验收列 48 | 逐条列出 C 3 项、S 16 项，具体实现与断言见下表；跨屏端到端未折算为命令层结果。 | `packages/creator/src/app/host/runtime.ts:55`；`packages/creator/src/app/runtime.ts:423`；`tests/fixtures/v8-w2/recording.ts:18-38` | `tests/unit/v8/w2-loop.test.ts:338-970`；`tests/unit/v8/w2-loop.test.ts:1076-1802` |

## 规格 W2 九个子项

| 编号 | 证据与范围 | 实现位置 | 断言位置 |
|---|---|---|---|
| W2.1 · 口头 / 按钮与三断点 | 同一目录先口头确认再点按钮，重复口头仍得原结果。三处中断后读决定、重交、手工恢复再重启，检查单执行与正式修订。 | `packages/creator/src/app/handlers/decisions.ts:103`；`packages/creator/src/app/handlers/decisions.ts:156`；`packages/creator/src/app/handlers/decisions.ts:200`；`packages/creator/src/app/handlers/decisions.ts:218`；`packages/creator/src/app/handlers/decisions.ts:274` | `tests/unit/v8/w2-loop.test.ts:187-207`；`tests/unit/v8/w2-loop.test.ts:424-543` |
| W2.2 · 两轮编剧 | 备料有 source_read 且仅限只读集合，落笔没有 tools 属性，首段置顶，temperature=0.47、top_p=0.73；有序替换「雨→雨声→雨音」仅一次。 | `packages/creator/src/crew/workflow/steps/write.ts:214-254`；`packages/creator/src/crew/roles/writer-flow.ts:585`；`packages/creator/src/crew/writer/index.ts:91`；`tests/fixtures/v8-w2/recording.ts:40-64` | `tests/unit/v8/w2-loop.test.ts:231-233`；`tests/unit/v8/w2-loop.test.ts:1703-1735`；`tests/fixtures/v8-w2/recording.ts:244-272` |
| W2.3 · 失败图与占位 | 同一失败的原图重试和改画面共用一个认领；占位后可玩、回执复用且仅有一个发布。 | `packages/creator/src/domain/assets/attempts/index.ts:602`；`packages/creator/src/app/handlers/assets.ts:73`；`packages/creator/src/app/handlers/assets.ts:337`；`packages/creator/src/app/handlers/assets.ts:397` | `tests/unit/v8/w2-loop.test.ts:1599-1654`；`tests/unit/v8/w2-loop.test.ts:770-832` |
| W2.4 · 影响与处置 | 先预览，未给处置时拒绝；finish_old 走原输入，restart_new 只重启列明目标，原发布不消失。 | `packages/creator/src/domain/impact/index.ts:287-390`；`packages/creator/src/domain/script/chain.ts:56`；`packages/creator/src/domain/script/chain.ts:128` | `tests/unit/v8/w2-loop.test.ts:1375-1507`；`tests/unit/v8/w2-loop.test.ts:1508-1597` |
| W2.5 · 双作与单尾轮 | S30–34 逐项核对调度、停止和单会话恢复。 | `packages/creator/src/app/handlers/queue.ts:17`；`packages/creator/src/app/handlers/queue.ts:50`；`packages/creator/src/app/handlers/queue.ts:136`；`packages/creator/src/app/handlers/sessions.ts:839` | `tests/unit/v8/w2-loop.test.ts:435-453`；`tests/unit/v8/w2-loop.test.ts:488-542`；`tests/unit/v8/w2-loop.test.ts:545-701` |
| W2.6 · 请求计数 | 真正重新发送增加不同键；接续交付后两次重启、读取玩家发布均不增计。 | `packages/creator/src/usage/record.ts:43`；`packages/creator/src/usage/query.ts:99`；`packages/creator/src/app/handlers/sessions.ts:839` | `tests/unit/v8/w2-loop.test.ts:658-701`；`tests/unit/v8/w2-loop.test.ts:1710-1735`；`tests/unit/v8/w2-loop.test.ts:1784-1790` |
| W2.7 · 包内容与部分更新 | 两次导出逐条校验；A/B 都可更新，只批准 A，B 保留原版、目录和进度。 | `packages/creator/src/share/manifest.ts:345`；`packages/creator/src/share/manifest.ts:417`；`packages/creator/src/share/installed.ts:264`；`apps/desktop/src/save-data/index.ts:192` | `tests/unit/v8/w2-loop.test.ts:874-894`；`tests/unit/v8/w2-loop.test.ts:897-966` |
| W2.8 · 独立画风库 | 无工程的应用运行时分析、样张确认和试画，使用既有画风库录制。 | `packages/creator/src/style-library/commands.ts:258`；`packages/creator/src/style-library/commands-references.ts:84`；`packages/creator/src/style-library/commands-trials.ts:51` | `tests/unit/v8/w2-loop.test.ts:972-1061` |
| W2.9 · 真实模型 | 缺：未运行。独立 opt-in 入口；使用既有凭据脱敏和实跑临时目录，按请求身份对账，不以会话摘要充当请求。 | `tests/unit/v8/w2-real.test.ts:49-84`；`tests/unit/v8/w2-real.test.ts:115-141`；`tests/fixtures/v8-w2/recording.ts:66-114`；`tests/fixtures/v8-w2/recording.ts:195-226` | `tests/unit/v8/w2-real.test.ts:95-114`；`tests/unit/v8/w2-real.test.ts:127-134`；`tests/fixtures/v8-w2/recording.ts:227-272` |

## Restore-map：验收列 48 的 19 行

| 编号 | 证据与范围 | 实现位置 | 断言位置 |
|---|---|---|---|
| C01 | 按作品、会话、锚点和焦点取草稿；中断不算交付，接续后核对助理尾条及 done。 | `packages/creator/src/app/handlers/sessions.ts:507`；`packages/creator/src/app/handlers/sessions.ts:521`；`packages/creator/src/app/handlers/sessions.ts:621`；`packages/creator/src/domain/drafts/index.ts:59`；`packages/creator/src/domain/drafts/index.ts:127` | `tests/unit/v8/w2-loop.test.ts:338-423`；`tests/unit/v8/w2-loop.test.ts:617-701` |
| C16 | 真实 NVS 操作，重叠原段拒绝；按 p0001 / p0002 分段。只改目标演员动作和表情，保留另一层、内心对白与跨场别名。 | `packages/creator/src/app/handlers/editor.ts:31-34`；`packages/creator/src/domain/script/prepare.ts:15`；`packages/creator/src/domain/script/prepare.ts:111-137` | `tests/unit/v8/w2-loop.test.ts:1225-1374` |
| C38 | 逐请求唯一键，跨章单列；3 个缓存读取令牌入账，不把写入量并入。 | `packages/creator/src/usage/record.ts:43`；`packages/creator/src/usage/query.ts:99`；`packages/creator/src/usage/query.ts:137-154` | `tests/unit/v8/w2-loop.test.ts:662-674`；`tests/unit/v8/w2-loop.test.ts:1710-1739`；`tests/unit/v8/w2-loop.test.ts:1775-1799` |
| S27 | 整批返工卡输入第三张的序号只是意见，不批准整批。 | `packages/creator/src/app/handlers/sessions.ts:621`；`packages/creator/src/app/handlers/decisions.ts:218` | `tests/unit/v8/w2-loop.test.ts:338-423` |
| S29 | claimed / written / scheduled 分别在下一状态落库前中断，重建运行时复用一个决定、一个执行和同一份修订。 | `packages/creator/src/app/handlers/decisions.ts:156`；`packages/creator/src/app/handlers/decisions.ts:200`；`packages/creator/src/domain/decisions/write.ts:282`；`packages/creator/src/app/runtime.ts:164` | `tests/unit/v8/w2-loop.test.ts:424-543`；`tests/unit/v8/w2-loop.test.ts:704-832` |
| S30 | A 运行时排入 B 不抢占；立即切换等待 A 交槽，B 等确认后 A 恢复，检查不重复派发。 | `packages/creator/src/app/handlers/queue.ts:17`；`packages/creator/src/app/handlers/queue.ts:136` | `tests/unit/v8/w2-loop.test.ts:545-616` |
| S31 | 启动前立即停队列中的 B，执行 held，启动与中断时间都为空；重开后仍未启动。 | `packages/creator/src/app/handlers/queue.ts:17`；`packages/creator/src/app/handlers/queue.ts:50` | `tests/unit/v8/w2-loop.test.ts:435-452`；`tests/unit/v8/w2-loop.test.ts:488-495`；`tests/unit/v8/w2-loop.test.ts:527-542` |
| S32 | 停止中批准写入决定，执行保持 held，队列无活动作品；明确恢复后才继续。 | `packages/creator/src/app/handlers/queue.ts:50`；`packages/creator/src/app/handlers/queue.ts:98`；`packages/creator/src/app/handlers/decisions.ts:103` | `tests/unit/v8/w2-loop.test.ts:452-454`；`tests/unit/v8/w2-loop.test.ts:488-531` |
| S33 | 错尾条与未选会话拒绝；只向指定编剧会话的原始意见接续。 | `packages/creator/src/app/handlers/sessions.ts:839` | `tests/unit/v8/w2-loop.test.ts:617-674` |
| S34 | 接续后再重启两次，尾条、用量、请求历史不变。 | `packages/creator/src/domain/project/recovery.ts:120`；`packages/creator/src/app/runtime.ts:164`；`packages/creator/src/app/handlers/sessions.ts:359` | `tests/unit/v8/w2-loop.test.ts:675-701` |
| S36 | 演出期间连续两次应用，核对旧章冻结快照实际出图且新稿不被回写；另测新输入重启。 | `packages/creator/src/domain/script/chain.ts:56`；`packages/creator/src/domain/script/chain.ts:128`；`packages/creator/src/domain/impact/index.ts:291-390` | `tests/unit/v8/w2-loop.test.ts:1408-1475`；`tests/unit/v8/w2-loop.test.ts:1508-1597` |
| S37 | 换基准后直接采用和阶段预览两条路径均不能用旧差分消除 stale；正式内容引用不变。 | `packages/creator/src/domain/assets/store.ts:175`；`packages/creator/src/domain/assets/store.ts:689-705`；`packages/creator/src/domain/impact/index.ts:138` | `tests/unit/v8/w2-loop.test.ts:1076-1142` |
| S38 | 两张 CG 同组失败，itemId 和失败尝试分别独立。 | `packages/creator/src/domain/assets/attempts/index.ts:363`；`packages/creator/src/domain/assets/attempts/index.ts:520` | `tests/unit/v8/w2-loop.test.ts:1599-1614`；`tests/unit/v8/w2-loop.test.ts:1634-1654` |
| S39 | Promise.all 同时提交原图和改画面，核对回执及资产认领行的唯一性，另一图不变。 | `packages/creator/src/app/handlers/assets.ts:337`；`packages/creator/src/domain/assets/attempts/index.ts:583`；`packages/creator/src/domain/assets/attempts/index.ts:602`；`packages/creator/src/domain/assets/attempts/index.ts:645` | `tests/unit/v8/w2-loop.test.ts:1615-1654` |
| S40 | 跳过可选前景仍能打开发布，必需 CG 缺件仍阻塞；占位补齐可玩。 | `packages/creator/src/app/handlers/assets.ts:30`；`packages/creator/src/app/handlers/assets.ts:397-400`；`packages/creator/src/app/host/production.ts:20`；`packages/creator/src/domain/publication/index.ts:107` | `tests/unit/v8/w2-loop.test.ts:1656-1702`；`tests/unit/v8/w2-loop.test.ts:800-832` |
| S42 | 跨筛选保留选择、共享依赖去重、冻结目标；拒绝成功项重试，失败项产生新执行，已有成功结果不变。 | `packages/creator/src/app/handlers/rework.ts:27-38`；`packages/creator/src/app/handlers/rework.ts:67`；`packages/creator/src/domain/rework/index.ts:31`；`packages/creator/src/domain/rework/index.ts:383` | `tests/unit/v8/w2-loop.test.ts:1143-1224` |
| S44 | 按作品 / 章 / 模型 / 职务对账；本地当日首毫秒与末毫秒归当日，次日零点跨章记录单列。 | `packages/creator/src/usage/query.ts:24`；`packages/creator/src/usage/query.ts:99-154`；`packages/creator/src/usage/query.ts:228` | `tests/unit/v8/w2-loop.test.ts:1703-1799` |
| S46 | 两个冻结包逐项比对 ZIP 路径集合、解压字节长度和 SHA-256。 | `packages/creator/src/share/manifest.ts:345`；`packages/creator/src/share/manifest.ts:417` | `tests/unit/v8/w2-loop.test.ts:865-894`；`tests/unit/v8/w2-loop.test.ts:897-936` |
| S48 | 两作均可更新，仅 A 入安装与进度迁移，B 原版本、章节列表、现有存档和旧存档状态不变。 | `packages/creator/src/share/installed.ts:264`；`apps/desktop/src/save-data/index.ts:192` | `tests/unit/v8/w2-loop.test.ts:897-966` |

## Runbook 追项及录制回归

| 编号 | 证据与范围 | 实现位置 | 断言位置 |
|---|---|---|---|
| G2 m1 | 会话消息与执行已提交，首次模型派发前中断。启动恢复只取同一用户尾条、task_kind 为空且无模型请求的 queued 执行，保留原执行和任务身份；交付后尾条正常前进。 | `packages/creator/src/app/handlers/sessions.ts:359-410`；`packages/creator/src/app/handlers/sessions.ts:787`；`packages/creator/src/app/runtime.ts:166-171` | `tests/unit/v8/w2-loop.test.ts:704-769` |
| G2 m2 | 正式占位写入事务内留下待发布标记；启动或重复处理沿原认领补发布和回执，核对图内容引用与唯一发布。 | `packages/creator/src/app/handlers/assets.ts:73-121`；`packages/creator/src/app/handlers/assets.ts:154`；`packages/creator/src/app/handlers/assets.ts:267`；`packages/creator/src/app/runtime.ts:164` | `tests/unit/v8/w2-loop.test.ts:770-832` |
| G3 / 20 · 已制作目录与插图 | 普通入口仍拒绝；给已制作章预览影响并单独改变插图，旧签名不能用。重签后只应用所列改编范围和调序；原文引用、图章归属、恢复后的已发快照及脚本一致。 | `packages/creator/src/domain/outline/write.ts:134`；`packages/creator/src/domain/outline/write.ts:240`；`packages/creator/src/domain/impact/index.ts:214-254`；`packages/creator/src/domain/impact/outline.ts:21-101`；`packages/creator/src/app/handlers/editor.ts:31-34` | `tests/unit/v8/w2-loop.test.ts:1804-1938` |
| G3 / 20 · 衔接与在途目标 | 只按编剧确实采用的前章上下文标记衔接；移出改编的章选择 restart_new 后取消旧目标，不重排被排除的章，保留原发布。 | `packages/creator/src/crew/workflow/steps/write.ts:279`；`packages/creator/src/domain/impact/outline.ts:29-61`；`packages/creator/src/domain/impact/index.ts:326-390` | `tests/unit/v8/w2-loop.test.ts:2006-2072`；`tests/unit/v8/w2-loop.test.ts:2223-2290` |
| G3 / 20 · 标记与取消 | 标记提案按修订处理，拒绝项不入库，重开核对持久化。第一次真实生成待决改写，第二次运行中取消，不新增提案或改动正式场景。 | `packages/creator/src/app/host/editor.ts:388-393`；`packages/creator/src/app/host/editor.ts:199` | `tests/unit/v8/w2-loop.test.ts:2074-2146`；`tests/unit/v8/w2-loop.test.ts:2147-2222` |
| G3 / 22 · 跨屏设置的 Creator 部分 | 真实导入三章 TXT，保存、重开全局播放默认值；核对作品局部覆盖、陈旧修订拒绝和制作计划同步。 | `packages/creator/src/app/host/config.ts:6`；`packages/creator/src/app/host/config.ts:59`；`packages/creator/src/app/handlers/work-settings.ts:84-96`；`packages/creator/src/app/handlers/work-settings.ts:164-173`；`packages/creator/src/app/handlers/workflow.ts:177` | `tests/unit/v8/w2-loop.test.ts:1940-2004` |
| G3 / 33 · 可由后端复核的部分 | 造型决定、发布播放器读取、目录重排、导出安装均复核逻辑和数据；原生手势与跨屏交互不计在内。 | `packages/creator/src/app/handlers/canvas.ts:179`；`packages/creator/src/app/host/production.ts:20`；`packages/creator/src/app/handlers/editor.ts:31-34`；`packages/creator/src/share/manifest.ts:417`；`packages/creator/src/share/installed.ts:264` | `tests/unit/v8/w2-loop.test.ts:226-238`；`tests/unit/v8/w2-loop.test.ts:865-966`；`tests/unit/v8/w2-loop.test.ts:1882-1937`；`tests/fixtures/v8-w2/recording.ts:165-183` |
| 回放身份差异 | 定位本地两次录制的动态场景 ID，按已出现的场景顺序双向绑定。双场景错指、陌生场景、重复场景、正文与素材字段改动均应不同键。 | `packages/creator/src/replay/identity.ts:35-48`；`packages/creator/src/replay/identity.ts:139-148`；`packages/creator/src/replay/identity.ts:164-168` | `tests/unit/v8/w2-loop.test.ts:269-336` |

## 剩余边界和计划外观察

- **缺：真实模型。** 原创三章 TXT 的导入与设置重开已在离线命令层执行；TXT 到真实供应商首章发布留给所有者。离线首章闭环使用含插图的双章 EPUB，不以其替代本机结果。
- **缺：跨屏 UI 与原生 IPC。** 20 / 33 的从当前句播放、暂停 / 停止、分屏、鼠标拖动调序、跨屏导出与造型，以及 22 的实际播放设置生效与 About 原生界面，留给相应界面检查（35 / 37 / 42 / 47）。本次只核对 Creator 可观察部分及生产 Share 服务；Playwright 受阻时未换假界面或禁用断言。
- **检查噪声。** 全量 Biome 输出 198 warnings、119 infos，未声称零告警。边界按仓库基线核对，非所有历史计数均为零。未修改门禁、限制轮次或工具数，也未改动 .workflow。
- **补丁复核。** 从干净的精确基线索引复制独立临时索引，执行 `git apply --check --cached` 和 `git apply --cached`，重建索引与当前工作树的 `git diff --exit-code --quiet` 为 0；原索引未动。录制 `tests/fixtures/v8-w2/cassette.jsonl` 的 SHA-256 为 `58b6681a780a9e995ce839225d72a188bef4731ba22f3e0c0691b8b7cbf57ca1`。
