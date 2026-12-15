# Novelive · v8-rebuild 45｜用量、导出与分享、通知和画风库

派单基线：`471dee4d9bef0e4b9f9c2856901aa138ceaed2c7`（与独立工作树 HEAD 一致）。以下行号按 45 补丁落到该基线后的文件计算。未推仓、未改 creator、契约、kit、DESIGN、锁文件或 .workflow。运行测试未接真实模型，未替换 IPC。补丁仅含获准源码和测试。

## 本次观测

- 命令、退出码及末尾输出：`45-checks.txt`。最终重跑：finalcheck=0；finalbuild=0；boundaries=0；stylelint=0；ui=0；localetest=0。全量：Test Files  134 passed (134)；Tests  1789 passed (1789)；四语单独复验：Test Files  1 passed (1)；Tests  7 passed (7)。第一次全量出现 Vulkan 驱动缺失和四语目录不一致；先尝试 Electron 自带的 CPU Vulkan，后修正标签、失效提示归属与废弃键，并用 Mesa 软件 Vulkan（lavapipe）和单 Vitest worker 重跑，未改单测、超时或判定逻辑。并发运行时 m0-dev-bridge 曾达到 30 秒上限，原样隔离重跑 3 项退出 0。限定范围的禁用模式检索 rg 退出 1 表示无匹配。
- Chromium + Vite dev-bridge + 真实 creator：web-usage=0；web-styles=0；lib=0。两份卡内 spec 共 3 项，另跑书库原导出回归 1 项。测试从界面选择目标、取消、触发实际写盘失败、重试，再将导出的包交给 inspectImport 读取作品、逐章内容、素材和版本；用量含不可读工程、角色和跨章；铃铛已读后重读待办数；画风分析暂停、离线拒绝后重试、样本取舍、重新读取作品引用和试画前后样本对比均有断言。
- 复用仓库既有 `tests/e2e-v8/support/library-window.ts` 真实桌面/浏览器分支。浏览器宿主使用该仓的工程与文件桥，模型端仅 W4 本地服务、仓内 style-library cassette 的 syntheticProvider 回环端点。夹具可暂停应答和返回指定的 400 错误，creator 实际负责执行、取消及落盘。
- 桌面：native-usage=1；native-styles=1；native-v8=1；native-default=1。Linux 无发布打包和 AppImage 解包：linux-package=0；package-sha=0；unpack=0。v8 全套：21 failed；15 did not run；默认：11 failed；1 passed (13.5s)。**缺**：原生桌面路径和独立视觉签收；不能把浏览器结果代作 Electron 证据。
- 截图：`45-shots.zip` 为 Chromium 采集的 48 张不同 PNG，已核文件名、图像尺寸及非重复。表中 `屏名-*` 为 `屏名-{1280,1440,1920}-{light,dark}.png`，实际尺寸为 1280×800、1440×900、1920×1080；包内根目录放 PNG。四语言命名空间已核有效键及插值一致；**缺**：其余三语视觉逐屏检查。
- **缺**：OS 通知中心真实点击（测试从同协议 hash 进入并重解真实 alert）；独立失效通知 UI 和独立纯候选组 E2E（本次失败项同时含 item、attempt、group 三个精确标识；expired 另有既存后端用例）。导出提示中的每种缺图、缺章跳转未逐一造数。C14 是实际自由创作后经 creator 入库、再用页面重读；原审阅页保存按钮路径引用已有 review.spec，非重复实现。
- Electron 风险单列：X11 显示与窗口尺寸、系统字体和字体回退、图片解码与资源协议、原生文件选择与文件权限、系统通知回跳、worker/WASM 加载，需本机复验。构建后的真实 Electron 启动报 `process_singleton_posix.cc:319 … socket() failed: Operation not permitted (1)`。Xvfb 独立显示探测原始报错为 `Cannot establish any listening sockets`，xdpyinfo 不能打开显示。初次桌面预检时还没有 out/main/index.js；以构建后 native-* 日志为准。
- 环境修复：共享机并行初次类型检查 exit 137，后串行限流。首次 check 的夹具格式报错已经更正。安装后 sharp 原生插件在 Node 加载时 exit 139，已从锁定版本 @img/sharp-linux-x64 0.35.5 的原包恢复本工作树依赖内对应文件（核完整性），未改仓库依赖声明或安装脚本。需在正式打包环境再核 Electron 版 sharp 与图像链路。

