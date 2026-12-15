# 30｜欢迎、书库、新建、系列与作品包

**交付：** `30.patch` 及 `30-shots.zip`。基线按派单固定为 `ac403cf9c9549ee0cd51f75213cc345376952b94`，不是卡面历史 SHA。`44 files changed, 5079 insertions(+), 195 deletions(-)`。没有改 creator、已有测试/断言、生产 dev-bridge 或 IPC，没有连真实模型、提交或推送。

**验收状态：** 云端 Chromium + dev-bridge 下，三份 spec 共 9 条行为用例通过。真实 Electron 缺：三组启动都在创建系统套接字时中断。本人未把浏览器结果算作桌面结果。原型与 0.2.0 的独立视觉复核由主会话进行。另有一项数据限制：安装前只能渲染套件书封，不能把包内路径当成封面图片。

## 范围和复现

- 读卡及 Read first 中的规格、简报、v7 方向、恢复表、DESIGN 和套件。按更正后的 `.workflow/research/prototype-v8/index.html`、`screens/`、`kit.css`、`kit.js` 与 `.workflow/evidence/agent-crew/direction-2026-12-12/shots-v8/` 对照。
- 接线文件：`packages/ui/src/routes/registry.ts`、`main.tsx`、`locales/index.ts`。原语只在 `kit/controls/FileDrop.tsx` 加可选 `onPick` 并更新 `DESIGN.md:120`。其余产品文件都在指定五个 feature 及四语命名空间内。补丁外的截图/报告单独交付。
- 三份 spec 共用新增 `tests/e2e-v8/support/library-window.ts`：默认调用已有 `launchV8Electron`，只自动选择系统文件对话框；设置 `NL_CHROMIUM` 才启用隔离的 Vite、临时 profile 与真实 `startDevBridge`。浏览器测试专用 `browser-library.ts` / `library-host.ts` 将缺少的分享、安装、进度接口交给 Node 端真实包编解码、`InstalledPackages` 与 `FileProgressStore`，不是 Electron IPC，不向生产注入，也不是常量成功响应。产品界面只有 creator contract；测试宿主按契约连接真实实现。模型端仅仓库本地 W4 离线服务。
- `30-shots.zip`：15 个屏名 × 1280×800 / 1440×900 / 1920×1080 × light / dark = 90 张 PNG。表中屏名后接 `-宽度-主题.png`，例如 `import-1440-light.png`。逐文件校验 PNG 头及像素尺寸，再校验 ZIP CRC。

## 17 项对照（按任务卡顺序）

下表实现路径省略 `packages/ui/src/features/`；`src/` 代表 `packages/ui/src/`；L、C、I 分别代表 `tests/e2e-v8/library.spec.ts`、`create.spec.ts`、`install.spec.ts`。行号指应用补丁后的文件。截图列是相关屏的实拍状态，不以静态画面代替交互证据。

