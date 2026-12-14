# 08 第一轮返工 · 检查尾段与对账

基线 58bab0bd1d6cb325d2c62cff916700a026ade0b9。08-r1.patch 是完整替换，不叠加旧 08.patch。未推仓、解密或调用真实模型。

## 返工对账

| 返工项 | 实现 | 核对 |
|---|---|---|
| 欢迎、书库、制作台成员、制作槽、主题和配置分别归位 | packages/ui/src/features/welcome/Welcome.tsx:11、library/Library.tsx:26、studio/Crew.tsx:13、queue/ProductionSlot.tsx:6、settings/Settings.tsx:11；每个目录经 index.ts 导出 | 真实浏览器的两步欢迎、空书库、真实双卷和制作槽/成员状态。只登记可进入的书库和欢迎页，制作台成员和制作槽是实际使用的嵌入组件，不登记空路由 |
| 业务 API 与订阅留在功能内；routes 只聚合，shell 只持有上下文和面板 | packages/ui/src/features/library/api.ts:1、library/useLibraryStore.ts:97、studio/useCrewRoles.ts:15、queue/useProductionQueue.ts:12、settings/api.ts:3、settings/useSettingsConfig.ts:5、settings/useDesktopChrome.ts:13；packages/ui/src/routes/registry.ts:5；packages/ui/src/shell/V8Shell.tsx:61,110,137,161 | UI 分层、功能隔离和私有导入计数为 0；shell、routes 无直接 window.novelive 调用。真实 W4 走 creator 与回环服务，制作槽和角色实测进入制作中，结束后槽回到空闲，与 crew.queue 一致 |
| 五个功能分别维护四语，移除 routes 命名空间 | packages/ui/src/locales/index.ts；四种语言各自的 welcome/library/studio/queue/settings.json | tests/unit/m5-locales.test.ts:17,29,37,72 覆盖文案收集、四语键、占位符和运行时加载 |
| 删除 /work/:id 占位。选书不换页，从 shell 上下文打开会话与分层退出 | packages/ui/src/main.tsx:56；packages/ui/src/features/library/Library.tsx:150,173；packages/ui/src/shell/V8Shell.tsx:67,110,130 | tests/e2e-v8/shell.spec.ts:136–220：合法作品 ID 旧深链退回书库、选书保持 #/、Esc 先关会话再清当前作品，书库和滚动仍在。Chromium + 真实 dev-bridge 复测选书前、面板前、两次 Esc 后 scrollTop 一致；侧栏和书库页头位置不变 |
| 保留 B08、夹具、独立内容滚动、旧 E2E 清理及失效豁免清理 | packages/ui/src/shell/attachment-origin.ts:4；tests/e2e-v8/support/project.ts:37,87、offline-models.ts:9；packages/ui/src/shell/V8Shell.tsx:130；两份门禁基线 | B08、夹具及截图支持、旧 E2E/parity、两份门禁 JSON 用首轮完整补丁构造独立索引对照，均无内容改动。实际 creator + W4 验证首章发布、次章 CG 失败占位、立绘候选；B08 回归见 tests/unit/v8-shell-attachment-origin.test.ts:4 |

保留的旧 E2E 与首轮相同：m0-lifecycle（4，创作端生命周期和缓存）、m0-shell（2，真实 IPC/调试隔离）、m1b-production-contract（1，资源契约）、m3-text（1，纯文字计时）、m4-single-instance（1，档案单实例）、m4-window-state（2，窗口几何/最大化）、m5-share-ui（1，原生保存对话框）。

## 命令和尾段

1. NL_REPLAY=strict pnpm check && pnpm build → 退出 0。测试尾段：Test Files 113 passed (113)；Tests 1603 passed (1603)。renderer 构建尾段：✓ built in 4.06s。本机使用 3 个测试 worker 和软件 Vulkan；未改测试超时或断言。
2. pnpm check:boundaries → 退出 0；UI 分层、功能隔离及私有导入均为 0。Playwright v8 --list 收集 19 项，kit.spec.ts 原样保留。
3. 真实 Chromium + 仓库 dev-bridge：normal 和 reduce 两轮选书前、开会话前、两次 Esc 后 scrollTop 均为 111；同一书库 URL，页面错误 0。另真实跑过 W4 双卷制作并观察到制作槽/成员在运行中刷新。
4. 主人在原线程报告的是第 1 版：本机 Electron shell 3/3、完整 v8 19/19，退出 0。本报告未将该原生结果记作返工版结果。

08-r1.patch SHA-256：5a36b915e42bac3c04c983b205ff1fe28cb6896fba869ee31d9484885eac1db5

原生 Electron 和三档截图按原线程约定由主会话在本机运行。本轮 Chromium + dev-bridge 是补充证据，不替代原生 Electron 验收。
