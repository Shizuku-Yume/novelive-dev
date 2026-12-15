# 37｜原文阅读器与剧本
基线 `b8801f61ccefeda9c215aa9bf5c66c705518789e`（未变）。交付 `37.patch`、`37-shots.zip`。未改 creator、kit 原语、Crew 或 .workflow，未推仓。未访问真实模型。

## 改动与接线
- 原文独立路由：全系列卷章目录、可展开检索、原文插图、选区引用、出处索引、原段高亮。跳转时保留原页；从会话进入后返回原会话。
- 剧本：按场次与行编辑、键盘或手柄重排、插入并续用说话人、粘贴多行、多行改角色或移场、文字与素材、原文分屏、K4 自动暂存及差异冲突处理。无历史页、无保存动作。预览调用真实玩家；改写按段落边界提交，异步待选、勾选采用前复核影响。
- 壳层扩展：`packages/ui/src/main.tsx`、`routes/registry.ts` 注入挂载入口、会话及引用返回上下文；`features/sessions/{host.ts,Sessions.tsx,Timeline.tsx,Draft.tsx}` 连接引用卡和已暂存对话；`locales/index.ts` 登记两个四语命名空间。原语沿用基线的 Checkbox、ImpactList、ChapterNav、SelectionToolbar、SortableList、Pane、ReadingColumn 等。无左列表右预览选择器，不引入 62 的原语改动。测试补充 `tests/e2e-v8/support/source-turn.ts`，仅在本地 W4 文字服务前延迟首个请求，制造可控的真实在途和取消窗口。
- 四类出处：设定依据、术语、译名、审稿意见均由离线会话写入。拆、合、调序后逐项解析并从可点击入口落到原文，返回；另外验证实际引用文本与模型服务收到的选区。S15 只覆盖本屏六卷和检索；跨屏复用依任务卡归 47。
- 在途：画师文字请求在途时按新稿重来，断言旧目标停止且新图发生；出图请求在途时选旧批次跑完，断言旧批次沿用原输入。开发时另测在出图请求已发出、供应方未返回时改选重启，creator 拒绝提交，界面显示冲突，不自动重发。见 `packages/creator/src/domain/rework/index.ts` 的未核实出图拦截；不是前端承诺可强制重启的场景。

## 实测结果与边界
- `NL_REPLAY=strict pnpm check` 退出 0，134 个测试文件、1789 个用例；`pnpm build`、`pnpm check:boundaries`、`pnpm exec stylelint 'packages/ui/src/**/*.css'` 各退出 0。整套在开发后段启动一次；随后完善的候选与检索等改动已补跑最终 `pnpm typecheck`、`pnpm lint`、边界、样式及三条界面 spec。Biome 仍有全库提示，见命令末尾。
- 真实 Electron 三条各退出 1，启动阶段失败，未执行界面断言。改用同三条 spec、同一页面和真实 creator，headless Chromium + dev-bridge 各退出 0。14 个截屏点 × 三档 × 亮暗，84 张 PNG，不含 Electron 图。制作、会话、引用和在途操作真实经过 creator；端点仅本地 W4 及本地 SSE（仓库 kernel-sse 工具响应），没有真实模型、没有接管 IPC。W4 生成的几何色块是离线画面，非 UI 截图占位。独立视觉复核、原型对照和真实 Electron 由所有者在本机执行。
- R619：已在真实工作级 `crew.rework` + `bibleAssets` 测到两个待选组，采用背景后原有立绘仍待选，再放弃立绘、重开为空。旧 `editor.pendingResults` 候选的展示、采用和丢弃也有接线，但旧 `editor.imageRevision` 在本双卷工程上对已发布背景和角色都报 `not_found / 找不到这张图。`。基线 `packages/creator/src/editor/revisions/index.ts:715` 仅查 series 注册表，故旧 `editor.regenerateImage / selectImage` 端到端 **缺**。未绕过旧校验，两个候选系统的 ID 不互换。标记提案支持 `editor.resolveMark`，但未找到能从公开命令创建真实标记提案的生产入口，不造库行，UI 交互断言 **缺**。正文标记编辑是独立流程，已写回并重读。
- 只记录本卡三条指定 spec；没有将默认 Playwright 全库或打包解包写作已运行。截图放独立目录，不改 .workflow。跨屏验收按卡归后续 47/48。

