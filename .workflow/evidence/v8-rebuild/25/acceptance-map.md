# 25 · 按请求计用量、编剧两轮与预设、通知闭环与深链

改派指定基线：`697f94c937f28a313dceb519a7b0e455d739c828`。`25.patch` 为该 SHA 上的 `git diff --binary`，71 个路径，221,621 字节；SHA-256 `2afb60c0c982c396136f43c3f7988b297158729de068826b986ddc1bea6558ec`。

用同一份代码完成三份任务卡检查。未跑真实模型、未推仓、未改 30 或 33 的界面。Electron 由派单者在本机补跑，本次未验证系统展示、点击后的界面跳转或真实提示音。

## 命令与末尾输出

Node 24.22.3、pnpm 12.21.0。完整前缀按任务卡共用一次；`pnpm check` 包含边界、类型、lint 和未筛选全量 Vitest。三份目标测试通过 `createCreatorRuntime` 的 `registry.run`，真实工程、SQLite、调度器及 HTTP 协议；仅用本机回环服务先录制响应，再在新工程严格回放。严格阶段意外访问该服务会使测试失败。W4 另直接启动离线服务核对两种请求。

首轮全量 exit 1：旧核心表数仍断言 28、K7 绑定夹具只录单轮、Desktop 四条旧本地化键未引用且有未登记诊断、Upscayl 无 GPU 驱动（vkCreateInstance failed -9）。改为明确断言 29 张表及 crew_alert、录制并核对两次编剧请求、恢复本地化文案、让真实 Upscayl 使用 Mesa lavapipe 软件 Vulkan。没有跳过失败测试。下列为修复后重跑；只缩写绝对工作目录。

```text
$ NL_REPLAY=strict pnpm exec vitest run tests/unit/{m5-locales,agent-crew-domain,v8/k7-settings}.test.ts
exit 0

 RUN  v5.1.1 <repo>


 Test Files  3 passed (3)
      Tests  28 passed (28)
   Start at  09:43:31
   Duration  3.75s (import 40%, tests 32%, transform 28%)
```

```text
$ NL_REPLAY=strict pnpm exec vitest run tests/integration/m3-upscale.test.ts
exit 0

 RUN  v5.1.1 <repo>


 Test Files  1 passed (1)
      Tests  6 passed (6)
   Start at  09:43:42
   Duration  16.68s (tests 95%, import 4%, transform 1%)
```

```text
$ NL_REPLAY=strict pnpm check
exit 0

The number of diagnostics exceeds the limit allowed. Use --max-diagnostics to increase it.
Diagnostics not shown: 247.
Checked 1116 files in 414ms. No fixes applied.
Found 168 warnings.
Found 99 infos.
$ vitest run

 RUN  v5.1.1 <repo>


 Test Files  134 passed (134)
      Tests  1788 passed (1788)
   Start at  09:44:23
   Duration  66.43s (tests 79%, import 20%, transform 1%)
```

```text
$ NL_REPLAY=strict pnpm build
exit 0
../../apps/desktop/out/renderer/assets/noto-sans-tc-chinese-traditional-500-normal-BC-pO_32.woff   1,373.14 kB
../../apps/desktop/out/renderer/assets/noto-sans-tc-chinese-traditional-700-normal-tmC8TKCZ.woff   1,381.43 kB
../../apps/desktop/out/renderer/assets/noto-sans-sc-chinese-simplified-400-normal-CN8EQoOj.woff    1,564.08 kB
../../apps/desktop/out/renderer/assets/noto-sans-sc-chinese-simplified-500-normal-CtDGG6sn.woff    1,575.14 kB
../../apps/desktop/out/renderer/assets/noto-sans-sc-chinese-simplified-700-normal-CDPtaw17.woff    1,586.93 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-400-normal-Cz5vNlQ5.woff              1,588.12 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-500-normal-CaN3BSiH.woff              1,596.72 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-700-normal-D4PLyfcv.woff              1,605.44 kB
../../apps/desktop/out/renderer/assets/index-1SzI_3pi.css                                            218.19 kB
../../apps/desktop/out/renderer/assets/index-CcflDR-T.js                                           1,709.42 kB
✓ built in 2.66s
```

```text
$ NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k8-usage.test.ts
exit 0

 RUN  v5.1.1 <repo>


 Test Files  1 passed (1)
      Tests  3 passed (3)
   Start at  09:45:44
   Duration  4.12s (tests 69%, import 22%, transform 9%)
```

