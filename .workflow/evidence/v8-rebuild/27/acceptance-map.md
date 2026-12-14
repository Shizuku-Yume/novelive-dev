# 27 · K7 画风库 / K8 分享包

基线：`0c03347217db410c0173be826d025f42757a68d9`（本次派单指定，非任务卡旧 SHA）。补丁：`27.patch`，39 个路径，SHA-256 `706f12a6977d5ca43434efe261acb894a66724e3f2ddd4c3b198ec42837cadbd`。未推仓、未合并。没有改 UI、任务 22/61 的逻辑或 `.workflow/`；不连接真实模型，不读取或解密凭据。

- **K7**：排除要求在条目及描述写入中持久化。选用时复制已确认样张、描述、排除要求与内容身份，仍需独立采用；采用走 09 正式写入并产生依赖过期、事件。反向存库只取已采用的正式样张，校验内容后另存文件，不回写作品。应用级分析仍可不打开工程运行。
- **K8**：预览固定实际字节、路径、逐章发布身份与资源清单；写出只按 manifestId 消费。未发布或发布素材缺失的章只留目录。包含原文时按可玩章逐段提取正文及可归属插图，不打包整本源文件、附件、候选或上传参考原图。查验绑定包内容摘要，仅发布新作与获批版本对，只给后者迁移存档；其余作品保持原安装及进度。另存重建独立作品、章节和发布身份，保留来源。同句异场不能混用，手动槽和总槽数不再限定 60/61。
- **桌面**：main/preload 与 host 契约同步。预览后导出传 manifestId；查验后安装传 packageId + approvedUpdates；新增 installed.outline。保留原书库“只装新作、无更新授权”入口，preload 仅给该空选择绑定同一路径已查验的包标识，主进程仍要求 packageId。未替 UI 任务实现勾选控件。
- **未验证**：Electron 45.4.1 在 Xvfb 下确实启动了进程，但 Chromium 在窗口创建前被环境禁止创建单实例套接字；未进入新用例的 preload 调用及断言。请在允许该套接字的桌面环境重跑下面的 host-share 和整套桌面命令。默认套件中另有 3 项在嵌套 Xvfb 打开本地套接字时中断。单元/集成结果不能代替这一步。

## 检查

Node 24.22.3，pnpm 12.21.0；命令均在基线隔离树运行。按任务卡共用 check / build 前缀，其余逐项单独记录。日志结尾的诊断数量未删，单项输出过长时截取最后若干行。

```text
$ NL_REPLAY=strict pnpm check
exit 0
Diagnostics not shown: 113.
Checked 1071 files in 446ms. No fixes applied.
Found 100 warnings.
Found 33 infos.
$ vitest run

 RUN  v5.1.1 <repo>


 Test Files  126 passed (126)
      Tests  1726 passed (1726)
   Start at  07:55:12
   Duration  68.40s (tests 78%, import 21%, transform 1%)
```

```text
$ NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-styles.test.ts
exit 0

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Start at  07:56:21
   Duration  2.41s (tests 44%, import 41%, transform 15%)
```

```text
$ NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k8-share.test.ts
exit 0

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Start at  07:56:23
   Duration  4.24s (tests 57%, import 29%, transform 14%)
```

```text
$ NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-styles.test.ts tests/unit/v8/k8-share.test.ts
exit 0

 Test Files  2 passed (2)
      Tests  6 passed (6)
   Start at  07:56:28
   Duration  4.03s (tests 51%, import 33%, transform 15%)
```

```text
$ pnpm build
exit 0
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-500-normal-CaN3BSiH.woff              1,596.72 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-700-normal-D4PLyfcv.woff              1,605.44 kB
../../apps/desktop/out/renderer/assets/index-1SzI_3pi.css                                            218.19 kB
../../apps/desktop/out/renderer/assets/index-D20HEpP9.js                                           1,689.52 kB
✓ built in 2.89s
```

