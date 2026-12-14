# 56 外壳视觉与 G1 界面修正 · 对账

基线 07af8627b2eecb84d33c0563c82bbdcc56990a48。补丁不含截图、日志或 .workflow 改动；未推仓、未解密、未调用真实模型。截图证据为真实 Chromium + 仓库 dev-bridge，不替代原生 Electron。

| 项目 | 实现（仓库相对路径） | 断言或截图依据 |
|---|---|---|
| V1 通知锚点、圆角、内边距及标题避让 | packages/ui/src/shell/V8Shell.tsx:209；packages/ui/src/shell/V8Shell.module.css:151；packages/ui/src/kit/feedback/Popover.tsx:22,30,86–117；packages/ui/src/kit/feedback/Popover.module.css:20,82 | tests/e2e-v8/shell.spec.ts:117–141、kit.spec.ts:1384–1391；notifications-empty 六图对照 notifications 原型；实际留缝 8px、铃铛顶差 0px，桌面与标题不相交，700×500 标题在下方 |
| V2 悬浮侧栏 | packages/ui/src/shell/V8Shell.module.css:1–20 | tests/e2e-v8/shell.spec.ts:102–104；library-empty-play、studio-crew、project-chat 的三档亮暗，人眼核对悬浮间距、圆角、微边框与不透明会话面板 |
| V3 两步欢迎与高对比选中 | packages/ui/src/features/welcome/Welcome.tsx:58–155；Welcome.module.css:42–122 | tests/e2e-v8/shell.spec.ts:26–67；welcome-language 与 welcome-path 三档亮暗，核对 120px 语言卡、18px 名称、56px 图标底、双主题选中态；另外实际走了四语、左下跳过和配置重开 |
| V4 7 个成员头像 | packages/ui/src/features/library/Library.tsx:141–153；packages/ui/src/features/studio/Crew.tsx:49–92 | tests/e2e-v8/shell.spec.ts:76–80；library-empty-play 和 studio-crew；空库 7 个 56px 头像解码且同排，侧栏用 24px RoleAvatar |
| V5 空书库 | packages/ui/src/features/library/Library.tsx:139–166；Library.module.css:1–36 | tests/e2e-v8/shell.spec.ts:68–81；library-empty-play 六图对照；去掉裸图标，文案按第三轮，未登记的模型设置入口未伪造 |
| V6 当前作品卡、制作台及成员行 | packages/ui/src/shell/V8Shell.tsx:142–178；V8Shell.module.css:84–120；packages/ui/src/features/studio/Crew.tsx:35–92 | tests/e2e-v8/shell.spec.ts:238–244,263–298；studio-crew 与 sidebar-small 六档/两档；真实导入作品出现 WorkCover、卷进度和状态。制作台展开成员；未新增占位作品页，动作详情仍归后续能力 |
| V7 主题自适应字标 | packages/ui/src/shell/V8Shell.tsx:109–113；V8Shell.module.css:37–58 | tests/e2e-v8/shell.spec.ts:103；各有侧栏的亮暗图片：22px 图标、16px/700 大写字标 |
| V8 槽位卡、队列入口、主题三段 | packages/ui/src/features/queue/ProductionSlot.tsx:6–40；QueuePage.tsx:6–43；packages/ui/src/features/settings/Settings.tsx:40–82 | tests/e2e-v8/shell.spec.ts:105–115,245–285；截图底栏，实际 Dark/System 切换，槽位进入已登记、读取真实快照的队列页。未提前实现任务 33 的队列写操作 |
| V-minor 欢迎彩蛋、导航、通知 | packages/ui/src/features/welcome/Welcome.tsx:86–168；packages/ui/src/shell/V8Shell.tsx:123–140；packages/ui/src/kit/feedback/Popover.module.css:20,82 | 欢迎白底抬起卡、副说明、分隔线、跳过和上一步；library/studio 图的浅灰 SlidingIndicator；通知语义圆角与空态留白；沿用原 kit Stepper，不重造原语 |
| B3 登记父级和跨页返回 | packages/ui/src/features/queue/QueuePage.tsx:6；packages/ui/src/routes/registry.ts:6–19；packages/ui/src/shell/V8Shell.tsx:81–96,189–192；navigation.ts:21–48 | tests/e2e-v8/shell.spec.ts:245–261,300–314；真实 /queue → / 两次分别用按钮与 Esc，均恢复到 130px；同页会话 Esc 分层仍保留 |
| B4 700×500 只滚成员 | packages/ui/src/features/studio/Crew.tsx:49–92；Crew.module.css:1–50；packages/ui/src/shell/V8Shell.module.css:73–82,142 | tests/e2e-v8/shell.spec.ts:263–289；真实小窗只滚成员，制作槽与主题保持在视口，前后位置相同；sidebar-small 两图 |
| B5 固定尺寸、门禁 | packages/ui/src/shell/TitleBar.tsx、ClosePromptModal.tsx；packages/ui/src/kit/controls/IconButton.tsx、feedback/Modal.tsx、Drawer.tsx、Feedback.tsx；scripts/check-ui-components.mjs:204 起、scripts/stylelint-design-guard.mjs:581 起 | tests/unit/ui-design-primitives.test.ts:302,608；门禁在旧基线上重现规定文件 9 处漏报；现设计白名单只移除失效项，未增加豁免。真实浏览器量 Modal 520、正文 8/24/20；Drawer 380、正文 8/20/20，两档动效均正常关闭 |
| B6 键盘焦点与选中并存 | packages/ui/src/kit/compare/CandidateCompare.module.css:207–214 | tests/e2e-v8/kit.spec.ts:1724–1752；真实 Chromium Tab/Shift+Tab 检查独立圈；kit-candidate-focus.png |
| M1 欢迎配置写入不借 settings 出口 | packages/ui/src/features/welcome/api.ts:7–14；packages/ui/src/features/settings/index.ts | tests/e2e-v8/shell.spec.ts:80–87；真实浏览器欢迎完成后配置持久化 |
| M2 四语单份登记 | packages/ui/src/locales/index.ts:44 起 | tests/unit/m5-locales.test.ts:16,31,39,69；原四语完整性、占位符和运行时加载都保留 |
| M4 减弱动效即时卸载，正常退场用 Token | packages/ui/src/kit/motion/Motion.tsx:4–27；packages/ui/src/kit/controls/Dropdown.module.css:17；相关覆盖层使用统一 usePresence | tests/unit/ui-control-kit.test.ts:93,155,391；tests/e2e-v8/kit.spec.ts:1464–1488；真实浏览器减弱动效下点击取消后同一微任务下层恢复命中，正常模式观察到 140ms 退场 |