```text
$ NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-writer.test.ts
exit 0

 RUN  v5.1.1 <repo>


 Test Files  1 passed (1)
      Tests  9 passed (9)
   Start at  09:45:48
   Duration  4.69s (tests 72%, import 19%, transform 9%)
```

```text
$ NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k8-alerts.test.ts
exit 0

 RUN  v5.1.1 <repo>


 Test Files  1 passed (1)
      Tests  4 passed (4)
   Start at  09:45:53
   Duration  3.98s (tests 57%, import 28%, transform 15%)
```

```text
$ NL_REPLAY=strict pnpm check:boundaries
exit 0
  ui-page-private-import                     0       0  OK
  ui-cross-page-private-import               0       0  OK
  ui-shell-private-import                    0       0  OK
  ui-components-private-import               0       0  OK
  ui-kit-private-import                      0       0  OK
  ui-cycle-runtime-edges                     0       0  OK
  ui-cycle-all-edges                         0       0  OK
  max-file-lines                             0       0  OK
```

```text
$ rg -n -i "price|cost|billing|计价|金额" packages/creator/src/{contract/usage.ts,domain/usage}
exit 1
无输出，无匹配（rg 的预期结果）
```

`git diff --check`：exit 0。另用空临时索引 `git read-tree 697f94c937f28a313dceb519a7b0e455d739c828` 后 `git apply --cached --check ../25.patch`：exit 0；未写入原索引或基线工作树。

## 15 项对账

