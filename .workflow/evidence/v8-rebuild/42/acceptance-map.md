# Novelive v8-rebuild 42｜设置与编剧预设

基线：`471dee4d9bef0e4b9f9c2856901aa138ceaed2c7`。标准 `git diff --binary`，42 个文件；未提交、未推仓、未调用线上模型。补丁仅含 UI、四语目录和三份新增 spec。没有改 creator、kit、DESIGN.md、.workflow、旧 spec 或依赖清单。

## 结果与边界

- 点击设置进入分组导航。接入多供应商后，可逐槽匹配能力并验证文字、识图与图片能力。W4 返回不透明的图，界面分项标出文生图与图片编辑成功、透明底不支持；三次图片请求都有断言，未把部分成功报成全部成功。
- 作品由制作台「作品设置」→「完整作品设置」进入，保留原快速编辑。全局和单作分别保存，恢复跟随后回读覆盖字段已删除。用另一份作品的真实 W4 制作结果建画风，修改排除词再选用，回读两个排除词及样本。
- 编剧按落笔、备料、正则分开。试写两次离线请求分别为备料、落笔；输出展示实际正文、替换前后与第 1 场第 5 行的角色校验位置。JSON 文件仅进出导入导出接口，不当作配置文本展示。
- 此处为 Chromium + dev-bridge 驱动仓内 renderer 与真实 creator，无 IPC 替换。20 屏 × 3 分辨率 × 2 主题共 120 张，均为实拍 PNG。按派单把原生 Electron 和独立视觉复核留给本机；下列缺项不算已验证。

### 契约限制（均未修改后端或伪造值）

1. `packages/creator/src/app/handlers/settings.ts:311–315` 的 `crew.roleSettings.get` 需要 workId。没有可编辑作品时，不能读取真实工具目录、内置提示词和备料列表；界面说明先建作品。全局页在有作品时用它读取目录，编辑全局值，不把该作覆盖当全局。
2. `packages/creator/src/contract/writer.ts:36–41` 的预设不含备料工具。备料保存到全局编剧 `roleSettings.writer.toolPermissions`，仅列 `packages/creator/src/crew/writer/index.ts:12` 中八个只读工具；不是按预设独立存储。落笔不开放工具。
3. `packages/creator/src/app/handlers/settings.ts:222–226` 只接受 painterVariant 的 binding。本作仅列常规差分；全局有差分和差分快速模型。
4. `packages/creator/src/contract/config-schema.ts:97–112,225` 与 `packages/creator/src/config/store.ts:208–211` 按键合并全局快速绑定，不接受 null。未绑定时显示沿用常规模型；绑定后只能换值，不假装可动态恢复继承。作品级可清除。
5. `packages/creator/src/app/handlers/writer.ts:57–65` 只返回编剧预设最终 selectedId，无法辨别显式选择默认值与未覆盖。本作此项显示有效名称，单个选择器可写 null 跟随全局；**缺**：不可准确回显该项覆盖来源。其他可覆盖创作字段和职务使用 FollowGlobalField。

### 额外授权与合并注意

原帖授权 1797302992.104489。卡外接线实际涉及 `packages/ui/src/` 下 `routes/registry.ts`、`features/create/Create.tsx`、`features/create/index.ts`、`features/studio/StudioDialog.tsx`、`main.tsx`、`locales/index.ts`。同时四语 `locales/{en,ja,zh-CN,zh-TW}/{create,studio}.json` 只移除已撤占位页键并添加完整作品设置入口。未动 Studio.tsx，未改 create.spec.ts、studio.spec.ts。临时并行试跑用两份加法式 support 副本，仅调整端口和对应客户端引用，未放入补丁。

与 45 同基线的 registry.ts 和 locales/index.ts 存在相邻增补，集成时保留双方导入和路由，去掉旧 create.Models 占位。StudioDialog.tsx 的完整作品设置入口与 45 的分享修改是不同段，main.tsx 的设置分发和 45 的通知接线亦不同。没有合并 45，未对组合版本做承诺。

## 15 项逐条对账

