# 40｜设定集档案、游玩与边玩边改

基线 `cdf0b5f6b31cd0a81cfcc90e9ac74ece32c7b03a`。交付 `40.patch`、`40-shots.zip`、`40-logs.zip`。未推仓、未改 creator、播放器内核、工作流文档、其他任务的导出逻辑或会话实现。旧播放器从本仓清屏前版本迁回 UI 并适配 v8，不是把另一仓库整包移植进来。

## 实际边界
- 新增两条路由。设定集走现有系列、设定集与素材命令，不手改设定字段。主角档案按卷和截至章节重新读取；按真实关系和 K3 出处定位；将换图与参考上传分开。重画传现有候选的 ID，不在本屏复制重画的执行逻辑。
- 书库和当前作品的「试玩」进入同一舞台。播放使用现有编译器、播放器、发布快照、进度宿主及安装包解析器。会话挂在舞台之上；已实测面板打开前后 `boundingBox` 完全相等。图层定位先核对发布、句场、素材内容及修订。门禁只提交当前发布 ID；安装版不渲染创作入口。
- 支持文件只用本机 W4、仓库画稿和本机流式工具响应。人物原画有米白纸底，舞台所见是本地模型返回的画面，不是后贴遮罩。未请求线上提供方；没有代答 creator 命令、伪造发布事件、轮询补发、改数据库或修图。旧存档用真实安装档案和宿主写入一个已退役的句位，验证 v1→v2 迁移与删除，并非直接伪造旧档列表。
- 书库现有测试只在原 116–127 行增加两次「菜单→返回书库→重新展开目录」，保留两个目标章断言及之后的分享/重定位断言。和相邻的导出接线合并后建议复跑这一条。

## 未闭环及可复现的边界
1. **缺：K4 直接应用草稿后的自动刷新。** `packages/creator/src/app/handlers/editor.ts:14–33` 处理应用、会话和需求，不广播 `chapter.changed`。独立诊断确认仅改字并应用后冻结的 publication 与内容已变，但收到 0 次该事件，旧画面仍显示原句。对比：真实编剧会话 `edit_scene` 仅改字能产生发布事件，UI 提示「已更新」并按原句重载；新建未采用候选不改变资源，也不请求候选图；正式替换当前立绘后拉取更新后的发布缓存。后两项不能代替 K4。
2. **缺：发布层换表情指令、删句后的实机邻句回落。** `packages/creator/src/domain/publication/index.ts:75–85,186–198` 在 text 策略对比场、动作与句结构，结构变化不切换当前发布。试改表情在编辑稿可见，原发布仍旧。UI 仅在新可玩发布到达后重编译，以同句、同场后句、同场前句、同场新句、相邻场顺序找回位置。不拿编辑稿或未采用候选替代发布。需由对应任务确认 K4 发布通知和结构改动正式交付路径。
3. **缺：原生 Electron。** 真实桌面启动命令退出 1，`process_singleton_posix.cc:319` 报 `socket() failed: Operation not permitted (1)`，进程 SIGTRAP；未抵达任何原生 UI 断言。Chromium 结果不能覆盖 Electron 单实例、原生文件对话框、快捷键/窗口全屏、preload 与原生 IPC、打包协议/缓存读图、截图存储、工作线程、GPU 纹理、字体回退与 WASM。原文只测 UTF-8 TXT，PDF 抽字和 CMap 缺。未跑安装制品打包/解包和默认或 v8 全库 Playwright；此次跑卡片指定的两屏和授权的书库回归。独立视觉复核及原型逐图比对由合入方另做。
4. 直接用 Chromium 启动隔离渲染端、真实 dev-bridge 与 creator，以文件宿主提供安装包/进度。与 Electron 使用同一份业务断言。四语用目录及占位符检查，不声称三种非简中页面均实机目检。测试未验证真实模型、网络计费和外部项目。
5. 首次 strict 检查在 kit/layout 入口导出顺序处退出 1，未到 Vitest；已按 Biome 排序。另一次屏幕预跑因为这个改动触发 Vite 热重载，中断了浏览器，冻结源码后独立重跑；早期 Xvfb 包装器存在测试完成而包装命令异常退出的情况，故浏览器结果以最终直接运行的命令为准。

