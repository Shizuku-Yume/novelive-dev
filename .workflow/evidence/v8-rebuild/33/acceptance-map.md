# 33 · 制作台、队列、会话和制作组

基线：`Shizuku-Yume/novelive-dev@697f94c937f28a313dceb519a7b0e455d739c828`。仅 33；没有推仓、没有修改 creator，也没有访问真实模型。
实跑范围：Chromium + Vite + 仓库 dev-bridge + 真实 creator worker；真实导入作品、读写会话与队列、回读数据。仅模型使用仓库 W4 本地离线端点，拒绝/延迟用本机 HTTP 服务，未接管 IPC，未伪造 creator 响应。
两条 Chromium 行为用例退出 0。真实 Electron 两条均为 1：启动进程创建单实例 socket 被系统拒绝，未执行页面断言。不能把替代路径计作 Electron 通过。视觉签收与真实桌面复验留本机。

## 交付与边界
- 33.patch：42 files changed, 4877 insertions(+), 105 deletions(-)。git diff --binary 对基线；排除证据目录。git diff --check、独立干净索引 git read-tree、git apply --cached --check --binary、实际应用后重新导出并 cmp，均退出 0。
- 33-shots.zip：19 屏 × 三个尺寸（1280×800、1440×900、1920×1080）× 亮暗，共 114 张原始 PNG。后缀为 `-{1280,1440,1920}-{light,dark}.png`。Playwright 读取图片尺寸，压缩后用 PNG 头和 ZIP CRC 再验。表内截图证明相关状态；瞬态动作以列出的断言和重新读取结果为准。
- 复用现有 kit，未新增原语，未改 DESIGN.md；30 的 FileDrop 扩展没有被 33 引用，无“待 30 合入后改用 kit”项。除三个 feature 和对应四语资源外：main.tsx 挂会话与队列/制作台选作，routes/registry.ts 注册制作台，shell/V8Shell.tsx 守卫 Esc，locales/index.ts 登记 sessions；两份 spec 共用 support/studio{,-client,-web}.ts，仅用于实测。与 30 合入时保留双方的壳入口。
- “导出与分享”当前展示真实可导出章节；本卡不实现打包页。预检定位成员模型设置，不代替全局供应商配置。失败项到实际会话，不代替素材编辑页。player-chat 系列图是在制作台打开真实会话，不是尚未合入的播放器。
- 非批量决定没有在本卡复制专门选图画布；本卡实证的是整批返工、回执与草稿绑定。未截取真实模型画面；图中样例均为离线夹具。

## 原卡 14 项对账

