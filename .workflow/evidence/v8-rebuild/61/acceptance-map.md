# Novelive v8 · 61 / G2 第二轮接续路径

任务卡检查：124 文件、1,726 个测试；定向 3 文件、49 个测试；构建、边界和两次测试退出码均为 0。无头 Electron 另测：4 项启动失败、15 项未运行，未进入产品断言。

基线：`0c03347217db410c0173be826d025f42757a68d9`（派单指定）。卡号 61，W2，G2R2 N1–N3。只改 61 文件白名单；`steps/helpers.ts` 只动图片阻断导入和目标收集，未改 22 的步骤哈希、章节和角色装配。无 UI、player、应用壳、工作流文档或凭据改动。

补丁：`61.patch`，14 个文件，+943 / −107。SHA-256：`72923ce3f9c8302214b146ae523ccca0384b0d8325ee6d88887d3d074c022886`。指定基线干净应用检查和空白检查均为 0，导出补丁与当前 `git diff --binary 0c03347217db410c0173be826d025f42757a68d9` 字节一致。

## 修前复现

在指定基线上仅加入断言，先跑以下命令，再改产品代码。首轮 3 文件、6 个复现失败、3 个对照成立，其余测试由名称筛选未运行。随后补强了同批次两张未知图、停止期间授权再重启、实际参考字节及试玩确认后的完成通知。

```sh
NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k5-queue.test.ts tests/unit/v8/k6-attempts.test.ts tests/unit/v8/k6-publication.test.ts -t G2R2
```

- N1：改画面停止后，常规制作把图片请求从 2 次送到 3 次；手动画师会话的未知请求明确授权后仍只有 2 次，预期 3 次。
- N2：首章待试玩与另一张仍缺件都进入 `done`，都发了 `work_done`；待试玩还丢失了生产需求。
- N3：接续实发“更换后的水墨风”而非“水彩庭院”，快照摘要与执行不一致；正式画风更换后执行为 `interrupted`，再次继续出现第二条执行且没有可操作的单图失败事项。

### 基线首轮 RED（退出码 1）

```text
Test Files  3 failed (3)
      Tests  6 failed | 3 passed | 38 skipped (47)
   Start at  07:39:06
   Duration  9.28s (transform 39%, tests 39%, import 22%)
```

## 行为对账

实现路径相对 `packages/creator/src/`，测试路径相对 `tests/unit/v8/`。引用行号取补丁应用后的文件。W2 对应本卡三项，不替其他卡下结论。

| 验收项 | 实现 | 实测断言 |
| --- | --- | --- |
| N1 / B1：待核实图片按本作实际目标阻断，不按会话来源或持有任务区分。 | `domain/execution/requests.ts:52–62`、`domain/execution/production.ts:167–193`；`crew/workflow/steps/helpers.ts:217–224,255–260,295–300`、`crew/workflow/steps/paint.ts:276`；最终派发 `crew/tools/art/paint.ts:472–486`。 | `k5-queue.test.ts:904–966`：改画面单图中断与 held 常规制作并存，重启继续仍共 2 次；原未知行未授权、无正式重画。手动会话原覆盖 `k6-attempts.test.ts:753–811`。 |
| N1：明确重试只接续指定请求和尝试，不触及其他图。 | `crew/workflow/recovery/requests.ts:210–246`；`domain/assets/attempts/index.ts:229–259`；新旧绘图执行关联及中断事项结清 `domain/execution/requests.ts:65–78,110–125`、`domain/execution/executions.ts:116–122,216`。 | `k5-queue.test.ts:986–1056,1072–1135`：身份错误被拒；授权后仅多 1 次，原尝试采用，原请求保留未知和授权时标；双图同时未知、手停时只授权左图，重启继续后左图关联原执行，右图仍未知且未授权。 |
| N2 / B3：试玩未确认时保留生产需求，不能发全部完成。 | `crew/workflow/steps/paint.ts:301–306,377–407` 消费发布门禁结果；`crew/workflow/queue.ts:398–415` 保留常规制作需求。 | `k6-publication.test.ts:747–822,844–847`：首章可玩、次章未发布、试玩项 open，队列 waiting_confirm 且 productionRequested=true；确认前 0 条 work_done，确认后次章发布，队列 done，1 条 work_done。 |
| N2：必需图仍缺件与已正式选用的占位分别判断。 | `crew/workflow/steps/paint.ts:396,409–424` 对照发布缺件、参与章当前发布、阻断事项和其他生产需求；`domain/execution/production.ts:71–79`。 | `k6-publication.test.ts:1014–1059,1062–1100`：双失败仅补一张，重启前后 needs_attention、没有完成通知；另一图已正式占位，两章可玩，保留非阻断提醒且只发 1 条完成。 |
| N3 / B4：原图接续使用持久冻结的文字和参考字节，实际请求、尝试、后继执行的快照一致。 | `crew/tools/art/paint.ts:144–179,251–273,317–325,343–364,465–496` 读取并校验快照；`domain/assets/attempts/index.ts:196–226` 保存初次输入，不覆盖冻结依据。 | `k6-attempts.test.ts:816–924,927–947`：停在派发前，更改设定描述及同路径 PNG 后重启；仍发送旧水彩描述和原 PNG，快照文件字节未变，两条执行摘要与尝试一致。离线引擎实参观测点 `tests/fixtures/v8-k6.ts:189–194,225–226`。 |
| N3：正式画风变化后终结失效执行，保留原认领，缺件回同一事项。 | `crew/workflow/steps/paint.ts:329–335,369–373`、`crew/workflow/queue.ts:381–384`；`domain/execution/executions.ts:124–133`、`domain/assets/attempts/index.ts:291–348` 同事务结清失效执行并按新依据生成失败身份。 | `k6-attempts.test.ts:1196–1264`：更换 main_visual 后旧任务只留一条 superseded，resumeRequired=false、resumeRefs 为空；再次重启继续不增发；旧选择回显 same/superseded，原事项新 failedAttemptId 可实际使用占位。 |