## 任务卡逐项对账
实现路径未写全者相对 `packages/ui/src/features/`；测试相对 `tests/e2e-v8/`。简写 B=`bible.spec.ts`、P=`player.spec.ts`、G=`support/player-paths.ts`、H=`support/hot-playback.ts`，控件文件相对 `player/controls/`。截图列为文件名前缀，均以 `-1280-light.png`、`-1280-dark.png`、`-1440-light.png`、`-1440-dark.png`、`-1920-light.png`、`-1920-dark.png` 收尾。

|卡片项|实现：文件与行|断言：文件与行|截图前缀 / 缺|
|---|---|---|---|
|1 合并 40/41|bible/index.tsx:91；player/PlayerPage.tsx:120|B:11,192；P:15,176,206|bible、player；原生缺|
|2 kit、外壳、夹具|packages/ui/src/routes/registry.ts:16–19；main.tsx:70,112–134；shell/V8Shell.tsx:83–127；kit/layout/StageSurface.tsx:1–11；DESIGN.md:20,41|support/studio.ts:31–140；support/project.ts:41–99,154–235；B:30–60；G:19–42|bible、review-play|
|3 原文与 Citation|bible/index.tsx:287–289,311–340,756,771；source/Source.tsx:72–126|B:120–134,158–169,313–331|bible-source、bible-relations；出处瞬时高亮单图缺|
|4 七页、改动对象、防剧透|bible/index.tsx:39–47,121–169,255–289,481–529,853–888；bible/api.ts:16–77|B:71–74,100–165；卷章切换后检查另一卷与重读|bible、bible-world、bible-cutoff、bible-pending|
|5 人物三列、候选、关系、事实、证据|bible/index.tsx:338–478,529–544,587–662,870–904；bible/Bible.module.css:1–110|B:30–60,153–169,262–331；1440 主列滚差为 0，≥1600 右栏实测|bible、bible-profile、bible-relations；>20 人搜索正例、冲突实例及称呼实例缺|
|6 地点主图、变体及插画|bible/index.tsx:666–690,812–851,905–920；bible/Art.tsx:57–80；kit/media/ZoomImage.module.css:35–39|B:100–111；地点说明、location 上限、变体宽 240 与详情入口|bible-places、bible-gallery；主图高度像素单独断言缺|
|7 图片悬停/聚焦、换图与资料|bible/Art.tsx:39–108,111–188；bible/api.ts:79–104；kit/media/Tile.module.css:20–40|B:61–99,165–169；H:221–259 正式资源命令回读|bible-profile、bible-references；本屏正式替换走系统文件挑选器点击全程缺|
|8 画风及术语|bible/index.tsx:693–775,779–809|B:112–139|bible-style、bible-world；译名表单独截图缺|
|9 真实入口、存后重读|bible/api.ts:16–104；player/PlayerPage.tsx:339–380,636–750；support/library-host.ts:113–229|B:81–99,305–331；P:32–36,52–132,221–307；H:200–259|bible、player；原生缺|
|10 kit、四语与不暴露内部字段|packages/ui/src/locales/index.ts:92–108；locales/{zh-CN,zh-TW,en,ja}/{bible,player}.json:1；bible/Art.tsx:79–104；player/PlayActions.tsx:86–105|support/studio.ts:95–103；tests/unit/m5-locales.test.ts:13–69；变更文件 Biome 及 UI guard|全组；非中文实机图、每个错误分支缺|
|11 舞台、记录、控制与等待|player/PlayerPage.tsx:540–701,789–809；PlayerControls.tsx:120–262；ProgressPanel.tsx:96–157,207–237,374–535；ChaptersScreen.tsx:17–57；useChapterWait.ts:56–143；controls.css:353–428|P:36–138,184–199,268–307；G:57–76|player、player-history、player-saves、player-chapters、player-menu、player-options、player-legacy、player-next-ready；已读跳过、自动推进的定时正反例缺|
|12 两个图标、门禁、会话、图层|player/PlayActions.tsx:47–104,108–180,185–266；player/position.ts:67–89；player/PlayerPage.tsx:965–1040,1225–1238；script/Script.tsx:81–118,302–323|G:19–55,64–76；P:140–169，舞台 boundingBox 用严格对象相等，去剧本后返回同句|review-play、player-chat、player-chat-max、player-later-chapter；背景与多立绘并存分别点选缺|
|13 原地刷新与邻句|player/PlayerPage.tsx:810–914；player/position.ts:8–65|H:32–92,177–218,221–259；P:176–199|player-hot-refresh、player-hot-adopted-layer；K4、切动作与删句缺，见上|
|14 安装只读、全局偏好|player/PlayerPage.tsx:140–146,348–376,790–792,953–966,1225；usePlayerControlState.ts:48–89；SettingsScreen.tsx:53–101|G:81–118；P:94–133,206–307|player-installed、player-options、player-directory-only；跨设置页面改值联验缺|
|15 controls.css 告警|player/controls/controls.css:1–908|单文件 Biome、全 UI stylelint 退出 0|不适用|
|16 恢复清单|见下表|见下表|见下表|