## Electron 单独风险
1. 云机 Xvfb 无法建立本地 socket。封装器预跑里即便 headless Chromium 已完成断言，Xvfb 清理仍返回 1，因此最终浏览器路径直接使用 Playwright headless；Electron 的进程单例 socket 也被禁止，原始错误见下。
2. 本屏调用 `bibleAssets.sourcePage` 消费解析结果，离线样本是 UTF-8 TXT。中文 PDF 抽字、CMap/内嵌字体、系统字体回退与行高、跨段选区偏移在桌面端未核实，不能据此推断 PDF 正常。
3. Chromium 真跑 Pixi 舞台、画布、WebP 暂停缩略图及两张重画候选的实际解码；未验证 Electron 打包资源协议、GPU/纹理解码、worker 路径和 WASM 装载。原文插图及损坏图片路径也未单独喂样本。

## 逐项对账
路径简写：实现若无前缀，均相对 `packages/ui/src/features/`；测试相对 `tests/e2e-v8/`。截图前缀均对应 `-1280-light.png`、`-1280-dark.png`、`-1440-light.png`、`-1440-dark.png`、`-1920-light.png`、`-1920-dark.png`，尺寸按卡。

|#|任务|实现 文件:行|行为断言 文件:行|截图前缀|
|---|---|---|---|---|
|1|合并卡 37 / 38 / 39|source/Reader.tsx:85；script/Script.tsx:73；script/Rewrite.tsx:11|source.spec.ts:12；script.spec.ts:6；script-source.spec.ts:6；Electron 缺|bible-source、script、script-source|
|2|kit、路由、工程夹具|packages/ui/src/routes/registry.ts:13；packages/ui/src/main.tsx:90；source/Source.tsx:130|support/studio.ts:38；source.spec.ts:54；script.spec.ts:31|bible-source、script|
|3|卷章、720、段号、超过 20 章搜索|source/Reader.tsx:151,315,339,355,491|source.spec.ts:52–76|bible-source、bible-source-search|
|4|选区工具条、引文发给制作组、查出处|source/Reader.tsx:41,222,262,521|source.spec.ts:77–155，含离线请求正文|bible-source-citation、bible-source-highlight；选区瞬时态截图缺|
|5|四种出处，拆合迁移与返回|source/Source.tsx:35,72,94；source/Reader.tsx:278,434,496；sessions/Timeline.tsx:361|source.spec.ts:211–324，真实设定依据 / 术语 / 译名 / 审稿引用|bible-source-highlight|
|6|真实创建、发布、重读，与同一组离线断言|source/api.ts:7；script/Drafts.ts:35；script/Script.tsx:492|support/studio.ts:31；script.spec.ts:61–67,251–257,291–297；Electron 缺|script、script-apply|
|7|kit、四语、不露内部标识|packages/ui/src/locales/index.ts:73；source/Reader.tsx:315；script/Apply.tsx:19|support/studio.ts:57；本报告词条扫描；非中文四语实机截图缺|全部|
|8|原文入口及引用落点|source/Source.tsx:72,94,155；script/SceneSource.tsx:79；sessions/Timeline.tsx:361|source.spec.ts:152–155,293–324；script-source.spec.ts:29–32|bible-source-highlight、script-source|
|9|T2 章节、820、1600 断点与本场画面|script/Script.tsx:228,654；script/SceneSource.tsx:87,121,140|script.spec.ts:35–37,56–58|script|
|10|插入、拖排、@、多选、注音、标记、独白、暂存和撤销|script/Rows.tsx:75,132,245,502；script/Script.tsx:321,345；script/Drafts.ts:71|script.spec.ts:42–55,215–285|script、script-inspector|
|11|影响、两种在途处置、无差异零派工、播放器新发布|script/Apply.tsx:72,208；script/Script.tsx:464,492|script.spec.ts:38–67,113–209,287–297|script-inflight、script-apply|
|12|讨论场次与选区引文|script/Script.tsx:393,431；script/Rows.tsx:331|script-source.spec.ts:33–48|script-discuss|
|13|原段边界、拆合、分屏|script/SceneSource.tsx:165,182,205；script/document.ts:140|script-source.spec.ts:49–61，分场及合并；跨段拖动边界独立断言缺|script-source|
|14|真实草稿舞台，不发布|script/Preview.tsx:12,64,75,106|script-source.spec.ts:62–74，画布、当前句、暂停、恢复、停止与基准回读|script-preview|
|15|编剧、停止、恢复待选、放弃、只采纳一处差异|script/Rewrite.tsx:54,73,117；script/Script.tsx:515|script-source.spec.ts:75–123，复读文本及演出指令|script-rewrite|
|16|C16、B10、R617–619、S14、S15|分项见下表|分项见下表|见下|

