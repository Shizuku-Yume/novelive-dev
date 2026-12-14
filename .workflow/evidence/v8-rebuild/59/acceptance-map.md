# 59 · G2 制作、接续与单图处理：复现和复验记录

基线 `4957a55b9dc2ae92f5d9a9cffc4510638f1c6486`（本次派单指定，未改用卡面旧基线）。仅本地改动；未提交、推送、合并或发布。修改范围：下列 9 项，含 W2 在本卡的制作／恢复和 S41 画风路径。无 UI 改动。

补丁 `59.patch`：32 文件，+1531 / −226，含新文件 `domain/assets/style.ts`、`domain/assets/targets.ts`、`domain/decisions/asset-receipt.ts`。SHA-256：`3b334d0fb3ca6cb511b38da07a5c60585f3c6df1c6e4ae7edeb9a3e682820c57`。

## 先复现，再改实现

在生产文件与指定提交一致时先运行两轮。首轮 `red.log`（退出 1）有 17 条匹配，16 条失败；1 条已有正式造型的旧候选场景原本即被修订变化拦住。追加 `red-extra.log`（退出 1）2 条均失败：用原无绑定上传参数复现了确实写成修订 2，用尚无正式造型、修订未变的候选单独复现了旧画风被正式采用。两者都不是校验参数或查询列名造成的错误。下列 `-t` 输出中 skipped 仅为名称过滤，四段卡片检查的末段不筛选用例。

```sh
NL_REPLAY=strict VITEST_MAX_WORKERS=3 pnpm exec vitest run tests/unit/v8/{k5-queue,k6-publication,k6-attempts}.test.ts -t 'G2'
NL_REPLAY=strict VITEST_MAX_WORKERS=3 pnpm exec vitest run tests/unit/v8/{k6-publication,k6-attempts}.test.ts -t 'G2 B[67] 追加'
```

## 行为与证据

实现栏从 `packages/creator/src/` 起，断言栏从 `tests/unit/v8/` 起；另有前缀的路径按仓库根目录定位。行号对应本次最终工作树，不是旧的 G2 报告行号。

