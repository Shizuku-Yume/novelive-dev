# agent-crew 视觉取证索引（VisualCapture）

## 采集方法与范围

所有 PNG 位于 `/tmp/ac-audit/shots/{new,old,proto}/`，Electron 页面客户区及 Chromium 视口均为 **1400×900**；截图按 CSS 尺寸、禁用动画，主题分别记为 `light`、`dark`。旧版临时 worktree 已从 `c1ef193a` 独立创建、`pnpm install --frozen-lockfile` 和 Electron build 成功，完成采集后已移除。新版使用 ac-integration HEAD 已构建的 `apps/desktop/out`，通过 E2E 中 `_electron.launch`、`skipOnboarding`、各 suite 的 fixture / IPC projection、临时 profile 启动；未重建新版。原型由 Playwright Chromium 打开仓库内 `agent-crew-prototype.html`，并按其页面 scene/theme query 截取。

**数量：新版 86 张、旧版 36 张、原型 24 张，共 146 张。** 每个主题均有独立文件；相同的截图主题对 `*-light.png`、`*-dark.png`。原型由 HTML 的模拟角色插画组成；新旧应用 artwork 则来自 E2E fixtures 或已建工程。

## 截图索引

路径前缀：

- 新版：`/tmp/ac-audit/shots/new/`
- 0.2.0：`/tmp/ac-audit/shots/old/`
- v3 原型：`/tmp/ac-audit/shots/proto/`

每条带 `（双主题）` 的 basename 对应 `<basename>-light.png` 和 `<basename>-dark.png`。

### 新版 — 已构建 Electron renderer

| 页面/界面 | 截图文件 |
|---|---|
| 书库 | `library-{light,dark}.png` |
| 新建/导入：未配置模型提示、选中原文 | `import-unconfigured-{light,dark}.png`、`import-source-selected-{light,dark}.png` |
| Settings 页面；模型配置页 | `settings-{light,dark}.png`、`settings-models-{light,dark}.png` |
| 七角色会话：制片、资料员、编剧、审稿、导演、画师、美术监修 | `crew-{producer,archivist,writer,reviewer,director,painter,art-supervisor}-{light,dark}.png` |
| 打开 Session rail 与编剧—审稿—导演—素材链路条 | `session-rail-chain-{light,dark}.png` |
| 角色规则/模型抽屉（编剧、制片） | `member-drawer-{writer,producer}-rules-model-{light,dark}.png` |
| 作品设置与导出抽屉 | `work-settings-drawer-{light,dark}.png` |
| Crew 画布：章节目录、插图筛选、设定集、视觉定稿 | `canvas-{outline,illustrations,bible,visual-finalize}-{light,dark}.png` |
| W4 真实流程中具备资源的目录、插图、视觉定稿 | `canvas-{outline,illustrations,visual-finalize}-real-{light,dark}.png` |
| 设定集 Hub tabs：角色、地点、CG、画风、原文来源、剧情骨架、关系、时间线、伏笔、术语 | `bible-{characters,locations,cgs,styles,sources,outline,relations,timeline,foreshadowing,glossary}-{light,dark}.png` |
| 编辑器与旁制片 drawer | `editor-{light,dark}.png`、`editor-side-producer-{light,dark}.png` |
| 工程播放器与旁制片 drawer | `player-{light,dark}.png`、`player-side-producer-{light,dark}.png` |
| 作品包纯玩家：导入对话、游玩、菜单、播放器侧栏 | `pure-player-import-{light,dark}.png`、`pure-player-{light,dark}.png`、`pure-player-menu-{light,dark}.png`、`pure-player-sidebar-{light,dark}.png` |
| Welcome：语言步骤、创作/游玩选择步骤 | `welcome-language-{light,dark}.png`、`welcome-create-play-{light,dark}.png` |