|追溯|实现|断言|截图前缀|
|---|---|---|---|
|C16 原段、素材、演员图层|script/Rows.tsx:446；script/SceneSource.tsx:165；script/document.ts:128|script.spec.ts:259–285；script-source.spec.ts:53–61|script-inspector、script-source|
|B10 独立字段合并，同字段三方对照|script/Drafts.ts:99,147；script/Script.tsx:846|script.spec.ts:68–112；并发文字已跑，独立表情异步交错断言缺|script-conflict|
|R617 文字演出|script/Rows.tsx:502|script.spec.ts:259–285|script-inspector|
|R618 从当前句预览、暂停、停止、原文分屏|script/Preview.tsx:55,106；script/SceneSource.tsx:222|script-source.spec.ts:49–74|script-preview、script-source|
|R619 停止生成和逐差异，图片待选，标记提案|script/Rewrite.tsx:54,117；script/PendingImages.tsx:10,54；script/Script.tsx:827|script-source.spec.ts:75–123,124–201；已有 tests/unit/m2-editing.test.ts:58 只覆盖标记存储，标记 UI 断言缺；旧 editor 图片路径缺|script-rewrite、script-images|
|S14 四类引用|source/Reader.tsx:434,496；sessions/Timeline.tsx:361|source.spec.ts:211–324|bible-source-highlight|
|S15 六卷检索（本屏）|source/Reader.tsx:189,315,365|source.spec.ts:28–76|bible-source-search|

## 命令与末尾输出
云机 Node 24.22.3、pnpm 12.21.0。VITEST_MAX_WORKERS=2 仅控制并行数量。下列 `$OUT` 是独立证据目录。每条均在项目根目录运行，完整门禁顺序为 `NL_REPLAY=strict pnpm check && pnpm build`，各自记录退出码。

```text
$ VITEST_MAX_WORKERS=2 NL_REPLAY=strict pnpm check
 Test Files  134 passed (134)
      Tests  1789 passed (1789)
   Start at  10:30:58
   Duration  296.40s (tests 74%, import 23%, transform 3%)

    Isolate  134 workers spawned · ~227ms startup each (spawn + environment, per file)
             at least ~14.97s faster with isolate: false — reuses workers across files instead of one per file
exit 0
```

```text
$ pnpm build
../../apps/desktop/out/renderer/assets/WebGLRenderer-DzKHQb63.js                                     152.23 kB
../../apps/desktop/out/renderer/assets/index-TjfABdge.js                                             991.38 kB
../../apps/desktop/out/renderer/assets/index-0t4EFeKg.js                                           2,150.15 kB
✓ built in 7.60s
exit 0
```

```text
$ pnpm check:boundaries
  ui-shell-private-import                    0       0  OK
  ui-components-private-import               0       0  OK
  ui-kit-private-import                      0       0  OK
  ui-cycle-runtime-edges                     0       0  OK
  ui-cycle-all-edges                         0       0  OK
  max-file-lines                             0       0  OK
exit 0
```

```text
$ pnpm exec stylelint 'packages/ui/src/**/*.css'
（无输出）
exit 0
```

```text
$ pnpm typecheck
$ tsc --noEmit
exit 0
```

```text
$ pnpm lint
The number of diagnostics exceeds the limit allowed. Use --max-diagnostics to increase it.
Diagnostics not shown: 281.
Checked 1200 files in 595ms. No fixes applied.
Found 168 warnings.
Found 133 infos.
exit 0
```

语言核查：以 tools/i18n/locales.ts 的 collect() + placeholders() 与四种 JSON 断言键集合完全相同、文本不空、占位符相同，两个命名空间的 stray 为空。

```text
$ node --import tsx --input-type=module -  # 上述语言断言
source zh-CN 19 keys; placeholders match
source zh-TW 19 keys; placeholders match
source en 19 keys; placeholders match
source ja 19 keys; placeholders match
script zh-CN 142 keys; placeholders match
script zh-TW 142 keys; placeholders match
script en 142 keys; placeholders match
script ja 142 keys; placeholders match
exit 0
```

### 桌面原命令
另测 `xvfb-run -a -e /dev/stderr true`，退出 1：
```text
_XSERVTransSocketOpenCOTSServer: Unable to open socket for unix
(EE) Cannot establish any listening sockets - Make sure an X server isn't already running(EE)
```