| 项 | 复现与修改 | 实现文件:行 | 断言文件:行 |
|---|---|---|---|
| B1 | 资料员与画师复用用户先开的会话，在途停止后继续原先各发到 2 次。现在制作槽按实际执行在子请求登记时持久关联同作品的生产执行；资格、重启索引与显式重试同源，两个场景都是 1 次且保留 unknown。 | `domain/execution/requests.ts:13,24,84`；`crew/workflow/queue.ts:352`；`domain/execution/production.ts:108,153,168`；`crew/workflow/recovery/requests.ts:108,114,214` | `k5-queue.test.ts:868,875,881-886`；`k6-attempts.test.ts:783,787-794`。既有显式核实与会话恢复：`k5-queue.test.ts:460,531,565` |
| B2 | 首章试玩未确认时，次章优先和首章必需图失败原先都能发布次章。先取参与章与当前人工门禁、出版物关联的完成状态，再在有效集合内按优先排序。 | `crew/workflow/queue/selection.ts:14-24`；`domain/outline/read.ts:150`；`crew/workflow/plan/review.ts:386,435`；`crew/workflow/scheduler.ts:360` | `k6-publication.test.ts:714-723,735-740`；既有普通优先顺序 `k5-queue.test.ts:303` |
| B3 | 占位后批准曾为 waiting，单图重试后没有试玩，手停场景混入 resume_required。区分缺件与真实中断；上传、占位、单图重试正式发布后共用门禁重算，批准后安排队列。手停时回执 held，手动继续前次章未发布。 | `crew/workflow/scheduler.ts:317,476,496-516`；`crew/workflow/queue.ts:379-390`；`app/handlers/assets.ts:52`；`crew/workflow/steps/paint.ts:384`；`domain/decisions/write.ts:264` | `k6-publication.test.ts:747,770-804`（占位、上传、重试、手停四路）；`k6-publication.test.ts:169-249` |
| B4 | 首次失败后在重试派发前停止，原先仍只有 1 次图片请求却记了交付。核对同任务后继执行、冻结输入和请求状态，再沿用尝试；没派发、未知、异常等不空交付。恢复后总计 2 次，原尝试 adopted，后继执行 ID 一致；再次重启仍 2 次。 | `crew/workflow/steps/paint.ts:306-363`；`crew/workflow/asset-pool/attempts.ts:83,133-137,241`；`crew/workflow/queue.ts:379-390`；`domain/assets/attempts/index.ts:216` | `k6-attempts.test.ts:849-880`；未知请求原有保护 `k6-attempts.test.ts:373` |
| B5 | 返回的新提案 ID 与事项引用曾不一致。单事务内仅让同一失败的旧待批改画面提案失效，旧引用不能批准，批准所见新提案写入预期文字。 | `crew/workflow/asset-pool/adoption.ts:61-70,119`；`app/handlers/assets.ts:389-402` | `k6-attempts.test.ts:916,921-929,935-944` |
| B6 | 无绑定旧上传曾覆盖已认领重试。通用上传、采用按完整失败身份和修订认领，在正式文件登记事务内复核。未绑定操作不能抢占 open/in_progress 失败；绑定的后来者只读胜方回执，重启或完成后也不写图。 | `contract/assets.ts:388-401,454,497`；`app/handlers/bible-assets.ts:87-168,454,545`；`domain/assets/attempts/index.ts:445-535`；`domain/assets/store.ts:501,728` | `k6-attempts.test.ts:978-1005,1121-1135`；上传与采用胜出 `k6-attempts.test.ts:176-238,651-731` |
| B7 / S41 | 真实绘图曾把画风留空或当作设定快照。正式主视觉与输入快照分别冻结；读回实际快照验 SHA-256。更换主视觉标记依赖过期；采用事务复核画风和基准，拒绝旧候选且保留候选，含尚无正式造型、修订未变的对照。单独的设定文档只作为快照。 | `crew/tools/art/paint.ts:218,406-438,603-619`；`domain/assets/style.ts:4`；`crew/workflow/plan/review.ts:69,77,128`；`domain/assets/attempts/index.ts:194,216`；`domain/assets/store.ts:175-193,467-500,561,748` | `k6-publication.test.ts:830-855,892-913,946-968`；已有正式图依赖与门禁 `k6-publication.test.ts:605-701`；C23 仅断言输入文档变更后仍能采用及正式字节，不单独断言新元数据字段 `assets-formal.test.ts:242-298,374-385` |
| M4 | 修订 0、无资产和候选时，三种动作曾全部冲突。从美术会话保留归属和章修订，正式认领前不建行。批准写入新描述；原图重试走真实绘图及监修并采用；占位保留章归属。每条路径仅一次认领。 | `domain/assets/targets.ts:20-65`；`domain/assets/attempts/index.ts:387-458,536-550`；`domain/decisions/validate.ts:90,161`；`domain/decisions/write.ts:95-132`；`app/handlers/assets.ts:120,197` | `k6-attempts.test.ts:1039-1082`；离线模型回复候选监修 `k6-attempts.test.ts:1084-1101`、`tests/fixtures/v8-k6.ts:284` |
| M5 | 迟到批准曾只报冲突。按原失败、提案、项目和选择读取已持久认领，返回真实胜方选择、进度和资产路由；可用同一认领 ID 重读。败方仍 expired，acceptedSelection 为 null，既不新增决定也不再写图。 | `domain/assets/attempts/index.ts:474,505`；`domain/decisions/asset-receipt.ts:10-94,98-136`；`domain/decisions/index.ts:92`；`app/handlers/decisions.ts:124,256,285` | `k6-attempts.test.ts:94-130,229-238,722-731`（同认领重读、错误失败 ID、跨作、上传与候选、零新增决定） |
| W2（本卡切片） | 目录与门禁、两件作品、停止/接续、单图仲裁、首章发布均复用现有 Creator 命令注册表与真实落盘。全仓套件含原七角色离线回放；不等同于 W2 其他任务、真实供应商或整项关口签收。 | 上列 B1–B7、M4、M5；`crew/workflow/scheduler.ts:317,360,496`；`domain/decisions/write.ts:264` | `k1-decisions.test.ts:131,365,575`；`k5-queue.test.ts:48,226,367,618`；`k6-attempts.test.ts:94-130,265`；`k6-publication.test.ts:169,747`；`tests/unit/agent-crew-w2-e2e.test.ts:1192,1776-1809,1843-1847,1933` |

## 接口、测试与集成边界

