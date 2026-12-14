# Novelive v8 · 22（原 22 / 23 / 24）K7 独立验收

- 基线按派单指定：`0c03347217db410c0173be826d025f42757a68d9`，不是文档内历史基线；未叠加 61 / 27 / 20。
- `22.patch` SHA-256：`62df4ab03ef140e8115c4590f21adafac8f710f2e8db1a2066718fc80c56c727`。75 文件，+7023 / −1765；原名单 12 个旧文件、19 个新文件，另有 44 个已放行的必要既有落点。逐项路径见末尾。快照导出与干净工作树应用校验由交付侧完成，复核 patch SHA 与源文件内容一致未变；本树 `git diff HEAD --check` 无输出。
- 结果：最终严格全量 127 文件、1740/1740；独跑 K7 导入 4、设置 6、流程 10 全过，构建及边界退出码均 0。独跑与全量是同一批用例，**不累加**。lint 124 warnings、68 infos，非零告警未隐去，不是零警告结论。边界 `creator-subdomain-index` 37 → 36，其他无新增，未重置基准。
- 本地 Node v24.22.3，pnpm 12.21.0，`NL_REPLAY=strict`、`VITEST_MAX_WORKERS=3`；本地软件渲染。走真实 Creator 命令注册表、工程文件和 SQLite；涉及模型的录制使用离线合成 SSE，复跑 strict，无真实模型、密钥或外部供应商调用。没有用 mock 替换业务写入。
- **部分／未单独验证**：R:603 只有现有 Desktop About IPC 的静态契约；R:624 只有 Creator 播放默认，未运行播放器。未做页面拖动、书库继续入口、安装包共存或播放行为的跨屏验收，未跑 AppImage 打包/解包、Electron 窗口、两套 Playwright，也没有以 build 代替它们。未另测真实中断后快速档保留、keep_valid 输入不变时第二次队列直接复用、人工/自动出图策略逐一触发合规拒绝、图片独立出场及跨作同内容图片的封面像素去重。未对真实外部服务做吞吐或更新检查。合入、推送、发版不属此交付。

## 三块可复核的实际链路

1. **识别与系列**：`app/host/import.ts:119–167` → `import/bootstrap/inspect.ts:66–136` → `import/bootstrap/create-project.ts:46` / `import/wizard/join.ts:147`。识别不建档；parseRef 对序列化产物和原始字节做 SHA-256 校验，支持原文移除后建档、重开续办和显式放弃。首卷和后续卷按真实作品 ID 写入，见 `domain/project/source-import.ts:264–299`。改名路径 `app/handlers/series.ts:16` → `domain/series/index.ts:13–41` 复用 prepareOutline 和 commitDomainWrite → `app/host/runtime.ts:179–182`、`app/runtime.ts:203`；I:321–339 对陈旧修订、双事件与 library.list 回读均有断言。
2. **两层设置和七职务**：`app/handlers/work-settings.ts:96–218` 同一提交写作品文件、稀疏偏好、计划；`app/handlers/settings.ts:209–341` 写职务覆盖，`app/host/config.ts:8–55` 带实际计划和禁用工具做预检。直聊/调度将工具边界、作品许可及本轮限制取交集，正式落笔不携带工具；S:714–725、735–738、872–887 以真实请求、数据库与正式剧本验证。作品编剧修改不改全局。
3. **计划到执行**：`domain/settings/engine.ts:306–354` 复用依赖/修订检查；`crew/workflow/plan/dispatch.ts:15–108`、`crew/workflow/scheduler.ts:567–612` 逐步调度，`crew/workflow/steps/review.ts:235–270` 不把裸文本当审稿回执。W:227–237 验步骤身份/顺序/输入/能力/输出/完成条件；W:401–443、459–474 验两实例读上游成果、写回执与重启读取、缺失结论停止。出图策略以实际媒体文件、DB 正式 contentId 和缺件状态核验，不凭展示文案。

## 命令、退出码与原始日志尾段

