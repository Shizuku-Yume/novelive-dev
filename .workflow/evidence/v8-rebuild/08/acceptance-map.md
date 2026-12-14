# 08 · v8 外壳切换与对账

基线：58bab0bd1d6cb325d2c62cff916700a026ade0b9。补丁来自 git diff --binary，对该提交的独立 Git 索引跑过 git apply --check --cached。没有推仓、解密或调用真实模型。补丁不包含截图、日志或 .workflow 改动。收到原线程授权后，删除设计门禁白名单里 44 个指向已删除文件的条目，其余条目、规则及阈值未改。

## 行为对账

| 项目 | 实现 | 断言 / 现状 |
|---|---|---|
| 换掉 Electron 旧入口，接 kit 和截图矩阵 | packages/ui/src/main.tsx:35；packages/ui/src/routes/registry.tsx:223；tests/e2e-v8/support/shoot.ts:185 | tests/e2e-v8/shell.spec.ts:13,36,49,81,90,152；原生截图未生成 |
| 固定标题栏、字标、铃铛、已登记的导航、制作槽、主题 | packages/ui/src/routes/registry.tsx:111,223,239；packages/ui/src/shell/V8Shell.tsx:79,89,109 | tests/e2e-v8/shell.spec.ts:70,86,132；Chromium + 真实 dev-bridge 验证语言、书库导航、通知、主题重载持久化 |
| 当前作品、制作成员行、空闲归并、只游玩与创作同壳 | packages/ui/src/routes/registry.tsx:45,72,242；packages/ui/src/routes/Library.tsx:59 | tests/e2e-v8/shell.spec.ts:50,66,145；真实导入后能从作品进入制片面板。角色行显示真实状态词，不渲染可能含内部 ID 的后端任意 detail 文本 |
| 只登记真实页面，移除 setup-model，Esc 回父页并恢复滚动 | packages/ui/src/routes/registry.tsx:192,223,260；packages/ui/src/shell/navigation.ts:4；packages/ui/src/shell/V8Shell.tsx:61,119 | tests/e2e-v8/shell.spec.ts:99,132–166；真实浏览器两种动效模式均将滚动恢复到 130 px。未登记的画风、用量、设置、设定集、剧本、试玩路由不渲染死链接；本单未实现这些后续 feature |
| 右侧会话和通知宿主、内容区独立滚动（S05） | packages/ui/src/shell/V8Shell.tsx:119,124,134；packages/ui/src/shell/V8Shell.module.css:1,47；packages/ui/src/routes/Library.tsx:85 | tests/e2e-v8/shell.spec.ts:13,91–97,133–165；真实 Chromium 用正常与减少动效各跑一次，观测到通知 Esc、项目会话 Esc、返回轨迹和固定侧栏。33/45 的内容、47 的跨屏场景和独立视觉复核未验证 |
| IPC 与壳职责分开，真实入口两步欢迎到空书库 | packages/ui/src/routes/api.ts:1；packages/ui/src/routes/useShellConfig.ts:5；packages/ui/src/routes/Welcome.tsx:14,30；packages/ui/src/routes/Library.tsx:85 | tests/e2e-v8/shell.spec.ts:17–78；真实浏览器切换英语、两步到空书库，读回 creator=ready, language=en, works=0。原生档案 locale 镜像断言未完成 |
| B08 选文件时绑定作品及对象，读取完成不被导航改绑 | packages/ui/src/shell/attachment-origin.ts:4；packages/ui/src/shell/V8Shell.tsx:144 | tests/unit/v8-shell-attachment-origin.test.ts:4–18；切换目标后只对原目标提交；33/47 的真实交互跨屏验证待后续 |
| 为 30–45 提供真实工程夹具 | tests/e2e-v8/support/project.ts:37,87,144,163,173,206；tests/e2e-v8/support/offline-models.ts:9,23 | tests/e2e-v8/shell.spec.ts:121,166；真实 Chromium + dev-bridge：两卷同系列，首卷 ch0001 published、ch0002 needs_attention、续卷未发布；候选立绘实际解码 1024×1536，CG 占位图 1920×1080，未观察到页面错误。仅模型侧走回环 W4 服务，不接管 IPC |
| 下线旧 pages/features、本地化、旧 E2E 和 parity | packages/ui/src/locales/index.ts:1；package.json 的 scripts；删除记录见补丁 | tests/unit/m5-locales.test.ts:17,29,37,72 保留四语键、占位符和运行时插值。真实后端移动及回退覆盖仍在 tests/unit/m2-history.test.ts |

## 保留的旧 E2E

- m0-lifecycle.spec.ts（4）：真实 creator 协议、缓存约束、断线/慢请求和重启，不依赖已下线业务屏。
- m0-shell.spec.ts（2）：仍适用的空书库、真实 IPC 与调试隔离。
- m1b-production-contract.spec.ts（1）：独立渲染资源契约。
- m3-text.spec.ts（1）：纯文字计时算法。
- m4-single-instance.spec.ts（1）、m4-window-state.spec.ts（2）：档案单实例及窗口几何/最大化；原 locale 镜像覆盖迁入新 shell。
- m5-share-ui.spec.ts（1）：原生保存对话框的扩展名及覆盖确认。
- 额外运行该 12 项：1 项纯算法出结果，8 项被 Electron 本地套接字拦截，3 项被 Xvfb 私有显示套接字拦截，未进入产品断言。与旧播放器绑定的一份未引用 .tsx 测试素材仍在 tests/fixtures/，未越白名单处理。

## 命令和尾段

1. 原派单命令：

       NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/tmp/08-shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/shell.spec.ts

   pnpm check 输出：Test Files 113 passed (113)；Tests 1603 passed (1603)。pnpm build 输出：✓ built in 3.69s（renderer，构建退出 0）。接着 shell.spec 3 项均在 Electron 启动阶段被拦，退出 1；命令链整体退出 1。此前并行度更高的一次 dev-bridge 单测超时，独立重跑 3/3；最终完整 check 使用 3 个测试 worker 和 lavapipe 软件 Vulkan，未改测试、未使用测试替身。

2. 完整 v8 套件：

       xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts

   输出：4 failed；15 did not run。退出 1。第一个 kit 和三个 shell 用例均在启动时失败，kit 的其余串行用例没有执行。

3. 边界检查：

       pnpm check:boundaries

   退出 0。ui-layer-dag 从 3 降到 0；ui-page-private-import 从 12 降到 0；ui-shell-private-import 从 7 降到 0；ui-components-private-import 从 227 降到 0；其他边界计数未增加。

4. 浏览器与真实服务补充证据（非 Electron）：两种动效偏好各运行一次，末尾为 Restored scroll position: 130；夹具末尾为 decoded candidate and placeholder [[1024,1536],[1920,1080]]；pageErrors []。

08.patch SHA-256：ac7d3a7d737202652b24176f8a8eb8b6a89846d2e84f14b44456035532116735

原生失败原文：

    FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)

真实 Electron 的三档亮暗截图及主会话视觉复核未验证。Chromium + dev-bridge 是补充证据，不替代原生 Electron 验收。