- 普通正式写入仍返回原来的 asset、currentContent、staleDependentAssetIds。失败处理同时绑定 itemId、failedAttemptId、expectedRevision，后者须与 targetRevision 相同。成功认领并写入的结果附有 receipt；仅真实已有胜方时可只返回 receipt，不能伪造还没产出的正式文件。
- M5 依据 G2 的新语义，把原来对合法迟到批准的“抛错”预期改成核对胜方、进度、跨作品隔离、幂等和无重复决定；真正非法或无绑定的情况仍拒绝。K3 手工候选携带派发时正式主视觉（`k3-board.test.ts:537`）。M4 离线端给当前候选发送结构化监修响应，并未关闭监修、替代业务运行时或放宽采用断言。
- 派单线程 p1797286071813629 扩围仅两份既有测试：`tests/unit/agent-crew-contract.test.ts:1341,1357`、`tests/unit/v8/assets-formal.test.ts:94,375,563`。用正式写入守卫确保普通调用不能仅收到认领回执；通用守卫 `tests/fixtures/v8-k6.ts:34-40`。未删除原校验。
- 60 相邻段未改：不触及资料员按 importId 查找、系列顺序、源段落索引或原 W2 断言；scheduler 的改动在原基线 314、465、495 之后，未触及 203 行传 project 的接线。未修改 decisions/oral.ts、outline/write.ts、UI、应用、player、工作流文档和密钥。未把 60 变更合进本次基线。
- 环境为 Dot 云端 Node 24.22.3、pnpm 12.21.0，严格离线；未运行真实供应商。任务卡四段以外的原生窗口 `xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts` 未运行，未取得原生画面证据。无额外计划外产品变更。

## 最终命令与原始末尾

```sh
export VITEST_MAX_WORKERS=3
NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/{k5-queue,k6-attempts,k6-publication,assets-formal}.test.ts -t 'G2|C23|S39：通用'
NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k1-decisions.test.ts tests/unit/v8/k5-queue.test.ts tests/unit/v8/k6-attempts.test.ts tests/unit/v8/k6-publication.test.ts tests/unit/v8/k3-board.test.ts
git diff --check
```

最终卡片命令链退出 0。全库 124 文件、1717 项；指定五文件 56 项。Biome 报告 100 条 warning、32 条 info，未关闭规则。边界计数未上升，creator-subdomain-index 相对脚本内基准 37 → 32，不将历史基准差额归功于此补丁。git diff --check 退出 0，无输出。以下为原始终端末尾；完整日志在同名文件。

### red.log · 退出 1

```text
 Test Files  3 failed (3)
      Tests  16 failed | 1 passed | 24 skipped (41)
   Start at  07:01:00
   Duration  7.07s (transform 48%, tests 26%, import 25%)
```

### red-extra.log · 退出 1

```text
 Test Files  2 failed (2)
      Tests  2 failed | 26 skipped (28)
   Start at  07:01:39
   Duration  2.61s (import 59%, transform 28%, tests 13%)
```

### final-focus.log · 退出 0

```text
 Test Files  4 passed (4)
      Tests  22 passed | 26 skipped (48)
   Start at  07:13:06
   Duration  9.46s (tests 63%, import 27%, transform 9%)
```

### final-check.log · 退出 0

```text
Checked 1064 files in 474ms. No fixes applied.
Found 100 warnings.
Found 32 infos.
$ vitest run

 RUN  v5.1.1 <checkout>


 Test Files  124 passed (124)
      Tests  1717 passed (1717)
   Start at  07:13:40
   Duration  97.30s (tests 68%, import 30%, transform 1%)

     Import  941 modules were evaluated 2896 times · 81.57s total, 30% of tracked time
             ~6.31s faster with isolate: false — shared modules are evaluated once per worker instead of once per file
             learn more: https://vitest.dev/guide/improving-performance#test-isolation
```

### final-build.log · 退出 0

```text
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-500-normal-CaN3BSiH.woff              1,596.72 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-700-normal-D4PLyfcv.woff              1,605.44 kB
../../apps/desktop/out/renderer/assets/index-1SzI_3pi.css                                            218.19 kB
../../apps/desktop/out/renderer/assets/index-C8tFZHZD.js                                           1,686.44 kB
✓ built in 3.29s
```

### final-boundaries.log · 退出 0

```text
  creator-unmapped-layer (hard)              0       0  OK
  package-dag (hard)                         0       0  OK
  no-cross-package-relative (hard)           0       0  OK
  no-raw-json-contract (hard)                0       0  OK
  unanalyzable-dynamic-import (hard)         0       0  OK
  no-test-file-import (hard)                 0       0  OK
  creator-layer-dag                         10      10  OK
  creator-contract-isolation                 0       0  OK
  creator-subdomain-index                   37      32  DOWN (-5)
  creator-cycle-static-edges                 0       0  OK
  creator-cycle-runtime-edges                0       0  OK
  creator-cycle-dynamic-edges                0       0  OK
  creator-cycle-all-edges                   21      21  OK
  creator-cycle-all-edge-files              12      12  OK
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

### final-five.log · 退出 0

```text
 Test Files  5 passed (5)
      Tests  56 passed (56)
   Start at  07:15:38
   Duration  17.45s (tests 80%, import 16%, transform 5%)
```