| 任务 / 结果 | 实现（补丁后） | 断言 | 截图前缀 |
|---|---|---|---|
| 1 合并 33+34：两条 spec 同一入口；缺桌面实跑及下列分支 | `tests/e2e-v8/support/studio.ts:26` | `tests/e2e-v8/studio.spec.ts:9`、`tests/e2e-v8/sessions.spec.ts:8` | studio、sessions |
| 2 kit、壳、工程夹具 | `packages/ui/src/main.tsx:82`、`packages/ui/src/routes/registry.ts:9`、`packages/ui/src/shell/V8Shell.tsx:87`、`tests/e2e-v8/support/studio.ts:45` | `tests/e2e-v8/support/studio.ts:47`、`tests/e2e-v8/support/studio.ts:55` | studio-preflight |
| 3 T2 页头、流程、作品/卷、ChapterNav、制片输入与快捷键。缺导出页联调 | `packages/ui/src/features/studio/Studio.tsx:189`、`packages/ui/src/features/studio/Studio.tsx:374`、`packages/ui/src/features/studio/Studio.tsx:394`、`packages/ui/src/features/studio/Studio.tsx:498`、`packages/ui/src/features/studio/Studio.tsx:120`、`packages/ui/src/features/sessions/ProducerDock.tsx:10` | `tests/e2e-v8/studio.spec.ts:29`、`tests/e2e-v8/studio.spec.ts:81`、`tests/e2e-v8/sessions.spec.ts:40`、`tests/e2e-v8/sessions.spec.ts:86` | studio、studio-preflight、studio-chain |
| 4 事项回读、步骤链与操作、预检、重试、优先及返工 | `packages/ui/src/features/studio/Studio.tsx:281`、`packages/ui/src/features/studio/Studio.tsx:414`、`packages/ui/src/features/studio/ChapterChain.tsx:29`、`packages/ui/src/features/studio/ChapterChain.tsx:229`、`packages/ui/src/features/studio/StudioDialog.tsx:31` | `tests/e2e-v8/studio.spec.ts:33`、`tests/e2e-v8/studio.spec.ts:92`、`tests/e2e-v8/studio.spec.ts:136`、`tests/e2e-v8/studio.spec.ts:169`、`tests/e2e-v8/studio.spec.ts:245`、`tests/e2e-v8/studio.spec.ts:186` | studio-preflight、studio-chain、proposal |
| 5 停止后释放迟到出图，回读章状态与请求数未变；停止时批准为 held。缺恢复单章独立点击断言 | `packages/ui/src/features/studio/Studio.tsx:362`、`packages/ui/src/features/studio/ChapterChain.tsx:209`、`packages/ui/src/features/sessions/Timeline.tsx:117` | `tests/e2e-v8/studio.spec.ts:205`、`tests/e2e-v8/studio.spec.ts:226`、`tests/e2e-v8/studio.spec.ts:282`、`tests/e2e-v8/studio.spec.ts:283` | queue-running、queue-interrupted、proposal-held |
| 6 真实槽、停机原因、等待/异常/停止、排序、排到下一位、立即切换；排序实测为手柄 Alt+↑，缺鼠标拖拽分支 | `packages/ui/src/features/queue/QueuePage.tsx:84`、`packages/ui/src/features/queue/QueuePage.tsx:224`、`packages/ui/src/features/queue/QueuePage.tsx:96`、`packages/ui/src/features/queue/QueuePage.tsx:284` | `tests/e2e-v8/studio.spec.ts:107`、`tests/e2e-v8/studio.spec.ts:177`、`tests/e2e-v8/studio.spec.ts:306`、`tests/e2e-v8/studio.spec.ts:309` | queue、queue-waiting、queue-running、queue-stopped |
| 7 真实入口：缺 Electron，已跑相同行为 Chromium 分支 | `tests/e2e-v8/support/studio.ts:35`、`tests/e2e-v8/support/studio-web.ts:13`、`tests/e2e-v8/support/studio.ts:117` | `tests/e2e-v8/studio.spec.ts:220`、`tests/e2e-v8/sessions.spec.ts:177` | studio、sessions |
| 8 kit/令牌、四语键与占位符及不可见机器码。缺全界面逐语视觉复核 | `packages/ui/src/locales/index.ts:29`、`packages/ui/src/features/studio/Studio.tsx:407`、`packages/ui/src/features/sessions/presentation.ts:3` | `tests/unit/m5-locales.test.ts:17`、`tests/unit/m5-locales.test.ts:38`、`tests/e2e-v8/support/studio.ts:57` | studio、queue、sessions |
| 9 真成员、切换分组、卷/资产域折叠、设置往返。缺逐域穷举 | `packages/ui/src/features/studio/Crew.tsx:54`、`packages/ui/src/features/sessions/host.ts:35`、`packages/ui/src/features/sessions/SwitchList.tsx:44`、`packages/ui/src/features/sessions/SwitchList.tsx:70`、`packages/ui/src/features/sessions/Sessions.tsx:234` | `tests/e2e-v8/sessions.spec.ts:53`、`tests/e2e-v8/sessions.spec.ts:68`、`tests/e2e-v8/sessions.spec.ts:136` | sessions、player-chat |
| 10 芯片可移除、引用、@收件人、跨作会话稿和原决定不漂移 | `packages/ui/src/features/sessions/Draft.tsx:107`、`packages/ui/src/features/sessions/Draft.tsx:202`、`packages/ui/src/features/sessions/Draft.tsx:294`、`packages/ui/src/features/sessions/Draft.tsx:130` | `tests/e2e-v8/sessions.spec.ts:89`、`tests/e2e-v8/sessions.spec.ts:99`、`tests/e2e-v8/sessions.spec.ts:155`、`tests/e2e-v8/sessions.spec.ts:233`、`tests/e2e-v8/sessions.spec.ts:327` | player-chat、sessions-oral |
| 11 时间线、合并只读、思考时长、差异、回执无撤销。缺动作合并、前后图及计时的专项断言 | `packages/ui/src/features/sessions/Timeline.tsx:237`、`packages/ui/src/features/sessions/Timeline.tsx:265`、`packages/ui/src/features/sessions/Timeline.tsx:321`、`packages/ui/src/features/sessions/Timeline.tsx:84` | `tests/e2e-v8/sessions.spec.ts:72`、`tests/e2e-v8/sessions.spec.ts:82`、`tests/e2e-v8/studio.spec.ts:201`、`tests/e2e-v8/studio.spec.ts:226` | proposal、proposal-held、sessions-oral |
| 12 附件/引用单发、预览移除、运行中插话、停止、拒绝与仅尾轮重试。缺出图中两档的独立实测 | `packages/ui/src/features/sessions/Draft.tsx:177`、`packages/ui/src/features/sessions/Draft.tsx:246`、`packages/ui/src/features/sessions/Draft.tsx:326`、`packages/ui/src/features/sessions/Sessions.tsx:218`、`packages/ui/src/features/sessions/Timeline.tsx:194`、`packages/ui/src/features/sessions/Timeline.tsx:305` | `tests/e2e-v8/sessions.spec.ts:99`、`tests/e2e-v8/sessions.spec.ts:304`、`tests/e2e-v8/sessions.spec.ts:385`、`tests/e2e-v8/sessions.spec.ts:404`、`tests/e2e-v8/sessions.spec.ts:429` | sessions-preview、sessions-stopped、sessions-error |
| 13 面板不挤压、无模态遮罩、展开高度及最大化同底色 | `packages/ui/src/features/sessions/Sessions.tsx:248`、`packages/ui/src/features/sessions/Draft.tsx:338` | `tests/e2e-v8/sessions.spec.ts:57`、`tests/e2e-v8/sessions.spec.ts:58`、`tests/e2e-v8/sessions.spec.ts:122`、`tests/e2e-v8/sessions.spec.ts:132` | player-chat、player-chat-max |
| 14 恢复表见下；缺依赖未合入页面的端到端与下列未证分支 | `packages/ui/src/features/studio/api.ts:20`、`packages/ui/src/features/sessions/Sessions.tsx:58` | `tests/e2e-v8/studio.spec.ts:9`、`tests/e2e-v8/sessions.spec.ts:8` | studio-skip、sessions-oral、queue-interrupted |