路径约定：表内无目录的实现文件在 `packages/ui/src/features/settings/`；`W/` 代表 `packages/ui/src/features/writer/`；`UI/` 代表 `packages/ui/src/`。断言 `G` = `tests/e2e-v8/settings-general.spec.ts`，`C` = `tests/e2e-v8/settings-crew.spec.ts`，`W` = `tests/e2e-v8/writer.spec.ts`。列出的截图名都接 `-{1280,1440,1920}-{light,dark}.png`。例如 `settings-1280-light.png`。文件行号针对本补丁应用后。缺指该路径未实跑、无直接断言或契约不能表达。

| # | 项目 | 实现：行 | 断言：行 | 截图前缀 / 缺项 |
|---|---|---|---|---|
|1|原 42/43/44 合并交付|SettingsPage.tsx:68,132,332；W/Writer.tsx:66|G:9，C:11，W:8|全 20 组；缺原生运行与独立审图|
|2|kit、壳路由、工程夹具|UI/routes/registry.ts:52–70；UI/main.tsx:105；UI/features/studio/StudioDialog.tsx:145|G:30–31,274–282；C:154–157；tests/e2e-v8/support/studio.ts:30–96|settings、work-settings|
|3|T2 导航、搜索、表单|SettingsPage.tsx:161,253,267,275,317；Preferences.tsx:22,62|G:30–39|settings；760 宽由 ReadingColumn 设置，缺单独宽度数值断言|
|4|多供应商、三格式、掩码、获取/手动/补全、槽位、返回|Models.tsx:57,150,218,287,378,476,613,635,825；SettingsPage.tsx:258,318|G:158–282|settings-providers-empty、settings-providers-fetch、settings-providers、settings-role-models。缺外部补全数据源请求和返回横幅专图；添加时走本地目录提示|
|5|通用、语言、主题、三态、恢复、通知、游玩、关于|General.tsx:20,48,156,281；SettingsPage.tsx:72|G:40–131,151–157|settings、settings-playback、settings-about。缺 G:93–111 原生损坏配置分支和真实桌面操作；正常重置与作品保留已回读|
|6|真实入口、creator 与离线模型|api.ts:27；W/api.ts:15；tests/e2e-v8/support/studio.ts:30–96|G:12–13,174–183,248–272；C:35–46,245–249；W:130–138|全 20 组。缺原生 Electron，详见下方错误|
|7|kit、四语、去原始字段|Preferences.tsx:22–172；UI/locales/index.ts:175,206；labels.ts:18,32；W/api.ts:197,211|tests/unit/m5-locales.test.ts:17,30,47,63,74；tests/e2e-v8/support/studio.ts:66；G:230；W:138,159–162|全 20 组；缺全语言逐屏视觉复核|
|8|七职务、差分、工具、提示、职责、来源和生效|Role.tsx:44,133,171,236,271,324,358,379,392,411|C:48–99,272–289|settings-role、settings-role-binding；缺见契约 1、3、4；未断言全工具组合及每种回退|
|9|流程、门禁、返修、策略、自定义检查、高级参数|Workflow.tsx:45,113,186,235,251,270,333,406,459；General.tsx:218|C:123–153,290–332；G:132–150|settings-workflow、work-settings-workflow、settings-advanced；缺每种节点职务/模型组合及执行结果|
|10|创作默认|Creation.tsx:65,142,223,248|C:100–122|settings-creation|
|11|作品差异、名称、外观、标记、规则和画风|Creation.tsx:118,272,299,354,379,434,540,563；Role.tsx:171|C:154–289|work-settings、work-settings-appearance、work-settings-rules、work-settings-style；缺名称写回和本作编剧预设来源断言，见限制 5|
|12|三列预设、块、采样、试写|W/Writer.tsx:202,231,272,304,318,399,430,492,511,529,661,743；W/api.ts:187|W:22–72,140–167|writer-preset；按 Alt+↑ 实测排序，缺鼠标拖动单独断言|
|13|落笔、备料、正则排序与导入|Role.tsx:434；W/Writer.tsx:154,173,374,578,597,641；W/api.ts:136|W:73–124|writer-preset-materials、writer-preset-regex；见限制 2|
|14|文风、约束、试写前后和可读错误|W/Writer.tsx:469,680,699；W/api.ts:65,121,197,211|W:25–28,64–68,101–106,125–139,156–166|writer-preset、writer-preset-regex；缺错误弹窗专图|
|15|C、B、R、S 追溯|见下表|见下表|端到端跨屏留给 47，未算作本卡实测|

## 追溯表