按下列顺序，同一冻结工作树。仅列每份最终独立日志的末段；完整检查中的编译、lint、边界属于 pnpm check 自身，三套用例另行独跑。

### `NL_REPLAY=strict pnpm check` → 0

`check-2.log`

```text

 Test Files  127 passed (127)
      Tests  1740 passed (1740)
   Start at  08:07:42
   Duration  90.39s (tests 69%, import 30%, transform 1%)

     Import  961 modules were evaluated 3308 times · 75.16s total, 30% of tracked time
             ~7.79s faster with isolate: false — shared modules are evaluated once per worker instead of once per file
             learn more: https://vitest.dev/guide/improving-performance#test-isolation

```

### `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-import.test.ts` → 0

`k7-import.log`

```text
 Test Files  1 passed (1)
      Tests  4 passed (4)
   Start at  08:09:13
   Duration  2.75s (tests 44%, import 41%, transform 16%)

```

### `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-settings.test.ts` → 0

`k7-settings.log`

```text
 Test Files  1 passed (1)
      Tests  6 passed (6)
   Start at  08:09:16
   Duration  3.35s (tests 45%, import 39%, transform 15%)

```

### `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-workflow.test.ts` → 0

`k7-workflow.log`

```text
 Test Files  1 passed (1)
      Tests  10 passed (10)
   Start at  08:09:20
   Duration  5.63s (tests 69%, import 20%, transform 11%)

```

### `NL_REPLAY=strict pnpm build` → 0

`build.log`

```text
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-700-normal-D4PLyfcv.woff              1,605.44 kB
../../apps/desktop/out/renderer/assets/index-1SzI_3pi.css                                            218.19 kB
../../apps/desktop/out/renderer/assets/index-BNSZ8_gN.js                                           1,696.87 kB
✓ built in 2.87s
```

### `NL_REPLAY=strict pnpm check:boundaries` → 0

`boundaries.log`