## 恢复表细分

| 任务 / 结果 | 实现（补丁后） | 断言 | 截图前缀 |
|---|---|---|---|
| C08 流程 / 步骤 / 制作槽 | `packages/ui/src/features/studio/api.ts:20`、`packages/ui/src/features/studio/ChapterChain.tsx:29`、`packages/ui/src/features/queue/QueuePage.tsx:219` | `tests/e2e-v8/studio.spec.ts:27`、`tests/e2e-v8/studio.spec.ts:169`、`tests/e2e-v8/studio.spec.ts:309` | studio-chain、queue |
| C21 事项 + 失败尝试 + 候选组 | `packages/ui/src/features/studio/Studio.tsx:285`、`packages/ui/src/features/studio/Studio.tsx:286` | `tests/e2e-v8/studio.spec.ts:155`、`tests/e2e-v8/studio.spec.ts:156` | studio |
| C01 Anchor、Focus、真实成员交付 | `packages/ui/src/features/sessions/host.ts:70`、`packages/ui/src/features/sessions/Draft.tsx:107` | `tests/e2e-v8/sessions.spec.ts:53`、`tests/e2e-v8/sessions.spec.ts:79`、`tests/e2e-v8/sessions.spec.ts:115` | player-chat |
| B07 / S26 切换两个决定不重绑；缺切造型跨屏 | `packages/ui/src/features/sessions/Draft.tsx:112`、`packages/ui/src/features/sessions/Sessions.tsx:203` | `tests/e2e-v8/sessions.spec.ts:234`、`tests/e2e-v8/sessions.spec.ts:231` | sessions-oral |
| B08 / S35 异步图片绑定原作原稿 | `packages/ui/src/features/sessions/Draft.tsx:177`、`packages/ui/src/features/sessions/Draft.tsx:185` | `tests/e2e-v8/sessions.spec.ts:324`、`tests/e2e-v8/sessions.spec.ts:338` | sessions-preview |
| R:608 重试/重做/优先 | `packages/ui/src/features/studio/StudioDialog.tsx:58`、`packages/ui/src/features/studio/StudioDialog.tsx:84`、`packages/ui/src/features/studio/ChapterChain.tsx:229` | `tests/e2e-v8/studio.spec.ts:92`、`tests/e2e-v8/studio.spec.ts:241`、`tests/e2e-v8/studio.spec.ts:245` | studio-chain、proposal |
| R:609 等待、继续、停止 | `packages/ui/src/features/queue/QueuePage.tsx:158`、`packages/ui/src/features/studio/Studio.tsx:364`、`packages/ui/src/features/queue/QueuePage.tsx:149` | `tests/e2e-v8/studio.spec.ts:266`、`tests/e2e-v8/studio.spec.ts:282`、`tests/e2e-v8/studio.spec.ts:177` | queue、queue-interrupted |
| R:620 会话、预览、失败恢复、提案；缺文本与图片差异选择的专项断言 | `packages/ui/src/features/sessions/Draft.tsx:366`、`packages/ui/src/features/sessions/Timeline.tsx:319`、`packages/ui/src/features/sessions/Timeline.tsx:194` | `tests/e2e-v8/sessions.spec.ts:293`、`tests/e2e-v8/sessions.spec.ts:429`、`tests/e2e-v8/studio.spec.ts:201` | sessions-preview、sessions-error、proposal |
| S18 单章跳步，邻章不受影响 | `packages/ui/src/features/studio/ChapterChain.tsx:67` | `tests/e2e-v8/studio.spec.ts:58`、`tests/e2e-v8/studio.spec.ts:65`、`tests/e2e-v8/studio.spec.ts:71` | studio-skip |
| S31 排队中停机，真实槽不再可调度 | `packages/ui/src/features/queue/QueuePage.tsx:151` | `tests/e2e-v8/studio.spec.ts:116`、`tests/e2e-v8/studio.spec.ts:126` | queue-stopped |
| S24 后续章讨论；缺 40/47 播放中联动 | `packages/ui/src/features/studio/ChapterChain.tsx:266`、`packages/ui/src/features/sessions/Sessions.tsx:248` | `tests/e2e-v8/sessions.spec.ts:113`、`tests/e2e-v8/sessions.spec.ts:57` | player-chat |
| S27 图片序号不能批准整批 | `packages/ui/src/features/sessions/Draft.tsx:240` | `tests/e2e-v8/sessions.spec.ts:204`、`tests/e2e-v8/sessions.spec.ts:227` | sessions-oral |
| S28 跨页口头批准原稿，另一提案仍未处理；缺退回产生新版的跨屏路径 | `packages/ui/src/features/sessions/Draft.tsx:107`、`packages/ui/src/features/sessions/Draft.tsx:240`、`packages/ui/src/features/sessions/Sessions.tsx:57` | `tests/e2e-v8/sessions.spec.ts:251`、`tests/e2e-v8/sessions.spec.ts:237` | sessions-oral |
| S33 拒绝不明的尾轮禁止再发，明确拒绝后仅恢复选定会话 | `packages/ui/src/features/sessions/Timeline.tsx:194`、`packages/ui/src/features/sessions/Sessions.tsx:193` | `tests/e2e-v8/sessions.spec.ts:404`、`tests/e2e-v8/sessions.spec.ts:429`、`tests/e2e-v8/sessions.spec.ts:432` | sessions-stopped、sessions-error |