| 编号 | 实现：行 | 断言：行 | 截图 / 边界 |
|---|---|---|---|
|C06|Creation.tsx:80,155|C:101–121,166–179|settings-creation、work-settings；新建侧沿用已有实现|
|C07|Creation.tsx:207|C:102,112–116,168–199|settings-creation、work-settings|
|C13|Creation.tsx:395,504,540|C:13–25,227–249|work-settings-style；以实际画风样本与排除词回读|
|C26|General.tsx:57,99|G:49–68|settings；缺 OS 通知发送|
|C27|General.tsx:156|G:113–130|settings-playback；缺播放器联动（47）|
|C28|Workflow.tsx:343,370,459|C:128–132|settings-workflow；首次 + 返修上限|
|C29|Workflow.tsx:333,469|C:133–152|settings-workflow；审稿不列占位，绘图选停止|
|C30|Workflow.tsx:125,207,320|C:123–153,290–301|settings-workflow；缺完整差异横幅断言|
|C31|Models.tsx:218；Role.tsx:133,271|G:232–272；C:58–99|settings-role-models、settings-role-binding；见限制 3、4|
|C32|Role.tsx:333–374,434|C:58–95；W:73–91|settings-role、writer-preset-materials；正式落笔工具禁用由后端执行|
|C33|W/api.ts:18,187；W/Writer.tsx:154|W:140–167|writer-preset；文件 ID 往返相等|
|C34|W/api.ts:18；W/Writer.tsx:399,492,511|W:29–63|writer-preset；缺四种位置逐一拼接后文本断言|
|C35|W/api.ts:56；W/Writer.tsx:436,459|W:48–57|writer-preset；跨屏正文注入留给 47|
|C36|W/api.ts:136；W/Writer.tsx:202,551,578,597|W:37–40,64–68,107–124|writer-preset-regex；空采样、规则名、标志和顺序回读|
|C37|W/Writer.tsx:680,699；W/api.ts:211|W:125–138|writer-preset-regex；W4 真实请求和片段、错误位置|
|B03|Creation.tsx:118,320,504,563；Role.tsx:171|C:154–200,227–271|work-settings、work-settings-style、work-settings-rules|
|B04|Workflow.tsx:406–434|C:290–301|work-settings-workflow；回读五个门禁值，缺五种独立切换组合|
|R:602|General.tsx:20,84；SettingsPage.tsx:72|G:47–111|settings；损坏配置用例已写，缺原生执行|
|R:603|General.tsx:281|G:151–156|settings-about；缺桌面更新、打开许可/源码结果|
|R:604|General.tsx:218|G:132–149|settings-advanced|
|R:605|Creation.tsx:142,379,434|C:170–226|work-settings-appearance、work-settings|
|R:606|Creation.tsx:563,620,657,686|C:251–271|work-settings-rules；缺编辑结果到规则跨屏链路（47）|
|R:607|W/Writer.tsx:154,304,318,469,597,743；W/api.ts:121,136|W:25–28,69–70,92–124,140–166|writer-preset、writer-preset-regex|
|S09|SettingsPage.tsx:258,318；UI/routes/registry.ts:52|G:274–282；原 create.spec.ts:116–123,183–195|settings-providers；缺原 create.spec.ts 在原生的草稿续接实跑|
|S10|Models.tsx:150,218|G:232–272|settings-role-models|
|S16|Creation.tsx:118,272；Role.tsx:392|C:166–200,272–289|work-settings|
|S17|Workflow.tsx:45,251|C:123–153,290–301|settings-workflow；缺自存预设重新切换独立断言|
|S18|Workflow.tsx:146,270|C:313–332|work-settings-workflow；单章关闭，全作仍开。缺执行链（47）|
|S19|Workflow.tsx:235,270|C:302–311|work-settings-workflow；缺实际执行与结论（47）|
|S23|Creation.tsx:563,620|C:251–271|work-settings-rules；缺首章编辑提炼为规则（47）|



**42.patch** · 243,285 B · SHA-256 `51602c9b46eb6682f3b66d8c701f122983bba9df0135ac88b6ee1ee6183ab172`

**42-shots.zip** · 15,156,764 B · SHA-256 `4ae9ab5cd68cd853465a896e63983507d4febadefd8c92beeff97a9d7f1845af`