| # | 勾选项 | 实现 | 对应断言 |
|---|---|---|---|
| 1 | 原 25、26、29 合并；三份命令均走真实 creator 注册表，逐项单跑 + 全量。 | `tests/fixtures/writer-runtime.ts:51`、`tests/fixtures/writer-runtime.ts:64`、`tests/fixtures/writer-runtime.ts:223` | `tests/fixtures/writer-runtime.ts:232`、`tests/unit/v8/k8-usage.test.ts:16`、`tests/unit/v8/k7-writer.test.ts:136`、`tests/unit/v8/k8-alerts.test.ts:52` |
| 2 | C38：实际发送登记，真实重发新键；首次回执补数且不覆盖；图片独立，跨章不摊分、只计缓存读取。 | `packages/creator/src/domain/project/schema/usage.ts:10`、`packages/creator/src/domain/project/stores/usage.ts:90`、`packages/creator/src/usage/record.ts:43`、`packages/creator/src/agent-runtime/runtime.ts:616`、`packages/creator/src/models/image/render.ts:202` | `tests/unit/v8/k8-usage.test.ts:20`、`tests/unit/v8/k8-usage.test.ts:36`、`tests/unit/v8/k8-usage.test.ts:49`、`tests/unit/v8/k8-usage.test.ts:64`、`tests/unit/v8/k8-usage.test.ts:85`、`tests/unit/v8/k8-usage.test.ts:177`、`tests/unit/v8/k8-usage.test.ts:259`、`tests/unit/v8/k8-usage.test.ts:273` |
| 3 | S44、R:621：明细/合计/分组/时间桶同源，本地日月边界、四维筛选和未计入工程。 | `packages/creator/src/contract/usage.ts:73`、`packages/creator/src/app/host/usage.ts:7`、`packages/creator/src/usage/query.ts:113`、`packages/creator/src/domain/usage/index.ts:26`、`packages/creator/src/domain/usage/index.ts:41` | `tests/unit/v8/k8-usage.test.ts:106`、`tests/unit/v8/k8-usage.test.ts:114`、`tests/unit/v8/k8-usage.test.ts:118`、`tests/unit/v8/k8-usage.test.ts:125`、`tests/unit/v8/k8-usage.test.ts:135`、`tests/unit/v8/k8-usage.test.ts:138`、`tests/unit/v8/k8-usage.test.ts:143` |
| 4 | 金额、计价标志及缓存写入不进契约、聚合、表或用量写入；另见上方 rg。 | `packages/creator/src/contract/usage.ts:22`、`packages/creator/src/domain/project/schema/usage.ts:9`、`packages/creator/src/style-library/commands.ts:51` | `tests/unit/v8/k8-usage.test.ts:20`、`tests/unit/v8/k8-usage.test.ts:61`、`tests/unit/m4-import-contract.test.ts:181` |
| 5 | S21：同一章会话和步骤；备料只读交集、记 notesRef；无工具落笔。校验失败无成功凭据，续作沿用笔记。 | `packages/creator/src/crew/workflow/steps/write.ts:178`、`packages/creator/src/crew/workflow/steps/write.ts:216`、`packages/creator/src/crew/workflow/steps/write.ts:254`、`packages/creator/src/agent-runtime/runtime.ts:1074` | `tests/unit/v8/k7-writer.test.ts:139`、`tests/unit/v8/k7-writer.test.ts:156`、`tests/unit/v8/k7-writer.test.ts:206`、`tests/unit/v8/k7-writer.test.ts:223`、`tests/unit/v8/k7-writer.test.ts:399`、`tests/unit/v8/k7-writer.test.ts:432`、`tests/unit/v8/k7-writer.test.ts:436` |
| 6 | C34/C35/C36、S22：实际请求中系统首段、动态来源、按实际上下文深度和同位次序注入；核对 OpenAI 字段，未设置沿用默认。 | `packages/creator/src/crew/writer/index.ts:43`、`packages/creator/src/agent-runtime/runtime.ts:595`、`packages/creator/src/agent-runtime/runtime.ts:600`、`packages/creator/src/agent-runtime/runtime.ts:664` | `tests/unit/v8/k7-writer.test.ts:155`、`tests/unit/v8/k7-writer.test.ts:157`、`tests/unit/v8/k7-writer.test.ts:159`、`tests/unit/v8/k7-writer.test.ts:163`、`tests/unit/v8/k7-writer.test.ts:168`、`tests/unit/v8/k7-writer.test.ts:171`、`tests/unit/v8/k7-writer.test.ts:177`、`tests/unit/v8/k7-writer.test.ts:179`、`tests/unit/v8/k7-writer.test.ts:273` |
| 7 | 共用一条有序替换链，默认正文，校验通过才写入；连续不同错误可继续、重复无效稿停滞；审校返修及选场改写同路径。 | `packages/creator/src/crew/writer/index.ts:85`、`packages/creator/src/crew/roles/writer-flow.ts:585`、`packages/creator/src/crew/roles/writer-flow.ts:715`、`packages/creator/src/agent-runtime/hooks.ts:661`、`packages/creator/src/crew/workflow/steps/review.ts:275`、`packages/creator/src/app/host/editor.ts:200` | `tests/unit/v8/k7-writer.test.ts:130`、`tests/unit/v8/k7-writer.test.ts:211`、`tests/unit/v8/k7-writer.test.ts:217`、`tests/unit/v8/k7-writer.test.ts:250`、`tests/unit/v8/k7-writer.test.ts:322`、`tests/unit/v8/k7-writer.test.ts:325`、`tests/unit/v8/k7-writer.test.ts:346`、`tests/unit/v8/k7-writer.test.ts:354`、`tests/unit/v8/k7-writer.test.ts:405` |
| 8 | C33/C37、R:607：单份 UTF-8 JSON 往返、稳定身份、复制/删除/默认/本作选择、独立正则导入，试写对照、校验和用量独立。 | `packages/creator/src/contract/writer.ts:36`、`packages/creator/src/app/handlers/writer.ts:57`、`packages/creator/src/app/host/writer-sample.ts:13`、`packages/creator/src/infra/config/import-regex.ts:89` | `tests/unit/v8/k7-writer.test.ts:72`、`tests/unit/v8/k7-writer.test.ts:74`、`tests/unit/v8/k7-writer.test.ts:81`、`tests/unit/v8/k7-writer.test.ts:85`、`tests/unit/v8/k7-writer.test.ts:93`、`tests/unit/v8/k7-writer.test.ts:117`、`tests/unit/v8/k7-writer.test.ts:135`、`tests/unit/v8/k7-writer.test.ts:182`、`tests/unit/v8/k7-writer.test.ts:183`、`tests/unit/v8/k7-writer.test.ts:249`、`tests/unit/v8/k7-writer.test.ts:274` |
| 9 | W4 离线服务区分只读备料与无工具 .nvs 落笔。 | `tests/e2e/support/agent-crew-w4-mock-server.ts:338`、`tests/e2e/support/agent-crew-w4-mock-server.ts:791` | `tests/unit/v8/k7-writer.test.ts:293`、`tests/unit/v8/k7-writer.test.ts:295` |
| 10 | C25：crew.alert 绑定真实 K1 事项和 Route；门禁、编剧失败会话与故障卡、发布由各自来源生产。 | `packages/creator/src/contract/alerts.ts:47`、`packages/creator/src/app/services/scheduler-events.ts:207`、`packages/creator/src/app/handlers/items.ts:13`、`packages/creator/src/domain/alerts/index.ts:34` | `tests/unit/v8/k8-alerts.test.ts:30`、`tests/unit/v8/k8-alerts.test.ts:54`、`tests/unit/v8/k8-alerts.test.ts:193`、`tests/unit/v8/k8-alerts.test.ts:200`、`tests/unit/v8/k8-alerts.test.ts:201` |
| 11 | S45：通知只存送达和已读；按作品聚合，K1 决定当前状态，已处理、取消、替代和过期只返回当次结果及可用去向。 | `packages/creator/src/domain/project/schema/alerts.ts:7`、`packages/creator/src/app/handlers/alerts.ts:26`、`packages/creator/src/domain/alerts/index.ts:240` | `tests/unit/v8/k8-alerts.test.ts:21`、`tests/unit/v8/k8-alerts.test.ts:37`、`tests/unit/v8/k8-alerts.test.ts:41`、`tests/unit/v8/k8-alerts.test.ts:100`、`tests/unit/v8/k8-alerts.test.ts:108`、`tests/unit/v8/k8-alerts.test.ts:111`、`tests/unit/v8/k8-alerts.test.ts:160`、`tests/unit/v8/k8-alerts.test.ts:172`、`tests/unit/v8/k8-alerts.test.ts:215` |
| 12 | 全部已读按操作时已送达的逐条 ID，跨分页，不结清待办，后送达仍未读。 | `packages/creator/src/app/handlers/alerts.ts:81`、`packages/creator/src/domain/alerts/index.ts:382` | `tests/unit/v8/k8-alerts.test.ts:45`、`tests/unit/v8/k8-alerts.test.ts:72`、`tests/unit/v8/k8-alerts.test.ts:73`、`tests/unit/v8/k8-alerts.test.ts:74`、`tests/unit/v8/k8-alerts.test.ts:93`、`tests/unit/v8/k8-alerts.test.ts:97` |
| 13 | C26：Desktop 每次发送前读四类开关，sound 决定静音。系统开关不修改站内收件箱。 | `apps/desktop/src/main/notifications/preferences.ts:13`、`apps/desktop/src/main/notifications/index.ts:120`、`apps/desktop/src/main/notifications/index.ts:131` | `tests/unit/v8/k8-alerts.test.ts:132`、`tests/unit/v8/k8-alerts.test.ts:138`、`tests/unit/v8/k8-alerts.test.ts:142` |
| 14 | 交付给 45：系统通知深链带作品、通知、事项与完整目标，站内同一 resolve 接口。 | `apps/desktop/src/main/notifications/deep-links.ts:33`、`packages/creator/src/contract/alerts.ts:101` | `tests/unit/v8/k8-alerts.test.ts:60`、`tests/unit/v8/k8-alerts.test.ts:65`、`tests/unit/v8/k8-alerts.test.ts:66`、`tests/unit/v8/k8-alerts.test.ts:67`、`tests/unit/v8/k8-alerts.test.ts:68`、`tests/unit/v8/k8-alerts.test.ts:100` |
| 15 | 恢复图：C25/26 见 10–14，C33–37 见 5–8，C38 见 2；R:621/607 见 3/8；R:626 仅本卡新章提示。S21/22/44/45 见上；S23 消费首章学习规则（创建由 22 提供）。 | `packages/creator/src/domain/alerts/index.ts:103`、`packages/creator/src/crew/workflow/steps/helpers.ts:333`、`packages/creator/src/crew/workflow/steps/write.ts:244` | `tests/unit/v8/k8-alerts.test.ts:24`、`tests/unit/v8/k8-alerts.test.ts:60`、`tests/unit/v8/k7-writer.test.ts:167`、`tests/unit/v8/k7-settings.test.ts:524` |