## 恢复清单
|编号|实现：文件与行|断言：文件与行|截图 / 边界|
|---|---|---|---|
|C02|library/BookCard.tsx:52–65,176–194；library/books.ts:23–70；player/PlayerPage.tsx:339–351|library.spec.ts:85–133；P:32–36,160–167|player；无恢复点仅已停止、resumeRefs 与停产状态的组合缺|
|C17|bible/index.tsx:311–350,383–438|B:153–155 反例；B:258–331 写关系及证据后读回、原段命中|bible-relations|
|C18|bible/index.tsx:666–690|B:100–108|bible-places|
|C20|bible/index.tsx:728–809|B:116–148|bible-world、bible-cutoff；非空时间线和伏笔断言缺|
|C27|usePlayerControlState.ts:48–89；SettingsScreen.tsx:53–101|P:94–133，配置实际回读|player-options|
|C44|player/PlayerPage.tsx:351–376,445–455,790–792|G:57–118；P:220–233|player-installed、player-directory-only|
|C45|player/PlayerPage.tsx:140–165,639–748；ProgressPanel.tsx:96–109,374–535|P:52–93,235–307；H:34–42,208–216|player-saves、player-legacy；第 61 槽实际回读|
|B13|bible/api.ts:79–104|B:75–99；正式图、状态、修订和候选组不变|bible-references；过期素材的独立样本缺|
|B15|player/PlayerPage.tsx:375–379,445–455；ChaptersScreen.tsx:22–45|support/project.ts:205–236；G:57–76；P:221–233|player-later-chapter、player-directory-only；真正损坏资源文件样本缺|
|R:596|library/BookCard.tsx:176–194,286–387；library/books.ts:31–79|library.spec.ts:103–137，选两章、返回并导出非空作品包|player-later-chapter；书库详情本次未留图|
|R:611|bible/index.tsx:311–350,412–438,481–534,587–662|B:31–60,136–158,261–331|bible、bible-relations、bible-cutoff；冲突案例缺|
|R:612|bible/index.tsx:368–431,666–690|B:100–108,305–331|bible-places、bible-relations|
|R:613|bible/Art.tsx:111–188；bible/index.tsx:391–409|B:75–99,165–169，确认路由带指定候选与素材|bible-references；全身上传另例及 35 的数量、停止、失败重出跨屏联验缺|
|R:624|QuickBar.tsx:68–129；SettingsScreen.tsx:53–101；minimal-controller.ts:88–113；ChaptersScreen.tsx:16–57|P:42–62,94–138|player-options、player-chapters|
|R:625|ProgressPanel.tsx:255–335,374–535；legacy-saves/LegacySavePanel.tsx:66–133,167–255|P:63–93,239–307|player-saves、player-legacy|
|R:626|player/PlayerPage.tsx:539–573,789–809,1069–1117；useChapterWait.ts:56–143|P:160–167,184–199；G:100–102；library.spec.ts:116–149|player-next-ready；生产未完时实际长等待与返回作品页点击缺|
|S24|player/PlayActions.tsx:186–265|G:57–76；P:140–169|player-later-chapter、player-chat；后续章会话改稿联验缺|
|S25|player/PlayerPage.tsx:965–967,1225–1238|G:96–118|player-installed|
|S41|player/PlayActions.tsx:147–180；player/PlayerPage.tsx:375–379|P:314–408；G:19–55；support/pictures.ts:52–79|review-play、review-play-placeholder；真实背景重试耗尽、发布包含有效占位，试玩确认后补图事项仍在|
|S43|player/PlayerPage.tsx:810–914；player/position.ts:8–65|H:32–92,177–259|player-hot-refresh、player-hot-adopted-layer；切换表情指令及删句正式发布缺|
|S47|player/PlayerPage.tsx:348–376,789–792；ChaptersScreen.tsx:17–57|P:220–233,268–307；G:81–118|player-directory-only、player-installed；非连续实包和另存工程跨屏联验缺|