```text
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

## 首轮失败与修正

- `NL_REPLAY=strict pnpm check` 初次 exit 1：127 文件中 4 文件 9 项失败、1731 项通过，未隐藏错误。旧 K6 6 项：对未明配策略的合规拦截过早整体停机，导致缺件索引、后继单图和试玩条件未被核验。现仅对 **未配置策略且 contentPolicyRevisionRequired** 的旧路径保留 needsAttention 和既有缺件核验，不批准、不写占位；显式策略仍须满足正式交付条件。`crew/workflow/steps/paint.ts:565–601`。
- 联卷取消 1 项：copy 在写章节前误发；移到第一卷真正复制前，并在回调前后检查取消。`project/series/join.ts:139–149,299–309`。Markdown 1 项：底层提取以前只回标题和语言，扩出的作者破坏原返回；现在识别链在 `import/bootstrap/sources.ts:132` 显式启用作者，普通调用不改变结果。
- 事件组装 1 项：增加了真实 `crew.settingsChanged`，旧穷举断言漏项。仅在 `tests/unit/v8/assembly.test.ts:360` 增补这一项，保留原完整等值校验。未改 K6、联卷取消、Markdown 旧断言。
- 聚焦重跑 `NL_REPLAY=strict pnpm exec vitest run tests/unit/{m4-markdown,polish-import-resume-cancel}.test.ts tests/unit/v8/{assembly,k6-publication,k7-workflow,k7-import}.test.ts` → 0，6 文件 70/70；后续完整重跑结果见上。

## 逐项对照（32 项）

路径以 `packages/creator/src/` 为根；I、S、W 分别指 `tests/unit/v8/k7-import.test.ts`、`tests/unit/v8/k7-settings.test.ts`、`tests/unit/v8/k7-workflow.test.ts`。行号为本快照的真实源文件行号。**本卡只验 Creator 一侧**；没有把前端按钮、文字、原生 IPC 字符串或计划回显当作运行结果。

| 编号 | 实现 / 调用链 | 证据与边界 |
|---|---|---|
| C03 | `domain/series/index.ts:44–105`、`project/series/join.ts:132–144`、`import/bootstrap/creation.ts:47–74` | I:245–296 新建双卷，再按顺位插入第三卷，旧 ID 不变；章参与标记和越界拒绝后读取结果一致。只遍历工程 series.json，未跑 27 的安装包共存/拖拽。 |
| C04 | `domain/series/index.ts:96–157` | I:340–375 真实 Bible/剧本出场后按角色 ID 与作品集合去重，校验共享对象、部数、总数；未单独测仅靠图片 depicts 出场。 |
| C05 | `import/bootstrap/inspect.ts:21–63`、`import/bootstrap/sources.ts:58–151` | I:85–142 六份输入校验作者或 null、编码、语言、图章数、预览、parseRef，未回传封面或总字数，书库仍空。 |
| C06 | `contract/settings.ts:118–129`、`import/bootstrap/creation.ts:8–40`、`domain/settings/preferences.ts:66–83` | I:205–255 建档带精简选项；S:236–278、302–335 全局 condensed、作品覆盖、跟随全局与另一作品隔离；S:744–750 制片工具写回。 |
| C07 | `contract/settings.ts:123`、`app/host/crew-bridge.ts:171–186` | I:253–255、S:242–248、271、302–309 实测 4K 与 2K 跟随；不代表对真实图像供应商做了尺寸验收。 |
| C27 | `contract/settings.ts:145–155`、`config/resolve.ts:382–390` | S:168–202 含 1.75 倍、字号、跳已读、全屏与透明度的保存重开；无音量/固定间隔，重置倍率 1。未运行播放器。 |
| C31 | `app/handlers/settings.ts:33–198`、`infra/config/role-model.ts:434–516`、`app/host/crew-bridge.ts:91–113` | S:347–443 七职务独立常规/快速、差分画师不串普通，提示与许可来源/恢复；S:460–521 职责、跨供应商步骤、能力问题；S:714–735、789–797、872–876 实际出站模型与重启调度。 |
| C32 | `crew/roles/index.ts:91–121`、`app/handlers/sessions.ts:179–184,326`、`crew/workflow/scheduler.ts:763–820` | S:359–360、393–404、714–738 检查工具公开名单、越权请求未改规则；S:859–887 正式写作请求 tools 为空且真实 .nvs 含新句。W:408 只读检查工具也为空。 |
| C28 | `domain/settings/plan.ts:214–237`、`crew/workflow/steps/review.ts:129–164,235–270` | W:184–186、213–220 和 S:460–471 验首次+返修，可超 20；W:477–518 零次返修仍首次，缺结论/退修不发布，仅成功 review_submit 放行。 |
| C29 | `domain/settings/plan.ts:112–116,292–302`、`crew/workflow/steps/check/custom.ts:118–138`、`crew/workflow/asset-pool/placeholder.ts:44–77`、`crew/workflow/steps/paint.ts:520–601` | W:222–226、257–262、420–443 仅章节绘图可选占位，检查实交通过才给 keep_valid，改章修订后收回且拒绝；W:544–599 停等时 DB 无内容/回执、媒体文件清单不增且无发布；占位时校验真实 WebP、SHA 和回执一致后才推进。未单独跑 keep_valid 无变化的第二次队列复用。 |
| C30 | `app/handlers/workflow.ts:76–119,139–176,277–328`、`domain/settings/engine.ts:149–177,306–354` | W:158–186、239–294 三内置与自存方案完整往返，未另存修改的具体步骤差异与重用清除。 |
| B03 | `contract/workflow.ts:147–159`、`app/handlers/work-settings.ts:106–113`、`app/host/crew-bridge.ts:143–167` | S:271、302–335 稀疏覆盖/可继承字段；S:575–578、721–725 规则和编剧写入不串作、不写全局；I:246–249、364–366 画风引用和名称为本作数据。未单跑构造非法 followGlobal 名称的输入。 |
| B04 | `app/handlers/workflow.ts:47–70`、`domain/settings/presets.ts:14–44` | W:168–174、212、321–351 五项组合按目录/插图、画风/角色、首章映射；默认启动实际先等目录，后等插图，不是同时常驻五个事项。 |
| B05 | `app/handlers/workflow.ts:54–60`、`domain/settings/presets.ts:14–44,85–111` | W:296–368 同含图 EPUB 进两条真实运行链：默认确认目录后停筛图；自动分支核对两项 screenedBy、画风和发布结果。 |
| R:597 | `import/bootstrap/inspect.ts:66–90`、`import/bootstrap/sources.ts:181–237` | I:185–196、245、273–279 三个候选中取两份逆序传入，验证顺序与建档，再插入第三卷；没有模拟 30 的拖放手势。 |
| R:598 | `app/host/import.ts:60–85,119–143`、`project/series/join.ts:263–310` | I:166–181 扫描 PDF 明确 no_extractable_text、歧义候选概率；I:218–262 四阶段、copy 时中止、目录无残留、工程定位。另见 `tests/unit/polish-import-resume-cancel.test.ts:189–279` 联卷中途取消与回滚。 |
| R:601 | `import/bootstrap/inspect.ts:112–136`、`import/bootstrap/create-project.ts:284,339`、`app/host/import.ts:140–156` | I:143–164 删除原文仍可建档、放弃工程和解析后再用返回 not_found；I:235–252 取消后重启、原文已删，用 parseRef 续办并读回草稿。未验 13/35 书库事项界面。 |
| R:602 | `contract/settings.ts:133`、`app/host/config.ts:64` | S:153–156、195–203 三态逐一保存，损坏 JSON 显式报错且原文件未被静默覆盖，显式重置后 ask。 |
| R:603 | 仓库根 `apps/desktop/src/preload/index.ts:244–245` → `apps/desktop/src/main/index.ts:479–496`（只读已有实现） | **部分／未单独验证**：S:209–234 只有静态断言，核对 invoke/handle、源代码、许可、第三方许可及更新动作。不等价于点通四入口，未调用外部更新或浏览器。 |
| R:604 | `contract/config-schema.ts:60–69,112`、`config/store.ts:240–242,387` | S:176–193 文本并发 7、图片并发 3、重试 2、single/detail 独立持久化；未压测真实并发吞吐或放大算法。 |
| R:605 | `app/handlers/work-settings.ts:96–218`、`crew/workflow/steps/review.ts:217` | S:253–301、310–330 手动主色→清空、传入 CSS 并核实 perChar 回读、两检查均关闭时停审稿、只开文风恢复审稿、事件修订和拒绝后无半写；未验渲染取色像素。 |
| R:606 | `app/handlers/crew.ts:114–205` | S:524–591 实际编辑首章，按编辑结果新增、查询、跨章/跨作隔离、更新禁用及移除全组/职务/章规则。 |
| R:624 | `contract/settings.ts:145–155` | **部分／未单独验证**：S:168–194 仅 Creator 默认值的往返。快存/快读、隐藏界面、已读标记、缩略图、实际播放效果属于 27/40，不在本快照内。 |
| S11 | `app/host/import.ts:119–143`、`import/wizard/join.ts:147–213` | I:85–164 五格式实读并在源移除后建档；I:261–296 真实 TXT 加入、顺位及越界；I:377–394 录制/严格回放到目录门禁。没有对五种格式逐一再测加入系列。 |
| S12 | `import/bootstrap/sources.ts:127–176`、`infra/import/parsers/epub/index.ts:490–491` | I:108–110、120–151 两种 EPUB 图数 0/2 与建档相符；W:296–368 继续处理两张原图。 |
| S10 | `config/preflight-compute.ts:166,284–325`、`crew/workflow/plan/dispatch.ts:48–90`、`app/handlers/sessions.ts:93–132,658,792` | S:490–521 预检角色/步骤来源、模型、缺能力与动作；S:714–738、784–797、872–887 直聊常规/快速及重开后的步骤实际派发。恢复与发送共用 prepareSessionTurn，未另测真实中断后的快速档保留。 |
| S16 | `domain/settings/preferences.ts:19–95`、`app/handlers/settings.ts:209–341` | S:236–335 双作品覆盖与回退、旧修订拒绝；S:411–471 追加提示、工具、职责重置；S:721–725、798–801 编剧本作与全局隔离且重开保留。 |
| S23 | `app/handlers/crew.ts:134–188` | S:524–557 通过 editor.open/editLine 的实际新内容“石桥”创建作品规则，S:568–591 分范围读取、修改和删除。没有自动抽取模型或页面操作。 |
| S17 | `app/handlers/workflow.ts:139–176,277–328`、`crew/tools/workflow/plan.ts:230–265` | W:154–294 切换四类预设，计划/预设都拒绝非法依赖，计划拒绝过期修订；S:750–786 检查制片工具写入/拒绝路径。 |
| S18 | `crew/workflow/scheduler.ts:556–612`、`crew/workflow/plan/dispatch.ts:15–47` | W:379–412 单章写作/审稿关闭，两个步骤实际执行，读取 disabled/其他章无该步骤/队列 done。 |
| S19 | `crew/workflow/steps/check/custom.ts:23–41,68–138,148–212`、`domain/settings/receipts.ts:15` | W:401–420 两个独立实例读真实原文/剧本和前一结论，重启仍分别取到；W:459–474 缺判定重试两次后显式失败不发布。 |
| S20 | `crew/workflow/plan.ts:321`、`crew/workflow/scheduler.ts:614–658` | W:521–540 实际 chapter_publish 后出现 checkpoint，首章已发布、步骤 waiting、次章未发布也未启动写作。 |

## 授权扩围、共用文件与所有路径

原线程扩围依据：p1797287858000719、p1797287968382749；出图三处 p1797288536430749。保留项目原分层落点，未改 `.workflow`、`packages/ui`、`packages/format`、`packages/player`、`apps/desktop`、分享和画风库；未动 61 的单图恢复、请求阻塞、执行/资产域或 crew/tools/art。共用文件下列行为限于 22：

- `crew/workflow/scheduler.ts` 除导入外，基线 :553–657、:713–808 各相关 hunk，落点 `runChapterWriteAndReview` :556、新 `runChapterPhase` :567、`runChapterDirectPaintAndPublish` :614、`runRoleTurn` :692；负责章节阶段分派与职务装配。未改启动恢复、硬停和排队。
- `crew/workflow/steps/helpers.ts` 除导入外仅 `computeWorkflowStepHash`，基线 :321–390 的职务/模型、编剧设置与许可部分，新 :327–401。
- `crew/workflow/steps/paint.ts` 基线 :519、:523、:553 附近的 chapter_paint，新 :520–534、:565–601。未触碰基线 :306–350 的单图恢复。配套 `crew/workflow/asset-pool/types.ts:29` 可选 failurePolicy、`crew/workflow/asset-pool/placeholder.ts:42–59` 写入前拦停。
- 旧 app/host、app/handlers、config、contract 用于真实注册、模型/工具设置与事件；crew/tools/workflow 及旧 plan/review 是生产执行入口；domain/project/source-import、infra/import/parsers、project/series 对应实际解析、跨卷建档、索引及回滚。
- 两个静态工作流样例 `tests/fixtures/agent-crew-onboarding-w3/fixture.ts:175`、`tests/fixtures/agent-crew-ui/fixture.ts:166` 按实际职务填入步骤所需必填字段，不把生产字段降成可选。`tests/unit/agent-crew-w2-e2e.test.ts:195–248,1584–1588,2080–2081,2693–2701,2828–2836,2913–2917` 仅调离线应答路由，按实际场景 ID 读剧本、交审稿/演出工具与无工具落笔响应，并增加空工具断言；原实质断言未删减。事件组装测试见首轮修正。

### 扩围 / 既有（44）

```text
packages/creator/src/app/handlers/crew.ts
packages/creator/src/app/handlers/dto.ts
packages/creator/src/app/handlers/index.ts
packages/creator/src/app/handlers/sessions.ts
packages/creator/src/app/handlers/types.ts
packages/creator/src/app/handlers/work-settings.ts
packages/creator/src/app/host/config.ts
packages/creator/src/app/host/crew-bridge.ts
packages/creator/src/app/host/import.ts
packages/creator/src/app/host/runtime.ts
packages/creator/src/app/runtime.ts
packages/creator/src/config/preflight-compute.ts
packages/creator/src/config/resolve.ts
packages/creator/src/config/store.ts
packages/creator/src/contract/config-preflight.ts
packages/creator/src/contract/config-schema.ts
packages/creator/src/contract/crew.ts
packages/creator/src/contract/models.ts
packages/creator/src/contract/sessions.ts
packages/creator/src/crew/tools/workflow/params.ts
packages/creator/src/crew/tools/workflow/plan.ts
packages/creator/src/crew/tools/workflow/presets.ts
packages/creator/src/crew/tools/workflow/settings.ts
packages/creator/src/crew/tools/workflow/types.ts
packages/creator/src/crew/workflow/asset-pool/placeholder.ts
packages/creator/src/crew/workflow/asset-pool/types.ts
packages/creator/src/crew/workflow/plan.ts
packages/creator/src/crew/workflow/scheduler.ts
packages/creator/src/crew/workflow/steps/helpers.ts
packages/creator/src/crew/workflow/steps/paint.ts
packages/creator/src/crew/workflow/steps/review.ts
packages/creator/src/crew/workflow/steps/types.ts
packages/creator/src/domain/project/source-import.ts
packages/creator/src/infra/import/parsers/docx.ts
packages/creator/src/infra/import/parsers/epub/index.ts
packages/creator/src/infra/import/parsers/markdown.ts
packages/creator/src/infra/import/parsers/pdf.ts
packages/creator/src/infra/import/parsers/types.ts
packages/creator/src/project/series/crew-seed.ts
packages/creator/src/project/series/join.ts
tests/fixtures/agent-crew-onboarding-w3/fixture.ts
tests/fixtures/agent-crew-ui/fixture.ts
tests/unit/agent-crew-w2-e2e.test.ts
tests/unit/v8/assembly.test.ts
```

### 原白名单 / 新增（19）

```text
packages/creator/src/app/handlers/series.ts
packages/creator/src/app/handlers/settings.ts
packages/creator/src/contract/series.ts
packages/creator/src/contract/settings.ts
packages/creator/src/crew/workflow/plan/dispatch.ts
packages/creator/src/crew/workflow/steps/check/custom.ts
packages/creator/src/domain/series/index.ts
packages/creator/src/domain/settings/engine.ts
packages/creator/src/domain/settings/index.ts
packages/creator/src/domain/settings/plan.ts
packages/creator/src/domain/settings/preferences.ts
packages/creator/src/domain/settings/presets.ts
packages/creator/src/domain/settings/receipts.ts
packages/creator/src/import/bootstrap/creation.ts
packages/creator/src/import/bootstrap/inspect.ts
packages/creator/src/infra/config/role-model.ts
tests/unit/v8/k7-import.test.ts
tests/unit/v8/k7-settings.test.ts
tests/unit/v8/k7-workflow.test.ts
```

### 原白名单 / 既有（12）

```text
packages/creator/src/app/handlers/workflow.ts
packages/creator/src/contract/import.ts
packages/creator/src/contract/workflow.ts
packages/creator/src/crew/roles/index.ts
packages/creator/src/crew/roles/model-resolver.ts
packages/creator/src/import/bootstrap/create-project.ts
packages/creator/src/import/bootstrap/crew-bootstrap.ts
packages/creator/src/import/bootstrap/revise-project.ts
packages/creator/src/import/bootstrap/sources.ts
packages/creator/src/import/bootstrap/types.ts
packages/creator/src/import/wizard/join.ts
packages/creator/src/infra/config/index.ts
```