## 给 45 的深链与站内落点

- `crew.alert`：`{alertId,kind,workId,itemId?,sourceRevision?,route,summary,createdAt,…}`；确认和异常必须带事项。`crew.alerts({workId?,cursor?,limit?})` 返回分组、全量未读数与下一游标；每组 `pending / processed` 分开，`readAt` 不代表已解决。
- `/work/{workId}/crew?alert={alertId}&item={itemId}&target={URL 编码的 Route JSON}`；有值时带 `role/session/card/proposal/chapter/anchor`。新章和整作走 `/work/{workId}/play`，带 `alert/target`；新章指定 `chapter`，整作按该作品续玩。
- 站内和系统点开先调用 `crew.alert.resolve({workId,alertId})`。`pending` 跟返回的最新可操作 Route；`published` 走有效发布；`in_progress/resolved/cancelled/superseded/expired` 只看原结果及返回的有效 `resultRoute?`。不使用地址栏快照执行决定或重发请求。
- 单条 `crew.alert.read({workId,alertId})`、全部 `crew.alert.read({all:true,workId?})`。读取不改变事项或发布。

## 白名单外的必要旧路径和共享测试夹具

按卡面路径逐字比对，共 50 条。旧树的写作步骤仍是 `steps/write.ts`，实际模型发送点在 `agent-runtime/runtime.ts`、`models/**`、`app/host/crew-bridge.ts`；用量命令原在 `app/host/usage.ts`。另需注册表装配、旧数据表及项目类型、预设保管与编辑器改写接线、通知来源和桌面配置入口，以及使用旧协议或旧夹具的回归测试。