补充 S41 是在五项原生启动尝试后独立添加的同屏端点用例；没有宣称它在 Electron 上执行。补充后另跑全仓类型检查和变更文件 Biome。

## 命令与输出末尾
Node 24.22.3、pnpm 12.21.0；VITEST_MAX_WORKERS 只约束并行。$CHROMIUM 为云机浏览器可执行文件，$OUT 为独立证据目录。为避免在补丁中写入工作流证据，矩阵输出到独立目录。完整日志在 40-logs.zip，隐去本机绝对工作路径和调试连接标识。

最终记录：strict 退出 0，build 退出 0；Chromium 设定集 0、播放器 0、书库 C02 0。共 28 组 × 6 = 168 张 PNG。

完整命令前缀的第一次尝试在 lint 短路，修正后完整执行；没有重复跑第二套 Vitest。全仓 Biome 的 173 warning / 156 info 与仅检查变更文件的结果分别记载。

```text
$ NL_REPLAY=strict pnpm check（首轮，kit 导出未排序）
exit 1
Found 156 infos.
check ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  × Some errors were emitted while running checks.
  

[ELIFECYCLE] Command failed with exit code 1.
[ELIFECYCLE] Command failed with exit code 1.
```

```text
$ pnpm build（首轮短路后单独测试构建）
exit 0
../../apps/desktop/out/renderer/assets/CanvasRenderer-D-laC2lJ.js                                     44.10 kB
../../apps/desktop/out/renderer/assets/BitmapFont-Cq_XDCZF.js                                         95.60 kB
../../apps/desktop/out/renderer/assets/browserAll-DOwSGSTC.js                                        102.76 kB
../../apps/desktop/out/renderer/assets/WebGPURenderer-D9yz8jTO.js                                    123.74 kB
../../apps/desktop/out/renderer/assets/RenderTargetSystem-C4fugnUT.js                                127.56 kB
../../apps/desktop/out/renderer/assets/WebGLRenderer-1aduBVZo.js                                     152.20 kB
../../apps/desktop/out/renderer/assets/index-Dvgy5an9.js                                           3,534.29 kB
✓ built in 7.64s
```

```text
$ pnpm check:boundaries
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
$ pnpm exec biome check packages/ui/src/features/player/controls/controls.css
exit 0
Checked 1 file in 13ms. No fixes applied.
```

```text
$ pnpm exec stylelint 'packages/ui/src/**/*.css'
exit 0
（命令未输出文本）
```

```text
$ node scripts/check-ui-components.mjs
exit 0
（命令未输出文本）
```

```text
$ pnpm lint（修正导出后）
exit 0
    109 109 │     const global = config.production?.roleSettings?.[role]
  

The number of diagnostics exceeds the limit allowed. Use --max-diagnostics to increase it.
Diagnostics not shown: 309.
Checked 1273 files in 820ms. No fixes applied.
Found 173 warnings.
Found 156 infos.
```

```text
$ NL_REPLAY=strict VITEST_MAX_WORKERS=3 pnpm check
exit 0

 RUN  v5.1.1 $REPO


 Test Files  134 passed (134)
      Tests  1789 passed (1789)
   Start at  12:57:21
   Duration  154.80s (tests 75%, import 21%, transform 4%)
```

```text
$ pnpm build（strict 后）
exit 0
../../apps/desktop/out/renderer/assets/CanvasRenderer-ZFq4X2Ur.js                                     44.10 kB
../../apps/desktop/out/renderer/assets/BitmapFont-bYCsrfhT.js                                         95.60 kB
../../apps/desktop/out/renderer/assets/browserAll-BesSsjrw.js                                        102.76 kB
../../apps/desktop/out/renderer/assets/WebGPURenderer-B5rHkyY_.js                                    123.74 kB
../../apps/desktop/out/renderer/assets/RenderTargetSystem-DImxGUjM.js                                127.56 kB
../../apps/desktop/out/renderer/assets/WebGLRenderer-COCV762S.js                                     152.20 kB
../../apps/desktop/out/renderer/assets/index-DMYmg2al.js                                           3,534.29 kB
✓ built in 7.96s
```