## 原线程放行的附加接线

- `packages/ui/src/` 下的 `routes/registry.ts`、`locales/index.ts`、`main.tsx`、`shell/V8Shell.tsx`、`features/library/BookCard.tsx`（只改导出去向）、`features/studio/Studio.tsx` 与 `features/studio/StudioDialog.tsx`（导出、预览检查项章节定位），另增 `tests/e2e-v8/support/style-provider.ts`。与 42 共享注册表、语言索引、Studio 和 StudioDialog，合并时保留两组独立入口。
- `packages/ui/src/features/assets/Assets.tsx` 仅精确匹配 itemId / attemptId / groupId，目标失效明确显示，不跳其他项；65 合入时保留这段。
- `tests/e2e-v8/library.spec.ts` 只补进入分享页、选择目标、实际导出步骤，原结果和包断言保留。
- 四语 `library.json`、`studio.json` 各仅删 2 个旧导出入口的死键。`alerts/Alerts.tsx`、`alerts/index.ts`、`assets/Assets.tsx` 将目标失效提示归入 alerts；`styles/Description.tsx` 与四语 `styles.json` 登记双栏固定标签，项目内按 creator 规定使用源标签，不随界面语言改变。

## 合并提示

- 临时索引以同一基线分别试 42→45、45→42。两种顺序直接套第二份补丁均退出 1，只在 `packages/ui/src/routes/registry.ts` 和 `packages/ui/src/locales/index.ts` 出现冲突；仅诊断时排除这两处，其余补丁检查均为 0。主会话需合并两组路由和命名空间注册，不能整文件取一侧。两份补丁自身未排除任何文件。
- 40 也改到 `tests/e2e-v8/library.spec.ts` 相邻位置；集成时保留选择导出位置和原包断言。65 重做 Assets 时保留精确落点和失效提示。

## 逐项对账