## 命令、末尾输出与退出码

Linux x64，Node 24.22.3、pnpm 12.21.0、Chromium 158.0.8127.0、Electron 45.4.1。下文 $OUT 代表独立的证据目录，$BASE_WORKTREE 为 471dee4d 未应用补丁的独立检出。首次从仓库执行 `pnpm install --frozen-lockfile`，项目安装后脚本把 sharp 改为 Electron 构建；Node 直接加载时出现 SIGSEGV。仅在 git 忽略的 node_modules 中，换回锁文件对应的 `@img/sharp-linux-x64@0.35.5` 原版 Node 二进制（npm 包 sha512 和锁文件对照），没有更改依赖或仓库代码。原生 Electron/Sharp 环境应由本机按项目说明安装。

~~~text
$ git rev-parse HEAD
471dee4d9bef0e4b9f9c2856901aa138ceaed2c7
$ git diff --check 471dee4d9bef0e4b9f9c2856901aa138ceaed2c7
[exit 0，无输出]
$ git diff --binary 471dee4d9bef0e4b9f9c2856901aa138ceaed2c7 > "$OUT/42.patch"
[exit 0，42 files changed, 7122 insertions(+), 65 deletions(-)]
$ git -C "$BASE_WORKTREE" apply --check "$OUT/42.patch"
[exit 0，无输出]
$ GIT_INDEX_FILE="$OUT/42-verify-index" git read-tree 471dee4d9bef0e4b9f9c2856901aa138ceaed2c7
$ GIT_INDEX_FILE="$OUT/42-verify-index" git apply --check --cached "$OUT/42.patch"
[exit 0，无输出]
~~~

### 静态检查、构建及实测过程

~~~text
$ pnpm check:boundaries
  ui-components-private-import               0       0  OK
  ui-kit-private-import                      0       0  OK
  ui-cycle-runtime-edges                     0       0  OK
  ui-cycle-all-edges                         0       0  OK
  max-file-lines                             0       0  OK
[exit 0]
~~~

~~~text
$ pnpm exec stylelint 'packages/ui/src/**/*.css'
(无输出)
[exit 0]
~~~

~~~text
$ pnpm typecheck
$ tsc --noEmit
[exit 0]
~~~

第一次严格全套没有可用 Vulkan 驱动。以同一份仓库的未改基线定向复测，失败项一致。首次 && 后的构建未自动执行，另行独立执行的构建见下。

~~~text
$ VITEST_MAX_WORKERS=2 NL_REPLAY=strict pnpm check
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 4 ⎯⎯⎯⎯⎯⎯⎯
vkCreateInstance failed -9
🚨 Error: Invalid GPU Device
 Test Files  1 failed | 133 passed (134)
      Tests  4 failed | 1785 passed (1789)
   Duration  343.82s (tests 70%, import 25%, transform 4%)
…
[ELIFECYCLE] Test failed. See above for more details.
[ELIFECYCLE] Command failed with exit code 1.
[exit 1]
~~~

~~~text
$ cd "$BASE_WORKTREE" && NL_REPLAY=strict node "$ROOT/node_modules/vitest/vitest.mjs" run tests/integration/m3-upscale.test.ts
vkCreateInstance failed -9
🚨 Error: Invalid GPU Device
…
 Test Files  1 failed (1)
      Tests  4 failed | 2 passed (6)
   Start at  12:19:32
   Duration  3.91s (transform 48%, import 35%, tests 16%)
[exit 1]
~~~

~~~text
$ pnpm build
../../apps/desktop/out/renderer/assets/index-BUBfAImg.css                                            250.08 kB
../../apps/desktop/out/renderer/assets/index-BdbTPryB.js                                           2,357.64 kB
✓ built in 4.91s
[exit 0]
~~~

显式指定 CPU 软件 Vulkan 驱动后，两种驱动都实际跑完原有六项本地放大测试。Mesa 用 Debian 13 官方 mesa-vulkan-drivers 25.0.7-2+deb13u1 解包出的 `libvulkan_lvp.so`，$LVP_ICD 是指向该动态库绝对路径的 ICD 清单。未改测试、超时或算法。