补测过程：第一轮实现仍在手停授权后重启的情形遗留中断事项；继续核查发现绘图子执行未关联原执行、可用占位被误当作必需缺件。分别补入断言后修正，保留全部用例。

追加断言的首次记录：

```sh
NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k5-queue.test.ts tests/unit/v8/k6-attempts.test.ts tests/unit/v8/k6-publication.test.ts
NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k5-queue.test.ts tests/unit/v8/k6-publication.test.ts -t '批次中两张图都未知|最后一张必需图补齐后'
```

### 手停授权后重启的中断事项（退出码 1）

```text
Test Files  1 failed | 2 passed (3)
      Tests  1 failed | 47 passed (48)
   Start at  07:43:45
   Duration  12.81s (tests 82%, import 12%, transform 6%)
```

### 子执行身份与正式占位边界（退出码 1）

```text
Test Files  2 failed (2)
      Tests  2 failed | 32 skipped (34)
   Start at  07:48:30
   Duration  3.03s (import 45%, tests 38%, transform 17%)
```

## 复查命令及末尾输出

Node 24.22.3，pnpm 12.21.0。全量检查限制 Vitest 并发到 2 个进程。使用真实 Creator 注册表、临时项目、SQLite、生产队列和正式写入；模型边界使用离线录制与严格回放，未连接真实模型。未做合并、推送或发版。

```sh
NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k5-queue.test.ts tests/unit/v8/k6-attempts.test.ts tests/unit/v8/k6-publication.test.ts
NL_REPLAY=strict xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts
```

卡命令链退出码 0。下列为终版分段原始输出末尾，原始运行时钟为环境本地时间。Biome：Found 100 warnings；Found 33 infos，未禁用规则或跳过用例。

### NL_REPLAY=strict pnpm check（退出码 0）

```text
Test Files  124 passed (124)
      Tests  1726 passed (1726)
   Start at  07:49:51
   Duration  127.21s (tests 70%, import 29%, transform 1%)

     Import  941 modules were evaluated 3087 times · 69.16s total, 29% of tracked time
             ~16.69s faster with isolate: false — shared modules are evaluated once per worker instead of once per file
             learn more: https://vitest.dev/guide/improving-performance#test-isolation
```

### pnpm build（退出码 0）

```text
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-700-normal-D4PLyfcv.woff              1,605.44 kB
../../apps/desktop/out/renderer/assets/index-1SzI_3pi.css                                            218.19 kB
../../apps/desktop/out/renderer/assets/index-C8tFZHZD.js                                           1,686.44 kB
✓ built in 2.58s
```

### pnpm check:boundaries（退出码 0）

```text
ui-layer-dag                               0       0  OK
  ui-feature-isolation                       0       0  OK
  ui-page-private-import                     0       0  OK
  ui-cross-page-private-import               0       0  OK
  ui-shell-private-import                    0       0  OK
  ui-components-private-import               0       0  OK
  ui-kit-private-import                      0       0  OK
  ui-cycle-runtime-edges                     0       0  OK
  ui-cycle-all-edges                         0       0  OK
  max-file-lines                             0       0  OK
```

### 三文件完整定向（退出码 0）

```text
Test Files  3 passed (3)
      Tests  49 passed (49)
   Start at  07:52:15
   Duration  22.47s (tests 88%, import 10%, transform 2%)
```

### 无头 Electron（另测，退出码 1）

19 项中 4 项在 Electron 启动阶段因套接字权限失败，15 项未运行。未进入这些 UI 断言，不能据此判断桌面行为。

```text
Error: electron.launch: Process failed to launch!
FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
4 failed
    tests/e2e-v8/kit.spec.ts:90:1 › kit controls: every primitive is interactive ───────────────────
    tests/e2e-v8/shell.spec.ts:13:2 › 真实入口：两步欢迎、书库和通知（no-preference） ───────────────────────────────
    tests/e2e-v8/shell.spec.ts:13:2 › 真实入口：两步欢迎、书库和通知（reduce） ──────────────────────────────────────
    tests/e2e-v8/shell.spec.ts:161:1 › 真实工程：创建系列及多卷，打开会话宿主，Esc 按层返回 ────────────────────────────────
  15 did not run
```

## 计划外发现与未验证项

除上述无头环境限制，没有额外改动。未接入真实供应商，也未验证真实桌面环境；20 的放行与本机复查由主会话处理。