| 卡项/编号 | 行为或范围 | 实现（文件:行） | 断言或测试入口（文件:行） | 截图 |
|---|---|---|---|---|
| 1 | 45/46 合并范围：四模块、两份 spec | packages/ui/src/routes/registry.ts:56、packages/ui/src/routes/registry.ts:57 | tests/e2e-v8/usage-share-alerts.spec.ts:11、tests/e2e-v8/styles.spec.ts:8 | 全部 8 屏 |
| 2 | 壳层路由、书库/制作台入口和离线夹具 | packages/ui/src/routes/registry.ts:56、packages/ui/src/main.tsx:88、packages/ui/src/features/library/BookCard.tsx:203、packages/ui/src/features/studio/Studio.tsx:391 | tests/e2e-v8/library.spec.ts:136、tests/e2e-v8/usage-share-alerts.spec.ts:97、tests/e2e-v8/support/style-provider.ts:9 | export-* |
| 3 | 用量范围、五格、图表、维度、下钻与未统计说明 | packages/ui/src/features/usage/Usage.tsx:65、packages/ui/src/features/usage/Usage.tsx:274、packages/ui/src/features/usage/Usage.tsx:333、packages/ui/src/features/usage/Usage.tsx:387 | tests/e2e-v8/usage-share-alerts.spec.ts:39、tests/e2e-v8/usage-share-alerts.spec.ts:61、tests/e2e-v8/usage-share-alerts.spec.ts:77 | usage-* |
| 4 | 清单、精确文件进度、取消、写盘失败重试、实际版本 | packages/ui/src/features/share/Share.tsx:48、packages/ui/src/features/share/Manifest.tsx:84、packages/ui/src/features/share/api.ts:36 | tests/e2e-v8/usage-share-alerts.spec.ts:105、tests/e2e-v8/usage-share-alerts.spec.ts:127、tests/e2e-v8/usage-share-alerts.spec.ts:164 | export-* |
| 5 | 按作品分组、相对时间、折叠与已读独立，定位失败尝试或候选组 | packages/ui/src/features/alerts/Alerts.tsx:141、packages/ui/src/features/alerts/Alerts.tsx:107、packages/ui/src/features/alerts/Alerts.tsx:335、packages/ui/src/features/assets/Assets.tsx:68、packages/ui/src/features/alerts/Alerts.tsx:371 | tests/e2e-v8/usage-share-alerts.spec.ts:209、tests/e2e-v8/usage-share-alerts.spec.ts:235 | notifications-* |
| 6 | 铃铛/系统深链复用权威 resolve，过期不跳其他项 | packages/ui/src/features/alerts/Alerts.tsx:28、packages/ui/src/features/alerts/api.ts:19、packages/ui/src/features/alerts/Alerts.tsx:265 | tests/e2e-v8/usage-share-alerts.spec.ts:249、tests/unit/v8/k8-alerts.test.ts:110 | notifications-*；系统原生点击缺 |
| 7 | 默认 Electron；本机仅 Chromium + creator + 本地离线端点，含重读 | packages/ui/src/features/share/api.ts:17、packages/ui/src/features/alerts/api.ts:8 | tests/e2e-v8/usage-share-alerts.spec.ts:158、tests/e2e-v8/styles.spec.ts:131 | 全部；Electron 缺 |
| 8 | 只用既有 kit 和 token，四语资源，错误本地化 | packages/ui/src/locales/index.ts:1、packages/ui/src/locales/index.ts:19、packages/ui/src/features/share/Share.tsx:68 | tests/unit/m5-locales.test.ts:18、tests/unit/m5-locales.test.ts:47、tests/e2e-v8/usage-share-alerts.spec.ts:123、tests/e2e-v8/usage-share-alerts.spec.ts:50 | 全部；其余语种视觉缺 |
| 9 | 画风网格、双栏编辑、排除标签、样本来源与去留 | packages/ui/src/features/styles/Styles.tsx:41、packages/ui/src/features/styles/Styles.tsx:250、packages/ui/src/features/styles/Description.tsx:70、packages/ui/src/features/styles/Analysis.tsx:308 | tests/e2e-v8/styles.spec.ts:95、tests/e2e-v8/styles.spec.ts:109、tests/e2e-v8/styles.spec.ts:102 | styles-*、style-detail-*、style-samples-* |
| 10 | 逐图分类、三步分析、暂停和失败重试 | packages/ui/src/features/styles/Analysis.tsx:27、packages/ui/src/features/styles/Analysis.tsx:118 | tests/e2e-v8/styles.spec.ts:45、tests/e2e-v8/styles.spec.ts:67、tests/e2e-v8/styles.spec.ts:75 | style-analysis-* |
| 11 | 可选试画，AI 只填提示词，带人物参考，不污染样本 | packages/ui/src/features/styles/Trial.tsx:11、packages/ui/src/features/styles/Trial.tsx:27、packages/ui/src/features/styles/Trial.tsx:99 | tests/e2e-v8/styles.spec.ts:145、tests/e2e-v8/styles.spec.ts:155、tests/e2e-v8/styles.spec.ts:168 | style-trial-* |
| 12 | 逐项追溯见下 | packages/ui/src/routes/registry.ts:56 | tests/e2e-v8/usage-share-alerts.spec.ts:201、tests/e2e-v8/styles.spec.ts:8 | 全部 |
| C25 | 已读不等于处理，处理态分离 | packages/ui/src/features/alerts/Alerts.tsx:34、packages/ui/src/features/alerts/api.ts:8 | tests/e2e-v8/usage-share-alerts.spec.ts:209、tests/unit/v8/k8-alerts.test.ts:174 | notifications-* |
| C38 | 请求级、跨章单列、缓存只统计读取 | packages/ui/src/features/usage/Usage.tsx:137、packages/ui/src/features/usage/Usage.tsx:159 | tests/e2e-v8/usage-share-alerts.spec.ts:32、tests/e2e-v8/usage-share-alerts.spec.ts:43、tests/e2e-v8/usage-share-alerts.spec.ts:65 | usage-* |
| C39 | 实际素材数量与字节，不估包体 | packages/ui/src/features/share/Manifest.tsx:70 | tests/e2e-v8/usage-share-alerts.spec.ts:174 | export-* |
| C40 | 按逐章 content 标注并真实导出 | packages/ui/src/features/share/Manifest.tsx:52、packages/ui/src/features/share/api.ts:49 | tests/e2e-v8/usage-share-alerts.spec.ts:167、tests/e2e-v8/usage-share-alerts.spec.ts:172 | export-* |
| C11 | 分类按单张原图 | packages/ui/src/features/styles/Analysis.tsx:135 | tests/e2e-v8/styles.spec.ts:57 | style-detail-* |
| C12 | 区分来源、确认样本和三步门槛 | packages/ui/src/features/styles/Analysis.tsx:324、packages/ui/src/features/styles/Styles.tsx:246 | tests/e2e-v8/styles.spec.ts:92、tests/e2e-v8/styles.spec.ts:98 | style-samples-* |
| C13 | 新建、编辑、选入作品后重读排除要求 | packages/ui/src/features/styles/Styles.tsx:181、packages/ui/src/features/styles/Description.tsx:116、packages/ui/src/features/review/Visual.tsx:406 | tests/e2e-v8/styles.spec.ts:37、tests/e2e-v8/styles.spec.ts:134 | style-detail-* |
| C14 | 自由创作定稿后独立入库；原审阅入口未改 | packages/ui/src/features/review/Visual.tsx:363、packages/ui/src/features/styles/Styles.tsx:49 | tests/e2e-v8/usage-share-alerts.spec.ts:180、tests/e2e-v8/review.spec.ts:277 | styles-* |
| B14 | 上传或仅分析完成不可确认入库 | packages/ui/src/features/styles/Styles.tsx:246 | tests/e2e-v8/styles.spec.ts:43 | style-analysis-*、style-samples-* |
| R:621 | 日/月/自定义、作品模型筛选与未计入工程 | packages/ui/src/features/usage/Usage.tsx:78、packages/ui/src/features/usage/Usage.tsx:390 | tests/e2e-v8/usage-share-alerts.spec.ts:86、tests/e2e-v8/usage-share-alerts.spec.ts:77 | usage-* |
| R:622 | 路径、真实写入和取消、失败重试、版本 | packages/ui/src/features/share/Share.tsx:140、packages/ui/src/features/share/Share.tsx:194、packages/ui/src/features/share/api.ts:36 | tests/e2e-v8/usage-share-alerts.spec.ts:127、tests/e2e-v8/usage-share-alerts.spec.ts:142、tests/e2e-v8/usage-share-alerts.spec.ts:166 | export-* |
| R:614 | 分析起停、详细进度与单步失败后继续 | packages/ui/src/features/styles/Analysis.tsx:47、packages/ui/src/features/styles/Analysis.tsx:103 | tests/e2e-v8/styles.spec.ts:73、tests/e2e-v8/styles.spec.ts:70 | style-analysis-* |
| R:615 | 性别、年龄、色彩、样本来源和取舍 | packages/ui/src/features/styles/Analysis.tsx:118、packages/ui/src/features/styles/Analysis.tsx:308 | tests/e2e-v8/styles.spec.ts:51、tests/e2e-v8/styles.spec.ts:102 | style-detail-*、style-samples-* |
| R:616 | 试画提示词、类型、参考及删除 | packages/ui/src/features/styles/Trial.tsx:102、packages/ui/src/features/styles/Trial.tsx:135 | tests/e2e-v8/styles.spec.ts:151、tests/e2e-v8/styles.spec.ts:169 | style-trial-* |
| S44 | 四维对账与本地日归属 | packages/ui/src/features/usage/Usage.tsx:127、packages/ui/src/features/usage/api.ts:2 | tests/e2e-v8/usage-share-alerts.spec.ts:36、tests/e2e-v8/usage-share-alerts.spec.ts:74 | usage-* |
| S45 | 已读与待办分离、过期落点 | packages/ui/src/features/alerts/Alerts.tsx:265、packages/ui/src/features/alerts/api.ts:19 | tests/e2e-v8/usage-share-alerts.spec.ts:230、tests/unit/v8/k8-alerts.test.ts:110 | notifications-*；系统原生点击缺 |

## SHA-256

- 45.patch：`d9bb32455c38992cb144964c10675ea066adc92dbfb6881dd2dda822a0a5efa4`
- 45-shots.zip：`158aa6f4e1ac3123ba93c52d3906311588def8c39f926b09e02f43a7149f58f4`
- 45-checks.txt：`7bad8c82eff5c357eaaa91af93556ffa895b5332f6e3f6329b424335c12a2bd4`