~~~text
$ VK_ICD_FILENAMES="$PWD/node_modules/electron/dist/vk_swiftshader_icd.json" NL_REPLAY=strict pnpm exec vitest run tests/integration/m3-upscale.test.ts
 Test Files  1 passed (1)
      Tests  6 passed (6)
   Start at  12:16:47
   Duration  120.99s (tests 98%, import 2%, transform 1%)
[exit 0]
~~~

~~~text
$ VK_ICD_FILENAMES="$LVP_ICD" LP_NUM_THREADS=2 OMP_NUM_THREADS=2 NL_REPLAY=strict pnpm exec vitest run tests/integration/m3-upscale.test.ts
 Test Files  1 passed (1)
      Tests  6 passed (6)
   Start at  12:19:37
   Duration  97.55s (tests 98%, import 2%)
[exit 0]
~~~

双 worker 重跑期间，m0-dev-bridge 第三个测试超过原 30 秒限制。最后用单 worker 串行执行整个门禁，未加重试逻辑、未调整断言。

~~~text
$ VK_ICD_FILENAMES="$PWD/node_modules/electron/dist/vk_swiftshader_icd.json" OMP_NUM_THREADS=2 VITEST_MAX_WORKERS=2 NL_REPLAY=strict pnpm check
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  tests/unit/m0-dev-bridge.test.ts > local browser bridge forwards creator commands and host operations and confines cache resources
TestTimeoutError: Test timed out in 30000ms.
 Test Files  1 failed | 133 passed (134)
      Tests  1 failed | 1788 passed (1789)
   Duration  429.71s (tests 81%, import 18%, transform 1%)
…
[ELIFECYCLE] Test failed. See above for more details.
[ELIFECYCLE] Command failed with exit code 1.
[exit 1]
~~~

### 最后一次严格命令：NL_REPLAY=strict pnpm check && pnpm build

~~~text
$ VK_ICD_FILENAMES="$LVP_ICD" LP_NUM_THREADS=2 OMP_NUM_THREADS=2 VITEST_MAX_WORKERS=1 NL_REPLAY=strict pnpm check
Found 173 warnings.
 Test Files  134 passed (134)
      Tests  1789 passed (1789)
   Duration  564.46s (tests 76%, import 23%, transform 1%)
…
   Start at  12:25:05
    Isolate  134 workers spawned · ~217ms startup each (spawn + environment, per file)
             at least ~28.87s faster with isolate: false — reuses workers across files instead of one per file
[exit 0]
~~~

~~~text
$ pnpm build
../../apps/desktop/out/renderer/assets/index-BUBfAImg.css                                            250.08 kB
../../apps/desktop/out/renderer/assets/index-D4kUwjuB.js                                           2,357.97 kB
✓ built in 5.17s
[exit 0]
~~~

### 真实 Electron：构建后分别执行，三次均未进入行为断言

首次尝试发生在构建之前，同时遇到缺少 apps/desktop/out/main/index.js 与 Xvfb 监听错误；构建后再跑三次，主入口已存在，仍出现以下 Xvfb 与 Electron 平台错误。`-n142` 只是与并行测试错开 X display 编号。