## 命令和尾段

实跑完整 Check（按派单把截图目标改到 /tmp，未写 .workflow）：

    NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && NL_SHOTS_DIR=/tmp/56-native-shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts

- pnpm check 退出 0。尾段：Test Files 113 passed (113)；Tests 1619 passed (1619)。使用 3 个 worker 和本机 lavapipe 软件 Vulkan。
- pnpm build 退出 0。renderer 尾段：✓ built in 3.46s。
- pnpm check:boundaries 退出 0。UI 分层、功能隔离和私有导入为 0，其余边界计数未增加。
- xvfb-run 下原生 v8 套件退出 1，整条命令也退出 1。尾段：4 failed；15 did not run。4 个失败均在 Electron 启动、进入断言之前；没有原生截图。原始报错：

      FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)

- 减弱和正常动效的 Chromium 对照脚本均退出 0。两个模式的尾段：Notification placement: { right: 8, top: 0, title: true }；B3 actual /queue → / via click and Escape: restored 130；B4 only member scroll, footer fixed at 700x500；real creator/2 volumes; pageerrors 0。
- 原 kit.spec.ts 的仓外 Chromium 复核只替换启动和调窗，断言文件字节未改；16/16、0 失败、0 跳过，46.3s，退出 0。它不是 Electron 结果。
- 56-chromium-shots.zip：六组 1280×800 / 1440×900 / 1920×1080 亮暗、700×500 侧栏亮暗、候选焦点一张，共 39 张，已逐张校验实际像素。这里只发自己的 Chromium 截图，源码补丁不含图或日志。
- 56.patch 可在上述基线的独立 Git 索引执行 git apply --check --cached。补丁 SHA-256：d5307824b025fb4b89e45aa782251c758f30b7053818529d2f3e674d851b46e9.

计划外边界：未登记的后续业务屏及 33/45 的会话/通知内容不补占位。project-chat 证据对照的是面板壳，不把书库背景冒充实际播放器；Web 截图无原生标题栏，和参考的窗口居中位置会有约半个标题栏高度的差异。