```text
$ pnpm check:boundaries
exit 0
  creator-subdomain-index                   37      32  DOWN (-5)
  ui-components-private-import               0       0  OK
  ui-kit-private-import                      0       0  OK
  ui-cycle-runtime-edges                     0       0  OK
  ui-cycle-all-edges                         0       0  OK
  max-file-lines                             0       0  OK
```

```text
$ xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/host-share.spec.ts
exit 1
Error: electron.launch: Process failed to launch!
- [pid=3473][err] [3473:1215/075650.130385:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
- [pid=3473] <process did exit: exitCode=null, signal=SIGTRAP>
…
  1 failed
    tests/e2e-v8/host-share.spec.ts:8:1 › 真实 Desktop：冻结全系列、查验、安装目录版并只批准第一部更新 ───────────────────────
```

```text
$ xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts
exit 1
Error: electron.launch: Process failed to launch!
- [pid=3600][err] [3600:1215/075652.665908:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
- [pid=3600] <process did exit: exitCode=null, signal=SIGTRAP>
…
  5 failed
    tests/e2e-v8/host-share.spec.ts:8:1 › 真实 Desktop：冻结全系列、查验、安装目录版并只批准第一部更新 ───────────────────────
    tests/e2e-v8/kit.spec.ts:90:1 › kit controls: every primitive is interactive ───────────────────
    tests/e2e-v8/shell.spec.ts:13:2 › 真实入口：两步欢迎、书库和通知（no-preference） ───────────────────────────────
    tests/e2e-v8/shell.spec.ts:13:2 › 真实入口：两步欢迎、书库和通知（reduce） ──────────────────────────────────────
    tests/e2e-v8/shell.spec.ts:161:1 › 真实工程：创建系列及多卷，打开会话宿主，Esc 按层返回 ────────────────────────────────
  15 did not run
```

```text
$ NL_REPLAY=strict xvfb-run -a pnpm exec playwright test
exit 1
Error: electron.launch: Process failed to launch!
- [pid=164][err] [164:1215/075649.632263:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
- [pid=164] <process did exit: exitCode=null, signal=SIGTRAP>
Error: Xvfb exited (1) before reporting a display number: _XSERVTransSocketOpenCOTSServer: Unable to open socket for local
…
  11 failed
    [default] › tests/e2e/m0-lifecycle.spec.ts:12:1 › M0 creator lifecycle and protocol recovers an interrupted generation and confines cache images 
    [default] › tests/e2e/m0-lifecycle.spec.ts:116:1 › M0 creator lifecycle and protocol stops after three failed handshakes until manually restarted 
    [default] › tests/e2e/m0-lifecycle.spec.ts:180:1 › M0 hang detection surfaces the slow notice when the creator is stopped and recovers after restart 
    [default] › tests/e2e/m0-lifecycle.spec.ts:249:1 › M0 hang detection restart action in the slow notice restarts a wedged creator 
    [default] › tests/e2e/m0-shell.spec.ts:38:1 › M0 desktop shell renders the empty library and connects to a real creator 
    [default] › tests/e2e/m0-shell.spec.ts:76:1 › M0 desktop shell does not register debug commands without NL_E2E 
    [default] › tests/e2e/m1b-production-contract.spec.ts:15:1 › M1b fixed scene renders two host resources from the built Electron renderer 
    [default] › tests/e2e/m5-share-ui.spec.ts:12:1 › M5 share surfaces confirm overwrite after adding the package extension 
    [x11-wm] › tests/e2e/m4-single-instance.spec.ts:19:1 › M4 same-profile second instance exits and focuses the hidden original; distinct profiles remain independent 
    [x11-wm] › tests/e2e/m4-window-state.spec.ts:14:1 › M4 window bounds persist across launches and validate against the display 
    [x11-wm] › tests/e2e/m4-window-state.spec.ts:104:1 › M4 maximized state persists across launches 
  1 passed (9.9s)
```