~~~text
$ NL_SHOTS_DIR="$OUT/electron-shots" xvfb-run -e /dev/stderr -n142 -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/settings-general.spec.ts
(EE) Cannot establish any listening sockets - Make sure an X server isn't already running(EE)
    Error: electron.launch: Process failed to launch!
      - [pid=211][err] [211:1215/121816.907040:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
…
  1 failed
    tests/e2e-v8/settings-general.spec.ts:7:1 › R602–604 / C26–27,31 / S09–10 · 设置与跨供应商槽位 ──────────
xvfb-run: 91: kill: No such process
[exit 1]
~~~

~~~text
$ NL_SHOTS_DIR="$OUT/electron-shots" xvfb-run -e /dev/stderr -n142 -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/settings-crew.spec.ts
(EE) Cannot establish any listening sockets - Make sure an X server isn't already running(EE)
    Error: electron.launch: Process failed to launch!
      - [pid=340][err] [340:1215/121821.730222:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
…
  1 failed
    tests/e2e-v8/settings-crew.spec.ts:9:1 › C06–07,13,28–32 / B03–04 / R605–606 / S16–19,23 · 制作组、流程与作品设置
xvfb-run: 91: kill: No such process
[exit 1]
~~~

~~~text
$ NL_SHOTS_DIR="$OUT/electron-shots" xvfb-run -e /dev/stderr -n142 -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/writer.spec.ts
(EE) Cannot establish any listening sockets - Make sure an X server isn't already running(EE)
    Error: electron.launch: Process failed to launch!
      - [pid=469][err] [469:1215/121824.646374:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
…
  1 failed
    tests/e2e-v8/writer.spec.ts:6:1 › C32–37 / R607 · 编剧预设、备料、排序与真实试写 ──────────────────────────────
xvfb-run: 91: kill: No such process
[exit 1]
~~~

### Chromium + dev-bridge：同三份 spec 分别从独立的临时数据目录启动

仓内默认复现入口 `node --import tsx tests/e2e-v8/support/studio-web.ts`，默认 HTTP 5333；每跑一份 spec 重启，避免复用工程。此次为避开另一任务，临时把 studio-web.ts 和 studio-client.ts 复制为 bridge42.ts、client42.ts，修改客户端文件名与三个端口 5333/8833/8834 → 5342/8842/8843。驱动只差监听地址与入口文件名。补丁应用后走仓库原夹具时请把 NL_STUDIO_WEB 改回 http://127.0.0.1:5333。以下为云上实跑命令（$CHROMIUM 指 Chromium 可执行文件）。

~~~text
$ node --import tsx tests/e2e-v8/support/bridge42.ts
  ➜  Local:   http://127.0.0.1:5342/
~~~


~~~text
$ NL_CHROMIUM="$CHROMIUM" NL_STUDIO_WEB=http://127.0.0.1:5342 NL_SHOTS_DIR="$OUT/shots" pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/settings-general.spec.ts
  ✓  1 tests/e2e-v8/settings-general.spec.ts:7:1 › R602–604 / C26–27,31 / S09–10 · 设置与跨供应商槽位 (52.9s)
  1 passed (54.8s)
[exit 0]
~~~

~~~text
$ NL_CHROMIUM="$CHROMIUM" NL_STUDIO_WEB=http://127.0.0.1:5342 NL_SHOTS_DIR="$OUT/shots" pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/settings-crew.spec.ts
  ✓  1 tests/e2e-v8/settings-crew.spec.ts:9:1 › C06–07,13,28–32 / B03–04 / R605–606 / S16–19,23 · 制作组、流程与作品设置 (1.2m)
  1 passed (1.2m)
[exit 0]
~~~

~~~text
$ NL_CHROMIUM="$CHROMIUM" NL_STUDIO_WEB=http://127.0.0.1:5342 NL_SHOTS_DIR="$OUT/shots" pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/writer.spec.ts
  ✓  1 tests/e2e-v8/writer.spec.ts:6:1 › C32–37 / R607 · 编剧预设、备料、排序与真实试写 (40.2s)
  1 passed (41.3s)
[exit 0]
~~~

三份 spec 均调用 onStudio。浏览器端关于页检查入口与禁用状态，Electron 额外检查宿主可用及损坏档案恢复；未通过浏览器假造宿主。参考图实际在 `.workflow/evidence/agent-crew/direction-2026-12-12/shots-v8/`（不是不带 -v8 的旧目录）。该处设置/编剧 102 张同名图均有对应产物，另增 settings-creation、work-settings-style、work-settings-workflow。三档为 1280×800、1440×900、1920×1080；PNG 头、每组 6 张、归档 CRC 和文件名清单已复核。抽看通用设置、供应商、角色槽位、流程、作品画风与编剧页，调整了小尺寸图片槽位结果换行、相同画风重复展示；没有把抽看当成独立审图。

### Electron 风险与未验证项

- Xvfb 本地 socket 及 Electron 进程唯一性 socket 均受云环境限制。未验证桌面原生窗口、托盘三态、通知权限与提示音、检查更新、开源/第三方许可与源码实际打开，或损坏配置原生分支。
- 需复核系统字体及 CJK 换行、原生文件/目录选择和下载、资源协议与图片解码、Electron ABI、worker/WASM 及 GPU 路径。浏览器使用本机 W4 离线 HTTP，不对线上供应商性能、外部模型补全数据或图像透明能力作推断。
- 未运行旧 create.spec.ts 全流程和 studio.spec.ts 全流程，二者未改。设置跳转与作品路径由 G/C 直接实测；跨屏结论和完整视觉验收仍由本机单独执行。