```text
$ NL_CHROMIUM=$CHROMIUM NL_SHOTS_DIR=$OUT/shots pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/bible.spec.ts
exit 0
  ✓  1 tests/e2e-v8/bible.spec.ts:11:1 › R611–613 · 设定集、素材与出处 (24.0s)
(node:109) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:109) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  2 tests/e2e-v8/bible.spec.ts:192:1 › C17 R611 R612 · 有据的关系和变化由资料员写入，按卷章回读 (7.1s)

  2 passed (32.8s)
```

```text
$ NL_CHROMIUM=$CHROMIUM NL_SHOTS_DIR=$OUT/shots pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/player.spec.ts
exit 0
  ✓  2 tests/e2e-v8/player.spec.ts:175:1 › S43 · 只响应实际交付的当前发布和图层 (31.0s)
(node:643) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:643) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  3 tests/e2e-v8/player.spec.ts:205:1 › S47 R625 · 目录包不可玩，升级后查看和清理旧版存档 (15.1s)

  3 passed (2.1m)
```

```text
$ NL_CHROMIUM=$CHROMIUM pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/library.spec.ts -g C02
exit 0
(Use `node --trace-warnings ...` to show where the warning was created)
(node:967) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:967) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  1 tests/e2e-v8/library.spec.ts:75:1 › C02/C03/C44 R:595–596 · 真实制作、目录、指定章、分享与失联重定位 (13.9s)

  1 passed (15.7s)
```

```text
$ NL_CHROMIUM=$CHROMIUM NL_SHOTS_DIR=$OUT/shots pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/player.spec.ts -g S41
exit 0
(Use `node --trace-warnings ...` to show where the warning was created)
(node:99) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:99) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  1 tests/e2e-v8/player.spec.ts:314:1 › S41 · 首章背景失败耗尽后，用正式落盘的占位进入真实门禁 (17.9s)

  1 passed (19.0s)
```

```text
$ pnpm typecheck（补充首章场景后）
exit 0
$ tsc --noEmit
```

```text
$ xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/bible.spec.ts tests/e2e-v8/player.spec.ts
exit 1
  pw:browser [pid=98][err] [98:1215/125401.134304:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1) +495ms
  pw:browser [pid=98] <process did exit: exitCode=null, signal=SIGTRAP> +1ms
  5 failed
    tests/e2e-v8/bible.spec.ts:11:1 › R611–613 · 设定集、素材与出处 ─────────────────────────────────────────
    tests/e2e-v8/bible.spec.ts:192:1 › C17 R611 R612 · 有据的关系和变化由资料员写入，按卷章回读 ────────────────────────
    tests/e2e-v8/player.spec.ts:14:1 › S24 S25 · B15 · 首章试玩、后续章与安装作品 ───────────────────────────────
    tests/e2e-v8/player.spec.ts:175:1 › S43 · 只响应实际交付的当前发布和图层 ──────────────────────────────────────
    tests/e2e-v8/player.spec.ts:205:1 › S47 R625 · 目录包不可玩，升级后查看和清理旧版存档 ─────────────────────────────
```

```text
$ git diff --name-only | xargs -n 65 pnpm exec biome check --diagnostic-level=warn
exit 0
Checked 59 files in 59ms. No fixes applied.
```

```text
$ git diff --check
exit 0
（命令未输出文本）
```

```text
$ git read-tree $BASE && git apply --cached --check 40.patch（独立 GIT_INDEX_FILE）
exit 0
（命令未输出文本）
```

```text
$ 检查 PNG 文件名矩阵、IHDR 宽高和 ZIP CRC
exit 0
28 screens x 3 sizes x 2 themes = 168 PNG; dimensions and ZIP CRC verified.
```


## 校验

- `40.patch` SHA-256 `475774460df7d4fff5e3546e7bbca503bd1275e95bc5db644cff163e513e23b8`
- `40-shots.zip` SHA-256 `38b1d75c38f67a9798b60abb4d3056cc760b7dea656ca9ff8d4134893accd381`
- `40-logs.zip` SHA-256 `e16ef21a06660a73c4ee77b175da0fd2466218a70b968e15f261e521babef837`

60 files changed, 9329 insertions(+), 117 deletions(-)。清单在日志包的 files.log；截图按 shots-manifest.tsv 逐文件核对。