|#|实现与边界|行为断言|截图|
|---|---|---|---|
|1|合并原 30/31/32，对应 `src/routes/registry.ts:9–16`。三个入口均交付；缺项见 6、7、9、12、14、16。|L:11,75,150；C:15,253,293,331；I:44,242|全部|
|2|`src/main.tsx:82,106–117` 接 shell 与包通知，`src/routes/registry.ts:10–13` 注册页面，`src/kit/controls/FileDrop.tsx:23–43` 接已有宿主。`tests/e2e-v8/support/library-window.ts:38–145` 复用截图与启动工具。|L:51–52,68–72,77–82|welcome、library|
|3|`welcome/Welcome.tsx:26–43,97–146,164–184` 复用四语与两步交互；`welcome/api.ts:10–15` 持久化语言、用途。|L:15–38,43–50 即时标题、选中和 creator 配置读回|welcome、welcome-purpose|
|4|`library/Library.tsx:262–275,319–354` 按未配模型、只游玩、已配模型切换空态和主次。|L:30–34,46–48,68–72|library-empty、library-empty-play、library-empty-configured|
|5|`library/Library.tsx:140–179,290–306,357–426,497–520` 最近一行、分页分组、搜索；`library/BookCard.tsx:24–88` 取实际角色动作、暂停恢复点及版本。|L:79–84,103–105,163–176；I:86–104。缺：运行中各工种切换未逐一自动化。|library|
|6|`library/books.ts:15–132`、`library/BookCard.tsx:134–159,208–326`、`library/Library.tsx:184–229,430–491`。工程以原文前三段摘录展示简介；点章时读真实章节并传播放身份。批量管理、分享导出、重定位、卸载保留存档与已读。|L:108–147,187–193；I:225–238。缺：播放器画面由 40/47 接；浏览器核验路径与书库绑定，不能证明原生文件管理器/废纸篓。|library-details|
|7|`tests/e2e-v8/support/library-window.ts:86–145` 与 `library-host.ts:22–209`，真实 creator、离线模型、重新读取。|L:84–105,136–147；I:172–198。缺：真实 Electron 启动失败，见原错。|library、library-details（Chromium）|
|8|`src/kit/controls/FileDrop.tsx:23–43`、`DESIGN.md:120`、`src/locales/index.ts:1–86`，四语查键及插值一致；状态和错误用用户文案。|L:22–23；C:62–72,82–83；I:253–257；另见 stylelint 和命名空间校验。|全套|
|9|`create/Create.tsx:158–294,342–499`、`create/api.ts:84–142`。两列、文件选择及拖入、移除排序、识别、编码、PDF、分卷预览、阶段、中断继续与放弃。|C:58–117,205–216,315–327。缺：浏览器走选择器和键盘重排，未验证桌面文件拖入；中断实测在解析阶段。|import、import-encoding、import-detected|
|10|`create/Create.tsx:298–317,513–567,686`、`series/Series.tsx:190–302`，三种归属、左右选择器、顺位与搜索。|C:229–243,275–289,384–386；L:178–184|import-series|
|11|`create/Create.tsx:576–662`、`create/api.ts:53–84,102–120`。改编分段、语言、预设、默认自由创作与样式参考。|C:59–72,184–195,217–221，含 120×90 CSS 实测和持久化精简值。|import、import-detected|
|12|`create/Create.tsx:61–86,129–155,225–238`。无模型先保留草稿再转模型设置，返回恢复选择。|C:119–123,134–195。缺：42 的完整供应商编辑页和 47 跨页验收；本测用真实 `config.update` 写离线配置。|import-detected（离开前）；缺完整设置页截图|
|13|`series/Series.tsx:50–184`，真实 `crew.series` 的系列、卷和作品顺位、统计、共用角色与出场部数。|C:259–269,286–289,375–386；隔离工程写入角色、剧本，验证未出场不计数、两部出场在两个视图一致。|series、series-characters|
|14|`install/Install.tsx:74–149,167–208,280–364`、`install/api.ts:14–29`，逐包逐作查版本、章节可玩性、分项素材数与字节。|I:56–73,146–166,201–205。缺：`inspectImport.coverRef` 是包内路径，不是可读图片 URL；第 94 行用其或标题作 `WorkCover` 种子，无预览字节，未假装真实包内图。|install|
|15|`install/api.ts:37–67`、`install/Install.tsx:205–252,344–364`，只提交勾选的升级与新作，版本、迁移由真实安装器核验。|I:110–143,149–205,219,231–238。两部各建手动槽，A 升级，过期位置转历史存档；B 保持原版及完整进度，卸载再装后仍一致。|install|
|16|`install/Install.tsx:33–62,216–268,373–434`。包通知只提示查看；进度、取消、错误重试、另存独立工程。|I:58–68,92–95,207–219,253–275。缺：浏览器从待打开队列重载验证，不等于系统文件关联；取消验证条目为空和可重装，未枚举所有暂存文件。|install、install-project|
|17|`v8-restore-map.md` 分项见下，对应实现为上列第 3–16 项。|下方索引。跨卡由 47/48/51 集成。|见各屏|