```text
$ rg -n 'manualSaveSlots|maximum: 60|maxItems: 61' packages/creator/src/contract/player-progress.ts packages/player/src/{progress,contract}
exit 1
无匹配；rg 退出 1 表示检索未命中。
```

补丁核验（每步 exit 0，验证索引与工作树分离）：

```sh
git diff --check
git diff --binary 0c03347217db410c0173be826d025f42757a68d9 > ../27.patch
GIT_INDEX_FILE="$HOME/verify27-index" git read-tree HEAD
GIT_INDEX_FILE="$HOME/verify27-index" git apply --cached --check ../27.patch
git diff --binary 0c03347217db410c0173be826d025f42757a68d9 | cmp ../27.patch -
```

## 路径扩展

按原线程追加授权纳入下列旧路径，未修改独立服务或其他派单逻辑：

- 画风命令实际注册在现有 style-library 契约和 app host 模块；runtime 仅暴露对应作品的现有工程打开入口，没有另建作品会话。
- novelive 契约只同步安装目录与可玩计数；format/model 仅补画风、工作副本与来源标识。迁移复用既有复合身份和 Desktop 存档事务，无需改 format/playback 或存档存储实现。
- 受契约影响的回归测试与夹具同步：release 夹具实际执行预览及写出两步；codec 夹具为旧格式层的手工目录、坏包、路径和压缩测试准备显式输入，写出仍用真实 format 编码器，不参与生产清单。旧正式素材测试改验真实 K6 冻结日/夜图和替换后正式图的精确哈希集合，并断言过期提示。

共 20 个扩展路径：

- `packages/creator/src/app/host/style-library.ts`
- `packages/creator/src/app/runtime.ts`
- `packages/creator/src/contract/novelive.ts`
- `packages/creator/src/contract/style-library.ts`
- `packages/format/src/model/bible.ts`
- `packages/format/src/model/metadata.ts`
- `tests/fixtures/work-packages/codec.ts`
- `tests/fixtures/work-packages/release.ts`
- `tests/integration/m3-save.test.ts`
- `tests/integration/m5-archive.test.ts`
- `tests/integration/m5-saves.test.ts`
- `tests/unit/agent-crew-export-pure-player.test.ts`
- `tests/unit/m1b-player.test.ts`
- `tests/unit/m2-installed-uninstall.test.ts`
- `tests/unit/m3-contract.test.ts`
- `tests/unit/m5-package-contract.test.ts`
- `tests/unit/polish02-share-host.test.ts`
- `tests/unit/polish02-slice5.test.ts`
- `tests/unit/v8/assets-formal.test.ts`
- `tests/unit/vd16-installed-main-visual.test.ts`

## 行为与追溯对账

下列行号对应应用补丁后的文件。跨屏编号只列 27 所属运行时/数据部分；UI、系统窗口交互和跨屏验收由对应任务独立执行。涉及 host-share 的断言已写，真实 Electron 的执行中断如上。