**未覆盖面**：W4 journey 在画布正式确认/运行流程之前截取「视觉定稿」，因此取证中未出现完整生产出来的角色头像或多张候选图（截图仍有 1 张真实缓存视觉资源，naturalWidth=1920，见 `new-w4-front.log` `REAL_CANVAS`）。可用的规范候选展示由 fixture 的画布与设定集候选图呈现；E2E 拍照不能代表最终 AI 绘制品质。新项目完成建档/选原文后进 Crew 的页面单独用 fixture 覆盖；W4 整条真实模型回放流程没有完整跑到发布/创作端所有后续阶段。

### 旧版 0.2.0 — main @ c1ef193a

| 页面/界面 | 截图文件 |
|---|---|
| 书库、作品概览、制作页、第一章确认 | `library-{light,dark}.png`、`work-{light,dark}.png`、`production-{light,dark}.png`、`confirm-first-{light,dark}.png` |
| 独立视觉工作台（旧 projection）与有真实演示作品的画风卡、角色卡、制作页 | `visual-workbench-{light,dark}.png`、`visual-workbench-real-{light,dark}.png`、`visual-workbench-character-real-{light,dark}.png`、`production-real-{light,dark}.png` |
| Import wizard（开始页、插图参考步骤） | `import-{light,dark}.png`、`import-illustrations-real-{light,dark}.png` |
| 设定集、编辑器、播放器 | `bible-characters-{light,dark}.png`、`editor-{light,dark}.png`、`player-{light,dark}.png` |
| Settings、模型设置、Welcome 两步骤 | `settings-{light,dark}.png`、`settings-models-{light,dark}.png`、`welcome-language-{light,dark}.png`、`welcome-create-play-{light,dark}.png` |
| AgentPanel | `agent-panel-{light,dark}.png` |

**未覆盖面**：没有独立旧版 `.novelive` 作品包导入后的纯玩家截图；旧版现有 baseline capture 选择了工程播放器与 AgentPanel。Settings 和 Bible 有截图，但旧 Fixture 不完整（下文运行观察）。

### v3 HTML 原型

| 页面/界面 | 截图文件 |
|---|---|
| 控件栏 1–7：导入、读书、定画风、定角色、制作中、第一章验收、后台与问题 | `scene-{1..7}-{light,dark}.png` |
| 编剧会话打开 session rail/链路 | `writer-rail-chain-{light,dark}.png` |
| 编剧规则/模型 drawer | `member-drawer-writer-{light,dark}.png` |
| 原型章节画布、设定集画布、首章角色定稿画布 | `canvas-outline-{light,dark}.png`、`canvas-bible-{light,dark}.png`、`canvas-visual-finalize-{light,dark}.png` |

原型额外 drawer 截图通过其现成的 `?scene=&member=&rail=&drawer=&theme=` 入参打开；scene 本身以工具栏按钮 1–7 点击。未观察到原型页面 JS error 或 Console error。

## 分组运行与运行时观察

### 已运行并成功截图

1. 原型：Chrome Chromium 对 `file://.../agent-crew-prototype.html` 使用 viewport 1400×900；scene 1–7 各自点击 scene button，Light/Dark 各一组。继续用页面自身 query `drawer=...`、`rail=1` 补拍细项。截图文件共 24 张。
2. 新版：Playwright `_electron.launch` 运行已经生成的 `ac-integration/apps/desktop/out`，xvfb wrapper 强制 X11；`agent-crew-ui` fixture 覆盖六种书库状态、多角色与会话，W3 fixture 覆盖导入提示和四种画布，Bible fixture 覆盖各 tab；Editor/player fixture 先 `seedCrewProject`，再导出作品包启动 reader。最终针对有真实素材的画布，额外走 W4 harness：`tests/e2e/agent-crew-w4-journey.spec.ts` 的 `launchIsolatedElectron`、离线模型 mock、source TXT 与真工程创建钩子，停在视觉定稿手动门之前截图。测试进程结束：**1 passed**（采集用临时测试文件，位于 `/tmp/ac-audit/VisualCapture/new/`，未改工作区）。新版 86 张、全部索引页 `SHOT` 行见 `/tmp/ac-audit/VisualCapture/new*.log`。
3. 旧版：main worktree `c1ef193a` 单独安装并构建。`prototype-parity` fixture（`tests/fixtures/creation-ui/projection.ts`）用于书库/制作页/确认页；独立 project-backed seed 用于 Bible、编辑器和播放器；旧版 agent fixture 注入 `MessageChannelMain` projection 运行 AgentPanel。真实视觉工作台使用已存在的 `visual-workbench.spec.ts`：导入 EPUB、combine workbench+m1b-art cassette、进入 `/visual`，截图真实样张和角色卡。最后批次为 **3 passed**，真实视觉工作台 **1 passed**。
4. 视口有确认：每次截图前 capture harness 断言 `window.innerWidth,innerHeight == [1400,900]`，文件 PNG 是视口截图而非整页截图。Electron window 用 E2E `BrowserWindow.getAllWindows()[0].setContentSize(1400,900)`；prototype 直接 `chromium.newPage({viewport:{width:1400,height:900}})`。

