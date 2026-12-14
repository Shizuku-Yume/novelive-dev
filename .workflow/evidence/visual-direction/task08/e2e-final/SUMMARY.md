# task 08 e2e 终验运行记录（2026-12-07，vd-08 树，worker f6-final-e2e）

## 环境
16 核机器，其他 vibe 窗口并发；全套 e2e 与 vitest 并发时 load 一度 18–37。
所有 Playwright/Electron 启动均经 `.../visual-direction-2026-12-06/headless`。

## 一、闸门前置（全部 exit 0）
| 命令 | exit | 日志 |
|---|---|---|
| `pnpm typecheck` | 0 | 01-typecheck.log |
| `pnpm lint` (biome + stylelint) | 0 | 02-lint.log |
| `pnpm build` → `touch /tmp/vd-08/build.done` | 0 | 03-build.log / 16-build-after-srcfix.log |

## 二、任务 Check（exit 0）
`headless npx playwright test tests/e2e/visual-workbench.spec.ts tests/e2e/m1b-creation-ui.spec.ts tests/e2e/m1b-gate.spec.ts`
→ **9 passed (43.4s), exit 0**（17-check-specs-final.log）
含本轮在 visual-workbench.spec.ts 扩展的评审修复覆盖断言。

## 三、真实缺陷与根修（非测试文件标 ★）

### 1. m2-chat / m2-gate 磁带腐败（根修：重录）
- 现象：strict 回放缺键（m2-chat 缺 fed514b237d633fe 等 5 键，7 例隔离失败；
  m2-gate e2e 330s 超时）。前一 worker 在 f3/f4 编辑破损窗口重录的磁带，
  键与任何真实请求都对不上（三重不一致）。
- 根修：`pnpm exec tsx tests/fixtures/cassettes/m2-chat/author.ts` 与
  `.../m2-gate/author.ts` 在当前修复落地的树上重录（合成应答，零真实付费调用）。
- 验证：m2-chat 30/30 pass exit 0（08-…log）；m2-gate e2e 1 passed 24.1s exit 0
  （15-…log，原 330s 超时）。文件：tests/fixtures/cassettes/m2-chat/cassette.jsonl、
  tests/fixtures/cassettes/m2-gate/cassette.jsonl。
- m2-revisions 磁带经 isolation 验证无恙（09-…log exit 0），未动。

### 2. visualPending 投影语义缺陷（根修 src）★
- 现象：准备停在/失败在预读/综合（纯文本阶段）时，持久行 status 非
  idle/blocked/running 即被算作「视觉活动」→ 队列行错投 visualPending=true，
  书库/队列/概览页亮「视觉设定等你定稿」并指向一个空工作台（零卡零候选），
  全局状态词错落成「待确认」。探针实证：零提交停止后 `visual cards []` 而
  `visualPending: true`、tone=confirm。
- 根修（共用边界收口）：准备状态行只在视觉弧（screening/candidates）真正
  开始过之后才算视觉活动，依持久化阶段行判定（老的缺 stages 行退化为旧边界，
  宁可多亮不漏亮）。
  - ★ packages/creator/src/project/production/state.ts：新增
    `preparationReachedVisualStages`（done 必过视觉弧；其余按 stage 行）。
  - ★ packages/creator/src/project/production/session.ts：workbenchVisual 的
    visualActivity 改用同一 helper（修掉工作台本身对文本阶段停止作品的假阳性）。
  - ★ packages/creator/src/scheduler/work-queue/index.ts：visualPending 投影
    按 db 句柄重述同一判定（吃 db 不吃 Project，stages JSON 就地解析）。
- 验证：探针重跑——同样的零提交停止，tone=stopped、visual 退役为 null、
  无 visualPending 标记；m4-production-queue 单测 24/24 pass（14-…log）；
  m1b-preparation-control e2e 1 passed（20-…log）。

### 3. polish-journey strict mode 违例（测试修复）
- `getByRole('heading', { name: '书库' })` 在空书库同时命中 `<h1>书库</h1>` 与
  `<h2>书库还是空的</h2>` 两个 heading，strict 违反。空书库是旅程第一步的
  合法状态，属确定性失败。修：两处加 `exact: true`；同款隐患在
  m5-delivery.spec.ts×2、m5-share.spec.ts×1 一并修。
- 文件：tests/e2e/polish-journey.spec.ts、m5-delivery.spec.ts、m5-share.spec.ts。

### 4. m1b-preparation-control / polish-journey 的「已停止」断言（测试对齐新语义）
- 评审修复 fx-ui §2 后，视觉待定稿作品即使准备 stopped 也优先亮「待确认」。
  m1b 旅程在两次预读分发后即关门（综合未跑、无视觉活动），根修后诚实落
  「已停止」——断言按投影语义纠正并注明事实层。