| 行为 / 编号 | 实现 | 断言 |
| --- | --- | --- |
| 1 · 创建、描述省略保留与显式清空 | `packages/creator/src/contract/style-library.ts:144`<br>`packages/creator/src/style-library/commands.ts:249`<br>`packages/creator/src/style-library/store.ts:311` | `tests/unit/v8/k7-styles.test.ts:64`<br>`tests/unit/v8/k7-styles.test.ts:72`<br>`tests/unit/v8/k7-styles.test.ts:74`<br>`tests/unit/v8/k7-styles.test.ts:82` |
| 2 · 选择与正式采用分离，库脱钩、修订冲突 | `packages/creator/src/app/host/style-library.ts:36`<br>`packages/creator/src/app/host/style-library.ts:89`<br>`packages/creator/src/app/host/style-library.ts:109` | `tests/unit/v8/k7-styles.test.ts:321`<br>`tests/unit/v8/k7-styles.test.ts:326`<br>`tests/unit/v8/k7-styles.test.ts:335`<br>`tests/unit/v8/k7-styles.test.ts:339` |
| 3 · 正式画风反向存库、来源与变更通知 | `packages/creator/src/app/host/style-library.ts:151`<br>`packages/creator/src/style-library/store.ts:332` | `tests/unit/v8/k7-styles.test.ts:269`<br>`tests/unit/v8/k7-styles.test.ts:275`<br>`tests/unit/v8/k7-styles.test.ts:283`<br>`tests/unit/v8/k7-styles.test.ts:287` |
| 4 · 不开作品的逐图分析、失败重试及确认 | `packages/creator/src/style-library/commands.ts:262`<br>`packages/creator/src/style-library/commands-references.ts:51`<br>`packages/creator/src/style-library/commands-references.ts:84` | `tests/unit/v8/k7-styles.test.ts:110`<br>`tests/unit/v8/k7-styles.test.ts:142`<br>`tests/unit/v8/k7-styles.test.ts:176`<br>`tests/unit/v8/k7-styles.test.ts:191` |
| 5 · 冻结清单、失效、逐条字节，排除非清单内容 | `packages/creator/src/share/manifest.ts:165`<br>`packages/creator/src/share/manifest.ts:398`<br>`packages/creator/src/share/manifest.ts:417`<br>`packages/format/src/package/codec/export.ts:54` | `tests/unit/v8/k8-share.test.ts:116`<br>`tests/unit/v8/k8-share.test.ts:151`<br>`tests/unit/v8/k8-share.test.ts:182`<br>`tests/unit/v8/k8-share.test.ts:189`<br>`tests/unit/v8/k8-share.test.ts:193` |
| 5 · 包含原文只导出已发布章正文和归属插图 | `packages/creator/src/share/manifest.ts:55`<br>`packages/creator/src/share/manifest.ts:249` | `tests/unit/v8/k8-share.test.ts:108`<br>`tests/unit/v8/k8-share.test.ts:144`<br>`tests/unit/v8/k8-share.test.ts:195`<br>`tests/unit/v8/k8-share.test.ts:261` |
| 6 · 查验摘要、逐作批准、选择非法与查验失效 | `packages/creator/src/share/installed.ts:156`<br>`packages/creator/src/share/installed.ts:324`<br>`packages/creator/src/share/installed.ts:341`<br>`packages/creator/src/share/installed.ts:354`<br>`packages/creator/src/share/installed.ts:359` | `tests/unit/v8/k8-share.test.ts:438`<br>`tests/unit/v8/k8-share.test.ts:468`<br>`tests/unit/v8/k8-share.test.ts:476`<br>`tests/unit/v8/k8-share.test.ts:498` |
| 6 · 缺失、过期、占位，正式素材与封面计量 | `packages/creator/src/share/manifest.ts:144`<br>`packages/creator/src/share/manifest.ts:205`<br>`packages/creator/src/share/manifest.ts:218`<br>`packages/creator/src/share/manifest.ts:226`<br>`packages/creator/src/share/manifest.ts:319` | `tests/unit/v8/k8-share.test.ts:285`<br>`tests/unit/v8/k8-share.test.ts:295`<br>`tests/unit/v8/k8-share.test.ts:301`<br>`tests/unit/v8/k8-share.test.ts:326`<br>`tests/unit/v8/assets-formal.test.ts:693`<br>`tests/unit/v8/assets-formal.test.ts:708` |
| 7 · 完整目录、按发布读取、另存来源及占位 | `packages/creator/src/share/installed.ts:176`<br>`packages/creator/src/share/installed.ts:198`<br>`packages/creator/src/share/project.ts:106`<br>`packages/creator/src/share/index-release.ts:38`<br>`packages/creator/src/share/index-release.ts:118` | `tests/unit/v8/k8-share.test.ts:214`<br>`tests/unit/v8/k8-share.test.ts:222`<br>`tests/unit/v8/k8-share.test.ts:233`<br>`tests/unit/v8/k8-share.test.ts:244`<br>`tests/unit/v8/k8-share.test.ts:318`<br>`tests/unit/v8/k8-share.test.ts:530` |
| 8 · 移除上限及按章场句身份迁移 | `packages/creator/src/contract/player-progress.ts:28`<br>`packages/creator/src/contract/player-progress.ts:133`<br>`packages/player/src/progress/index.ts:14`<br>`packages/player/src/progress/index.ts:25`<br>`packages/player/src/progress/migrations/index.ts:51`<br>`apps/desktop/src/main/share.ts:165` | `tests/unit/v8/k8-share.test.ts:430`<br>`tests/unit/v8/k8-share.test.ts:431`<br>`tests/unit/v8/k8-share.test.ts:505`<br>`tests/unit/v8/k8-share.test.ts:509`<br>`tests/unit/m3-contract.test.ts:225` |
| 9 · main、preload、契约、操作进度与取消 | `packages/creator/src/contract/share.ts:129`<br>`apps/desktop/src/main/share.ts:120`<br>`apps/desktop/src/main/share.ts:157`<br>`apps/desktop/src/main/share.ts:304`<br>`apps/desktop/src/preload/index.ts:209`<br>`apps/desktop/src/preload/index.ts:245` | `tests/unit/polish02-share-host.test.ts:91`<br>`tests/unit/polish02-share-host.test.ts:175`<br>`tests/unit/polish02-share-host.test.ts:512`<br>`tests/e2e-v8/host-share.spec.ts:30`<br>`tests/e2e-v8/host-share.spec.ts:60`<br>`tests/e2e-v8/host-share.spec.ts:119`<br>`tests/e2e-v8/host-share.spec.ts:128` |
| C11 · 分类及色彩在单张参考图 | `packages/creator/src/style-library/commands-references.ts:51`<br>`packages/creator/src/contract/style-library.ts:71` | `tests/unit/v8/k7-styles.test.ts:110`<br>`tests/unit/v8/k7-styles.test.ts:114`<br>`tests/unit/v8/k7-styles.test.ts:116` |
| C12 · 三步、样本来源、确认后入库 | `packages/creator/src/style-library/commands.ts:262`<br>`packages/creator/src/style-library/commands-references.ts:84`<br>`packages/creator/src/style-library/commands.ts:305` | `tests/unit/v8/k7-styles.test.ts:176`<br>`tests/unit/v8/k7-styles.test.ts:191`<br>`tests/unit/v8/k7-styles.test.ts:197`<br>`tests/unit/v8/k7-styles.test.ts:208` |
| C13 · 排除词按序复制进本作 | `packages/creator/src/style-library/commands.ts:249`<br>`packages/creator/src/app/host/style-library.ts:68` | `tests/unit/v8/k7-styles.test.ts:72`<br>`tests/unit/v8/k7-styles.test.ts:82`<br>`tests/unit/v8/k7-styles.test.ts:321`<br>`tests/unit/v8/k7-styles.test.ts:335` |
| C14 · 自由创作复制正式样张不反写 | `packages/creator/src/app/host/style-library.ts:151`<br>`packages/creator/src/style-library/store.ts:332` | `tests/unit/v8/k7-styles.test.ts:275`<br>`tests/unit/v8/k7-styles.test.ts:283`<br>`tests/unit/v8/k7-styles.test.ts:286` |
| C03 · 系列、卷、作品、章及独立安装身份 | `packages/creator/src/share/manifest.ts:345`<br>`packages/creator/src/share/manifest.ts:371`<br>`packages/creator/src/share/installed.ts:176` | `tests/unit/v8/k8-share.test.ts:116`<br>`tests/unit/v8/k8-share.test.ts:214`<br>`tests/unit/v8/k8-share.test.ts:233`<br>`tests/e2e-v8/host-share.spec.ts:92` |
| C39 · 按类去重统计实际文件尺寸 | `packages/creator/src/contract/share.ts:39`<br>`packages/creator/src/share/manifest.ts:144` | `tests/unit/v8/k8-share.test.ts:294`<br>`tests/unit/v8/k8-share.test.ts:295`<br>`tests/unit/v8/assets-formal.test.ts:708` |
| C40 · 逐章发布状态、真实导出调用 | `packages/creator/src/share/manifest.ts:165`<br>`packages/creator/src/share/manifest.ts:237`<br>`apps/desktop/src/main/share.ts:128` | `tests/unit/v8/k8-share.test.ts:116`<br>`tests/unit/v8/k8-share.test.ts:184`<br>`tests/e2e-v8/host-share.spec.ts:37`<br>`tests/e2e-v8/host-share.spec.ts:95` |
| C41 · 新作、更新、当前、旧版及部分更新 | `packages/creator/src/share/installed.ts:134`<br>`packages/creator/src/share/installed.ts:359` | `tests/unit/v8/k8-share.test.ts:201`<br>`tests/unit/v8/k8-share.test.ts:401`<br>`tests/unit/v8/k8-share.test.ts:438`<br>`tests/unit/v8/k8-share.test.ts:491`<br>`tests/unit/v8/k8-share.test.ts:517` |
| C42 · 查验返回封面和四类素材统计 | `packages/creator/src/contract/share.ts:39`<br>`packages/creator/src/share/manifest.ts:319`<br>`packages/creator/src/share/installed.ts:134` | `tests/unit/v8/k8-share.test.ts:201`<br>`tests/unit/v8/k8-share.test.ts:295`<br>`tests/unit/v8/k8-share.test.ts:296`<br>`tests/unit/v8/k8-share.test.ts:301` |
| C43 · 目录与可玩计数分开 | `packages/creator/src/share/manifest.ts:248`<br>`packages/creator/src/share/installed.ts:393` | `tests/unit/v8/k8-share.test.ts:215`<br>`tests/unit/v8/k8-share.test.ts:405`<br>`tests/unit/v8/k8-share.test.ts:410`<br>`tests/e2e-v8/host-share.spec.ts:112` |
| C44 · 安装只读，读取对应 K6 发布 | `packages/creator/src/share/index-release.ts:118`<br>`packages/creator/src/share/installed.ts:198`<br>`packages/creator/src/share/installed.ts:216` | `tests/unit/v8/k8-share.test.ts:218`<br>`tests/unit/v8/k8-share.test.ts:222`<br>`tests/unit/v8/k8-share.test.ts:227`<br>`tests/unit/v8/k8-share.test.ts:340` |
| C45 · 存档、进度及快照重建 | `packages/player/src/progress/index.ts:14`<br>`packages/player/src/progress/migrations/index.ts:12`<br>`apps/desktop/src/save-data/index.ts:192` | `tests/unit/v8/k8-share.test.ts:431`<br>`tests/unit/v8/k8-share.test.ts:505`<br>`tests/unit/v8/k8-share.test.ts:506`<br>`tests/unit/v8/k8-share.test.ts:509` |
| B14 · 上传不等于可确认入库 | `packages/creator/src/contract/style-library.ts:168`<br>`packages/creator/src/style-library/commands.ts:305` | `tests/unit/v8/k7-styles.test.ts:134`<br>`tests/unit/v8/k7-styles.test.ts:136`<br>`tests/unit/v8/k7-styles.test.ts:197`<br>`tests/unit/v8/k7-styles.test.ts:208` |
| B12 · 不混入整书或未发布原文 | `packages/creator/src/share/manifest.ts:55`<br>`packages/creator/src/share/manifest.ts:249` | `tests/unit/v8/k8-share.test.ts:108`<br>`tests/unit/v8/k8-share.test.ts:144`<br>`tests/unit/v8/k8-share.test.ts:193`<br>`tests/unit/v8/k8-share.test.ts:195` |
| R:614 · 分析进度、停止、继续和失败恢复 | `packages/creator/src/style-library/commands.ts:262`<br>`packages/creator/src/style-library/commands.ts:292` | `tests/unit/v8/k7-styles.test.ts:142`<br>`tests/unit/v8/k7-styles.test.ts:174`<br>`tests/unit/v8/k7-styles.test.ts:181`<br>`tests/unit/style-library.test.ts:831` |
| R:615 · 原图逐张标签、样本来源和取舍 | `packages/creator/src/style-library/commands-references.ts:51`<br>`packages/creator/src/style-library/commands-references.ts:84` | `tests/unit/v8/k7-styles.test.ts:110`<br>`tests/unit/v8/k7-styles.test.ts:191`<br>`tests/unit/v8/k7-styles.test.ts:205`<br>`tests/unit/v8/k7-styles.test.ts:232` |
| R:616 · 两类提示词、人物参考/描述、试画和删除 | `packages/creator/src/style-library/commands-trials.ts:51`<br>`packages/creator/src/style-library/commands-trials.ts:228`<br>`packages/creator/src/style-library/commands-trials.ts:247` | `tests/unit/v8/k7-styles.test.ts:216`<br>`tests/unit/v8/k7-styles.test.ts:222`<br>`tests/unit/v8/k7-styles.test.ts:223`<br>`tests/unit/style-library.test.ts:1216`<br>`tests/unit/style-library.test.ts:1252` |
| R:595 · 来源、进度、失联重定位、移除、卸载和回收站 | `packages/creator/src/app/host/library.ts:12`<br>`packages/creator/src/app/host/library.ts:25`<br>`packages/creator/src/share/installed.ts:227`<br>`apps/desktop/src/main/share.ts:338` | `tests/unit/m2-library.test.ts:312`<br>`tests/unit/m2-installed-uninstall.test.ts:63`<br>`tests/unit/m2-installed-uninstall.test.ts:139`<br>`tests/unit/v8/k8-share.test.ts:502` |
| R:596 · 书库分享、指定可玩章及最近阅读落点 | `apps/desktop/src/main/share.ts:120`<br>`packages/creator/src/share/installed.ts:198`<br>`packages/player/src/progress/migrations/index.ts:64` | `tests/unit/v8/k8-share.test.ts:222`<br>`tests/unit/v8/k8-share.test.ts:228`<br>`tests/unit/v8/k8-share.test.ts:505`<br>`tests/e2e-v8/host-share.spec.ts:92` |
| R:622 · 目的地、文件数、取消、重试与实际版本 | `packages/format/src/package/codec/export.ts:41`<br>`packages/format/src/package/codec/export.ts:54`<br>`packages/creator/src/share/manifest.ts:417` | `tests/unit/v8/k8-share.test.ts:158`<br>`tests/unit/v8/k8-share.test.ts:169`<br>`tests/unit/v8/k8-share.test.ts:171`<br>`tests/unit/v8/k8-share.test.ts:178`<br>`tests/integration/m5-archive.test.ts:220` |
| R:623 · 安装关系、复制与解压进度、取消和独立工程 | `packages/creator/src/share/installed.ts:294`<br>`packages/creator/src/share/installed.ts:359`<br>`packages/creator/src/share/project.ts:106` | `tests/unit/v8/k8-share.test.ts:398`<br>`tests/unit/v8/k8-share.test.ts:400`<br>`tests/unit/v8/k8-share.test.ts:488`<br>`tests/unit/v8/k8-share.test.ts:517`<br>`tests/unit/v8/k8-share.test.ts:528` |
| R:624 · 快存快读、已读及缩略图数据层 | `packages/player/src/progress/index.ts:125`<br>`apps/desktop/src/save-data/index.ts:350`<br>`apps/desktop/src/save-data/index.ts:394`<br>`packages/player/src/progress/migrations/index.ts:70` | `tests/unit/v8/k8-share.test.ts:505`<br>`tests/unit/v8/k8-share.test.ts:507`<br>`tests/integration/m3-save.test.ts:268`<br>`tests/integration/m5-saves.test.ts:621` |
| R:625 · 昵称、独立快存、删除及旧版档案 | `apps/desktop/src/save-data/index.ts:243`<br>`apps/desktop/src/save-data/index.ts:248`<br>`apps/desktop/src/save-data/index.ts:275`<br>`apps/desktop/src/save-data/index.ts:294` | `tests/unit/v8/k8-share.test.ts:507`<br>`tests/unit/v8/k8-share.test.ts:508`<br>`tests/unit/v8/k8-share.test.ts:509`<br>`tests/unit/v8/k8-share.test.ts:513`<br>`tests/unit/v8/k8-share.test.ts:515` |
| R:626 · 记住复合位置、切版保留可用位置 | `packages/player/src/progress/index.ts:14`<br>`packages/player/src/progress/migrations/index.ts:64`<br>`apps/desktop/src/save-data/index.ts:192` | `tests/unit/v8/k8-share.test.ts:505`<br>`tests/integration/m5-saves.test.ts:601` |
| S37 · 正式采用使依赖过期，旧差分不得恢复 | `packages/creator/src/app/host/style-library.ts:109`<br>`packages/creator/src/app/host/style-library.ts:146` | `tests/unit/v8/k7-styles.test.ts:345`<br>`tests/unit/v8/k7-styles.test.ts:356`<br>`tests/unit/v8/k7-styles.test.ts:368`<br>`tests/unit/v8/assets-formal.test.ts:588`<br>`tests/unit/v8/assets-formal.test.ts:642` |
| S25 · 安装版没有工程链接 | `packages/creator/src/share/installed.ts:198`<br>`packages/creator/src/share/installed.ts:216` | `tests/unit/v8/k8-share.test.ts:222` |
| S46 · 解包逐项对路径、长度和 SHA-256 | `packages/creator/src/share/manifest.ts:398`<br>`packages/format/src/package/codec/export.ts:54` | `tests/unit/v8/k8-share.test.ts:184`<br>`tests/unit/v8/k8-share.test.ts:189` |
| S47 · 仅目录、非首章发布、另存建索引 | `packages/creator/src/share/index-release.ts:38`<br>`packages/creator/src/share/index-release.ts:78`<br>`packages/creator/src/share/installed.ts:176`<br>`packages/creator/src/share/installed.ts:198` | `tests/unit/v8/k8-share.test.ts:218`<br>`tests/unit/v8/k8-share.test.ts:228`<br>`tests/unit/v8/k8-share.test.ts:251`<br>`tests/unit/v8/k8-share.test.ts:405`<br>`tests/unit/v8/k8-share.test.ts:530` |
| S48 · 仅安装 A 更新与 C 新作，B 原版和进度不变 | `packages/creator/src/share/installed.ts:359`<br>`packages/creator/src/share/installed.ts:435`<br>`apps/desktop/src/main/share.ts:165` | `tests/unit/v8/k8-share.test.ts:454`<br>`tests/unit/v8/k8-share.test.ts:491`<br>`tests/unit/v8/k8-share.test.ts:501`<br>`tests/unit/v8/k8-share.test.ts:502`<br>`tests/unit/v8/k8-share.test.ts:503`<br>`tests/unit/v8/k8-share.test.ts:531` |

**计划外发现 / 交接：** 当前环境无法建立 Chromium 所需的本地单实例套接字，未验证真实窗口、系统回收站与文件夹交互。书库批选、展开简介、播放控制外观、下一章提示等界面部分不属于本补丁，未改动也未宣称实测。没有增加真实模型调用或绕开系统权限限制。