```text
$ NL_SHOTS_DIR="$OUT/electron-shots" DEBUG=pw:browser xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/source.spec.ts
  pw:browser [pid=97][err] [97:1215/103625.799739:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1) +544ms
  pw:browser [pid=97] <process did exit: exitCode=null, signal=SIGTRAP> +1ms
    Error: electron.launch: Process failed to launch!
      - [pid=97] <process did exit: exitCode=null, signal=SIGTRAP>
  1 failed
    tests/e2e-v8/source.spec.ts:12:1 › S14 / S15：六卷查找、引用、四种出处经拆合调序后回到原段 ────────────────────────────
exit 1
```

```text
$ NL_SHOTS_DIR="$OUT/electron-shots" DEBUG=pw:browser xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/script.spec.ts
  pw:browser [pid=226][err] [226:1215/103627.720053:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1) +485ms
  pw:browser [pid=226] <process did exit: exitCode=null, signal=SIGTRAP> +2ms
    Error: electron.launch: Process failed to launch!
      - [pid=226] <process did exit: exitCode=null, signal=SIGTRAP>
  1 failed
    tests/e2e-v8/script.spec.ts:6:1 › C16 / B10 / R617：文档编辑、独立字段合并、应用与可玩发布 ─────────────────────────
exit 1
```

```text
$ NL_SHOTS_DIR="$OUT/electron-shots" DEBUG=pw:browser xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/script-source.spec.ts
  pw:browser [pid=355][err] [355:1215/103629.604438:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1) +456ms
  pw:browser [pid=355] <process did exit: exitCode=null, signal=SIGTRAP> +1ms
    Error: electron.launch: Process failed to launch!
      - [pid=355] <process did exit: exitCode=null, signal=SIGTRAP>
  1 failed
    tests/e2e-v8/script-source.spec.ts:6:1 › S14 / R618–619：原文分界、舞台、讨论、待选改写 ────────────────────────
exit 1
```

### 离线浏览器复现
本地桥仅为隔离并行任务而临时更换端口和预优化 Pixi，未把一套重复的 launcher 放入补丁。以下复现命令从已有 studio 夹具生成同等的临时入口，每条 spec 启停一次桥以获得独立数据目录。NL_CHROMIUM 指向本机 Chromium 可执行文件。
```bash
unset NL_REPLAY
export NL_STUDIO_WEB=http://127.0.0.1:5377/
export NL_SHOTS_DIR="$OUT/shots"
SUP=tests/e2e-v8/support
for file in web client; do
  sed -e 's/5333/5377/g;s/8833/8877/g;s/8834/8878/g;s/studio-client/source-client/g' \
      -e "s/configFile: false,/configFile: false, optimizeDeps: { include: ['pixi.js', 'pixi-filters'] },/" \
      "$SUP/studio-$file.ts" > "$SUP/source-$file.ts"
done
# 每条命令前请在同一网络环境开独立终端运行，等待 Local 地址；该条结束后停止：
node --import tsx tests/e2e-v8/support/source-web.ts
```

```text
$ pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/source.spec.ts
  ✓  1 tests/e2e-v8/source.spec.ts:12:1 › S14 / S15：六卷查找、引用、四种出处经拆合调序后回到原段 (18.1s)

  1 passed (18.7s)
exit 0
```

```text
$ pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/script.spec.ts
  ✓  1 tests/e2e-v8/script.spec.ts:6:1 › C16 / B10 / R617：文档编辑、独立字段合并、应用与可玩发布 (21.5s)

  1 passed (22.2s)
exit 0
```

```text
$ pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/script-source.spec.ts
  ✓  1 tests/e2e-v8/script-source.spec.ts:6:1 › S14 / R618–619：原文分界、舞台、讨论、待选改写 (25.8s)

  1 passed (27.5s)
exit 0
```

## 交付校验
`git diff --check` 和在独立索引读入基线后的 `git apply --cached --check 37.patch` 各退出 0。补丁包括新增文件，35 个文件；截图按文件名逐一核对 PNG 尺寸、全体哈希去重和 ZIP CRC，84/84。

```text
$ git diff --binary b8801f61ccefeda9c215aa9bf5c66c705518789e -- > 37.patch
exit 0

eaa43c2d914bba9217169b249e0d250b4c5c5b4a65d9d255d66191ba22ca8d73  37.patch

64c291b6d27f1c79ae8e4bc71823b47702629cce90990ac3869147e9dbd50f58  37-shots.zip

```