## 命令及末尾输出

环境：Linux / Node 24.22.3 / pnpm 12.21.0。先执行独立 boundaries 和 stylelint，再完整执行 `NL_REPLAY=strict pnpm check && pnpm build`。首次 check 在 m5-locales 报错（1 个硬编码分隔符、2 个废弃键）；移除后 locale 测试 7/7，再跑完整套件。Biome 仍打印仓库 warnings / infos，不算零警告。

### boundaries · exit 0

```text
$ pnpm check:boundaries
  ui-shell-private-import                    0       0  OK
  ui-components-private-import               0       0  OK
  ui-kit-private-import                      0       0  OK
  ui-cycle-runtime-edges                     0       0  OK
  ui-cycle-all-edges                         0       0  OK
  max-file-lines                             0       0  OK
```

### stylelint · exit 0

```text
$ pnpm exec stylelint 'packages/ui/src/**/*.css'
（无标准输出或错误输出）
```

### locales · exit 0

```text
$ pnpm exec vitest run tests/unit/m5-locales.test.ts
 Test Files  1 passed (1)
      Tests  7 passed (7)
   Start at  09:17:39
   Duration  1.10s (import 79%, transform 14%, tests 7%)
```

### check · exit 0

```text
$ NL_REPLAY=strict pnpm check

 Test Files  131 passed (131)
      Tests  1773 passed (1773)
   Start at  09:19:50
   Duration  78.60s (tests 78%, import 20%, transform 1%)
```