### Console / 页面运行时错误

这些错误都是 capture harness 中 E2E projection 未模拟对应 command 的**可观测运行错误**；不应被当作 production 代码缺陷，但错误 banner 确实出现在旧版截图中：

- 旧版 `library` 与 `AgentPanel` 初始化：`novelive: unable to load config {code: unsupported, message: Test projection}`；AgentPanel 显示「无法读取设置，请重新启动创作端」，遮罩显示「无法完成此操作，当前版本不支持」。定位：`/tmp/ac-audit/VisualCapture/old/agent-panel-{light,dark}.png`、library 截图；记录在 `/tmp/ac-audit/VisualCapture/old-followup.log`、`old-last.log`。
- 旧版 `visual-workbench` 静态 projection 未实现 `work.getSettings`，记录 `novelive: unable to read work settings {code: unsupported, message: Test projection: unexpected command work.getSettings}`。这组早期 projection 的截图只作为空态路径；后面真实 workbench cassette 另行成功截图，未发生此缺失调用。记录在 `/tmp/ac-audit/VisualCapture/old.log`。
- 旧版从书库切换主题时，projection 没有实现 `config.update`，记录 `novelive: unable to save theme {code: unsupported, message: Test projection: unexpected command config.update}`。之后的同页切主题在 config/theme 受控路径完成，并且截图仍验证 `data-theme`；最初图显示命令缺失后的页内错误，故不作为可靠 baseline 运行证据。记录在 `old.log`。
- 旧版 Worker 并发曾报 `spawn ETXTBSY`，序列化 worker 重试通过。属于启动并发问题，非 renderer console；旧 worktree 已在 capture 结束后删除。
- 新版 W4 first-attempt 中 modal 打开时点击 theme button 被 scrim 拦截，后来改用测试中的页面 `data-theme` 注入只补截图主题，没有改产品；最终截图都有页面主题属性断言。早期失败：`new.log`；最终补拍：`new-followup.log`、`new-w4-front.log`。
- 旧版早期 author run 的 `import` heading 选择器和编辑器 text selector 不适用（页面表现仍能截图或确认元素不存在），按真实测试流程补拍后，baseline retry `3 passed`；不是产品页面 crash。
- 单测里的 Node NO_COLOR/FORCE_COLOR 环境提示不是 Chromium console，也未触发 UI 报错。最终顺利完成的 W4 front、视觉工作台 fixture、原型未观察到未处理 page error。

## 证据用途与阅读注意

最能做版面对照的是 `new/crew-producer-light.png` / `proto/scene-5-light.png` / `old/production-real-light.png`，以及 `new/session-rail-chain-light.png` 与 `proto/writer-rail-chain-light.png`。新旧作品 UI 导航结构确实已区别；v3 scene 页顶部自身带演示进度/说明，比较时应忽略这个 prototype-only strip。样图/角色图为不同 fixture/艺术方向而非相同素材，适合比较 chrome、留白、分栏和状态层次，不适合仅凭此判断画作质量。原图就是证据；本报告没有改动产品。