- `apps/desktop/src/main/index.ts`
- `packages/creator/src/agent-runtime/runtime.ts`
- `packages/creator/src/app/handlers/external-sync.ts`
- `packages/creator/src/app/handlers/index.ts`
- `packages/creator/src/app/handlers/items.ts`
- `packages/creator/src/app/handlers/types.ts`
- `packages/creator/src/app/host/crew-bridge.ts`
- `packages/creator/src/app/host/editor.ts`
- `packages/creator/src/app/host/runtime.ts`
- `packages/creator/src/app/host/usage.ts`
- `packages/creator/src/app/host/writer-sample.ts`
- `packages/creator/src/app/runtime.ts`
- `packages/creator/src/app/services/event-projector.ts`
- `packages/creator/src/app/services/scheduler-events.ts`
- `packages/creator/src/config/store.ts`
- `packages/creator/src/contract/config-schema.ts`
- `packages/creator/src/contract/crew.ts`
- `packages/creator/src/contract/settings.ts`
- `packages/creator/src/contract/workflow.ts`
- `packages/creator/src/crew/roles/writer-flow.ts`
- `packages/creator/src/crew/tools/rules.ts`
- `packages/creator/src/crew/workflow/rework/index.ts`
- `packages/creator/src/crew/workflow/scheduler.ts`
- `packages/creator/src/crew/workflow/steps/helpers.ts`
- `packages/creator/src/crew/workflow/steps/review.ts`
- `packages/creator/src/crew/workflow/steps/types.ts`
- `packages/creator/src/crew/workflow/steps/write.ts`
- `packages/creator/src/domain/project/schema/alerts.ts`
- `packages/creator/src/domain/project/schema/index.ts`
- `packages/creator/src/domain/project/schema/usage.ts`
- `packages/creator/src/domain/project/stores/usage.ts`
- `packages/creator/src/domain/project/types.ts`
- `packages/creator/src/domain/settings/preferences.ts`
- `packages/creator/src/editor/revisions/index.ts`
- `packages/creator/src/infra/config/import-regex.ts`
- `packages/creator/src/models/image/render.ts`
- `packages/creator/src/models/text/model.ts`
- `packages/creator/src/models/text/stream.ts`
- `packages/creator/src/style-library/commands.ts`
- `packages/creator/src/style-library/types.ts`
- `tests/fixtures/writer-runtime.ts`
- `tests/unit/agent-crew-contract.test.ts`
- `tests/unit/agent-crew-domain.test.ts`
- `tests/unit/agent-crew-w2-e2e.test.ts`
- `tests/unit/m4-import-contract.test.ts`
- `tests/unit/m4-import-wizard.test.ts`
- `tests/unit/m4-usage-cost.test.ts`
- `tests/unit/v8/k7-settings.test.ts`
- `tests/unit/v8/k7-workflow.test.ts`
- `tests/unit/v8/project-recovery.test.ts`