### build · exit 0

```text
$ pnpm build
../../apps/desktop/out/renderer/assets/noto-sans-sc-chinese-simplified-500-normal-CtDGG6sn.woff    1,575.14 kB
../../apps/desktop/out/renderer/assets/noto-sans-sc-chinese-simplified-700-normal-CDPtaw17.woff    1,586.93 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-400-normal-Cz5vNlQ5.woff              1,588.12 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-500-normal-CaN3BSiH.woff              1,596.72 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-700-normal-D4PLyfcv.woff              1,605.44 kB
../../apps/desktop/out/renderer/assets/index-CU2BCZZF.css                                            223.81 kB
../../apps/desktop/out/renderer/assets/index-CbFAkHAq.js                                           1,825.02 kB
✓ built in 3.02s
```

真实 Electron 按卡调用（未设置 NL_STUDIO_WEB）。两条分别启动、分别保存退出码。

### electron-studio · exit 1

```text
$ NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/33/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/studio.spec.ts
Error: electron.launch: Process failed to launch!
- [pid=3339][err] [3339:1215/092127.718981:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
- [pid=3339] <process did exit: exitCode=null, signal=SIGTRAP>
  1 failed
    tests/e2e-v8/studio.spec.ts:9:1 › C08 / C21 / R608–609 / S31：真实看板、停机、队列与返工回执 ───────────────────
```

### electron-sessions · exit 1

```text
$ NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/33/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/sessions.spec.ts
Error: electron.launch: Process failed to launch!
- [pid=3468][err] [3468:1215/092130.450383:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
- [pid=3468] <process did exit: exitCode=null, signal=SIGTRAP>
  1 failed
    tests/e2e-v8/sessions.spec.ts:8:1 › C01 / R620 / S24 / B07 / B08：按对象讨论，草稿、附件和回执按会话归属 ───────────
```

Chromium 两个用例各自使用空 HOME / 独立数据目录；每个 spec 前启动一次服务，之后关闭，避免复用前一用例的离线模型绑定。服务通过仓库的 connectDevBridge 客户端与真实 worker 相连，Vite 端口 5333，WebSocket 8833，HTTP 8834。

```sh
NL_REPLAY='' node --import tsx tests/e2e-v8/support/studio-web.ts
# ➜  Local:   http://127.0.0.1:5333/
```

### studio · exit 0

```text
$ NL_STUDIO_WEB=http://127.0.0.1:5333 NL_CHROMIUM="$CHROMIUM_EXECUTABLE" NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/33/shots pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/studio.spec.ts
  ✓  1 tests/e2e-v8/studio.spec.ts:9:1 › C08 / C21 / R608–609 / S31：真实看板、停机、队列与返工回执 (30.0s)

  1 passed (30.9s)
```

### sessions · exit 0

```text
$ NL_STUDIO_WEB=http://127.0.0.1:5333 NL_CHROMIUM="$CHROMIUM_EXECUTABLE" NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/33/shots pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/sessions.spec.ts
  ✓  1 tests/e2e-v8/sessions.spec.ts:8:1 › C01 / R620 / S24 / B07 / B08：按对象讨论，草稿、附件和回执按会话归属 (29.7s)

  1 passed (30.9s)
```

## SHA-256

- `33.patch`：`a6b82fa5aa176c639fa9904b9c39fe6dc3c291f2da460ab12410e9fa93b80c4c`
- `33-shots.zip`：`b18f31ad422e0d5a7f0f4db3dc1c6a3bdbc56c76be2743dc7dd3fb9fc104991a`