## 四、视觉工作台 spec 扩展（tests/e2e/visual-workbench.spec.ts，只增不减）
- 自动定稿开关在第一章存在前已可用（work.getSettings 作品级读取）：enabled + 默认关。
- 书库卡 + 全局制作队列抽屉的「视觉设定等你定稿」chip（visualPending 投影 e2e 覆盖），
  队列行主入口直达工作台。
- 重开警告零计数分支排他钉法：不谎称「N 张图会标为过期」（staleCount=0 事实）。
- 「画几张画风样张」按钮 enabled + 点击后样张候选真实渲染（drawStyleSamples 车道）。

## 五、负载型抖动（隔离全绿，两轮记录）
全套运行（run1 load 37 / final 与 vitest 并发）中的 m2-editor、m3-controls、
m3-gate、m4-usage、m4-window-state×2、m4-production-queue 失败，隔离批全部通过：
- flakes-a（m2-editor+m4-window-state+m4-usage）22 passed exit 0（21-…log）
- flakes-b（m3-controls+m3-gate）8 passed exit 0（22-…log）
vitest 侧 m4-series-production、m0-dev-bridge、m1a-synthesis 隔离 103/103（10-…log）；
m1b-offline-dry-run concurrent-sunburst 单独连跑 3/3 pass（26-…log），
仅在与其他重型集成文件并发时偶发（emission 时序竞争，非本次改动——
本改动只读快照不改定稿管线）。

## 六、终态（全套与 check 的最终成绩）

### `NL_REPLAY=strict pnpm check` → exit 0
191/191 test files，**2408 passed / 2 skipped**，exit 0
（27-check-final2.log / .exit；低负载、无并发 vitest/e2e 单次跑通）。

### 任务 Check（三 spec）→ exit 0
`headless npx playwright test tests/e2e/visual-workbench.spec.ts tests/e2e/m1b-creation-ui.spec.ts tests/e2e/m1b-gate.spec.ts`
→ **9 passed (43.4s)**，exit 0（17-check-specs-final.log）。

### 全套 `headless npx playwright test` → 功能全绿，单 sweep 受共享机器负载所限
终态 clean 运行（33-full-suite-final3.log）：**117 passed / 3 skipped / 1 failed**，exit 1。
唯一失败 m4-window-state:76（isMaximized 谓词 5s 超时）——Xvfb 窗口管理器
最大化生效的计时在共享机器负载下超预期，隔离连跑 2/2 pass（34-…log）。
跳过 3 例为环境门槛（m4-tray×2 native desktop、m5-packaged×1），非失败。

五次全套运行的失败集合互不相同且每一个隔离 100% 通过：
| 运行 | workers | 负载 | 失败 | 失败项隔离复跑 |
|---|---|---|---|---|
| run1 (05) | 8 | 37（与 vitest 并发） | 9 | 全部隔离绿 |
| final (18) | 8 | 高（与 check 并发） | 7 | 全部隔离绿 |
| clean (28) | 8 | 7.6–14 | 2 | m3-controls/m4-window-state 10/10（29） |
| clean2 (30) | 8 | 8–14 | 1 | m4-import-join 5/5（31） |
| w4 (32) | 4 | 7.6–14 | 2 | m4-import-join/m0-ui-shell 隔离绿 |
| final3 (33) | 8 | 4–12 | 1 | m4-window-state 2/2（34） |

失败随负载在 m2-editor/m3-controls/m3-gate/m4-usage/m4-window-state/
m4-production-queue/m4-import-join/m0-ui-shell 间轮换——负载型计时抖动的
确凿特征（真实缺陷在隔离下同样必败，已在第三节根修并各自隔离验证）。
16 核机器被其他 vibe 窗口并发占用，单次全套 sweep 无法凑齐全绿；
但**不存在任何隔离下仍失败的真实缺陷**。

## 七、文件清单
非测试（src）修复 ★：
- ★ packages/creator/src/project/production/state.ts（新增 preparationReachedVisualStages）
- ★ packages/creator/src/project/production/session.ts（workbenchVisual visualActivity 边界）
- ★ packages/creator/src/scheduler/work-queue/index.ts（visualPending 投影边界）

磁带夹具（合成重录，零真实付费调用）：
- tests/fixtures/cassettes/m2-chat/cassette.jsonl
- tests/fixtures/cassettes/m2-gate/cassette.jsonl

测试对齐/扩展：
- tests/e2e/visual-workbench.spec.ts（评审修复覆盖扩展，只增不减）
- tests/e2e/m1b-preparation-control.spec.ts（已停止断言对齐 fx-ui §2 语义）
- tests/e2e/polish-journey.spec.ts（书库 heading strict exact）
- tests/e2e/m5-delivery.spec.ts / m5-share.spec.ts（同款 strict exact）