### 恢复表索引

- **C02** L:83,108–121；**C03** L:79–82、C:229–243；**C04** C:260–268,375–386；**C05** C:70,75–99；**C06** C:185,217–221；**C41** I:146–205；**C42** I:161–166（包内图缺，见 14）；**C43** I:72,159；**C44** I:86–104、L:108–121。
- **R:595** L:126–147,187–193、I:225–238；**R:596** L:108–125；**R:597** C:97–110,206–216；**R:598** C:75–83,106–110,206–209,280–289,316–327；**R:623** I:92–95,201–219,253–275。
- **S06** L:15–28；**S07** L:29–50,68–72；**S08** L:51–52、I:66–95（无模型装包，不含播放器）；**S09** C:119–123,183–195；**S11** C:75–110,229–243；**S12** C:85–95,228–243（有图、无图均识别并比对图数；无图实际入卷，缺有图完整制作）；**S48** I:110–143,167–198,235–238。

## 检查命令、退出码与日志尾

`NL_REPLAY=strict pnpm check` 全套按卡只跑一次。之后微调了显示、返回和回归断言，重新跑了静态检查、build 和相关浏览器用例。Node 24.22.3，pnpm 12.21.0，Electron 45.4.1，Linux；离线模型服务只监听本机。

```text
NL_REPLAY=strict pnpm check                    exit 0
  Test Files  129 passed (129)
  Tests  1754 passed (1754)
  Duration  96.65s (tests 71%, import 21%, transform 8%)
pnpm build                                      exit 0
  ✓ built in 2.96s
pnpm check:boundaries                           exit 0
  ui-cycle-runtime-edges  0  0  OK
  ui-cycle-all-edges      0  0  OK
  max-file-lines          0  0  OK
pnpm typecheck                                  exit 0
  $ tsc --noEmit
pnpm lint                                       exit 0
  Checked 1121 files in 666ms. No fixes applied.
  Found 123 warnings.
  Found 68 infos.
pnpm exec stylelint 'packages/ui/src/**/*.css'  exit 0
  (无输出)
```

三份文件分别运行，以下 `SPEC` 依次替换为 library、create、install；Electron 和 Chromium 用相同 spec，不放松断言。浏览器需给 `CHROMIUM_BIN` 一个可执行 headless Chromium 路径。本次用 @sparticuz/chromium，独立放在仓库外。

```sh
export NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/30/shots
xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/$SPEC.spec.ts
NL_CHROMIUM="$CHROMIUM_BIN" NL_REPLAY='' TMPDIR=/tmp pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/$SPEC.spec.ts
```

```text
library.spec.ts    Electron exit 1: 3 failed (launch)     Chromium exit 0: 3 passed (45.3s)
create.spec.ts    Electron exit 1: 4 failed (launch)     Chromium exit 0: 4 passed (33.7s)
install.spec.ts    Electron exit 1: 2 failed (launch)     Chromium exit 0: 2 passed (24.6s)
Error: electron.launch: Process failed to launch!
[208:1215/090957.333657:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
<process did exit: exitCode=null, signal=SIGTRAP>
at support/shoot.ts:55
```

四语键集合、插值变量和简体键=原文校验：welcome 14、library 66、create 61、series 21、install 53。`git diff --check`、白名单、基线临时 index 的 `git apply --cached --check`、应用后 `git diff --cached --binary` 与原补丁逐字节比较、`git apply --reverse --check` 均通过。补丁不含截图、用户数据、环境配置或绝对工作路径。

- `30.patch` SHA-256：`d8b7857e29c2edcef8e538d83f63506aa39f9703ba0db698eddec955660f5abc`
- `30-shots.zip` SHA-256：`94e0c6b7431086536431c8d01a43f7b6b8fc619bffbf45fac392a8e95e894cfd`
