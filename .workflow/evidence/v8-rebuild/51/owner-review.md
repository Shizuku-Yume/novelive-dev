# v8 重建 · 签收材料

状态：所有者于 2026-12-16 签收并授权发布。[Novelive 0.3.0 正式版](https://github.com/Shizuku-Yume/Novelive/releases/tag/v0.3.0) 已发布为 Latest。正式仓库仅同步公开内容，保留原仓库历史。下方证据路径相对本文件。

[标签 CI](https://github.com/Shizuku-Yume/Novelive/actions/runs/49835011982) 的 Linux 检查和 AppImage 构建完成，Windows、macOS 验收脚本仍指向旧测试，自动发布未执行。保留 `v0.3.0`（`772529e7`），仅修改测试与验收脚本后，[三平台打包与验证](https://github.com/Shizuku-Yume/Novelive/actions/runs/49838418441) 和 [正式主线 CI](https://github.com/Shizuku-Yume/Novelive/actions/runs/49839551994) 完成。Linux 使用标签产物，Windows 和 macOS 使用 `0c5f5d35` 产物。手动发布后核对了 11 个附件的摘要、三份更新元数据和英中双语说明。

RC12：[校验和](../95/sha256.txt) · [操作结果](../95/checks.log) · [空用量页](../95/shots/empty-usage.png) · [默认导出](../95/shots/export-default.png) · [附带原文](../95/shots/export-1440-light.png) · [重试确认](../95/shots/g4-unknown-1440-light.png)。词典与导出分组的遗留问题已在 `8c353118` 修复，69 项单元与 5 项 Electron 场景完成。

RC11：[校验和](../94/sha256.txt) · [操作结果](../94/checks.log) · [创作默认](../94/shots/scale-creation-2040-light.png) · [制作流程](../94/shots/scale-workflow-2040-light.png) · [打包版报告](../94/offline-smoke/txt-hE2YXh/report.json)。

RC10：[校验和](../93/sha256.txt) · [操作结果](../93/checks.log) · [实拍](../93/shots/) · [打包版报告](../93/offline-smoke/txt-0nTUW8/report.json)。

相同窗口的修改前后对照：[书库、通用和流程](../93/compare-1.jpg) · [模型与预设](../93/compare-2.jpg) · [制作、原文与审阅](../93/compare-3.jpg) · [设定集与存档](../93/compare-4.jpg)。大窗实拍：[通用](../93/shots/scale-general-2040-light.png) · [制作流程](../93/shots/scale-workflow-2040-light.png)。

RC9：[校验和](../92/sha256.txt) · [设置操作](../92/checks.log) · [设置实拍](../92/shots/) · [打包版报告](../92/offline-smoke/txt-jmST6y/report.json)。

RC8：[校验和](../91/sha256.txt) · [原型与 Electron 对照](../91/comparison.html) · [操作结果](../91/checks.log) · [窗口恢复](../91/window.log) · [打包版报告](../91/offline-smoke/txt-o7icXP/report.json)。验收范围为每本书首个参与改编的章节，不含整卷连续生成。

## RC8 界面对照

打开本地对照页可选 88 个页面、三档窗口和亮暗主题，空格切换两侧。实拍来自分组运行的真实 Electron 与创作端，使用离线模型，不是原型的演示数据。以下差异不按像素对齐：

- 书库与系列使用实际封面、卷数和可用操作；无未读通知时不补红点。首次配置从新建作品跳入才显示返回提示，普通设置空态不显示。作品级设置单列本作范围，避免与全局默认混淆。
- 制作台、队列和用量只显示已有任务、请求和真实停因。目录回看保留原文标题和工程定位；候选详情回到总览再批量应用。流程设置实拍停在下部，作品规则为列表而非编辑态。
- 设定集按实际出场、资料和可用图层显示，不拿原型立绘补未生成资产；试玩保留原播放器的菜单、存档与已安装作品的只读边界。不同素材、章节与条目数会改变首屏密度。

以下 W1–W6 为各候选包的分项记录，并非 RC8 全量重跑。

## W1–W4

| 范围 | 命令与结果 | 证据 |
| --- | --- | --- |
| W1 边界、类型、静态检查、测试 | `NL_REPLAY=strict pnpm check` 退出 0，142 个文件、1869 项；`pnpm build` 退出 0 | [检查](rc7/strict.log) · [构建及定向交互](../90/check.log) |
| W2 离线闭环 | `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/w2-loop.test.ts` 退出 0，25 项 | [回放](rc7/w2.log) |
| W2 创作端真实检查点 | `NL_REAL=1 pnpm exec vitest run --testTimeout=0 tests/unit/v8/w2-real.test.ts`，任务 48 真实短篇首章发布，184 次请求逐笔核对，不代替打包版实跑 | [记录](../48/real.log) · [对账](../48/real/) |
| W3 视觉与动效 | `NL_SHOTS_DIR=<50/shots> xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/parity.spec.ts`，4 项，88 屏 × 三档 × 亮暗主题 | [三联对照](../50/comparison.html) · [映射](../50/mapping.tsv) · [独立复核](../50/independent-review.md) · [正常动效](../50/shots/motion-normal.mp4) · [减弱动效](../50/shots/motion-reduced.mp4) |
| W4 真实 Electron、离线模型 | `xvfb-run -a pnpm exec playwright test` 退出 0，12 项；指定完整截图目录并追加 `-c playwright.v8.config.ts` 退出 0，98 项（含四语扫描）。`rg -n 'novelive:port\|MessageChannelMain' tests/e2e tests/e2e-v8` 无匹配 | [默认](rc7/default.log) · [v8](rc7/v8.log) · [IPC 检查退出码](rc7/ipc.exit) |

0.2.0 仅作近似界面的质感参照，不代表每个 v8 页面都有对应的旧版页面。动效录像为 1440×900 亮色，三档亮暗覆盖的是静态截图。

## W5–W6 打包版

`pnpm build && pnpm --filter @novelive/desktop package:linux`，AppImage `--appimage-extract`，启动解包后的 `novelive`。短篇实跑为 [RC2](rc2/sha256.txt)，样书为 [RC5](rc5/sha256.txt)，[RC7 打包日志](rc7/build.log)。模型凭据、书稿、应用档案及付费请求原文不随签收材料发布。

每种原文在独立内存档案中执行，凭据由本机环境提供，清除 `NL_REPLAY`：

```sh
NL_REAL=1 NL_REAL_STOP_PROBE=1 NL_REAL_UNTIL=chapter1 \
NL_REAL_FAST_MODEL=devin-swe-2 NL_REAL_STAGE_TIMEOUT_MS=3000000 \
NL_REAL_APP="$EXTRACTED" NL_REAL_BOOK="$BOOK" NL_REAL_EVIDENCE="$EVIDENCE" \
xvfb-run -a pnpm exec playwright test -c playwright.real.config.ts
```

原定快速模型 `deepseek-v4.1-flash` 未列在当前供应商模型目录中，实调 HTTP 400。短篇快速槽用 `devin-swe-2`，长篇用 `devin-swe-2-1`，不代表原模型得到验证。停止检查在画风交付后执行，停止中批准画风，观察 30 秒无新增请求，再继续并核实实际新请求；不测试取消已在计费的请求。截图遮挡输入和内容，结构化证据仅保留统计。离线演练不计入 W5、W6。

### 带图短篇 EPUB

`tests/fixtures/real-short-book/short-book.epub`，`epub3` 退出 0，3 项，17.7 分钟。导入三章及一张插图，确认三个造型；首章三场覆盖十段，试玩推进三句，已读记录和舞台主线均已核实。19 个会话无扫描命中，39 张遮挡截图。

停止 30.23 秒期间请求数保持 21，恢复后增至 24。120 次请求逐笔匹配，12 张图；第 50–52 次为只读备料，第 53 次落笔不带工具，系统预设置首，temperature 0.47、top_p 0.73。场名替换顺序正确。

[报告](real/epub/epub3/epub-KIZ5cd/report.json) · [请求](real/epub/epub3/epub-KIZ5cd/requests.json) · [会话](real/epub/epub3/epub-KIZ5cd/sessions.json)

### 短篇 TXT

`tests/fixtures/real-short-book/short-book.txt`，`txt7` 退出 0，3 项，16.8 分钟。三章无插图，确认三个造型，首章六场覆盖九段。试玩推进三句，已读和主线落盘，19 个会话无扫描命中，38 张遮挡截图。

停止 30.26 秒期间请求数保持 20，恢复后增至 23。130 次请求逐笔匹配，13 张图。第 50–52 次只读备料，第 53 次落笔无工具，系统预设置首，temperature 0.47、top_p 0.73，场名替换顺序正确。

[报告](real/txt/txt7/txt-iszBUe/report.json) · [请求](real/txt/txt7/txt-iszBUe/requests.json) · [会话](real/txt/txt7/txt-iszBUe/sessions.json)

### 指定样书 EPUB · RC5

`NL_REAL_FAST_MODEL=devin-swe-2-1`，`book9` 退出 0，3 项，23.3 分钟。原文一卷十章，封面、简介保留作参考，序章为首个参与章节。17 张插图均进入筛选，确认画风和两个造型。序章 5 场覆盖全部 27 段，试玩推进三句，已读与主线落盘。15 个会话无扫描命中，34 张遮挡截图。

停止 30.28 秒期间请求数保持 54，继续后增至 56。共 119 次请求、6 张图，逐笔匹配。第 74–82 次是只读备料，第 83 次落笔不带工具，系统预设置首，temperature 0.47、top_p 0.73。审稿记录两项意见并在首轮批准，未触发自动返修。

[报告](real/book/book9/book-5dXtFE/report.json) · [请求](real/book/book9/book-5dXtFE/requests.json) · [会话](real/book/book9/book-5dXtFE/sessions.json)

### 返修与恢复 · RC6–RC7

独立离线对照：[修改场名](offline-final-title.log) 后二次审稿、发布、试玩；[仅重交同稿](offline-rc6-unchanged.log) 按预期停机，不把重复提交当成有效修改。`pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/review-resume.spec.ts` 的 11 条路径覆盖手改、编剧对话、仅暂存、并发修改、单章修复、显式重做、配置变化与复审前人工确认。复审不覆盖已应用的修订。

[返修要求](../89/shots/review-resume-requirements-1440-light.png) · [复审确认](../89/shots/review-resume-approval-1440-dark.png) · [定向结果](../89/final.log)

RC7 对同一审稿会话中的后续检查、导演前置两种自定义流程另做验证。应用后的台词与导演动作均保留，人工确认仍生效。共 [13 条原生恢复路径](../90/check.log)；[解包后改场名复审并试玩](offline-rc7-title.log)。85–88 按约定未单独评审，已由 Oracle 集中复核。89 的恢复问题由 90 补齐，Oracle 定向复核无阻塞；设计复核覆盖 12 张原生截图。

### 既往中断记录（不计入本次结果）

RC3 使用 `NL_REAL_FAST_MODEL=devin-swe-2-1`。一卷十章，封面和简介仅作参考，首个参与章节为序章（27 段），17 张原图全部进入筛选。`book6` 退出 1：12 月 16 日 09:34–09:37（北京时间）画风生成期间，第 38 笔图片请求已发出，创作端在收到响应头之前断开。供应商是否交付及计费未知，未自动重发。记录到 38 笔出网、39 笔创作端用量，不以零张回图推断零计费。未到首章试玩。

[报告](real/book/book6/book-wZegTs/report.json) · [请求](real/book/book6/book-wZegTs/requests.json) · [会话](real/book/book6/book-wZegTs/sessions.json)

所有者授权不等待计费核实后，RC3 校验 SHA-256 一致，独立档案 `book7` 重跑 13.8 分钟，退出 1。目录和 17 张原图筛选完成，前 61 笔文本请求已收到响应；第 62 笔为首张图片，创作端在收到响应头前关闭连接。共记录 62 笔转发与 63 笔本机用量，未取得画风图，未到编剧、审稿和试玩。现有记录无法确认请求关闭原因。

[重跑报告](real/book/book7/book-wu7Wgq/report.json) · [请求](real/book/book7/book-wu7Wgq/requests.json) · [会话](real/book/book7/book-wu7Wgq/sessions.json)

RC3 审稿返修另以打包版离线验证：仅改场名，两次写作、两次审稿，发布并试玩；等价重交，两次写作、一次审稿，按预期停机。此项不代替指定样书验收。

### RC4 · 五分钟图片请求与样书复验

`418e0501` 将生成、编辑和试画单次请求超时改为五分钟，下载时限不变。[静态检查和 122 项图片相关测试](rc4/image-check.log)；[打包版离线延迟首张图 95 秒](offline-rc4-slow.log)，收到图片并完成试玩。[RC4 校验和](rc4/sha256.txt)。

`book8` 运行 16.9 分钟，105 次请求全部收到响应，生成一张画风图。停止 30.25 秒时保持 80 笔，继续后增至 81 笔。序章第一轮审稿为第 87–94 笔，返修后第 98–102 笔确有重新审稿。第二轮返修结束后系统判定稿件未变，停止制作，未发布。脱敏记录未保存稿件，不能据此判断第二次返修的实际差异。

[报告](real/book/book8/book-IV0RGh/report.json) · [请求](real/book/book8/book-IV0RGh/requests.json) · [会话](real/book/book8/book-IV0RGh/sessions.json)
